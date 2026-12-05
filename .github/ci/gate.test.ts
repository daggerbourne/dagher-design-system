import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { compareTokens, formatSummary, tokensFromFiles } from "./gate.ts";
const gate = join(import.meta.dirname, "gate.ts");
test("a changed $value and a removed token are breaking", () => {
  const out = formatSummary(compareTokens(tokensFromFiles(new Map([["a.json", '{"primary":{"$value":"#111","$type":"color"},"space-4":{"$value":"1rem","$type":"dimension"},"radius":{"$value":"4","$type":"dimension","$description":"c"}}']])), tokensFromFiles(new Map([["a.json", '{"primary":{"$value":"#222","$type":"color"},"space-5":{"$value":"1.25rem","$type":"dimension"},"radius":{"$value":"4","$type":"dimension","$description":"t"}}']]))));
  assert.match(out, /`primary` \| changed \| `#111` \| `#222`/);
  assert.match(out, /`space-4` \| removed \| `1rem`/);
});
const git = (dir: string, args: string[], date?: string) => execFileSync("git", ["-c", "user.email=g@e.com", "-c", "user.name=g", ...args], { cwd: dir, encoding: "utf8", env: date ? { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : process.env });
function automerge(spec: { headVersion: string; headDate: string; passAt: string; pushDate?: string; oldPass?: boolean; forceAt?: string; draft?: boolean; draftAt?: string; baseJson?: string }) {
  const dir = mkdtempSync(join(tmpdir(), "am-"));
  const bin = join(dir, "bin");
  mkdirSync(bin);
  writeFileSync(join(bin, "gh"), "#!/usr/bin/env node\nconst fs=require('fs');const a=process.argv.slice(2).join(' ');const fx=JSON.parse(fs.readFileSync(process.env.GH_FX,'utf8'));if(a.includes('graphql')){const k=a.includes('enablePull')?'enable':a.includes('markPull')?'ready':'disable';fs.appendFileSync(process.env.GH_LOG,k+'\\n');process.stdout.write('{}\\n');process.exit(0)}const body=a.includes('/timeline')?fx.timeline:a.includes('/comments')?fx.comments:fx.pull;process.stdout.write(JSON.stringify(a.includes('--slurp')?[body]:body));\n", { mode: 0o755 });
  git(dir, ["init", "-b", "main"]);
  writeFileSync(join(dir, "README.md"), "x\n");
  if (spec.baseJson) writeFileSync(join(dir, "package.json"), spec.baseJson);
  git(dir, ["add", "."]);
  git(dir, ["commit", "-m", "base"], "2026-01-01T00:00:00Z");
  const base = git(dir, ["rev-parse", "HEAD"]).trim();
  writeFileSync(join(dir, "package.json"), `{"version":"${spec.headVersion}"}`);
  git(dir, ["add", "."]);
  git(dir, ["commit", "-m", "head"], spec.headDate);
  const first = git(dir, ["rev-parse", "HEAD"]).trim();
  if (spec.pushDate) { writeFileSync(join(dir, "README.md"), "y\n"); git(dir, ["add", "."]); git(dir, ["commit", "-m", "push"], spec.pushDate); }
  const head = git(dir, ["rev-parse", "HEAD"]).trim();
  execFileSync("git", ["init", "--bare", `${dir}-o`]);
  git(dir, ["remote", "add", "origin", `${dir}-o`]);
  git(dir, ["push", "origin", `${head}:refs/pull/1/head`]);
  const passSha = spec.oldPass ? first : head;
  const comment = { id: 1, body: `PASS at ${passSha}`, created_at: spec.passAt, user: { login: "cursor[bot]", type: "Bot" }, performed_via_github_app: { id: 1210556, slug: "cursor" } };
  const person = { name: "g", email: "g@e.com", date: spec.pushDate ?? spec.headDate };
  const timeline = [{ sha: head, event: "committed", message: "m", author: person, committer: person }, ...(spec.forceAt ? [{ id: 9, event: "head_ref_force_pushed", created_at: spec.forceAt, before: first, after: head }] : []), ...(spec.draftAt ? [{ id: 8, event: "converted_to_draft", created_at: spec.draftAt }] : [])];
  const fx = join(dir, "fx.json"), log = join(dir, "log"), event = join(dir, "event.json");
  writeFileSync(fx, JSON.stringify({ pull: { node_id: "PR_node", draft: !!spec.draft, state: "open", head: { sha: head }, base: { sha: base }, labels: [] }, comments: [comment], timeline }));
  writeFileSync(event, JSON.stringify({ comment })); writeFileSync(log, "");
  const result = spawnSync(process.execPath, ["--experimental-strip-types", gate, "automerge"], { cwd: dir, encoding: "utf8", env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, GITHUB_TOKEN: "t", GITHUB_REPOSITORY: "o/r", GITHUB_EVENT_NAME: "issue_comment", GITHUB_EVENT_PATH: event, PR_NUMBER: "1", GH_FX: fx, GH_LOG: log } });
  return { status: result.status ?? 1, out: `${result.stdout}\n${result.stderr}`, mutations: readFileSync(log, "utf8") };
}
test("automerge disables a first major and a push after PASS", () => {
  for (const headVersion of ["v2.0.0", "2.0.0"]) {
    const major = automerge({ headVersion, headDate: "2026-01-05T00:00:00Z", passAt: "2026-01-06T00:00:00Z" });
    assert.match(major.out, /"kind":"major"/);
    assert.equal(major.mutations, "disable\n");
  }
  const minor = automerge({ headVersion: "0.2.0", headDate: "2026-01-05T00:00:00Z", passAt: "2026-01-06T00:00:00Z", baseJson: "{}" });
  assert.equal(minor.mutations, "enable\n");
  const pushed = automerge({ headVersion: "0.1.0", headDate: "2026-01-02T00:00:00Z", passAt: "2026-01-03T00:00:00Z", pushDate: "2026-01-05T00:00:00Z", oldPass: true });
  assert.match(pushed.out, /no-pass/);
  assert.equal(pushed.mutations, "disable\n");
  const forced = automerge({ headVersion: "0.1.0", headDate: "2026-01-01T00:00:00Z", passAt: "2026-01-03T00:00:00Z", forceAt: "2026-01-05T00:00:00Z" });
  assert.equal(forced.mutations, "disable\n");
  const ready = automerge({ headVersion: "0.2.0", headDate: "2026-01-01T00:00:00Z", passAt: "2026-01-06T00:00:00Z", draft: true, draftAt: "2026-01-03T00:00:00Z" });
  assert.equal(ready.mutations, "ready\nenable\n");
  const bad = automerge({ headVersion: "nope", headDate: "2026-01-01T00:00:00Z", passAt: "2026-01-06T00:00:00Z" });
  assert.equal(bad.status, 1);
  assert.equal(bad.mutations, "disable\n");
});
