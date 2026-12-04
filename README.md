# Build the token package

Values come from TurnKeyIT-V3 `design/tokens.css`, approved Oct 24, 2026.

Run `npm run build`.
Run `npm test`.

The build writes `dist/css/tokens.css`, `dist/ts/index.ts`, and `dist/ts/index.d.ts`.

`dist` is generated. `tokens/themes/dark.json` is the only theme file.
After a build, open `preview/index.html`. The toggle sets `data-theme`.
