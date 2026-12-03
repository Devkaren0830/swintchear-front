// Genera src/light-auto.css: versión clara de los menús, modales y paneles flotantes
// cuyo CSS original tiene colores oscuros fijos (no dependen del tema).
// Uso: node scripts/gen-light.mjs
import fs from "node:fs";
import path from "node:path";
import postcss from "postcss";

const SRC = path.resolve("src");
const FILES = ["App.css", "components/Header.css", "components/AccountSessions.css"];

const STEMS = /\.(sw-dropdown|sw-contact-modal|sw-contact-safety|sw-emoji|sw-context|sw-group-info|sw-group-readers|sw-quick-repl|sw-delete-confirm|sw-workspace-(dropdown|option|modal)|sw-modal|sw-account-sessions|sw-pending-files|dropdown-(panel|search|option)|selected-country)/;

const DARK_RGB = /rgba?\(\s*(15\s*,\s*23\s*,\s*42|8\s*,\s*16\s*,\s*28|11\s*,\s*18\s*,\s*32|30\s*,\s*41\s*,\s*59|2\s*,\s*6\s*,\s*23|17\s*,\s*24\s*,\s*39)\s*(?:,\s*([\d.]+))?\s*\)/gi;
const DARK_HEX = /#(0f172a|1e293b|0b1220|0a0f1e|111827|08101c)\b/gi;
const TEXT = [
  [/#(f8fafc|f1f5f9|e2e8f0|e5e7eb)\b/gi, "#172033"],
  [/#cbd5e1\b/gi, "#3b4a63"],
  [/#(94a3b8|64748b)\b/gi, "#5b6a82"],
];

function toLight(prop, value, selector) {
  let v = value;
  const isOverlay = /overlay/.test(selector);
  const isBgProp = /^background/.test(prop);
  if (isBgProp || prop === "border" || /^border/.test(prop) || prop === "box-shadow") {
    v = v.replace(DARK_RGB, (_, _rgb, a) => {
      if (isOverlay) return "rgba(23, 32, 51, 0.45)";
      if (prop === "box-shadow") return "rgba(31, 50, 81, 0.2)";
      return a && Number(a) < 0.6 ? "#f1f5f9" : "#ffffff";
    });
    v = v.replace(DARK_HEX, "#ffffff");
  }
  if (prop === "box-shadow") v = v.replace(/rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*[\d.]+\s*\)/gi, "rgba(31, 50, 81, 0.2)");
  if (prop === "color" || prop === "fill" || prop === "stroke") for (const [re, to] of TEXT) v = v.replace(re, to);
  if (isBgProp || /^border/.test(prop)) v = v.replace(/rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*([\d.]+)\s*\)/gi, (_, a) => `rgba(23, 32, 51, ${a})`);
  if (isBgProp || /^border/.test(prop)) v = v.replace(/rgba\(\s*148\s*,\s*163\s*,\s*184\s*,\s*([\d.]+)\s*\)/gi, (_, a) => `rgba(100, 116, 139, ${a})`);
  return v;
}

const PREFIX = '[data-theme="light"]';
const out = postcss.root();
const walk = (node, target) => {
  node.each((child) => {
    if (child.type === "rule") {
      if (child.parent?.type === "atrule" && /keyframes/i.test(child.parent.name)) return;
      if (!STEMS.test(child.selector)) return;
      const decls = [];
      child.each((d) => {
        if (d.type !== "decl" || d.prop.startsWith("--")) return;
        const nv = toLight(d.prop, d.value, child.selector);
        if (nv !== d.value) decls.push(d.clone({ value: nv }));
      });
      if (!decls.length) return;
      const selector = child.selector.split(",").map((s) => `${PREFIX} ${s.trim()}`).join(",\n");
      const rule = postcss.rule({ selector });
      decls.forEach((d) => rule.append(d));
      target.append(rule);
    } else if (child.type === "atrule" && /^(media|supports)$/i.test(child.name)) {
      const w = postcss.atRule({ name: child.name, params: child.params });
      walk(child, w);
      if (w.nodes?.length) target.append(w);
    }
  });
};
let css = "/* Archivo generado por scripts/gen-light.mjs. No editar a mano. */\n";
for (const f of FILES) {
  const file = path.join(SRC, f);
  const root = postcss.parse(fs.readFileSync(file, "utf8"), { from: file });
  const t = postcss.root();
  walk(root, t);
  css += `\n/* ${f} */\n${t.toString()}\n`;
}
fs.writeFileSync(path.join(SRC, "light-auto.css"), css);
console.log("light-auto.css:", (css.match(/\{/g) || []).length, "reglas");
