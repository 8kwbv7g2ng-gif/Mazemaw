import { charDef, defaultChar, PLAYABLE } from "./characters";
import { LobbyMsg, StartMsg, LobbyPlayer, PROTOCOL_VERSION } from "./protocol";

export const MAX_PLAYERS = 4;

/** 部屋の顔ぶれ。部屋を作った人（番号0）の側だけが持つ。通信の相手は id（通信の層が決める文字）で区別する */
export class Lobby
{
    private slots: ({ id: string; name: string; char: string } | null)[] = [];

    /** reserved：前の挑戦を続けるとき、席ごとの名前（番号0が部屋を作る人）。同じ名前の人が、同じ席に戻る */
    constructor(hostName: string, private readonly reserved: readonly string[] | null = null) { this.slots[0] = { id: "host", name: hostName, char: defaultChar(0) }; }

    /** 空いている最小の番号に入れる。満員なら null */
    join(id: string, name: string): number | null
    {
        const existing = this.slots.findIndex(s => s?.id === id);
        if (existing >= 0) { (this.slots[existing] as { name: string }).name = name; return existing; }
        if (this.reserved)
        {
            const seats = this.reserved.length;
            let i = this.reserved.findIndex((n, k) => k > 0 && n === name && !this.slots[k]);
            if (i < 0) i = this.reserved.findIndex((_, k) => k > 0 && !this.slots[k] && k < seats);
            if (i < 0) return null;
            this.slots[i] = { id, name, char: this.freeChar(i) }; return i;
        }
        for (let i = 0; i < MAX_PLAYERS; i++)
            if (!this.slots[i]) { this.slots[i] = { id, name, char: this.freeChar(i) }; return i; }
        return null;
    }

    private taken(char: string, id: string): boolean { return this.slots.some(s => s && s.id !== id && s.char === char); }

    /** 入ってきた人の、はじめのキャラ。番号から決まるキャラが先に選ばれていたら、空いているキャラにする（部屋は4人までで、選べるキャラは5人なので、必ず空きがある） */
    private freeChar(i: number): string { return [defaultChar(i), ...PLAYABLE.map(c => c.id)].find(c => !this.taken(c, "")) ?? defaultChar(i); }

    /**
     * キャラを選ぶ。同じキャラは2人で選べず、早い者勝ち（2026-12-24 ユーザーの決定）。ほかの人が選んでいるキャラや、無いキャラの id が届いたら、いまのままにする。
     * 解放しているかは、ここでは見ない：解放は端末ごとの話で、部屋を作った側には分からないので、選ぶ画面で止める（テストプレイを入れた人は、全員を選べる）
     */
    pick(id: string, char: string | undefined): void { const s = this.slots.find(x => x?.id === id), c = charDef(char); if (s && c && !this.taken(c.id, id)) s.char = c.id; }

    leave(id: string): void { const i = this.slots.findIndex(s => s?.id === id); if (i > 0) this.slots[i] = null; }

    count(): number { return this.slots.filter(Boolean).length; }

    /** 始める直前に呼ぶ：途中の人が抜けて空いた番号をつめる。迷宮は「0番から人数分」の席で作るので、番号がとぶと、最後の人の席が無くなる。前の挑戦の続きでは、席がセーブと対なのでつめない */
    closeGaps(): void { if (!this.reserved) this.slots = this.slots.filter(Boolean); }

    players(): LobbyPlayer[]
    {
        const out: LobbyPlayer[] = [];
        this.slots.forEach((s, i) => { if (s) out.push({ i, name: s.name, ...(this.reserved ? {} : { char: s.char }) }); });
        return out;
    }

    indexOf(id: string): number { return this.slots.findIndex(s => s?.id === id); }

    snapshot(forId: string): LobbyMsg { return { v: PROTOCOL_VERSION, t: "lobby", players: this.players(), you: this.indexOf(forId) }; }

    /** 始められるか。2人以上で、続きなら全員の席が埋まっていること */
    canStart(): boolean { return this.count() >= 2 && (!this.reserved || this.count() === this.reserved.length); }

    /** 始める。種は呼ぶ側が決める（core は乱数を持ち込まない） */
    start(seed: number): StartMsg { return { v: PROTOCOL_VERSION, t: "start", seed: seed >>> 0, players: this.count() }; }
}
