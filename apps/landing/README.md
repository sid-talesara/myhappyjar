# myhappyjar.com

A static page. Vercel serves this folder as it is and puts every push to `main` live.

- `index.html` and `landing-page/styles.css` are edited by hand.
- `landing-page/page.js` is made from `src/`. Run `pnpm bundle` after changing `src/`, and commit the result. The script is not called `build` on purpose: Vercel would run it.
- The page hints at the app and doesn't let visitors use it: a lamp, a jar that won't open (`src/lamp.ts`), then a few things to wonder about (`src/highlights.ts`). Don't add writing, folding, dropping, the opening on January 1 or the app's screens.
- The jar and its movements are imported from the app (`apps/mobile/src/features`, `packages/ui/src/sketch`). `APP_REPO` can point at another checkout.
- Without WebGL or scripts, the first screen shows the headline and the waitlist.
- `og-image.html` is the source of `og-image.png`.
