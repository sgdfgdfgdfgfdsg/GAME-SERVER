export function normalizeCmsSlug(value) {
  if (value === "/") return "/";
  const raw = String(value ?? "").trim().toLowerCase().replace(/^\\/+|\\/+$/g, "");
  if (!raw || raw.length > 96) return "";
  const segments = raw.split("/");
  if (segments.some((segment) => !segment)) return "";
  const normalized = segments.map((segment) => segment
    .replace(/[^a-z0-9а-яё-]+/gi, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, ""));
  if (normalized.some((segment) => !segment || !/^[a-z0-9а-яё-]+$/i.test(segment))) return "";
  return normalized.join("/");
}
