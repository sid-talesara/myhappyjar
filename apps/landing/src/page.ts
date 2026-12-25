import { highlights } from './highlights';
import { lamp } from './lamp';
import { cordAndBead, defineShapes, drawSketches } from './sketch';

defineShapes();
cordAndBead(document.querySelector('.cord')!);
lamp(matchMedia('(prefers-reduced-motion: reduce)').matches);
highlights();
drawSketches();
