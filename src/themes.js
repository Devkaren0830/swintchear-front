// Catálogo de temas. Para añadir uno nuevo:
//  1) agrega una entrada aquí,
//  2) crea sus estilos bajo [data-theme="<id>"] (ver nebula.css como ejemplo).
// "light" y "dark" son los temas base; el resto son temas opcionales.
// "mode" indica si el tema es claro u oscuro por dentro (controles nativos, barras de scroll).
export const THEMES = [
  {
    id: "light",
    mode: "light",
    name: "Claro",
    description: "Fondo blanco, el tema por defecto",
    preview: { bg: "#f4f7fb", panel: "#ffffff", accent: "#10b981" },
  },
  {
    id: "dark",
    mode: "dark",
    name: "Oscuro",
    description: "Azul noche, el oscuro clásico",
    preview: { bg: "#0b1220", panel: "#162238", accent: "#34d399" },
  },
  {
    id: "nebula",
    mode: "dark",
    name: "Nebulosa",
    description: "Galaxia con paneles de vidrio y neón",
    preview: { bg: "#120d33", panel: "#2a1a5e", accent: "#a855f7" },
  },
];

export const DEFAULT_THEME = "light";

export function getStoredTheme() {
  try {
    const stored = localStorage.getItem("sw_theme");
    return THEMES.some((t) => t.id === stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function nextTheme(current) {
  const i = THEMES.findIndex((t) => t.id === current);
  return THEMES[(i + 1) % THEMES.length].id;
}
