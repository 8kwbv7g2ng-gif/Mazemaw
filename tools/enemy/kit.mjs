// 敵の組み立てに使う、体つきの型・よく使う組み合わせ・色。list.mjs・floor1.mjs と、敵99体の案の下絵（Tools/style-samples/foe-look/）が使う
export const KEYS = ["HIP", "CHEST", "NECK", "HEAD", "SR", "ER", "HR", "SL", "EL", "HL", "LR", "KR", "AR", "LL", "KL", "AL", "WA", "WB", "XA", "XB"];
/** 体つきの型。どれも立ち姿の関節の位置（向いている方が −z、手前の手足が R） */
export const FORMS = {
    // 小鬼：背が低く、頭が大きい
    gob: { HIP: [0, 0.50, -0.02], CHEST: [0, 0.79, 0], NECK: [0, 0.88, 0], HEAD: [0, 1.045, -0.155], SR: [0.215, 0.855, 0], ER: [0.365, 0.66, -0.05], HR: [0.40, 0.80, -0.215], SL: [-0.215, 0.85, -0.01], EL: [-0.365, 0.68, -0.12], HL: [-0.33, 0.735, -0.345], LR: [0.105, 0.47, 0], KR: [0.215, 0.29, -0.05], AR: [0.205, 0.085, 0.07], LL: [-0.105, 0.47, 0], KL: [-0.215, 0.29, -0.20], AL: [-0.205, 0.085, -0.08] },
    // 人：骸骨・鎧など
    man: { HIP: [0, 0.80, 0], CHEST: [0, 1.13, -0.03], NECK: [0, 1.30, -0.03], HEAD: [0, 1.455, -0.085], SR: [0.215, 1.235, 0], ER: [0.36, 0.99, 0.03], HR: [0.39, 0.86, -0.20], SL: [-0.215, 1.235, -0.02], EL: [-0.35, 1.0, -0.10], HL: [-0.32, 0.98, -0.34], LR: [0.105, 0.78, 0], KR: [0.185, 0.44, -0.05], AR: [0.205, 0.09, 0.08], LL: [-0.105, 0.78, 0], KL: [-0.185, 0.45, -0.20], AL: [-0.20, 0.09, -0.12] },
    // 大男：肩が広く、頭が前に出る
    brute: { HIP: [0, 0.66, 0.04], CHEST: [0, 1.06, -0.04], NECK: [0, 1.22, -0.10], HEAD: [0, 1.30, -0.30], SR: [0.42, 1.16, -0.02], ER: [0.68, 0.82, 0.0], HR: [0.64, 0.56, -0.26], SL: [-0.42, 1.16, -0.04], EL: [-0.66, 0.86, -0.14], HL: [-0.58, 0.66, -0.44], LR: [0.20, 0.62, 0.03], KR: [0.34, 0.36, -0.08], AR: [0.33, 0.10, 0.08], LL: [-0.20, 0.62, 0.03], KL: [-0.34, 0.36, -0.22], AL: [-0.33, 0.10, -0.10] },
    // 四つ足：腕が前足になる。腰がうしろ、胸が前
    beast: { HIP: [0, 0.50, 0.38], CHEST: [0, 0.54, -0.20], NECK: [0, 0.62, -0.38], HEAD: [0, 0.70, -0.58], SR: [0.15, 0.50, -0.22], ER: [0.19, 0.28, -0.12], HR: [0.19, 0.075, -0.24], SL: [-0.15, 0.50, -0.26], EL: [-0.19, 0.28, -0.22], HL: [-0.19, 0.075, -0.40], LR: [0.13, 0.46, 0.38], KR: [0.19, 0.29, 0.24], AR: [0.18, 0.075, 0.42], LL: [-0.13, 0.46, 0.38], KL: [-0.19, 0.29, 0.16], AL: [-0.18, 0.075, 0.30], WA: [0, 0.52, 0.55], WB: [0, 0.60, 0.95], XA: [0, 0.30, 1.15] },
};

export const GREEN = { uShade: "#0f1518", uMid: "#3b563a", uLight: "#94ab78", uSpot: "#5e5430", uMouth: "#6a2830", uEye: "#e9eb9a", aura: "#5f8a70" };
export const BONE = { uShade: "#12100f", uMid: "#4a4038", uLight: "#a08d72", uSpot: "#4a3423", uMouth: "#2a2024", uEye: "#8ff0d6", aura: "#6fae9c", uCloth: "#3d3a44", uCloth2: "#33443f", uMetal: "#5a616b" };
export const FLESH = { uShade: "#150b14", uMid: "#5a2c3a", uLight: "#b07a80", uSpot: "#3a2436", uMouth: "#e4526c", uEye: "#ffd9cf", aura: "#a84a66", uCloth: "#2e2430", uCloth2: "#4a1c28", uMetal: "#40384a" };
export const GOB_BODY = "trunk(p, vec3(0.0, 0.60, -0.03), vec3(0.185, 0.175, 0.170), vec3(0.200, 0.150, 0.150)); neck(p, 0.090);";
export const GOB_ARMS = "limb(p, SR, ER, HR, 0.066, 0.046, 0.036, ARMR, FORER); limb(p, SL, EL, HL, 0.062, 0.044, 0.034, ARML, FOREL);";
export const GOB_LEGS = "limb(p, LR, KR, AR, 0.092, 0.060, 0.036, THR, SHR); limb(p, LL, KL, AL, 0.092, 0.060, 0.036, THL, SHL); paw(p, AR, -0.30, 1.0, SHR); paw(p, AL, 0.30, 1.0, SHL);";
export const GOB_REACH = "claw(p, HL, vec3(0.10, 0.55, -0.80), vec3(1.0, 0.15, 0.10), 1.20, 0.55, 13.0, FOREL);";
export const SHINS = "wrap(p, KR, AR, 0.063, 0.046, 0.38, 0.86, 15.0, SHR); wrap(p, KL, AL, 0.063, 0.046, 0.38, 0.86, 15.0, SHL);";
export const STAND = "limb(p, LR, KR, AR, 0.17, 0.115, 0.070, THR, SHR); limb(p, LL, KL, AL, 0.17, 0.115, 0.070, THL, SHL);";
export const SKELETON = "cage(p, vec3(0.165, 0.150, 0.115), 0.019); boneLimb(p, SR, ER, HR, 0.028, ARMR, FORER); boneLimb(p, SL, EL, HL, 0.028, ARML, FOREL); boneLimb(p, LR, KR, AR, 0.034, THR, SHR); boneLimb(p, LL, KL, AL, 0.034, THL, SHL);";
export const BONE_FEET = "for (int i = 0; i < 2; i++) { vec3 a = i == 0 ? AR : AL; int k = i == 0 ? SHR : SHL; vec3 q = turn(p - a, i == 0 ? -0.25 : 0.25); for (int t = 0; t < 4; t++) { float x = (float(t) - 1.5) * 0.024; if (on(k)) put(smin(capsule(q, vec3(x * 0.6, -0.03, 0.02), vec3(x, -0.066, -0.12), 0.015, 0.012), capsule(q, vec3(x, -0.066, -0.12), vec3(x * 1.3, -0.074, -0.18), 0.013, 0.006), 0.006), 6.0, k); } }";
export const ARMOR = "plate(p, SR, ER, 0.068, 0.056, 19.0, ARMR); plate(p, ER, HR, 0.058, 0.044, 19.0, FORER); plate(p, SL, EL, 0.068, 0.056, 19.0, ARML); plate(p, EL, HL, 0.058, 0.044, 19.0, FOREL); cop(p, ER, 0.062, 19.0, FORER); cop(p, EL, 0.062, 19.0, FOREL); plate(p, LR, KR, 0.092, 0.066, 19.0, THR); plate(p, KR, AR, 0.068, 0.052, 19.0, SHR); plate(p, LL, KL, 0.092, 0.066, 19.0, THL); plate(p, KL, AL, 0.068, 0.052, 19.0, SHL); cop(p, KR, 0.074, 19.0, SHR); cop(p, KL, 0.074, 19.0, SHL); sabaton(p, AR, -0.25, 1.0, 19.0, SHR); sabaton(p, AL, 0.25, 1.0, 19.0, SHL);";

// ---- 2026-12-26 に作り直した敵のために足したもの ----
/** 石・骨・肉の色。はだ（材質13）の色でもある */
export const STONE = { uShade: "#121016", uMid: "#4b4549", uLight: "#a59c98", uSpot: "#5a4030", uMouth: "#8f2f38", uEye: "#ffd98a", uCloth: "#5a564f", uCloth2: "#45423f", uMetal: "#6a6a70" };
export const DEAD = { ...BONE, uMid: "#5b5245", uLight: "#b09a78", uCloth: "#46454f", uCloth2: "#2f443d", uMetal: "#5c5f5c", uMouth: "#3f8f7a" };
export const HEART = { ...FLESH };
/** お世話係の服 */
export const KEEPER = { ...STONE, uShade: "#14100f", uMid: "#6d5a48", uLight: "#c0a585", uSpot: "#5a4030", uCloth: "#5c5a56", uCloth2: "#4b3b33", uEye: "#ffc46a" };

/** 部品の番号の名前（parts.glsl の const と同じ順） */
export const SLOTS = ["BACK", "ARML", "FOREL", "ITEML", "THL", "SHL", "THR", "SHR", "TORSO", "HEADP", "ARMR", "ITEMR", "FORER", "EXTRA", "MORE", "MORE2", "MORE3", "MORE4", "MORE5"];
/** 二本足の部品の表。番号 → [名前, 親（null＝どれにも付いていない）, 軸, 先]。軸と先は、関節の名前か、敵の中の座標。先の無い部品には書かない */
export const MAN = { BACK: ["back", "torso", "CHEST"], ARML: ["armL", "torso", "SL", "EL"], FOREL: ["foreL", "armL", "EL", "HL"], ITEML: ["itemL", "foreL", "HL"], THL: ["thighL", "torso", "LL", "KL"], SHL: ["shinL", "thighL", "KL", "AL"], THR: ["thighR", "torso", "LR", "KR"], SHR: ["shinR", "thighR", "KR", "AR"], TORSO: ["torso", null, "HIP", "CHEST"], HEADP: ["head", "torso", "NECK", "HEAD"], ARMR: ["armR", "torso", "SR", "ER"], ITEMR: ["itemR", "foreR", "HR"], FORER: ["foreR", "armR", "ER", "HR"] };
/** お世話係の部品の表。衣のすそが床まであるので、くつは体に付けず、床に置く */
export const MAID = { ...MAN, TORSO: ["torso", null, [0, 0.10, 0], [0, 0.90, 0]], SHR: ["footR", null, "AR"], SHL: ["footL", null, "AL"] };

/** 1体分を、描ける形にする。at・turn・size・big は、書かなければ標準の値。
 * parts＝動かす部品の表（MAN と同じ形）。表に無い番号には、何も描かないこと（make-enemies.mjs が確かめる）。名前 floor の部品は、体が動いても床に残る */
export function foe(e)
{
    const f = FORMS[e.form ?? "gob"], j = { ...f, ...(e.j ?? {}) }, point = v => typeof v === "string" ? j[v] : v;
    const defs = e.parts ? SLOTS.map(s => { const d = e.parts[s]; return d ? { n: d[0], parent: d[1] ?? null, a: point(d[2] ?? [0, 0, 0]), b: d[3] ? point(d[3]) : null } : null; }) : null;
    return { turn: 0.6, size: 1, at: [0, 0, 0], big: 1, throat: 0.4, ...e, joints: KEYS.map(k => j[k] ?? [0, 0, 0]), defs };
}

/** お世話係（石のお面と灰色の衣の小さな人）の関節と体。mouth＝お面の口、point＝ずきんの先 */
export const KEEPER_J = { HIP: [0, 0.50, 0], CHEST: [0, 0.84, 0], NECK: [0, 0.98, 0], HEAD: [0, 1.13, -0.10], SR: [0.19, 0.93, 0], ER: [0.34, 0.74, -0.02], HR: [0.36, 0.72, -0.26], SL: [-0.19, 0.93, 0], EL: [-0.33, 0.74, -0.10], HL: [-0.30, 0.78, -0.34], AR: [0.12, 0.085, 0.02], AL: [-0.12, 0.085, -0.06] };
export const KEEPER_BODY = (mouth, point) => `smock(p, 1.0); sleeve(p, SR, ER, HR, 0.070, 0.105, 15.0, ARMR, FORER); sleeve(p, SL, EL, HL, 0.070, 0.105, 15.0, ARML, FOREL); boot(p, AR, -0.3, 0.95, 12.0, SHR); boot(p, AL, 0.3, 0.95, 12.0, SHL); vec3 h = headAt(p, HEAD, -0.10, 0.04, 1.10); hood(h, ${point.toFixed(2)}, 15.0); mask0(h, vec3(0.165, 0.205, 0.200), ${mouth}, 6.0, HEADP); gK = 1.0;`;
