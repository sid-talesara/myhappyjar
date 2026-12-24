# myhappyjar.com

A static page. Vercel serves this folder as it is and puts every push to `main` live.

- `index.html` and `landing-page/styles.css` are edited by hand.
- `landing-page/page.js` is made from `src/`. Run `pnpm bundle` after changing `src/`, and commit the result. The script is not called `build` on purpose: Vercel would run it.
- The page is a taste of the app, run by `src/visit.ts`: lamp, note, folds, drop, waitlist. It keeps the rest a secret on purpose, so don't show the full jar, the opening on January 1 or the app's screens here. `data-part` on the section says where it is, and the styles show what belongs there. Every drag also works as a tap and from the keyboard.
- Below it are the highlights (`src/highlights.ts`). They may hint at January 1, no more. `images/chai.webp` is a CC0 photo from https://wordpress.org/photos/photo/2566aeb20b/.
- The jar and its movements are imported from the app (`apps/mobile/src/features`, `packages/ui/src/sketch`), so they need a checkout that has the app's new look. Until that is on `main`, use a second checkout: `APP_REPO=../../../app pnpm bundle`.
- Without WebGL or scripts, the first screen shows the headline and the waitlist.
- `og-image.html` is the source of `og-image.png`.
- What visitors write on the page must never be sent or stored; the page tells them so.
