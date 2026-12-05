# dagher-design-system
Shared design tokens, boards and components (dark and light) for all of Valentino's apps.

Values come from TurnKeyIT-V3 `design/tokens.css`, approved Oct 24, 2026. Dark stays on `:root`. `[data-theme="light"]` applies the light values. `[data-theme="auto"]` applies them only inside `@media (prefers-color-scheme: light)`. `[data-theme="dark"]` and a missing attribute stay dark. This matches the TurnKeyIT logo embed. See `docs/contrast.md`. Run `npm run build`, then `npm test`. Output is `dist/css/tokens.css`, `dist/ts/index.ts`, and `dist/ts/index.d.ts`. `prepare` builds `dist/` on git install. Open `preview/index.html` after a build. The toggle sets `data-theme`.

## Consuming

```
"@daggerbourne/dagher-design-system": "github:daggerbourne/dagher-design-system#v0.2.0"
import "@daggerbourne/dagher-design-system/css";
import { tokens } from "@daggerbourne/dagher-design-system";
```

## Merging

Additive and fix pull requests auto-merge when the `ci` check is green and `cursor[bot]` or `daggerbourne` comments `PASS at <sha>` or `PASS+NOTES at <sha>` for the current head.

Breaking changes, rule files, and major versions need Valentino's explicit yes. The gate does not enable auto-merge when any of these hold:

- A token leaf `$value` changed, or a token leaf was removed. The leaf name is the token name. CI applies the `breaking` label. Adding a leaf is not breaking.
- The pull request touches `RULES*`, `AGENTS.md`, or `.github/**`.
- `package.json` `version` moves to a higher major version.

`FAIL at <sha>` for the current head cancels auto-merge. A new push cancels it until a later PASS names the new head. The gate marks a draft ready only for that PASS when it is newer than the latest push or draft conversion. A later comment leaves the draft in draft.

`main` has to allow auto-merge, allow squash as the only merge method, and require the `ci` check.
