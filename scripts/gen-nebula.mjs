// Genera src/nebula-auto.css: copia, bajo [data-theme="nebula"], cada regla del CSS
// de la app que use verdes o fondos pizarra fijos, con esos colores cambiados a la
// paleta neón. Así el tema cubre toda la app sin editar cientos de reglas a mano.
// Uso: node scripts/gen-nebula.mjs
import fs from "node:fs";
import path from "node:path";
import postcss from "postcss";

const SRC = path.resolve("src");
const FILES = [
  "App.css",
  "components/Header.css",
  "components/AccountSessions.css",
  "components/BlockedAccountSupport.css",
  "components/LocalSecurity.css",
  "components/NotificationPermissionScreen.css",
  "components/SessionError.css",
  "components/WhatsAppManager.css",
];

const rgbaMap = [
  [/rgba?\(\s*16\s*,\s*185\s*,\s*129\s*(,|\/)/gi, "rgba(34, 211, 238,"],
  [/rgba?\(\s*52\s*,\s*211\s*,\s*153\s*(,|\/)/gi, "rgba(103, 232, 249,"],
  [/rgba?\(\s*110\s*,\s*231\s*,\s*183\s*(,|\/)/gi, "rgba(165, 243, 252,"],
  [/rgba?\(\s*37\s*,\s*211\s*,\s*102\s*(,|\/)/gi, "rgba(45, 212, 191,"],
  [/rgba?\(\s*5\s*,\s*150\s*,\s*105\s*(,|\/)/gi, "rgba(124, 58, 237,"],
  [/rgba?\(\s*4\s*,\s*120\s*,\s*87\s*(,|\/)/gi, "rgba(124, 58, 237,"],
  [/rgba?\(\s*15\s*,\s*23\s*,\s*42\s*(,|\/)/gi, "rgba(14, 11, 40,"],
  [/rgba?\(\s*30\s*,\s*41\s*,\s*59\s*(,|\/)/gi, "rgba(26, 22, 64,"],
  [/rgba?\(\s*17\s*,\s*24\s*,\s*39\s*(,|\/)/gi, "rgba(14, 11, 40,"],
];
const hexMap = [
  [/#25d366\b/gi, "#2dd4bf"],
  [/#10b981\b/gi, "#22d3ee"],
  [/#34d399\b/gi, "#67e8f9"],
  [/#6ee7b7\b/gi, "#a5f3fc"],
  [/#059669\b/gi, "#7c3aed"],
  [/#047857\b/gi, "#6d28d9"],
  [/#0f172a\b/gi, "#0f0c2b"],
  [/#1e293b\b/gi, "#1a1640"],
  [/#111827\b/gi, "#0f0c2b"],
];

function recolor(value) {
  let out = value;
  for (const [re, to] of rgbaMap) out = out.replace(re, (_, sep) => `${to.slice(0, -1)}${sep === "/" ? " /" : ","}`);
  for (const [re, to] of hexMap) out = out.replace(re, to);
  return out;
}

const PREFIX = '[data-theme="nebula"]';
const prefixSelector = (sel) =>
  sel
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      if (s.startsWith(":root") || s === "html" || s === "body") return null;
      return `${PREFIX} ${s}`;
    })
    .filter(Boolean)
    .join(",\n");

function convert(root) {
  const out = postcss.root();
  const walk = (node, target) => {
    node.each((child) => {
      if (child.type === "rule") {
        if (child.parent?.type === "atrule" && /keyframes/i.test(child.parent.name)) return;
        const decls = [];
        child.each((d) => {
          if (d.type !== "decl") return;
          if (d.prop.startsWith("--")) return;
          const v = recolor(d.value);
          if (v !== d.value) decls.push(d.clone({ value: v }));
        });
        if (!decls.length) return;
        if (decls.some((d) => d.prop === "background")) {
          child.each((d) => {
            if (d.type === "decl" && /^(-webkit-)?background-(clip|size|position|repeat|origin)$/.test(d.prop)) {
              decls.push(d.clone());
            }
          });
        }
        const selector = prefixSelector(child.selector);
        if (!selector) return;
        const rule = postcss.rule({ selector });
        decls.forEach((d) => rule.append(d));
        target.append(rule);
      } else if (child.type === "atrule" && /^(media|supports)$/i.test(child.name)) {
        const wrapper = postcss.atRule({ name: child.name, params: child.params });
        walk(child, wrapper);
        if (wrapper.nodes?.length) target.append(wrapper);
      }
    });
  };
  walk(root, out);
  return out;
}

let css = "/* Archivo generado por scripts/gen-nebula.mjs. No editar a mano. */\n";
for (const f of FILES) {
  const file = path.join(SRC, f);
  if (!fs.existsSync(file)) continue;
  const root = postcss.parse(fs.readFileSync(file, "utf8"), { from: file });
  const converted = convert(root);
  css += `\n/* ${f} */\n${converted.toString()}\n`;
}
fs.writeFileSync(path.join(SRC, "nebula-auto.css"), css);
console.log("nebula-auto.css:", css.length, "bytes,", (css.match(/\{/g) || []).length, "reglas");
