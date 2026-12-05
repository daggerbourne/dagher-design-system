# Contrast

Regenerate with `node --experimental-strip-types scripts/contrast.ts`.

`bg-deep` #f1f5f9 and `text-primary` #0f172a are from the TurnKeyIT style guide (Background on light, and the wordmark on light). The guide also says the light background may be white. This uses the hex. Every other light value is proposed.

## Light values
| Token | Light | From | Why |
| --- | --- | --- | --- |
| color-scheme | light | proposed | the CSS keyword light, the counterpart of dark |
| bg-deep | #f1f5f9 | turnkeyit | Background on light in the TurnKeyIT style guide |
| bg-surface | #f8fafc | proposed | slate-50, one step lighter than the page |
| bg-elevated | #ffffff | proposed | white, the lifted input surface |
| bg-card | #ffffff | proposed | white, the lifted card. Nothing is lighter than white, so it matches elevated |
| bg-disabled | #e2e8f0 | proposed | slate-200, the inverse step of slate-800 |
| text-primary | #0f172a | turnkeyit | the wordmark on light in the TurnKeyIT style guide |
| text-secondary | #334155 | proposed | slate-700, the inverse step of slate-300 |
| text-muted | #475569 | proposed | slate-600, the inverse step of slate-400 |
| link | #0e7490 | proposed | cyan-700, because #22d3ee is 1.65:1 on #f1f5f9. The logo teal #0f766e is a different hue |
| accent-cyan | #0e7490 | proposed | cyan-700, because #00c4d1 is about 2:1 on the light page and this token is used on borders |
| accent-blue | #3b8fd9 | proposed | kept #3b8fd9. Decorative, and it clears 3:1 on the page |
| accent-gradient | linear-gradient(135deg, #22d3ee, #38bdf8) | proposed | kept. #080c10 on both stops still clears 4.5 |
| primary | #22d3ee | proposed | kept #22d3ee. The label pair still clears 4.5. The edge against the page is under 3:1 and is reported |
| primary-hover | #67e8f9 | proposed | kept #67e8f9 for the same reason |
| on-primary | #080c10 | proposed | kept #080c10, the label on that fill |
| error | #b91c1c | proposed | red-700 for text on a light fill |
| error-bg | #fef2f2 | proposed | red-50 |
| error-border | #dc2626 | proposed | red-600 |
| success | #047857 | proposed | emerald-700 |
| success-bg | #ecfdf5 | proposed | emerald-50 |
| success-border | #059669 | proposed | emerald-600 |
| warning | #92400e | proposed | amber-800, because amber-300 fails on a light fill |
| warning-bg | #fffbeb | proposed | amber-50 |
| warning-border | #d97706 | proposed | amber-600, the inverse step of amber-400 |
| env-banner-dev-bg | #fbbf24 | proposed | kept. #080c10 on #fbbf24 is 11.75:1 |
| env-banner-beta-bg | #34d399 | proposed | kept. #080c10 on #34d399 is 10.21:1 |
| dev-banner-text | #080c10 | proposed | kept #080c10 |
| border | rgba(15,23,42,0.08) | proposed | 8% of #0f172a, the same recipe as 8% white. Decorative only |
| border-strong | #64748b | proposed | kept #64748b. It clears 3:1 on the light page |
| border-hover | #0e7490 | proposed | cyan-700, because #22d3ee is under 3:1 on the light page |
| focus-ring | #0e7490 | proposed | cyan-700, because #67e8f9 is under 3:1 on the light page |
| focus | 0 0 0 2px var(--bg-deep), 0 0 0 4px var(--focus-ring) | proposed | the same declaration, because it references --bg-deep and --focus-ring |
| scrim | linear-gradient(to top, rgba(241,245,249,0.88) 0%, rgba(241,245,249,0.72) 60%, rgba(241,245,249,0) 100%) | proposed | the dark scrim recipe recolored to rgb(241, 245, 249) |
| scrim-solid | rgba(241,245,249,0.72) | proposed | 72% of that light color |
## Text on surfaces. Threshold 4.5. The first number is dark. The second is light.
| Token | deep | surface | elevated | card | disabled |
| --- | --- | --- | --- | --- | --- |
| text-primary | 17.91, 16.30 | 16.90, 17.06 | 15.47, 17.85 | 14.41, 17.85 | 13.35, 14.48 |
| text-secondary | 13.21, 9.45 | 12.47, 9.90 | 11.41, 10.35 | 10.63, 10.35 | 9.85, 8.40 |
| text-muted | 7.65, 6.92 | 7.22, 7.24 | 6.61, 7.58 | 6.16, 7.58 | 5.71, 6.15 |
| link | 10.86, 4.89 | 10.24, 5.12 | 9.38, 5.36 | 8.73, 5.36 | 8.09, 4.35 |
| error | 10.34, 5.91 | 9.75, 6.18 | 8.93, 6.47 | 8.32, 6.47 | 7.71, 5.25 |
| success | 12.87, 5.01 | 12.14, 5.24 | 11.12, 5.48 | 10.36, 5.48 | 9.60, 4.45 |
| warning | 13.61, 6.47 | 12.84, 6.78 | 11.75, 7.09 | 10.95, 7.09 | 10.15, 5.75 |
## Text on fills. Threshold 4.5.
| Pair | Ratio |
| --- | --- |
| dark text-primary on scrim over #ffffff | 7.41 |
| dark text-secondary on scrim over #ffffff | 5.47 |
| light text-primary on scrim over #000000 | 8.21 |
| light text-secondary on scrim over #000000 | 4.76 |
| on-primary on primary | 10.86, 10.86 |
| on-primary on primary-hover | 13.53, 13.53 |
| on-primary on #22d3ee | 10.86, 10.86 |
| on-primary on #38bdf8 | 9.16, 9.16 |
| error on error-bg | 8.01, 5.91 |
| success on success-bg | 9.54, 5.21 |
| warning on warning-bg | 9.94, 6.84 |
| dev-banner-text on env-banner-dev-bg | 11.75, 11.75 |
| dev-banner-text on env-banner-beta-bg | 10.21, 10.21 |
## Non-text on surfaces. Threshold 3. border is decorative. The first number is dark. The second is light.
| Token | deep | surface | elevated | card |
| --- | --- | --- | --- | --- |
| border-strong | 4.12, 4.34 | 3.89, 4.55 | 3.56, 4.76 | 3.32, 4.76 |
| border-hover | 10.86, 4.89 | 10.24, 5.12 | 9.38, 5.36 | 8.73, 5.36 |
| focus-ring | 13.53, 4.89 | 12.77, 5.12 | 11.69, 5.36 | 10.89, 5.36 |
| accent-cyan | 9.17, 4.89 | 8.65, 5.12 | 7.92, 5.36 | 7.38, 5.36 |
| accent-blue | 5.71, 3.13 | 5.39, 3.28 | 4.94, 3.43 | 4.60, 3.43 |
| primary | 10.86, 1.65 | 10.24, 1.73 | 9.38, 1.81 | 8.73, 1.81 |
| primary-hover | 13.53, 1.32 | 12.77, 1.39 | 11.69, 1.45 | 10.89, 1.45 |
| error-border | 7.09, 4.41 | 6.69, 4.62 | 6.13, 4.83 | 5.71, 4.83 |
| success-border | 10.21, 3.44 | 9.63, 3.60 | 8.82, 3.77 | 8.21, 3.77 |
| warning-border | 11.75, 2.91 | 11.09, 3.04 | 10.15, 3.19 | 9.46, 3.19 |
| env-banner-dev-bg | 11.75, 1.52 | 11.09, 1.60 | 10.15, 1.67 | 9.46, 1.67 |
| env-banner-beta-bg | 10.21, 1.75 | 9.63, 1.84 | 8.82, 1.92 | 8.21, 1.92 |
| border, decorative | 1.19, 1.18 | 1.23, 1.18 | 1.26, 1.18 | 1.27, 1.18 |
## Under the bar
| Theme | Pair | Ratio | Bar |
| --- | --- | --- | --- |
| light | link on bg-disabled | 4.35 | 4.5 |
| light | success on bg-disabled | 4.45 | 4.5 |
| light | primary on bg-deep | 1.65 | 3 |
| light | primary on bg-surface | 1.73 | 3 |
| light | primary on bg-elevated | 1.81 | 3 |
| light | primary on bg-card | 1.81 | 3 |
| light | primary-hover on bg-deep | 1.32 | 3 |
| light | primary-hover on bg-surface | 1.39 | 3 |
| light | primary-hover on bg-elevated | 1.45 | 3 |
| light | primary-hover on bg-card | 1.45 | 3 |
| light | warning-border on bg-deep | 2.91 | 3 |
| light | env-banner-dev-bg on bg-deep | 1.52 | 3 |
| light | env-banner-dev-bg on bg-surface | 1.60 | 3 |
| light | env-banner-dev-bg on bg-elevated | 1.67 | 3 |
| light | env-banner-dev-bg on bg-card | 1.67 | 3 |
| light | env-banner-beta-bg on bg-deep | 1.75 | 3 |
| light | env-banner-beta-bg on bg-surface | 1.84 | 3 |
| light | env-banner-beta-bg on bg-elevated | 1.92 | 3 |
| light | env-banner-beta-bg on bg-card | 1.92 | 3 |
| dark | border on bg-deep, decorative | 1.19 | 3 |
| light | border on bg-deep, decorative | 1.18 | 3 |
| dark | border on bg-surface, decorative | 1.23 | 3 |
| light | border on bg-surface, decorative | 1.18 | 3 |
| dark | border on bg-elevated, decorative | 1.26 | 3 |
| light | border on bg-elevated, decorative | 1.18 | 3 |
| dark | border on bg-card, decorative | 1.27 | 3 |
| light | border on bg-card, decorative | 1.18 | 3 |
