import {
  allAppearance,
  allColors,
  DEFAULT_CONFIG,
  type ConfigOptions,
} from "./default.js";

export type ThemeSettings = {
  [Key in keyof ConfigOptions]?: ConfigOptions[Key] | null;
} & {
  backgroundAlignment?: string | null;
  backagroundAlignment?: string | null;
  [key: string]: unknown;
};

const VALID_VIEW_MODES = new Set(["grid", "table", "compact"]);
const VALID_HEADER_STYLES = new Set(["fixed", "levitation"]);
const VALID_FOOTER_STYLES = new Set([
  "fixed",
  "levitation",
  "followContent",
  "hidden",
]);
const VALID_TRAFFIC_STYLES = new Set(["circular", "linear"]);
const VALID_COLORS = new Set<string>(allColors);
const VALID_APPEARANCES = new Set<string>(allAppearance);

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isValidConfigValue = (
  key: keyof ConfigOptions,
  value: unknown
): boolean => {
  if (value === null || value === undefined) return false;
  if (key === "visualPreset") {
    return value === "purcarte" || value === "nezha";
  }
  if (key === "selectThemeColor") {
    return typeof value === "string" && VALID_COLORS.has(value);
  }
  if (key === "selectedDefaultAppearance") {
    return typeof value === "string" && VALID_APPEARANCES.has(value);
  }
  if (key === "selectedDefaultView" || key === "selectMobileDefaultView") {
    return typeof value === "string" && VALID_VIEW_MODES.has(value);
  }
  if (key === "selectedHeaderStyle") {
    return typeof value === "string" && VALID_HEADER_STYLES.has(value);
  }
  if (key === "selectedFooterStyle") {
    return typeof value === "string" && VALID_FOOTER_STYLES.has(value);
  }
  if (key === "selectTrafficProgressStyle") {
    return typeof value === "string" && VALID_TRAFFIC_STYLES.has(value);
  }
  if (typeof DEFAULT_CONFIG[key] === "number") {
    return typeof value === "number" && Number.isFinite(value);
  }
  return typeof value === typeof DEFAULT_CONFIG[key];
};

const getValidAlignment = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim().length > 0 ? value : undefined;

export const normalizeThemeSettings = (
  themeSettings: unknown
): Partial<ConfigOptions> => {
  if (!isObject(themeSettings)) return {};

  const settings: Partial<ConfigOptions> = {};

  for (const key of Object.keys(DEFAULT_CONFIG) as Array<keyof ConfigOptions>) {
    if (key === "backgroundAlignment") continue;
    const value = themeSettings[key];
    if (isValidConfigValue(key, value)) {
      (settings as unknown as Record<string, unknown>)[key] = value;
    }
  }

  const correctedAlignment = getValidAlignment(
    themeSettings.backgroundAlignment
  );
  const legacyAlignment = getValidAlignment(
    themeSettings.backagroundAlignment
  );
  const backgroundAlignment = correctedAlignment ?? legacyAlignment;

  return backgroundAlignment === undefined
    ? settings
    : { ...settings, backgroundAlignment };
};

export const resolveThemeConfig = (themeSettings: unknown): ConfigOptions => ({
  ...DEFAULT_CONFIG,
  ...normalizeThemeSettings(themeSettings),
});

export const normalizeThemeConfig = resolveThemeConfig;
