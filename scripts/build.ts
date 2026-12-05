import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const sources: [string, boolean][] = [["tokens/themes/dark.json", true], ["tokens/typography.json", false], ["tokens/spacing.json", false], ["tokens/layout.json", false], ["tokens/radius.json", false], ["tokens/elevation.json", false], ["tokens/motion.json", false]];
type Bag = Record<string, unknown>;
type Leaf = { css: string; value: string; theme: boolean; reduced?: string; light?: string };
const leaves: Leaf[] = [];
const seen = new Set<string>();
const tree: Bag = {};
const lightTree: Bag = {};
const asObj = (value: unknown, label: string): Bag => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} is not an object`);
  }
  return value as Bag;
};

const walk = (node: Bag, into: Bag, lightInto: Bag | null, theme: boolean, path: string) => {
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
      const light = ext["com.daggerbourne.light"];
      const from = ext["com.daggerbourne.lightFrom"];
      if (prop != null && typeof prop !== "string") throw new Error(`${label} property`);
      if (reduced != null && typeof reduced !== "string") throw new Error(`${label} reducedMotion`);
      if ("$description" in item && typeof item.$description !== "string") throw new Error(`${label} description`);
      if (theme) {
        if (typeof light !== "string" || light === "" || (from !== "turnkeyit" && from !== "proposed")) throw new Error(`${label} light`);
      } else if (light !== undefined || from !== undefined) throw new Error(`${label} light`);
      const css = typeof prop === "string" ? prop : `--${key}`;
      const leaf: Leaf = { css, value: item.$value, theme };
      if (typeof reduced === "string") leaf.reduced = reduced;
      if (typeof light === "string") leaf.light = light;
      leaves.push(leaf);
      const out: Bag = { $value: item.$value, $type: item.$type };
      if (typeof item.$description === "string") out.$description = item.$description;
      out.css = css;
      into[key] = out;
      if (lightInto && typeof light === "string") lightInto[key] = { $value: light, $type: item.$type, css };
    } else if (key in into) {
      throw new Error(`duplicate group ${label}`);
    } else {
      const child: Bag = {};
      into[key] = child;
      let next: Bag | null = null;
      if (lightInto) {
        next = {};
        lightInto[key] = next;
      }
      walk(item, child, next, theme, label);
    }
  }
};

for (const [file, theme] of sources) {
  walk(asObj(JSON.parse(readFileSync(join(root, file), "utf8")), file), tree, theme ? lightTree : null, theme, file);
}
const decl = (css: string, value: string) => `  ${css}: ${value};`;
const rule = (selector: string, body: string[], pad = "") =>
  `${pad}${selector} {\n${body.map((line) => `${pad}${line}`).join("\n")}\n${pad}}`;
const motion = leaves.filter((leaf) => leaf.reduced !== undefined);
const themed = leaves.filter((leaf) => leaf.theme);
const lightBody = themed.map((leaf) => decl(leaf.css, leaf.light ?? ""));
let css = `${rule(":root", leaves.map((leaf) => decl(leaf.css, leaf.value)))}\n\n`;
css += `${rule('[data-theme="dark"]', themed.map((leaf) => decl(leaf.css, leaf.value)))}\n`;
css += `\n${rule('[data-theme="light"]', lightBody)}\n`;
if (motion.length > 0) {
  css += `\n@media (prefers-reduced-motion: reduce) {\n${rule(":root", motion.map((leaf) => decl(leaf.css, leaf.reduced ?? "")), "  ")}\n}\n`;
}
css += `\n@media (prefers-color-scheme: light) {\n${rule('[data-theme="auto"]', lightBody, "  ")}\n}\n`;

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
const fileFor = (name: string, value: Bag, typed: boolean) => {
  const kind = name === "tokens" ? "Tokens" : "LightTokens";
  const declConst = typed ? `export declare const ${name}: ${emit(value, "", true)};\n` : `export const ${name} = ${emit(value, "", false)} as const;\n`;
  return `${declConst}export type ${kind} = typeof ${name};\n`;
};

mkdirSync(join(root, "dist/css"), { recursive: true });
mkdirSync(join(root, "dist/ts"), { recursive: true });
writeFileSync(join(root, "dist/css/tokens.css"), css);
writeFileSync(join(root, "dist/ts/index.ts"), `${fileFor("tokens", tree, false)}${fileFor("light", lightTree, false)}`);
writeFileSync(join(root, "dist/ts/index.d.ts"), `${fileFor("tokens", tree, true)}${fileFor("light", lightTree, true)}`);
