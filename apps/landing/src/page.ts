import { cordAndBead, defineShapes, drawSketches } from './sketch';
import { visit } from './visit';

defineShapes();
cordAndBead(document.querySelector('.cord')!);
visit(matchMedia('(prefers-reduced-motion: reduce)').matches);
drawSketches();
