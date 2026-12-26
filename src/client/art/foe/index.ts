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
};
