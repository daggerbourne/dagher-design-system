import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { test } from "node:test";

const root = join(import.meta.dirname, "..");
const props = (css: string) => {
  const map = new Map<string, string>();
  for (const hit of css.matchAll(/--([\w-]+):\s*([^;]+);/g)) map.set(hit[1], hit[2].trim());
  return map;
};
const block = (css: string, selector: string) => {
  const hit = css.match(new RegExp(selector + "\\s*\\{([^}]*)\\}"));
  if (!hit) throw new Error(`missing ${selector}`);
  return hit[1];
};

test("dist CSS matches fixtures/turnkeyit-tokens.css", () => {
  execFileSync(process.execPath, ["--experimental-strip-types", "scripts/build.ts"], { cwd: root });
  const dist = readFileSync(join(root, "dist/css/tokens.css"), "utf8");
  const fixture = readFileSync(join(root, "fixtures/turnkeyit-tokens.css"), "utf8");
  const distHead = dist.split("@media")[0];
  const fixtureProps = props(fixture.split("@media")[0]);
  const rootProps = props(block(distHead, ":root"));
  assert.deepEqual(Object.fromEntries(rootProps), Object.fromEntries(fixtureProps));
  const dark = block(distHead, '\\[data-theme="dark"\\]');
  for (const [name, value] of props(dark)) assert.equal(value, fixtureProps.get(name));
  assert.equal(dark.includes("--space-4"), false);
  assert.equal(dark.includes("--font-sans"), false);
  assert.match(block(distHead, ":root"), /color-scheme:\s*dark;/);
  assert.match(dark, /color-scheme:\s*dark;/);
  const motion = props(block(dist.split("@media")[1] ?? "", ":root"));
  assert.deepEqual([motion.get("dur-fast"), motion.get("dur-step"), motion.get("dur-reveal")], ["0s", "0s", "0s"]);
  assert.deepEqual([rootProps.get("dur-fast"), rootProps.get("dur-step"), rootProps.get("dur-reveal")], [".15s", ".25s", ".4s"]);
});
