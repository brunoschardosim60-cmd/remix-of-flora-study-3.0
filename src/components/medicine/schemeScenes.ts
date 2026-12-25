import { heartScheme } from "./schemeHeart";
import { kidneyScheme } from "./schemeKidney";
import type { Bench } from "./schemeKit";

/** As cenas do Esquema já refeitas, pela chave do sistema. */
export const schemeScenes: Record<string, () => Bench> = { kidney: kidneyScheme, heart: heartScheme };
