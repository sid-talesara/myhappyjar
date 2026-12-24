# myhappyjar.com

A static page. Vercel serves this folder as it is and puts every push to `main` live.

- `index.html` and `landing-page/styles.css` are edited by hand.
- `landing-page/page.js` is made from `src/`. Run `pnpm bundle` after changing `src/`, and commit the result. The script is not called `build` on purpose: Vercel would run it.
- The jar, the fold and the pen are imported from the app (`apps/mobile/src/features/jar/scene`, `packages/ui/src/sketch`), so they need a checkout that has the app's new look. Until that is on `main`, use a second checkout: `APP_REPO=../../../app pnpm bundle`.
- The pictures of the jar in `images/` stand in until the live jar is ready, and where WebGL is missing. They show the year in `src/jar.ts`.
- `og-image.html` is the source of `og-image.png`.
- What visitors write on the page must never be sent or stored; the page tells them so.
