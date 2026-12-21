// 画面（ブラウザ）側：部屋を作る・入る・顔ぶれを見る・始める。始めたら、全員が同じ種から同じ地図を作る。
import { genFloorMap, Rng, LobbyPlayer, StartMsg } from "../core";
import { createRoom, joinRoom, Room } from "./net";

const $ = (id: string) => document.getElementById(id)!;
let room: Room | null = null;

function nameValue(): string { return (($("name") as HTMLInputElement).value.trim() || "なまえ"); }
function setStatus(t: string): void { $("status").textContent = t; }

function showPlayers(players: LobbyPlayer[], you: number): void
{
    $("players").textContent = "いま：" + players.map(p => (p.i === you ? "★" : "") + p.name + "(P" + (p.i + 1) + ")").join("　");
}

function onStart(m: StartMsg): void
{
    // 同じ種・同じ人数なら、全員が同じ地図になる（core は乱数の状態が数値1つ）
    const map = genFloorMap(new Rng(m.seed), m.players);
    const out = $("out"); out.hidden = false;
    out.textContent = "始まった。種 " + m.seed + "／" + m.players + "人\n地図 " + map.w + "×" + map.h + "、ボスは (" + map.boss.join(",") + ") に隠れている";
    out.dataset.boss = map.boss.join(",");
    out.dataset.seed = String(m.seed);
}

function enter(r: Room): void
{
    room = r; $("menu").hidden = true; $("room").hidden = false; $("roomcode").textContent = r.code;
    ($("start") as HTMLButtonElement).hidden = !r.isHost;
}

const events = {
    onLobby: showPlayers,
    onStart,
    onStatus: setStatus,
};

$("create").addEventListener("click", () => { enter(createRoom(nameValue(), events)); });
$("join").addEventListener("click", () =>
{
    const code = ($("code") as HTMLInputElement).value.trim();
    if (code.length < 5) { setStatus("コードは5文字です"); return; }
    enter(joinRoom(code, nameValue(), events));
});
$("start").addEventListener("click", () => room?.start());
