// どの画面で、どの曲を、どの大きさで流すか。鳴らすのは bgm.ts。
// ここは document や音の機能に頼らない（テストで確かめられるように）。
import type { PrefKey, Prefs } from "./settings";
import { RANGE_MAX } from "./settings";

export type Track = "title" | "battle" | "map" | "shop";

/** 遊び始める前と、終わったあとの画面。終わりの画面の次はタイトルなので、同じ曲でつなぐ */
const OUTSIDE: readonly string[] = ["title", "guide", "credits", "menu", "lobby", "chars", "end"];

/** いま見えている物に合わせる。仲間の戦いや店を観戦しているときも、見ている場所の曲にする */
export function trackOf(screen: string, seesBattle: boolean, seesShop: boolean): Track
{
    if (OUTSIDE.includes(screen)) return "title";
    return seesBattle ? "battle" : seesShop ? "shop" : "map";
}

/** 音楽の大きさ（0〜1）。「全体の音」と「音楽」のかけ算 */
export const volumeOf = (p: Prefs): number => (p.master / RANGE_MAX) * (p.bgm / RANGE_MAX);

const LEVEL_KEY = { title: "bgmTitle", map: "bgmMap", battle: "bgmBattle", shop: "bgmShop" } as const satisfies Record<Track, PrefKey>;

/** その曲だけの大きさ（0〜1）。volumeOf とは別にかける（曲が入れ替わる間は、2つの曲が違う大きさで重なるため） */
export const levelOf = (p: Prefs, track: Track): number => p[LEVEL_KEY[track]] / RANGE_MAX;

/** 曲の中の、いまの場所（秒）。終わりまで来たら頭へ戻る */
export const placeIn = (sec: number, len: number): number => ((sec % len) + len) % len;
