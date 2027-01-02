import data from "../../data/characters.json";
import type { Goal } from "./unlock";
import { CARD_DEFS, Card, rarityWeight, roundHalfUp, weightedOrder } from "./cards";
import type { Rng } from "./rng";
import chestData from "../../data/cards.json";

/**
 * キャラと、役割ごとの専用カード（data/characters.json）。
 * 宝箱・ご褒美・商人に出るカードは、そのキャラの役割の専用カードが多め（exclusivePercent）で、残りは共通。
 */
export interface CharDef { id: string; name: string; role: string; start: boolean; trait: string; story: string; unlock?: string; goal?: Goal }
export const CHARACTERS: readonly CharDef[] = data.characters as unknown as CharDef[];
export const charDef = (id: string | undefined): CharDef | undefined => CHARACTERS.find(c => c.id === id);
export const EXCLUSIVE_PERCENT = data.exclusivePercent;
/** まとめて出す n 枚のうち、ふつうのカードの最大の枚数。1枚ずつ引く宝箱と商人には、効かない */
export const PLAIN_MAX = data.plainMax;

/** はじめから使えるキャラ。ほかの15体は、条件（data の unlock・goal）を満たすと解放する（unlock.ts） */
export const PLAYABLE: readonly CharDef[] = CHARACTERS.filter(c => c.start);
export const isPlayable = (id: string | undefined): id is string => PLAYABLE.some(c => c.id === id);
/** 画面で、いま選べるか。all＝テストプレイ（設定）を入れていて、解放していないキャラも選べる。done＝この端末で解放したキャラ */
export const canPick = (id: string | undefined, all: boolean, done: readonly string[] = []): id is string => all ? charDef(id) !== undefined : isPlayable(id) || (id !== undefined && done.includes(id));
/** 画面に出す役割の名前（Slayer・Guardian など）。画面では英語だけで出す（2026-12-22 ユーザーの決定。変更前は、日本語の ja を出していた） */
export const roleName = (role: string): string => (data.roles as Record<string, { name: string }>)[role]?.name ?? "";

/** 人の番号から決める割り当て（はじめから使えるキャラの次に、ほかのキャラ）。まだ選んでいない人と、キャラが入る前の古いセーブに使う */
export const defaultChar = (p: number): string => (CHARACTERS.filter(c => c.start).concat(CHARACTERS.filter(c => !c.start))[p % CHARACTERS.length] as CharDef).id;

/** そのキャラのために作ったカード（data/cards.json の by）。2枚ずつある。出るのは、いまは役割単位（同じ役割の4人に出る） */
export const ownCards = (id: string): Card[] => CARD_DEFS.filter(d => d.by === id).map(d => ({ a: d.a, g: d.g, n: 0, id: d.id }));

/** その役割の専用カードの id */
export const roleCardIds = (role: string): string[] => ((data.roles as Record<string, { cards: string[] }>)[role]?.cards ?? []);

/**
 * そのキャラ向けに、カードを n 枚選ぶ（重ならない）。専用カードは exclusivePercent の確率。
 * 専用が尽きたら共通から、共通が尽きたら専用から。scale は階の強さ。
 * ふつうのカードは PLAIN_MAX 枚まで。同じ名前で数字だけ違うカードが並ぶと、大きいほうを取るだけで、迷わないため
 */
export function cardsForChar(charId: string | undefined, n: number, scale: number, rng: Rng): Card[]
{
    const def = charDef(charId);
    const mine = def ? roleCardIds(def.role) : [];
    const ex = weightedOrder(CARD_DEFS.filter(d => mine.includes(d.id)).map(d => ({ a: roundHalfUp(d.a * scale), g: roundHalfUp(d.g * scale), n: 0, id: d.id } as Card)), rarityWeight, rng);   // 強いカードほど出にくい
    const noGuard = def !== undefined && !!(data.roles as Record<string, { noGuard?: boolean }>)[def.role]?.noGuard;   // 攻めは、守りだけのカードが出ない
    const common = rng.shuffle((chestData.chestPool as number[][]).filter(([, g]) => !noGuard || g === 0).map(([a, g]) => ({ a: roundHalfUp((a as number) * scale), g: roundHalfUp((g as number) * scale), n: 0 } as Card)));
    const out: Card[] = [];
    for (let k = 0; k < n; k++)
    {
        const full = out.filter(c => c.id === undefined).length >= PLAIN_MAX;
        const wantEx = def !== undefined && (rng.int(100) < EXCLUSIVE_PERCENT || full);     // くじは、いつも引く（枚数の決まりを変えても、乱数の進み方が変わらないように）
        const c = (wantEx ? ex.shift() ?? common.pop() : common.pop() ?? ex.shift());
        if (c) out.push(c);
    }
    return out;
}
