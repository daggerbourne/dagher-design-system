import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { test } from "node:test";
import { compareTokens, decide, isMajorBump, tokensFromFiles, type DecideInput, type Note } from "./gate.ts";
const head = "a".repeat(40);
const gate = join(import.meta.dirname, "gate.ts");
const note = (body: string, login = "cursor[bot]", createdAt = "2026-01-02T00:00:00Z", id = 2): Note => ({ login, body, createdAt, id });
test("a changed $value and a removed token are breaking", () => {
  const dir = mkdtempSync(join(tmpdir(), "gate-"));
  const git = (...args: string[]) => execFileSync("git", ["-c", "user.email=gate@example.com", "-c", "user.name=gate", ...args], { cwd: dir, encoding: "utf8" });
  git("init", "-b", "main");
  mkdirSync(join(dir, "tokens"));
  const file = join(dir, "tokens", "color.json");
  const commit = (json: string) => {
    writeFileSync(file, json);
    git("add", ".");
    git("commit", "-m", "tokens");
    return git("rev-parse", "HEAD").trim();
  };
  const base = commit('{"color":{"primary":{"$value":"#111","$type":"color"},"radius":{"$value":"4","$type":"dimension","$description":"card"},"status":{"error":{"$value":"#f00","$type":"color"}}},"spacing":{"space-4":{"$value":"1rem","$type":"dimension"}}}');
  const next = commit('{"color":{"primary":{"$value":"#222","$type":"color"},"radius":{"$value":"4","$type":"dimension","$description":"tile"},"status":{"error":{"$value":"#f00","$type":"color"}}},"spacing":{"space-5":{"$value":"1.25rem","$type":"dimension"}}}');
  const env = { ...process.env, BASE_SHA: base, HEAD_SHA: next };
  delete env.PR_NUMBER;
  delete env.GITHUB_TOKEN;
  const out = execFileSync(process.execPath, ["--experimental-strip-types", gate, "breaking"], { cwd: dir, encoding: "utf8", env });
  assert.match(out, /`primary` \| changed \| `#111` \| `#222`/);
  assert.match(out, /`space-4` \| removed \| `1rem`/);
  assert.doesNotMatch(out, /space-5|radius|error/);
});
test("duplicate leaf names fail", () => {
  assert.throws(() => tokensFromFiles(new Map([
    ["a.json", '{"one":{"$value":"1","$type":"other"}}'],
    ["b.json", '{"nested":{"one":{"$value":"2","$type":"other"}}}'],
  ])), /duplicate token one/);
});
test("merge only on a trusted PASS for this head", () => {
  const pass = note(`PASS at ${head}`);
  const clean = (): DecideInput => ({
    draft: false, commentEvent: true, paths: ["tokens/color.json"], labels: [], breaking: [],
    baseVersion: "0.1.0", headVersion: "0.2.0", notes: [pass], head,
  });
  assert.deepEqual(decide(clean()), { action: "merge", markReady: false });
  assert.equal(isMajorBump(null, "0.1.0"), false);
  assert.deepEqual(decide({ ...clean(), notes: [note(`PASS+NOTES at ${head}`, "daggerbourne")] }), { action: "merge", markReady: false });
  assert.deepEqual(decide({ ...clean(), draft: true }), { action: "merge", markReady: true });
  assert.deepEqual(decide({ ...clean(), draft: true, commentEvent: false }), { action: "cancel", blocks: [{ kind: "draft" }] });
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
