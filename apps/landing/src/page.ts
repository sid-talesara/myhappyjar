import { defineShapes, drawSketches } from './sketch';
import { felt } from './felt';
import { circle } from './circle';
import { today } from './today';
import { year } from './year';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

defineShapes();
felt();
circle();
today(still);
year(still);
drawSketches();

/** Things that wait to be seen before they arrive. */
const arriving = new IntersectionObserver(
  (entries) =>
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      target.classList.add('seen');
      arriving.unobserve(target);
    }),
  { threshold: 0.35 },
);
document.querySelectorAll('[data-arrives]').forEach((element) => arriving.observe(element));
