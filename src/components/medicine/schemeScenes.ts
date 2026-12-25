import { gutScheme } from "./schemeGut";
import { heartScheme } from "./schemeHeart";
import { kidneyScheme } from "./schemeKidney";
import { lungScheme } from "./schemeLung";
import { muscleScheme } from "./schemeMuscle";
import { nerveScheme } from "./schemeNerve";
import type { Bench } from "./schemeKit";

/** As cenas do Esquema já refeitas, pela chave do sistema. */
export const schemeScenes: Record<string, () => Bench> = { kidney: kidneyScheme, heart: heartScheme, muscle: muscleScheme, nerve: nerveScheme, lung: lungScheme, gut: gutScheme };
