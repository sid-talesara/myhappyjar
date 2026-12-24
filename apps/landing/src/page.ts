import { highlights } from './highlights';
import { cordAndBead, defineShapes, drawSketches } from './sketch';
import { visit } from './visit';

defineShapes();
cordAndBead(document.querySelector('.cord')!);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
visit(still);
highlights(still);
drawSketches();
