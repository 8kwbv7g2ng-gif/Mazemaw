// どの役割でも使う、ふつうのカード（斬撃・防御・反撃）の絵。書き方は cards-attack.mjs と同じ。
export const color = { deep: "#15121c", role: "#6f6878", pale: "#f4e8d2" };
const RED = { deep: "#1c0f18", role: "#b04a48", pale: "#ffd9b8" }, BLUE = { deep: "#0e1526", role: "#4a7cb4", pale: "#dcecff" };
export const cards = {
    atk: { ...RED, o: [["greatsword(q)", -1.10, -0.72, 0, 0.52, 0, 0.45, 0.92]], back: "arcS(col, p, W(-1.0, -0.75), 60.0, 1.55, 0.40, 13.0);", front: "" },
    def: { ...BLUE, o: [["shield(q, 0.0, 0.0)", 0, -0.02, 0, -0.03, 0.32, 0, 1.08]], back: "", front: "twinkle(col, p, W(0.42, 0.55), 11.0);" },
    mix: { o: [["shield(q, 0.0, 0.0)", -0.30, 0.02, 0.3, 0.05, 0.35, 0, 1.0], ["greatsword(q)", -0.95, -0.95, -0.5, 0.72, 0, 0.45, 0.92]], back: "", front: "spark(col, p, W(0.10, 0.02), 10.0);" },
};
