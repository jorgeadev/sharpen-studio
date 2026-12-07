import { api } from "@/lib/api";

/** Settings worth knowing in a bug report. Paths are left out on purpose. */
const SETTINGS = [
  "selectedModelId",
  "scale",
  "saveImageAs",
  "compression",
  "tileSize",
  "gpuId",
  "ttaMode",
  "doubleUpscayl",
  "useCustomWidth",
  "customWidth",
  "overwrite",
  "copyMetadata",
  "rememberOutputFolder",
  "language",
] as const;

const LOG_LINES = 200;

function setting(key: string): string {
  const raw = localStorage.getItem(key);
  if (raw === null) return "(default)";
  try {
    return JSON.stringify(JSON.parse(raw));
  } catch {
    return raw;
  }
}

function flatten(info: Record<string, unknown> | null): string[] {
  if (!info) return ["(not available)"];
  return Object.entries(info).flatMap(([key, value]) =>
    value && typeof value === "object"
      ? Object.entries(value as Record<string, unknown>).map(([k, v]) => `${key}.${k}: ${v}`)
      : [`${key}: ${value}`],
  );
}

/**
 * A plain-text report for bug reports: version, system, settings and the
 * recent log. It only goes to the clipboard; nothing is sent anywhere.
 */
export async function buildDiagnostics(log: string[]): Promise<string> {
  const [version, info] = await Promise.all([
    api.getAppVersion().catch(() => null),
    api.getSystemInfo().catch(() => null),
  ]);
  const customModels = localStorage.getItem("customModelsPath");
  return [
    `Sharpen Studio ${version ?? "unknown"} (${api.kind})`,
    `Generated: ${new Date().toISOString()}`,
    "",
    "## System",
    ...flatten(info as Record<string, unknown> | null),
    "",
    "## Settings",
    ...SETTINGS.map((key) => `${key}: ${setting(key)}`),
    `customModelsFolder: ${customModels && customModels !== "null" ? "set" : "not set"}`,
    "",
    `## Log (last ${Math.min(log.length, LOG_LINES)} lines)`,
    ...(log.length ? log.slice(-LOG_LINES) : ["(empty)"]),
  ].join("\n");
}
