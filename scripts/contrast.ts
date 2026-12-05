import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ch = (color: string, over?: number[]): number[] => {
  const match = /^rgba\((\d+),(\d+),(\d+),([0-9.]+)\)$/.exec(color.replaceAll(" ", ""));
  if (!match) return [0, 2, 4].map((i) => parseInt(color.slice(1 + i, 3 + i), 16) / 255);
  const alpha = Number(match[4]);
  const bg = over ?? ch("#000000");
  return [1, 2, 3].map((i) => Math.round((Number(match[i]) / 255 * alpha + bg[i - 1] * (1 - alpha)) * 255) / 255);
};
const lum = (rgb: number[]) => rgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (fg: number[], bg: number[]) => (Math.max(lum(fg), lum(bg)) + 0.05) / (Math.min(lum(fg), lum(bg)) + 0.05);
export const ratio = (fg: string, bg: string) => contrast(fg.startsWith("#") ? ch(fg) : ch(fg, ch(bg)), ch(bg));
const shown = (value: number) => (Math.round(value * 100) / 100).toFixed(2);
const decls = (css: string) => [...css.matchAll(/^\s*(--[\w-]+|color-scheme):\s*([^;]+);/gm)].reduce((map, hit) => map.set(hit[1].replace(/^--/, ""), hit[2].trim()), new Map<string, string>());
const block = (css: string, selector: string) => decls((css.match(new RegExp(selector + "\\s*\\{([^}]*)\\}")) ?? [])[1] ?? "");
const textOn = ["bg-deep", "bg-surface", "bg-elevated", "bg-card", "bg-disabled"];
const textNames = ["text-primary", "text-secondary", "text-muted", "link", "error", "success", "warning"];
const uiOn = ["bg-deep", "bg-surface", "bg-elevated", "bg-card"];
const uiNames = ["border-strong", "border-hover", "focus-ring", "accent-cyan", "accent-blue", "primary", "primary-hover", "error-border", "success-border", "warning-border", "env-banner-dev-bg", "env-banner-beta-bg", "border"];

export const report = (css: string): string => {
  const head = css.split("@media")[0] ?? "";
  const themes = [block(head, ":root"), block(head, '\\[data-theme="light"\\]')] as const;
  const flags: string[] = [];
  const pair = (kind: "text" | "ui", token: string, on: string, fg: readonly [string, string], bg: readonly [string, string]) => themes.map((_, i) => {
    const value = ratio(fg[i], bg[i]);
    const text = shown(value);
    if (Math.round(value * 100) / 100 < (kind === "text" ? 4.5 : 3)) flags.push(`| ${i === 0 ? "dark" : "light"} | ${token} on ${on}${token === "border" ? ", decorative" : ""} | ${text} | ${kind === "text" ? 4.5 : 3} |`);
    return text;
  }).join(", ");
  const lines = ["## Text on surfaces. Threshold 4.5. The first number is dark. The second is light.", "| Token | deep | surface | elevated | card | disabled |", "| --- | --- | --- | --- | --- | --- |", ...textNames.map((token) => `| ${token} | ${textOn.map((on) => pair("text", token, on, [themes[0].get(token) ?? "", themes[1].get(token) ?? ""], [themes[0].get(on) ?? "", themes[1].get(on) ?? ""])).join(" | ")} |`), "## Text on fills. Threshold 4.5.", "| Pair | Ratio |", "| --- | --- |"];
  const fills: [string, string, string, string][] = [["on-primary", "primary", themes[0].get("primary") ?? "", themes[1].get("primary") ?? ""], ["on-primary", "primary-hover", themes[0].get("primary-hover") ?? "", themes[1].get("primary-hover") ?? ""]];
  for (const stop of themes[0].get("accent-gradient")?.match(/#[0-9a-fA-F]{6}/g) ?? []) fills.push(["on-primary", stop, stop, stop]);
  for (const [name, bg] of [["error", "error-bg"], ["success", "success-bg"], ["warning", "warning-bg"], ["dev-banner-text", "env-banner-dev-bg"], ["dev-banner-text", "env-banner-beta-bg"]] as const) fills.push([name, bg, themes[0].get(bg) ?? "", themes[1].get(bg) ?? ""]);
  for (const [index, map] of themes.entries()) {
    const photo = index === 0 ? "#ffffff" : "#000000";
    const solid = ch(map.get("scrim-solid") ?? "", ch(photo));
    for (const token of ["text-primary", "text-secondary"]) {
      const value = contrast(ch(map.get(token) ?? ""), solid);
      const text = shown(value);
      if (Math.round(value * 100) / 100 < 4.5) flags.push(`| ${index === 0 ? "dark" : "light"} | ${token} on scrim over ${photo} | ${text} | 4.5 |`);
      lines.push(`| ${index === 0 ? "dark" : "light"} ${token} on scrim over ${photo} | ${text} |`);
    }
  }
  for (const [token, on, darkFill, lightFill] of fills) lines.push(`| ${token} on ${on} | ${pair("text", token, on, [themes[0].get(token) ?? "", themes[1].get(token) ?? ""], [darkFill, lightFill])} |`);
  lines.push("## Non-text on surfaces. Threshold 3. border is decorative. The first number is dark. The second is light.", "| Token | deep | surface | elevated | card |", "| --- | --- | --- | --- | --- |");
  for (const token of uiNames) {
    const fg = [themes[0].get(token) ?? "", themes[1].get(token) ?? ""] as const;
    lines.push(`| ${token === "border" ? "border, decorative" : token} | ${uiOn.map((on) => pair("ui", token, on, fg, [themes[0].get(on) ?? "", themes[1].get(on) ?? ""])).join(" | ")} |`);
  }
  lines.push("## Under the bar", "| Theme | Pair | Ratio | Bar |", "| --- | --- | --- | --- |", ...(flags.length > 0 ? flags : ["|  | none |  |  |"]), "");
  return lines.join("\n");
};

if ((process.argv[1] ?? "").endsWith("contrast.ts")) {
  const root = join(import.meta.dirname, "..");
  const css = readFileSync(join(root, "dist/css/tokens.css"), "utf8");
  const path = join(root, "docs/contrast.md");
  const doc = readFileSync(path, "utf8");
  const marker = "## Text on surfaces";
  writeFileSync(path, doc.slice(0, doc.indexOf(marker)) + report(css));
}
