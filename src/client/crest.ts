// パッシブの紋章（階のはじめに選ぶ画面）。絵のファイルは src/client/art/crests/（tools/make-crest-art.mjs が作る。形は tools/crest-art/shapes.mjs）。
// 1つのパッシブに2枚：iron＝冷えた鉄（選んでいない）、hot＝火の色に焼けた金（選んでいる）。
// テスト（tests/client/crest.test.ts）から読めるように、画面の機能（Image など）は使わない。先読みは passiveview.ts
import index from "./art/crests/index.json";

/** 絵のある id → 中身のしるし。しるしを URL に付けて、描き直したときに古い絵が残らないようにする */
const INDEX = index as Record<string, string>;
/** まだ紋章の無いパッシブ（使えるようになっていないキャラの分）に出す、共通の紋章 */
const COMMON = "common";

export const hasCrest = (id: string): boolean => INDEX[id] !== undefined;
export const crestUrl = (id: string, look: "iron" | "hot"): string => { const k = hasCrest(id) ? id : COMMON; return "assets/crests/" + k + "_" + look + ".webp?v=" + INDEX[k]; };
