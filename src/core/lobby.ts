import { LobbyMsg, StartMsg, LobbyPlayer, PROTOCOL_VERSION } from "./protocol";

export const MAX_PLAYERS = 4;

/** 部屋の顔ぶれ。部屋を作った人（番号0）の側だけが持つ。通信の相手は id（通信の層が決める文字）で区別する */
export class Lobby
{
    private slots: ({ id: string; name: string } | null)[] = [];

    constructor(hostName: string) { this.slots[0] = { id: "host", name: hostName }; }

    /** 空いている最小の番号に入れる。満員なら null */
    join(id: string, name: string): number | null
    {
        const existing = this.slots.findIndex(s => s?.id === id);
        if (existing >= 0) { (this.slots[existing] as { id: string; name: string }).name = name; return existing; }
        for (let i = 0; i < MAX_PLAYERS; i++)
            if (!this.slots[i]) { this.slots[i] = { id, name }; return i; }
        return null;
    }

    leave(id: string): void { const i = this.slots.findIndex(s => s?.id === id); if (i > 0) this.slots[i] = null; }

    count(): number { return this.slots.filter(Boolean).length; }

    players(): LobbyPlayer[]
    {
        const out: LobbyPlayer[] = [];
        this.slots.forEach((s, i) => { if (s) out.push({ i, name: s.name }); });
        return out;
    }

    indexOf(id: string): number { return this.slots.findIndex(s => s?.id === id); }

    snapshot(forId: string): LobbyMsg { return { v: PROTOCOL_VERSION as 1, t: "lobby", players: this.players(), you: this.indexOf(forId) }; }

    /** 始める。種は呼ぶ側が決める（core は乱数を持ち込まない） */
    start(seed: number): StartMsg { return { v: PROTOCOL_VERSION as 1, t: "start", seed: seed >>> 0, players: this.count() }; }
}
