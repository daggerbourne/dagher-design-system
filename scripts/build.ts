import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const sources: [string, boolean][] = [["tokens/themes/dark.json", true], ["tokens/typography.json", false], ["tokens/spacing.json", false], ["tokens/layout.json", false], ["tokens/radius.json", false], ["tokens/elevation.json", false], ["tokens/motion.json", false]];
type Bag = Record<string, unknown>;
type Leaf = { css: string; value: string; theme: boolean; reduced?: string };
const leaves: Leaf[] = [];
const seen = new Set<string>();
const tree: Bag = {};
const asObj = (value: unknown, label: string): Bag => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} is not an object`);
  }
  return value as Bag;
};

const walk = (node: Bag, into: Bag, theme: boolean, path: string) => {
  for (const [key, raw] of Object.entries(node)) {
    if (key.startsWith("$")) continue;
    const label = `${path}.${key}`;
    const item = asObj(raw, label);
    if ("$value" in item || "$type" in item) {
      if (typeof item.$value !== "string" || typeof item.$type !== "string") {
        throw new Error(`${label} needs string $value and $type`);
      }
      if (seen.has(key) || key in into) throw new Error(`duplicate token ${key}`);
      seen.add(key);
      const ext = item.$extensions === undefined ? {} : asObj(item.$extensions, label);
      const prop = ext["com.daggerbourne.property"];
      const reduced = ext["com.daggerbourne.reducedMotion"];
      if (prop != null && typeof prop !== "string") throw new Error(`${label} property`);
      if (reduced != null && typeof reduced !== "string") throw new Error(`${label} reducedMotion`);
      if ("$description" in item && typeof item.$description !== "string") throw new Error(`${label} description`);
      const css = typeof prop === "string" ? prop : `--${key}`;
      const leaf: Leaf = { css, value: item.$value, theme };
      if (typeof reduced === "string") leaf.reduced = reduced;
      leaves.push(leaf);
      const out: Bag = { $value: item.$value, $type: item.$type };
      if (typeof item.$description === "string") out.$description = item.$description;
      out.css = css;
      into[key] = out;
    } else if (key in into) {
      throw new Error(`duplicate group ${label}`);
    } else {
      const child: Bag = {};
      into[key] = child;
      walk(item, child, theme, label);
    }
  }
};

for (const [file, theme] of sources) {
  walk(asObj(JSON.parse(readFileSync(join(root, file), "utf8")), file), tree, theme, file);
}
const decl = (css: string, value: string) => `  ${css}: ${value};`;
const rule = (selector: string, body: string[], pad = "") =>
  `${pad}${selector} {\n${body.map((line) => `${pad}${line}`).join("\n")}\n${pad}}`;
const motion = leaves.filter((leaf) => leaf.reduced !== undefined);
let css = `${rule(":root", leaves.map((leaf) => decl(leaf.css, leaf.value)))}\n\n`;
css += `${rule('[data-theme="dark"]', leaves.filter((leaf) => leaf.theme).map((leaf) => decl(leaf.css, leaf.value)))}\n`;
if (motion.length > 0) {
  css += `\n@media (prefers-reduced-motion: reduce) {\n${rule(":root", motion.map((leaf) => decl(leaf.css, leaf.reduced ?? "")), "  ")}\n}\n`;
}

const nameOf = (key: string) => (/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key));
const emit = (value: Bag, pad: string, typed: boolean): string => {
  const inner = `${pad}  `;
  const rows = Object.entries(value).map(([key, child]) => {
    const name = typed ? `readonly ${nameOf(key)}` : nameOf(key);
    const rendered = child !== null && typeof child === "object" && !Array.isArray(child)
      ? emit(child as Bag, inner, typed)
      : JSON.stringify(child);
    return `${inner}${name}: ${rendered}${typed ? ";" : ""}`;
  });
  return `{\n${rows.join(typed ? "\n" : ",\n")}\n${pad}}`;
};

mkdirSync(join(root, "dist/css"), { recursive: true });
mkdirSync(join(root, "dist/ts"), { recursive: true });
writeFileSync(join(root, "dist/css/tokens.css"), css);
writeFileSync(join(root, "dist/ts/index.ts"), `export const tokens = ${emit(tree, "", false)} as const;\nexport type Tokens = typeof tokens;\n`);
writeFileSync(join(root, "dist/ts/index.d.ts"), `export declare const tokens: ${emit(tree, "", true)};\nexport type Tokens = typeof tokens;\n`);
