import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { test } from "node:test";
import { ratio, report } from "../scripts/contrast.ts";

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
const decls = (css: string) => {
  const map = new Map<string, string>();
  for (const hit of css.matchAll(/(^|\n)\s*(--[\w-]+|color-scheme):\s*([^;]+);/g)) map.set(hit[2], hit[3].trim());
  return map;
};

test("dist CSS matches fixtures/turnkeyit-tokens.css", async () => {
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
  const rootBlock = dist.slice(0, dist.indexOf("}") + 1);
  assert.equal(createHash("sha256").update(rootBlock).digest("hex"), "3c18808ea5df677d22318e6d9cf0a0016a1e0ac3ce516aa624cac79380007a31");
  const take = (css: string, sel: string) => decls(block(css, sel));
  const darkMap = take(distHead, '\\[data-theme="dark"\\]');
  const lightMap = take(distHead, '\\[data-theme="light"\\]');
  const autoMap = take(dist.split("@media (prefers-color-scheme: light)")[1] ?? "", '\\[data-theme="auto"\\]');
  const keys = (map: Map<string, string>) => [...map.keys()].sort();
  assert.deepEqual(keys(lightMap), keys(darkMap));
  assert.deepEqual(keys(autoMap), keys(darkMap));
  const rootMap = take(distHead, ":root");
  for (const [name, value] of darkMap) assert.equal(value, rootMap.get(name));
  const mod = await import(pathToFileURL(join(root, "dist/ts/index.ts")).href);
  assert.equal(mod.tokens["color-scheme"].$value, "dark");
  assert.equal(mod.light["color-scheme"].$value, "light");
  assert.equal(mod.light.color["bg-deep"].$value, "#f1f5f9");
  assert.equal(mod.light.color["text-primary"].$value, "#0f172a");
  assert.equal(mod.tokens.color["bg-deep"].$value, "#080c10");
  assert.equal(Math.round(ratio("#f1f5f9", "#1a2332") * 100) / 100, 14.41);
  const doc = readFileSync(join(root, "docs/contrast.md"), "utf8");
  const marker = "## Text on surfaces";
  assert.equal(doc.slice(doc.indexOf(marker)), report(dist));
});
