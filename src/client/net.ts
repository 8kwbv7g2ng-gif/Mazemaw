// 通信の層（ブラウザ同士：WebRTC）。部屋を作った人の画面が「ホスト」として、顔ぶれを管理し、全員に知らせる。
// つなぎ始めだけ、公開の受付係（PeerJS のサービス）を使う。以後の送受信は、ブラウザ同士が直接行う。
// ルールは core にあり、ここは「届ける」だけ（CLAUDE.md ルール1）。
import Peer, { DataConnection, PeerOptions } from "peerjs";
import { Action, Lobby, Msg, Note, Run, parseMsg, PROTOCOL_VERSION, LobbyPlayer, StartMsg, viewFor } from "../core";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 紛らわしい文字（O/0/I/1）を除く
const PREFIX = "mazemaw-";
/** 生きているかの合図の間隔と、これだけとだえたら切れたとみなす時間（ミリ秒）。タブが裏に回って止まったときも、これで検出する */
const PING_MS = 3000, DEAD_MS = 30000;
/** 始める前の部屋で、仲間の名前に「返事がない」と付けるまでの時間（ミリ秒）。合図4回分。DEAD_MS まで続いたら、部屋から外す（2026-12-25 ユーザーの決定。12秒は仮） */
const QUIET_MS = 12000;

export interface RoomEvents
{
    onLobby(players: LobbyPlayer[], you: number): void;
    onStart(msg: StartMsg): void;
    onStatus(text: string): void;
    /** ホスト：仲間 p（番号）から操作が届いた */
    onAct?(p: number, a: Action): void;
    /** 仲間：ホストから、いまの状態が届いた。note は、自分の操作の結果 */
    onState?(run: unknown, note?: Note): void;
    /** 通信が切れて、止まった。text は画面に出す理由 */
    onPause?(text: string): void;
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

export interface Room
{
    code: string; isHost: boolean;
    /** ホスト：始める。始められなければ false */
    start(): boolean;
    /** 始まる前に、自分のキャラを選ぶ。結果は onLobby で全員に届く */
    pick(char: string): void;
    /** 仲間：ホストへ操作を送る */
    sendAct(a: Action): void;
    /** ホスト：いまの状態を全員に配る。who の人にだけ note を付ける */
    publish(run: Run, who?: number, note?: Note): void;
    close(): void;
}

export function createRoom(name: string, ev: RoomEvents, reserved: readonly string[] | null = null): Room
{
    const code = randomCode();
    const lobby = new Lobby(name, reserved);
    let started = false;
    const conns = new Map<string, DataConnection>();
    const lastSeen = new Map<string, number>();
    const watch = new Map<string, () => void>();
    const sendOff = new Map<string, () => void>();      // 始める前に、返事がない人を部屋から外す（人ごと）
    let marked = "", lastTick = Date.now();             // 「返事がない」と付けている人（変わったときだけ、画面を作り直す）と、前に合図を送った時刻
    const quiet = (id: string): boolean => !started && Date.now() - (lastSeen.get(id) ?? 0) > QUIET_MS;
    const peer = new Peer(PREFIX + code, peerOptions());
    const push = () =>
    {
        // 「返事がない」は、始めるかを決めるホストの画面にだけ付ける（通信の形を変えずに済む）
        const off = new Set([...conns.keys()].filter(quiet).map(id => lobby.indexOf(id)));
        ev.onLobby(lobby.players().map(p => (off.has(p.i) ? { ...p, name: p.name + "（返事がない）" } : p)), 0);
        for (const [id, c] of conns) if (c.open) c.send(lobby.snapshot(id));
    };
    peer.on("open", () => { ev.onStatus("部屋ができた。コード：" + code); push(); });
    peer.on("error", e => ev.onStatus("通信エラー：" + e.type));
    peer.on("connection", c =>
    {
        let dropped = false, hello: unknown = null, away = false;      // hello＝最後に届いたあいさつ（名前など）、away＝返事がなくて、部屋から外した
        // 外した人から、また何か届いた：前のあいさつをもう一度受け取ったことにして、部屋に入れ直す
        const comeBack = (d: unknown): void => { if (parseMsg(d)?.t === "hello") hello = d; if (away) { away = false; c.emit("data", hello); if (conns.has(c.peer)) ev.onStatus(nameOf() + "が、部屋にもどった"); } };
        const nameOf = (): string => { const i = lobby.indexOf(c.peer); return lobby.players().find(p => p.i === i)?.name ?? "仲間"; };
        c.on("data", d =>
        {
            lastSeen.set(c.peer, Date.now()); comeBack(d);
            const m = parseMsg(d);
            if (!m) { c.send({ v: 1, t: "version", host: PROTOCOL_VERSION }); return; }      // v は 1 のまま：どの版の相手にも読めるように（protocol.ts の VersionMsg）
            if (m.t === "ping") { c.send({ v: PROTOCOL_VERSION, t: "pong" }); return; }
            if (m.t === "pong") return;
            if (m.t === "act")
            {
                const p = lobby.indexOf(c.peer);
                if (started && p > 0) ev.onAct?.(p, m.a);
                return;
            }
            if (m.t !== "hello") return;
            if (started && conns.has(c.peer)) return;      // 始めるのと同時に、仲間がキャラを選び直した。もう席にいる人なので、追い出さない
            if (started) { c.send({ v: PROTOCOL_VERSION, t: "full" }); setTimeout(() => c.close(), 300); return; }
            const i = lobby.join(c.peer, m.name);
            if (i === null) { c.send({ v: PROTOCOL_VERSION, t: "full" }); setTimeout(() => c.close(), 300); return; }
            lobby.pick(c.peer, m.char);
            conns.set(c.peer, c); push();
        });
        const drop = (): void =>
        {
            if (dropped) return; dropped = true;
            watch.delete(c.peer); sendOff.delete(c.peer);
            const who = nameOf();
            if (!conns.delete(c.peer)) return;      // 席にいない人（満員・始まったあとで断った人、外した人）。切れても、遊んでいる人は止めない
            if (started)
            {
                const text = who + " の通信が切れた。ここまでを保存したので、あとで「みんなでつづきから」で再開できる。";
                for (const o of conns.values()) if (o.open) o.send({ v: PROTOCOL_VERSION, t: "pause", text });
                ev.onPause?.(text);
                return;
            }
            lobby.leave(c.peer); push();
        };
        c.on("close", drop);
        lastSeen.set(c.peer, Date.now());
        watch.set(c.peer, drop);
        sendOff.set(c.peer, () =>
        {
            const who = nameOf();
            if (away || !conns.delete(c.peer)) return;
            away = true; lobby.leave(c.peer); push();
            ev.onStatus(who + "は、返事がないので部屋から外した。戻ってくれば、自動で入り直す");
        });
    });
    const timer = setInterval(() =>
    {
        const now = Date.now();
        // この画面のほうが止まっていた（ほかのアプリを見ていた）ときは、仲間のせいではないので、数え直す
        if (!started && now - lastTick > QUIET_MS) for (const id of lastSeen.keys()) lastSeen.set(id, now);
        lastTick = now;
        for (const [id, c] of conns) if (c.open) c.send({ v: PROTOCOL_VERSION, t: "ping" });
        for (const [id, drop] of watch) if (now - (lastSeen.get(id) ?? now) > DEAD_MS && started) drop();
        if (started) return;
        for (const [id, off] of sendOff) if (now - (lastSeen.get(id) ?? now) > DEAD_MS) off();
        const silent = [...conns.keys()].filter(quiet).join();
        if (silent !== marked) { marked = silent; push(); }
    }, PING_MS);
    return {
        code, isHost: true,
        start()
        {
            if (started || !lobby.canStart()) return false;
            started = true;
            lobby.closeGaps(); push();      // 番号が変わった人がいるかもしれないので、始める知らせより先に、新しい番号を届ける
            const seed = crypto.getRandomValues(new Uint32Array(1))[0] as number;
            const msg = lobby.start(seed);
            for (const c of conns.values()) if (c.open) c.send(msg);
            ev.onStart(msg);
            return true;
        },
        pick(char) { if (started) return; lobby.pick("host", char); push(); },
        sendAct() {},
        publish(run, who, note)
        {
            for (const [id, c] of conns)
            {
                const i = lobby.indexOf(id);
                if (c.open) c.send({ v: PROTOCOL_VERSION, t: "state", run: viewFor(run, i), note: i === who ? note : undefined });
            }
        },
        close() { clearInterval(timer); peer.destroy(); },
    };
}

export function joinRoom(code: string, name: string, ev: RoomEvents): Room
{
    const peer = new Peer(peerOptions());
    let conn: DataConnection | null = null, started = false, lastSeen = Date.now(), paused = false, seated = false, quiet = false;      // seated＝部屋の席にいる、quiet＝始まる前に、ホストの返事がとだえている
    const pause = (text: string): void => { if (paused) return; paused = true; ev.onPause?.(text); };
    const timer = setInterval(() =>
    {
        if (conn?.open) conn.send({ v: PROTOCOL_VERSION, t: "ping" });
        if (started && Date.now() - lastSeen > DEAD_MS) pause("ホストとの通信がとだえた。ホストが保存しているので、ホストの「みんなでつづきから」で、再開できる。");
        // ページが急に閉じると、切れた知らせ（close）は来ない。ホストがほかのアプリを見ているだけなら戻ってくるので、部屋からは出さず、知らせるだけにする
        if (seated && !started && !quiet && Date.now() - lastSeen > DEAD_MS) { quiet = true; ev.onStatus("ホストとの通信が切れたかもしれない。もどらなければ、「やめる」を押して入り直してください"); }
    }, PING_MS);
    peer.on("error", e => ev.onStatus(e.type === "peer-unavailable" ? "その部屋は見つからない（コードを確かめてください）" : "通信エラー：" + e.type));
    peer.on("open", () =>
    {
        ev.onStatus("部屋に入っている…");
        const c = peer.connect(PREFIX + code.trim().toUpperCase(), { reliable: true });
        conn = c;
        c.on("open", () => c.send({ v: PROTOCOL_VERSION, t: "hello", name }));
        c.on("data", d =>
        {
            lastSeen = Date.now();
            const m: Msg | null = parseMsg(d);
            if (!m) return;
            if (quiet) { quiet = false; ev.onStatus("部屋に入った"); }      // 返事がもどった
            if (m.t === "ping") { c.send({ v: PROTOCOL_VERSION, t: "pong" }); return; }
            if (m.t === "pong") return;
            if (m.t === "lobby") { seated = true; ev.onStatus("部屋に入った"); ev.onLobby(m.players, m.you); }
            else if (m.t === "start") { started = true; ev.onStart(m); }
            else if (m.t === "state") ev.onState?.(m.run, m.note);
            else if (m.t === "pause") pause(m.text);
            else if (m.t === "full") ev.onStatus("その部屋は満員（4人まで）");
            else if (m.t === "version") ev.onStatus("版が合わない。ページを開き直してください");
        });
        c.on("close", () =>
        {
            seated = false;
            if (started) pause("ホストとの通信が切れた。ホストが保存しているので、ホストの「みんなでつづきから」で、再開できる。");
            else ev.onStatus("部屋から切れた");
        });
    });
    return {
        code: code.trim().toUpperCase(), isHost: false,
        start() { return false; },
        pick(char) { if (conn?.open && !started) conn.send({ v: PROTOCOL_VERSION, t: "hello", name, char }); },
        sendAct(a) { if (conn?.open) conn.send({ v: PROTOCOL_VERSION, t: "act", a }); },
        publish() {},
        close() { clearInterval(timer); peer.destroy(); },
    };
}
