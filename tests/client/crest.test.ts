import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_FLOOR, passiveOptions, PLAYABLE } from "../../src/core";
import { crestUrl, hasCrest } from "../../src/client/crest";

const file = (url: string): string => "src/client/art/crests/" + url.replace(/^.*\//, "").replace(/\?.*$/, "");

describe("パッシブの紋章", () =>
{
    const ids = PLAYABLE.flatMap(c => Array.from({ length: MAX_FLOOR }, (_, f) => passiveOptions(c.id, f + 1)).flat().map(d => d.id));
    it("使えるキャラのパッシブには、全部、自分の紋章がある", () => { expect(ids.length).toBe(PLAYABLE.length * MAX_FLOOR * 3); expect(ids.filter(id => !hasCrest(id))).toEqual([]); });
    it("鉄と金の、両方の絵のファイルがある", () => expect(ids.flatMap(id => [crestUrl(id, "iron"), crestUrl(id, "hot")]).filter(u => !existsSync(file(u)))).toEqual([]));
    it("紋章の無いパッシブには、共通の紋章を出す", () => { expect(crestUrl("no-such", "iron")).toContain("/common_iron.webp?v="); expect(existsSync(file(crestUrl("no-such", "hot")))).toBe(true); });
});
