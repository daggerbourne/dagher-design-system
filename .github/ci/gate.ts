import { appendFileSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
export type Breaking = { readonly kind: "changed"; readonly token: string; readonly base: string; readonly head: string } | { readonly kind: "removed"; readonly token: string; readonly base: string };
export type Note = { readonly login: string; readonly body: string; readonly createdAt: string; readonly id: number; readonly userType: string; readonly appId: number | null };
export type Block = { readonly kind: "protected" | "breaking-label" | "breaking" | "major" | "fail" | "no-pass" | "draft"; readonly paths?: readonly string[]; readonly changes?: readonly Breaking[]; readonly from?: string; readonly to?: string };
export type Decision = { readonly action: "merge"; readonly markReady: boolean } | { readonly action: "cancel"; readonly blocks: readonly Block[] } | { readonly action: "hold" };
export type DecideInput = {
  readonly draft: boolean; readonly passAt: string | null; readonly latchAt: string | null; readonly paths: readonly string[];
  readonly labels: readonly string[]; readonly breaking: readonly Breaking[]; readonly baseVersion: string | null;
  readonly headVersion: string | null; readonly notes: readonly Note[]; readonly head: string;
};
const VERDICT = /^(PASS\+NOTES|PASS|FAIL) at ([0-9a-f]{40})\b/i;
const CURSOR_APP = 1210556;
const READY = "mutation($id:ID!){markPullRequestReadyForReview(input:{pullRequestId:$id}){pullRequest{number}}}";
const ENABLE = "mutation($id:ID!){enablePullRequestAutoMerge(input:{pullRequestId:$id,mergeMethod:SQUASH}){pullRequest{number}}}";
const DISABLE = "mutation($id:ID!){disablePullRequestAutoMerge(input:{pullRequestId:$id}){pullRequest{number}}}";

export function tokensFromFiles(files: ReadonlyMap<string, string>): Map<string, string> {
  const tokens = new Map<string, string>();
  for (const [file, text] of files) collect(JSON.parse(text) as unknown, file, tokens);
  return tokens;
}
export function compareTokens(base: ReadonlyMap<string, string>, head: ReadonlyMap<string, string>): Breaking[] {
  const changes: Breaking[] = [];
  for (const [token, value] of base) {
    const next = head.get(token);
    if (next === undefined) changes.push({ kind: "removed", token, base: value });
    else if (next !== value) changes.push({ kind: "changed", token, base: value, head: next });
  }
  return changes.sort((a, b) => (a.token < b.token ? -1 : a.token > b.token ? 1 : 0));
}
export function formatSummary(changes: readonly Breaking[]): string {
  if (changes.length === 0) return "No breaking token changes.\n";
  const cell = (value: string) => `\`${value.replaceAll("|", "\\|").replaceAll("`", "\\`")}\``;
  const lines = ["| Token | Change | Base | Head |", "| --- | --- | --- | --- |"];
  for (const change of changes) lines.push(`| ${cell(change.token)} | ${change.kind === "changed" ? "changed" : "removed"} | ${cell(change.base)}${change.kind === "changed" ? ` | ${cell(change.head)}` : " |  "} |`);
  return `${lines.join("\n")}\n`;
}
export function isProtected(file: string): boolean {
  if (file === "AGENTS.md" || file.endsWith("/AGENTS.md") || file === ".github" || file.startsWith(".github/")) return true;
  return file.slice(file.lastIndexOf("/") + 1).startsWith("RULES");
}
export function isMajorBump(base: string | null, head: string | null): boolean {
  const major = (version: string) => { const match = /^v?(\d+)\./i.exec(version.trim()); if (!match?.[1]) throw new Error(`bad version ${version}`); return Number(match[1]); };
  return head !== null && major(head) >= 1 && major(head) > (base === null ? 0 : major(base));
}
export function trusted(note: Note): boolean {
  if (note.login === "cursor[bot]") return note.userType === "Bot" && note.appId === CURSOR_APP;
  return note.login === "daggerbourne" && note.userType === "User";
}
export function latestVerdict(notes: readonly Note[], head: string): "PASS" | "PASS+NOTES" | "FAIL" | null {
  const want = head.toLowerCase();
  const hits = notes.flatMap((note) => {
    if (!trusted(note)) return [];
    const match = VERDICT.exec(note.body.split(/\r?\n/, 1)[0]?.trim() ?? "");
    const outcome = match?.[1]?.toUpperCase();
    if (!match?.[2] || match[2].toLowerCase() !== want || (outcome !== "PASS" && outcome !== "PASS+NOTES" && outcome !== "FAIL")) return [];
    return [{ outcome, createdAt: note.createdAt, id: note.id }];
  });
  hits.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : b.id - a.id));
  return hits[0]?.outcome ?? null;
}
export function decide(input: DecideInput): Decision {
  const blocks: Block[] = [];
  const paths = input.paths.filter(isProtected);
  if (paths.length > 0) blocks.push({ kind: "protected", paths });
  if (input.labels.includes("breaking")) blocks.push({ kind: "breaking-label" });
  if (input.breaking.length > 0) blocks.push({ kind: "breaking", changes: input.breaking });
  if (isMajorBump(input.baseVersion, input.headVersion)) blocks.push({ kind: "major", from: input.baseVersion ?? "0.0.0", to: input.headVersion ?? "" });
  const verdict = latestVerdict(input.notes, input.head);
  if (verdict === "FAIL") blocks.push({ kind: "fail" });
  else if (verdict !== "PASS" && verdict !== "PASS+NOTES") blocks.push({ kind: "no-pass" });
  if (blocks.length > 0) return { action: "cancel", blocks };
  const fresh = input.passAt !== null && (input.latchAt === null || Date.parse(input.passAt) > Date.parse(input.latchAt));
  if (fresh) return { action: "merge", markReady: input.draft };
  if (!input.draft && input.passAt === null && (verdict === "PASS" || verdict === "PASS+NOTES")) return { action: "hold" };
  return { action: "cancel", blocks: input.draft ? [{ kind: "draft" }] : blocks };
}
export function failClosed(run: () => number, disable: () => void): number {
  try { return run(); } catch { try { disable(); } catch { return 1; } return 1; }
}
function collect(node: unknown, label: string, tokens: Map<string, string>): void {
  if (!isRecord(node)) throw new Error(`${label} is not an object`);
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith("$")) continue;
    const next = `${label}.${key}`;
    if (!isRecord(value)) throw new Error(`${next} is not an object`);
    if (!("$value" in value)) { collect(value, next, tokens); continue; }
    if (typeof value.$value !== "string" || tokens.has(key)) throw new Error(tokens.has(key) ? `duplicate token ${key}` : `${next} $value is not a string`);
    tokens.set(key, value.$value);
  }
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function git(args: readonly string[]): string {
  const result = spawnSync("git", args, { encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr.trim() || `git ${args[0] ?? "command"} failed`);
  return result.stdout;
}
function show(sha: string, file: string): string | null {
  const result = spawnSync("git", ["show", `${sha}:${file}`], { encoding: "utf8" });
  if (result.status === 0) return result.stdout;
  if (/does not exist|exists on disk/.test(result.stderr)) return null;
  throw new Error(result.stderr.trim() || `git show ${file} failed`);
}
function ensureCommit(sha: string): void {
  if (spawnSync("git", ["cat-file", "-e", `${sha}^{commit}`]).status === 0) return;
  const fetched = spawnSync("git", ["fetch", "--no-tags", "--depth", "1", "origin", sha], { encoding: "utf8" });
  if (fetched.status !== 0 || spawnSync("git", ["cat-file", "-e", `${sha}^{commit}`]).status !== 0) throw new Error(fetched.stderr.trim() || `missing commit ${sha}`);
}
function loadTokens(sha: string): Map<string, string> {
  const files = new Map<string, string>();
  for (const file of git(["ls-tree", "-r", "--name-only", sha]).split("\n")) {
    if (!file.startsWith("tokens/") || !file.endsWith(".json")) continue;
    const text = show(sha, file);
    if (text === null) throw new Error(`missing ${file} at ${sha}`);
    files.set(file, text);
  }
  return tokensFromFiles(files);
}
function versionAt(sha: string): string | null {
  const text = show(sha, "package.json");
  if (text === null) return null;
  const parsed: unknown = JSON.parse(text);
  if (!isRecord(parsed) || (parsed.version !== undefined && typeof parsed.version !== "string")) throw new Error("bad package.json version");
  return typeof parsed.version === "string" ? parsed.version : null;
}
function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`missing ${name}`);
  return value;
}
function gh(args: readonly string[], input?: string) {
  const result = spawnSync("gh", args, { encoding: "utf8", input });
  return { code: result.status ?? 1, stdout: result.stdout, stderr: result.stderr };
}
function ghJson(args: readonly string[]): unknown {
  const result = gh(args);
  if (result.code !== 0) throw new Error(result.stderr.trim() || result.stdout.trim() || "gh failed");
  return result.stdout ? (JSON.parse(result.stdout) as unknown) : null;
}
function repoSlug(): string {
  const [owner, repo, extra] = env("GITHUB_REPOSITORY").split("/");
  if (!owner || !repo || extra !== undefined) throw new Error("GITHUB_REPOSITORY is not owner/repo");
  return `${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
}
function syncLabel(number: string, breaking: boolean): void {
  const slug = repoSlug();
  const created = gh(["api", "--method", "POST", `repos/${slug}/labels`, "--input", "-"], JSON.stringify({ name: "breaking", color: "b60205", description: "Token value changed or token removed" }));
  if (created.code !== 0 && !/HTTP 422/.test(created.stderr)) throw new Error(created.stderr.trim() || "label create failed");
  const pathName = `repos/${slug}/issues/${number}/labels${breaking ? "" : "/breaking"}`;
  const body = breaking ? JSON.stringify({ labels: ["breaking"] }) : undefined;
  const result = gh(["api", "--method", breaking ? "POST" : "DELETE", pathName, ...(body ? ["--input", "-"] : [])], body);
  if (result.code !== 0 && !(!breaking && /HTTP 404/.test(result.stderr))) throw new Error(result.stderr.trim() || "label update failed");
}
function reportBreaking(): number {
  const base = env("BASE_SHA");
  const head = env("HEAD_SHA");
  ensureCommit(base);
  ensureCommit(head);
  const changes = compareTokens(loadTokens(base), loadTokens(head));
  const summary = formatSummary(changes);
  process.stdout.write(summary);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Breaking tokens\n\n${summary}`);
  if (process.env.PR_NUMBER) syncLabel(process.env.PR_NUMBER, changes.length > 0);
  return 0;
}
function asNote(item: unknown): Note | null {
  if (!isRecord(item) || typeof item.body !== "string" || typeof item.created_at !== "string" || typeof item.id !== "number" || !isRecord(item.user) || typeof item.user.login !== "string" || typeof item.user.type !== "string") return null;
  const app = isRecord(item.performed_via_github_app) ? item.performed_via_github_app : null;
  return { login: item.user.login, body: item.body, createdAt: item.created_at, id: item.id, userType: item.user.type, appId: app && typeof app.id === "number" ? app.id : null };
}
function loadNotes(slug: string, number: string): Note[] {
  const pages = ghJson(["api", "--paginate", "--slurp", `repos/${slug}/issues/${number}/comments?per_page=100`]);
  if (!Array.isArray(pages) || pages.some((page) => !Array.isArray(page))) throw new Error("comments were not a list");
  return pages.flat().flatMap((item) => { const note = asNote(item); return note ? [note] : []; });
}
function triggeringPass(head: string): string | null {
  if (process.env.GITHUB_EVENT_NAME !== "issue_comment" || !process.env.GITHUB_EVENT_PATH) return null;
  const payload: unknown = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
  const note = isRecord(payload) ? asNote(payload.comment) : null;
  const verdict = note ? latestVerdict([note], head) : null;
  return note && (verdict === "PASS" || verdict === "PASS+NOTES") ? note.createdAt : null;
}
export function latchTime(item: unknown): string | null {
  if (!isRecord(item) || (item.event !== "committed" && item.event !== "converted_to_draft" && item.event !== "head_ref_force_pushed")) return null;
  if (typeof item.created_at === "string") return item.created_at;
  const committer = isRecord(item.committer) ? item.committer : null;
  return committer && typeof committer.date === "string" ? committer.date : null;
}
function latestLatch(slug: string, number: string): string | null {
  const pages = ghJson(["api", "--paginate", "--slurp", `repos/${slug}/issues/${number}/timeline?per_page=100`]);
  if (!Array.isArray(pages) || pages.some((page) => !Array.isArray(page))) throw new Error("timeline was not a list");
  return pages.flat().reduce<string | null>((latest, item) => { const time = latchTime(item); return time !== null && (latest === null || time > latest) ? time : latest; }, null);
}
function asPull(body: unknown) {
  if (!isRecord(body) || !isRecord(body.head) || !isRecord(body.base) || typeof body.head.sha !== "string" || typeof body.base.sha !== "string" || typeof body.node_id !== "string" || !Array.isArray(body.labels)) throw new Error("pull request is missing a sha");
  const labels = body.labels.map((item) => { if (!isRecord(item) || typeof item.name !== "string") throw new Error("label is missing a name"); return item.name; });
  return { nodeId: body.node_id, head: body.head.sha, base: body.base.sha, draft: body.draft === true, open: body.state === "open", labels };
}
function mutate(query: string, id: string, ignore: (message: string) => boolean): void {
  const result = gh(["api", "graphql", "-f", `query=${query}`, "-f", `id=${id}`]);
  if (result.code === 0 || ignore(`${result.stderr}\n${result.stdout}`)) return;
  throw new Error(result.stderr.trim() || "GraphQL error");
}
function automerge(): number {
  env("GITHUB_TOKEN");
  const number = env("PR_NUMBER");
  const slug = repoSlug();
  const pull = asPull(ghJson(["api", `repos/${slug}/pulls/${number}`]));
  if (!pull.open) { process.stdout.write("pull request is not open\n"); return 0; }
  return failClosed(() => {
    const fetched = spawnSync("git", ["fetch", "--no-tags", "origin", `pull/${number}/head`], { encoding: "utf8" });
    if (fetched.status !== 0) throw new Error(fetched.stderr.trim() || "git fetch failed");
    const committer = git(["log", "-1", "--format=%cI", pull.head]).trim();
    const timeline = latestLatch(slug, number);
    const latchAt = !timeline || Date.parse(committer) > Date.parse(timeline) ? committer : timeline;
    const decision = decide({
      draft: pull.draft, passAt: triggeringPass(pull.head), latchAt, labels: pull.labels, head: pull.head,
      paths: git(["diff", "--name-only", "--no-renames", `${pull.base}...${pull.head}`]).split("\n").filter((file) => file !== ""),
      breaking: compareTokens(loadTokens(pull.base), loadTokens(pull.head)),
      baseVersion: versionAt(pull.base), headVersion: versionAt(pull.head), notes: loadNotes(slug, number),
    });
    process.stdout.write(`${JSON.stringify(decision)}\n`);
    if (decision.action === "hold") return 0;
    if (decision.action === "cancel") {
      mutate(DISABLE, pull.nodeId, (message) => /auto/i.test(message) && /not|cannot|can't|disabled/i.test(message));
      return 0;
    }
    if (decision.markReady) mutate(READY, pull.nodeId, (message) => /already ready/i.test(message));
    mutate(ENABLE, pull.nodeId, (message) => /already/i.test(message) && /auto/i.test(message));
    return 0;
  }, () => mutate(DISABLE, pull.nodeId, () => true));
}
function main(): number {
  if (process.argv[2] === "breaking") return reportBreaking();
  if (process.argv[2] === "automerge") return automerge();
  throw new Error("usage: gate.ts breaking|automerge");
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(); } catch (error: unknown) {
    process.stderr.write(`${error instanceof Error ? error.message : "gate failed"}\n`);
    process.exitCode = 1;
  }
}
