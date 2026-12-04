import assert from "node:assert/strict";
import { test } from "node:test";
import { compareTokens, decide, failClosed, formatSummary, latchTime, tokensFromFiles, type DecideInput, type Note } from "./gate.ts";
const head = "a".repeat(40);
const note = (body: string, login = "cursor[bot]", createdAt = "2026-01-02T00:00:00Z", id = 2): Note => ({
  login, body, createdAt, id, userType: login === "cursor[bot]" ? "Bot" : "User", appId: login === "cursor[bot]" ? 1210556 : null,
});
test("a changed $value and a removed token are breaking", () => {
  const base = tokensFromFiles(new Map([["a.json", '{"primary":{"$value":"#111","$type":"color"},"radius":{"$value":"4","$type":"dimension","$description":"c"},"space-4":{"$value":"1rem","$type":"dimension"}}']]));
  const next = tokensFromFiles(new Map([["a.json", '{"primary":{"$value":"#222","$type":"color"},"radius":{"$value":"4","$type":"dimension","$description":"t"},"space-5":{"$value":"1.25rem","$type":"dimension"}}']]));
  const out = formatSummary(compareTokens(base, next));
  assert.match(out, /`primary` \| changed \| `#111` \| `#222`/);
  assert.match(out, /`space-4` \| removed \| `1rem`/);
  assert.doesNotMatch(out, /space-5|radius/);
});
test("duplicate leaf names fail", () => {
  assert.throws(() => tokensFromFiles(new Map([["a.json", '{"one":{"$value":"1","$type":"other"}}'], ["b.json", '{"nested":{"one":{"$value":"2","$type":"other"}}}']])), /duplicate token one/);
});
test("merge only on a trusted PASS for this head", () => {
  const pass = note(`PASS at ${head}`);
  const clean = (): DecideInput => ({
    draft: false, passAt: pass.createdAt, latchAt: null, paths: ["tokens/color.json"], labels: [], breaking: [],
    baseVersion: "0.1.0", headVersion: "0.2.0", notes: [pass], head,
  });
  assert.deepEqual(decide(clean()), { action: "merge", markReady: false });
  assert.deepEqual(decide({ ...clean(), notes: [note(`PASS+NOTES at ${head}`, "daggerbourne")] }), { action: "merge", markReady: false });
  assert.equal(decide({ ...clean(), notes: [{ ...pass, appId: 1 }] }).action, "cancel");
  assert.equal(decide({ ...clean(), notes: [note(`PASS at ${"b".repeat(40)}`)] }).action, "cancel");
  assert.equal(decide({ ...clean(), notes: [note("PASS at sha", "someone")] }).action, "cancel");
  const failed = decide({ ...clean(), notes: [pass, note(`FAIL at ${head}`, "daggerbourne", "2026-01-03T00:00:00Z", 3)] });
  assert.equal(failed.action === "cancel" && failed.blocks.at(-1)?.kind, "fail");
  assert.equal(decide({ ...clean(), notes: [pass, note(`FAIL at ${head}`, "someone", "2026-01-03T00:00:00Z", 4)] }).action, "merge");
  const blocked = [
    decide({ ...clean(), paths: [".github/workflows/ci.yml", "RULES.md", "docs/AGENTS.md"] }),
    decide({ ...clean(), labels: ["breaking"] }),
    decide({ ...clean(), breaking: compareTokens(new Map([["primary", "#111"]]), new Map()) }),
    decide({ ...clean(), baseVersion: "0.9.0", headVersion: "1.0.0" }),
  ];
  assert.deepEqual(blocked.map((item) => item.action), ["cancel", "cancel", "cancel", "cancel"]);
  assert.equal(blocked[0]?.action === "cancel" && blocked[0].blocks[0]?.kind, "protected");
  assert.equal(blocked[3]?.action === "cancel" && blocked[3].blocks.some((block) => block.kind === "major"), true);
});
test("a later comment does not un-draft", () => {
  const pass = note(`PASS at ${head}`);
  const thanks = note("thanks", "stranger", "2026-01-03T00:00:00Z", 3);
  const latchAt = latchTime({ event: "committed", committer: { date: "2026-01-05T00:00:00Z" } });
  const draft = { draft: true, paths: ["tokens/color.json"], labels: [], breaking: [], baseVersion: "0.1.0", headVersion: "0.2.0", head, notes: [pass, thanks], latchAt };
  assert.deepEqual(decide({ ...draft, passAt: null }), { action: "cancel", blocks: [{ kind: "draft" }] });
  assert.equal(decide({ ...draft, passAt: pass.createdAt }).action, "cancel");
  const again = note(`PASS at ${head}`, "cursor[bot]", "2026-01-06T00:00:00Z", 5);
  assert.deepEqual(decide({ ...draft, passAt: again.createdAt, latchAt: latchTime({ event: "converted_to_draft", created_at: "2026-01-03T00:00:00Z" }), notes: [again] }), { action: "merge", markReady: true });
});
test("a bad version disables auto-merge then fails", () => {
  const order: string[] = [];
  const pass = note(`PASS at ${head}`);
  const code = failClosed(() => {
    order.push("decide");
    decide({ draft: false, passAt: pass.createdAt, latchAt: null, paths: ["tokens/color.json"], labels: [], breaking: [], baseVersion: "0.1.0", headVersion: "v2.0.0", notes: [pass], head });
    return 0;
  }, () => { order.push("disable"); });
  assert.equal(code, 1);
  assert.deepEqual(order, ["decide", "disable"]);
});
