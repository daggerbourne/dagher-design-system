# dagher-design-system

Values come from TurnKeyIT-V3 `design/tokens.css`, approved Oct 24, 2026. `tokens/themes/dark.json` is the only theme file. Run `npm run build`, then `npm test`. Output is `dist/css/tokens.css`, `dist/ts/index.ts`, and `dist/ts/index.d.ts`. `prepare` builds `dist/` on git install. Open `preview/index.html` after a build. The toggle sets `data-theme`.

## Consuming

```
"@daggerbourne/dagher-design-system": "github:daggerbourne/dagher-design-system#v0.1.0"
import "@daggerbourne/dagher-design-system/css";
import { tokens } from "@daggerbourne/dagher-design-system";
```
