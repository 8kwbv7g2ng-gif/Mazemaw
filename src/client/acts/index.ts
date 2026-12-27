// 人形（puppet.ts）で動く人の一覧
import type { Cast } from "../puppet";
import { BERTA } from "./berta";
import { DARIO } from "./dario";
import { CARLO } from "./carlo";
import { JACK } from "./jack";
import { KANNA } from "./kanna";
import { KIRI } from "./kiri";
import { KUROE } from "./kuroe";
import { LOTTA } from "./lotta";
import { MARIN } from "./marin";
import { NERO } from "./nero";
import { NOA } from "./noa";
import { NOEL } from "./noel";
import { REI } from "./rei";
import { TOBI } from "./tobi";
import { TOMOE } from "./tomoe";
import { VIO } from "./vio";
import { YOHAN } from "./yohan";
import { YUNO } from "./yuno";
import { ZAKURO } from "./zakuro";
import { ZANKU } from "./zanku";

export const CASTS: Record<string, Cast> = { kiri: KIRI, zakuro: ZAKURO, kanna: KANNA, zanku: ZANKU, noa: NOA, dario: DARIO, berta: BERTA, rei: REI, yohan: YOHAN, kuroe: KUROE, nero: NERO, jack: JACK, carlo: CARLO, tobi: TOBI, lotta: LOTTA, tomoe: TOMOE, yuno: YUNO, vio: VIO, marin: MARIN, noel: NOEL };
