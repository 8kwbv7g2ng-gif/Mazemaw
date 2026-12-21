// 通信の層（ブラウザ同士：WebRTC）。部屋を作った人の画面が「ホスト」として、顔ぶれを管理し、全員に知らせる。
// つなぎ始めだけ、公開の受付係（PeerJS のサービス）を使う。以後の送受信は、ブラウザ同士が直接行う。
// ルールは core にあり、ここは「届ける」だけ（CLAUDE.md ルール1）。
import Peer, { DataConnection, PeerOptions } from "peerjs";
import { Lobby, Msg, parseMsg, PROTOCOL_VERSION, LobbyPlayer, StartMsg } from "../core";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 紛らわしい文字（O/0/I/1）を除く
const PREFIX = "mazemaw-";

export interface RoomEvents
{
    onLobby(players: LobbyPlayer[], you: number): void;
    onStart(msg: StartMsg): void;
    onStatus(text: string): void;
}

/** 受付係の指定。?broker=localhost:9000 のように URL で変えられる（試験用）。無ければ PeerJS の公開サービス */
export function peerOptions(): PeerOptions
{
    const b = new URLSearchParams(location.search).get("broker");
    if (!b) return {};
    const [host, port] = b.split(":");
    return { host: host ?? "localhost", port: Number(port ?? 9000), path: "/", secure: false };
}

function randomCode(): string
{
    const a = new Uint8Array(5); crypto.getRandomValues(a);
    return Array.from(a, n => CODE_CHARS[n % CODE_CHARS.length]).join("");
}

export interface Room { code: string; isHost: boolean; start(): void; close(): void }

export function createRoom(name: string, ev: RoomEvents): Room
{
    const code = randomCode();
    const lobby = new Lobby(name);
    const conns = new Map<string, DataConnection>();
    const peer = new Peer(PREFIX + code, peerOptions());
    const push = () =>
    {
        ev.onLobby(lobby.players(), 0);
        for (const [id, c] of conns) if (c.open) c.send(lobby.snapshot(id));
    };
    peer.on("open", () => { ev.onStatus("部屋ができた。コード：" + code); push(); });
    peer.on("error", e => ev.onStatus("通信エラー：" + e.type));
    peer.on("connection", c =>
    {
        c.on("data", d =>
        {
            const m = parseMsg(d);
            if (!m) { c.send({ v: PROTOCOL_VERSION, t: "version", host: PROTOCOL_VERSION }); return; }
            if (m.t !== "hello") return;
            const i = lobby.join(c.peer, m.name);
            if (i === null) { c.send({ v: PROTOCOL_VERSION, t: "full" }); setTimeout(() => c.close(), 300); return; }
            conns.set(c.peer, c); push();
        });
        c.on("close", () => { lobby.leave(c.peer); conns.delete(c.peer); push(); });
    });
    return {
        code, isHost: true,
        start()
        {
            const seed = crypto.getRandomValues(new Uint32Array(1))[0] as number;
            const msg = lobby.start(seed);
            for (const c of conns.values()) if (c.open) c.send(msg);
            ev.onStart(msg);
        },
        close() { peer.destroy(); },
    };
}

export function joinRoom(code: string, name: string, ev: RoomEvents): Room
{
    const peer = new Peer(peerOptions());
    peer.on("error", e => ev.onStatus(e.type === "peer-unavailable" ? "その部屋は見つからない（コードを確かめてください）" : "通信エラー：" + e.type));
    peer.on("open", () =>
    {
        ev.onStatus("部屋に入っている…");
        const c = peer.connect(PREFIX + code.trim().toUpperCase(), { reliable: true });
        c.on("open", () => c.send({ v: PROTOCOL_VERSION, t: "hello", name }));
        c.on("data", d =>
        {
            const m: Msg | null = parseMsg(d);
            if (!m) return;
            if (m.t === "lobby") { ev.onStatus("部屋に入った"); ev.onLobby(m.players, m.you); }
            else if (m.t === "start") ev.onStart(m);
            else if (m.t === "full") ev.onStatus("その部屋は満員（4人まで）");
            else if (m.t === "version") ev.onStatus("版が合わない。ページを開き直してください");
        });
        c.on("close", () => ev.onStatus("部屋から切れた"));
    });
    return { code: code.trim().toUpperCase(), isHost: false, start() {}, close() { peer.destroy(); } };
}
