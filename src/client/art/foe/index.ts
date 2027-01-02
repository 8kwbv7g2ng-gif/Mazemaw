// tools/make-enemies.mjs が作る一覧。手で直さない
import s6 from "./s6.json";
import s6Url from "./s6.webp";
import s7 from "./s7.json";
import s7Url from "./s7.webp";
import s1 from "./s1.json";
import s1Url from "./s1.webp";
import s8 from "./s8.json";
import s8Url from "./s8.webp";
import s2 from "./s2.json";
import s2Url from "./s2.webp";
import s4 from "./s4.json";
import s4Url from "./s4.webp";
import s3 from "./s3.json";
import s3Url from "./s3.webp";
import s5 from "./s5.json";
import s5Url from "./s5.webp";
import s9 from "./s9.json";
import s9Url from "./s9.webp";
import s10 from "./s10.json";
import s10Url from "./s10.webp";
import t1 from "./t1.json";
import t1Url from "./t1.webp";
import t2 from "./t2.json";
import t2Url from "./t2.webp";
import t3 from "./t3.json";
import t3Url from "./t3.webp";
import t4 from "./t4.json";
import t4Url from "./t4.webp";
import t5 from "./t5.json";
import t5Url from "./t5.webp";
import t6 from "./t6.json";
import t6Url from "./t6.webp";
import t7 from "./t7.json";
import t7Url from "./t7.webp";
import t8 from "./t8.json";
import t8Url from "./t8.webp";
import t9 from "./t9.json";
import t9Url from "./t9.webp";
import t10 from "./t10.json";
import t10Url from "./t10.webp";
import u2 from "./u2.json";
import u2Url from "./u2.webp";
import u1 from "./u1.json";
import u1Url from "./u1.webp";
import u3 from "./u3.json";
import u3Url from "./u3.webp";
import u4 from "./u4.json";
import u4Url from "./u4.webp";
import u5 from "./u5.json";
import u5Url from "./u5.webp";
import u6 from "./u6.json";
import u6Url from "./u6.webp";
import u7 from "./u7.json";
import u7Url from "./u7.webp";
import u8 from "./u8.json";
import u8Url from "./u8.webp";
import u9 from "./u9.json";
import u9Url from "./u9.webp";
import u10 from "./u10.json";
import u10Url from "./u10.webp";
import a1 from "./a1.json";
import a1Url from "./a1.webp";
import a1b from "./a1b.json";
import a1bUrl from "./a1b.webp";
import a2 from "./a2.json";
import a2Url from "./a2.webp";
import a3 from "./a3.json";
import a3Url from "./a3.webp";
import a4 from "./a4.json";
import a4Url from "./a4.webp";
import a5 from "./a5.json";
import a5Url from "./a5.webp";
import a6 from "./a6.json";
import a6Url from "./a6.webp";
import a7 from "./a7.json";
import a7Url from "./a7.webp";
import a8 from "./a8.json";
import a8Url from "./a8.webp";
import a9 from "./a9.json";
import a9Url from "./a9.webp";
import a10 from "./a10.json";
import a10Url from "./a10.webp";
import a11 from "./a11.json";
import a11Url from "./a11.webp";
import a12 from "./a12.json";
import a12Url from "./a12.webp";
import a13 from "./a13.json";
import a13Url from "./a13.webp";
import a14 from "./a14.json";
import a14Url from "./a14.webp";
import a15 from "./a15.json";
import a15Url from "./a15.webp";
import a16 from "./a16.json";
import a16Url from "./a16.webp";
import a17 from "./a17.json";
import a17Url from "./a17.webp";
import a18 from "./a18.json";
import a18Url from "./a18.webp";
import a19 from "./a19.json";
import a19Url from "./a19.webp";
import a20 from "./a20.json";
import a20Url from "./a20.webp";
import a21 from "./a21.json";
import a21Url from "./a21.webp";
import a22 from "./a22.json";
import a22Url from "./a22.webp";
import a23 from "./a23.json";
import a23Url from "./a23.webp";
import a24 from "./a24.json";
import a24Url from "./a24.webp";
import a25 from "./a25.json";
import a25Url from "./a25.webp";
import a26 from "./a26.json";
import a26Url from "./a26.webp";
import a27 from "./a27.json";
import a27Url from "./a27.webp";
import a28 from "./a28.json";
import a28Url from "./a28.webp";
import a29 from "./a29.json";
import a29Url from "./a29.webp";
import a30 from "./a30.json";
import a30Url from "./a30.webp";
import z11 from "./z11.json";
import z11Url from "./z11.webp";
import z12 from "./z12.json";
import z12Url from "./z12.webp";
import z12h from "./z12h.json";
import z12hUrl from "./z12h.webp";
import z13 from "./z13.json";
import z13Url from "./z13.webp";
import b1 from "./b1.json";
import b1Url from "./b1.webp";
import b2 from "./b2.json";
import b2Url from "./b2.webp";
import b2h from "./b2h.json";
import b2hUrl from "./b2h.webp";
import b3 from "./b3.json";
import b3Url from "./b3.webp";
import b4 from "./b4.json";
import b4Url from "./b4.webp";
import b5 from "./b5.json";
import b5Url from "./b5.webp";
import b6 from "./b6.json";
import b6Url from "./b6.webp";
import b7 from "./b7.json";
import b7Url from "./b7.webp";
import b7m from "./b7m.json";
import b7mUrl from "./b7m.webp";
import b8 from "./b8.json";
import b8Url from "./b8.webp";
import b9 from "./b9.json";
import b9Url from "./b9.webp";
import b10 from "./b10.json";
import b10Url from "./b10.webp";
import b11 from "./b11.json";
import b11Url from "./b11.webp";
import b12 from "./b12.json";
import b12Url from "./b12.webp";
import b13 from "./b13.json";
import b13Url from "./b13.webp";
import b13m from "./b13m.json";
import b13mUrl from "./b13m.webp";
import b14 from "./b14.json";
import b14Url from "./b14.webp";
import b14b from "./b14b.json";
import b14bUrl from "./b14b.webp";
import b15 from "./b15.json";
import b15Url from "./b15.webp";
import b16 from "./b16.json";
import b16Url from "./b16.webp";
import b17 from "./b17.json";
import b17Url from "./b17.webp";
import b18 from "./b18.json";
import b18Url from "./b18.webp";
import b19 from "./b19.json";
import b19Url from "./b19.webp";
import b20 from "./b20.json";
import b20Url from "./b20.webp";
import b21 from "./b21.json";
import b21Url from "./b21.webp";
import b22 from "./b22.json";
import b22Url from "./b22.webp";
import b22m from "./b22m.json";
import b22mUrl from "./b22m.webp";
import b23 from "./b23.json";
import b23Url from "./b23.webp";
import b24 from "./b24.json";
import b24Url from "./b24.webp";
import b25 from "./b25.json";
import b25Url from "./b25.webp";
import b26 from "./b26.json";
import b26Url from "./b26.webp";
import b27 from "./b27.json";
import b27Url from "./b27.webp";
import b28 from "./b28.json";
import b28Url from "./b28.webp";
import b29 from "./b29.json";
import b29Url from "./b29.webp";
import b30 from "./b30.json";
import b30Url from "./b30.webp";
import z21 from "./z21.json";
import z21Url from "./z21.webp";
import z22 from "./z22.json";
import z22Url from "./z22.webp";
import z22a from "./z22a.json";
import z22aUrl from "./z22a.webp";
import z22b from "./z22b.json";
import z22bUrl from "./z22b.webp";
import z22m from "./z22m.json";
import z22mUrl from "./z22m.webp";
import z23 from "./z23.json";
import z23Url from "./z23.webp";

export const FOE_ART = {
    s6: { ...s6, url: s6Url },
    s7: { ...s7, url: s7Url },
    s1: { ...s1, url: s1Url },
    s8: { ...s8, url: s8Url },
    s2: { ...s2, url: s2Url },
    s4: { ...s4, url: s4Url },
    s3: { ...s3, url: s3Url },
    s5: { ...s5, url: s5Url },
    s9: { ...s9, url: s9Url },
    s10: { ...s10, url: s10Url },
    t1: { ...t1, url: t1Url },
    t2: { ...t2, url: t2Url },
    t3: { ...t3, url: t3Url },
    t4: { ...t4, url: t4Url },
    t5: { ...t5, url: t5Url },
    t6: { ...t6, url: t6Url },
    t7: { ...t7, url: t7Url },
    t8: { ...t8, url: t8Url },
    t9: { ...t9, url: t9Url },
    t10: { ...t10, url: t10Url },
    u2: { ...u2, url: u2Url },
    u1: { ...u1, url: u1Url },
    u3: { ...u3, url: u3Url },
    u4: { ...u4, url: u4Url },
    u5: { ...u5, url: u5Url },
    u6: { ...u6, url: u6Url },
    u7: { ...u7, url: u7Url },
    u8: { ...u8, url: u8Url },
    u9: { ...u9, url: u9Url },
    u10: { ...u10, url: u10Url },
    a1: { ...a1, url: a1Url },
    a1b: { ...a1b, url: a1bUrl },
    a2: { ...a2, url: a2Url },
    a3: { ...a3, url: a3Url },
    a4: { ...a4, url: a4Url },
    a5: { ...a5, url: a5Url },
    a6: { ...a6, url: a6Url },
    a7: { ...a7, url: a7Url },
    a8: { ...a8, url: a8Url },
    a9: { ...a9, url: a9Url },
    a10: { ...a10, url: a10Url },
    a11: { ...a11, url: a11Url },
    a12: { ...a12, url: a12Url },
    a13: { ...a13, url: a13Url },
    a14: { ...a14, url: a14Url },
    a15: { ...a15, url: a15Url },
    a16: { ...a16, url: a16Url },
    a17: { ...a17, url: a17Url },
    a18: { ...a18, url: a18Url },
    a19: { ...a19, url: a19Url },
    a20: { ...a20, url: a20Url },
    a21: { ...a21, url: a21Url },
    a22: { ...a22, url: a22Url },
    a23: { ...a23, url: a23Url },
    a24: { ...a24, url: a24Url },
    a25: { ...a25, url: a25Url },
    a26: { ...a26, url: a26Url },
    a27: { ...a27, url: a27Url },
    a28: { ...a28, url: a28Url },
    a29: { ...a29, url: a29Url },
    a30: { ...a30, url: a30Url },
    z11: { ...z11, url: z11Url },
    z12: { ...z12, url: z12Url },
    z12h: { ...z12h, url: z12hUrl },
    z13: { ...z13, url: z13Url },
    b1: { ...b1, url: b1Url },
    b2: { ...b2, url: b2Url },
    b2h: { ...b2h, url: b2hUrl },
    b3: { ...b3, url: b3Url },
    b4: { ...b4, url: b4Url },
    b5: { ...b5, url: b5Url },
    b6: { ...b6, url: b6Url },
    b7: { ...b7, url: b7Url },
    b7m: { ...b7m, url: b7mUrl },
    b8: { ...b8, url: b8Url },
    b9: { ...b9, url: b9Url },
    b10: { ...b10, url: b10Url },
    b11: { ...b11, url: b11Url },
    b12: { ...b12, url: b12Url },
    b13: { ...b13, url: b13Url },
    b13m: { ...b13m, url: b13mUrl },
    b14: { ...b14, url: b14Url },
    b14b: { ...b14b, url: b14bUrl },
    b15: { ...b15, url: b15Url },
    b16: { ...b16, url: b16Url },
    b17: { ...b17, url: b17Url },
    b18: { ...b18, url: b18Url },
    b19: { ...b19, url: b19Url },
    b20: { ...b20, url: b20Url },
    b21: { ...b21, url: b21Url },
    b22: { ...b22, url: b22Url },
    b22m: { ...b22m, url: b22mUrl },
    b23: { ...b23, url: b23Url },
    b24: { ...b24, url: b24Url },
    b25: { ...b25, url: b25Url },
    b26: { ...b26, url: b26Url },
    b27: { ...b27, url: b27Url },
    b28: { ...b28, url: b28Url },
    b29: { ...b29, url: b29Url },
    b30: { ...b30, url: b30Url },
    z21: { ...z21, url: z21Url },
    z22: { ...z22, url: z22Url },
    z22a: { ...z22a, url: z22aUrl },
    z22b: { ...z22b, url: z22bUrl },
    z22m: { ...z22m, url: z22mUrl },
    z23: { ...z23, url: z23Url },
};
