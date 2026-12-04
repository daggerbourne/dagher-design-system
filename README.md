# dagher-design-system
Shared design tokens, boards and components (dark and light) for all of Valentino's apps.

## Merging

Additive and fix pull requests auto-merge when the `ci` check is green and `cursor[bot]` or `daggerbourne` comments `PASS at <sha>` or `PASS+NOTES at <sha>` for the current head.

Breaking changes, rule files, and major versions need Valentino's explicit yes. The gate does not enable auto-merge when any of these hold:

- A token leaf `$value` changed, or a token leaf was removed. The leaf name is the token name. CI applies the `breaking` label. Adding a leaf is not breaking.
- The pull request touches `RULES*`, `AGENTS.md`, or `.github/**`.
- `package.json` `version` moves to a higher major version.

`FAIL at <sha>` for the current head cancels auto-merge. A new push cancels it until a later PASS names the new head. The gate marks a draft ready only while it handles that PASS, then enables squash auto-merge. Converting the pull request back to draft cancels auto-merge until a new PASS comment.

`main` has to allow auto-merge, allow squash as the only merge method, and require the `ci` check.
