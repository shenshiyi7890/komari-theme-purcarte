import { useState, useEffect, useRef, createContext, useContext } from "react";
import { useIsMobile } from "@/hooks/useMobile";
import { useAppConfig } from "@/config";
import { DEFAULT_CONFIG, allAppearance, allColors } from "@/config/default";
import type { AppearanceType, ColorType, ViewModeType } from "@/config/default";

const allViewModes: ViewModeType[] = ["grid", "table", "compact"];

type themeAppearanceType = "light" | "dark";
const defaultThemeAppearance: themeAppearanceType = "light";

export interface ThemeContextType {
  appearance: themeAppearanceType;
  rawAppearance: AppearanceType;
  setAppearance: (appearance: AppearanceType) => void;
  color: ColorType;
  setColor: (color: ColorType) => void;
  viewMode: ViewModeType;
  setViewMode: (mode: ViewModeType) => void;
  statusCardsVisibility: {
    currentTime: boolean;
    currentOnline: boolean;
    regionOverview: boolean;
    trafficOverview: boolean;
    networkSpeed: boolean;
  };
  setStatusCardsVisibility: (
    visibility: Partial<ThemeContextType["statusCardsVisibility"]>
  ) => void;
}

export const ThemeContext = createContext<ThemeContextType>({
  appearance: defaultThemeAppearance,
  rawAppearance: DEFAULT_CONFIG.selectedDefaultAppearance as AppearanceType,
  setAppearance: () => {},
  color: DEFAULT_CONFIG.selectThemeColor as ColorType,
  setColor: () => {},
  viewMode: DEFAULT_CONFIG.selectedDefaultView as ViewModeType,
  setViewMode: () => {},
  statusCardsVisibility: {
    currentTime: true,
    currentOnline: true,
    regionOverview: true,
    trafficOverview: true,
    networkSpeed: true,
  },
  setStatusCardsVisibility: () => {},
});

/**
 * 将 Radix UI 的 "system" 外观转换为实际的 "light" 或 "dark" 外观
 * @param appearance - 上下文中的外观设置（"light"、"dark" 或 "system"）。
 * 返回 Radix UI 已解析的外观（ "light" 或 "dark"）
 */
export const useSystemTheme = (
  appearance: AppearanceType
): themeAppearanceType => {
  const [systemTheme, setSystemTheme] = useState<themeAppearanceType>(() => {
    // Initial system theme detection
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    }
    return "light";
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) {
      return;
    }

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const handleChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? "dark" : "light");
    };

    // Add listener for system theme changes
    mediaQuery.addEventListener("change", handleChange);

    // Cleanup
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  // Return the resolved theme
  if (appearance === "system") {
    return systemTheme;
  }

  return appearance as themeAppearanceType;
};

const readStoredValue = <T>(
  key: string,
  validator?: (value: any) => value is T
): { found: boolean; value?: T } => {
  try {
    const storedValue = localStorage.getItem(key);
    if (storedValue !== null) {
      const parsedValue = JSON.parse(storedValue);
      if (!validator || validator(parsedValue)) {
        return { found: true, value: parsedValue as T };
      }
    }
  } catch (error) {
    console.error("Error parsing stored state:", error);
  }
  return { found: false };
};

const useStoredState = <T>(
  key: string,
  defaultValue: T,
  validator?: (value: any) => value is T
): [T, React.Dispatch<React.SetStateAction<T>>, boolean] => {
  const { enableLocalStorage } = useAppConfig();
  const initialRef = useRef<{ found: boolean; value?: T } | null>(null);
  if (initialRef.current === null) {
    initialRef.current = enableLocalStorage
      ? readStoredValue(key, validator)
      : { found: false };
  }

  const [state, setState] = useState<T>(() =>
    initialRef.current?.found
      ? (initialRef.current.value as T)
      : defaultValue
  );

  useEffect(() => {
    if (enableLocalStorage) {
      try {
        localStorage.setItem(key, JSON.stringify(state));
      } catch (error) {
        console.error("Error setting stored state:", error);
      }
    }
  }, [key, state, enableLocalStorage]);

  return [state, setState, initialRef.current.found];
};

export const useThemeManager = () => {
  const {
    enableLocalStorage,
    selectedDefaultAppearance,
    selectThemeColor,
    selectedDefaultView,
    selectMobileDefaultView,
  } = useAppConfig();
  const defaultstatusCardsVisibility = useAppConfig().statusCardsVisibility;
  const isMobile = useIsMobile();

  const [appearance, setAppearance] = useStoredState<AppearanceType>(
    "appearance",
    selectedDefaultAppearance,
    (v): v is AppearanceType => allAppearance.includes(v)
  );

  const [color, setColor] = useStoredState<ColorType>(
    "color",
    selectThemeColor,
    (v): v is ColorType => allColors.includes(v)
  );

  const defaultViewForViewport: ViewModeType =
    isMobile && selectMobileDefaultView
      ? selectMobileDefaultView
      : selectedDefaultView;

  const [viewMode, setViewMode, hasStoredViewMode] =
    useStoredState<ViewModeType>(
      "nodeViewMode",
      defaultViewForViewport,
      (v): v is ViewModeType => allViewModes.includes(v)
    );

  const prevDefaultsRef = useRef({
    enableLocalStorage,
    selectedDefaultAppearance,
    selectThemeColor,
    selectedDefaultView,
    selectMobileDefaultView,
    isMobile,
  });

  useEffect(() => {
    const prev = prevDefaultsRef.current;
    const configViewChanged =
      prev.selectedDefaultView !== selectedDefaultView ||
      prev.selectMobileDefaultView !== selectMobileDefaultView;
    const viewportChanged = prev.isMobile !== isMobile;

    if (!enableLocalStorage || configViewChanged || (viewportChanged && !hasStoredViewMode)) {
      setViewMode(defaultViewForViewport);
    }

    if (!enableLocalStorage || prev.selectThemeColor !== selectThemeColor) {
      setColor(selectThemeColor);
    }

    if (
      !enableLocalStorage ||
      prev.selectedDefaultAppearance !== selectedDefaultAppearance
    ) {
      setAppearance(selectedDefaultAppearance);
    }

    prevDefaultsRef.current = {
      enableLocalStorage,
      selectedDefaultAppearance,
      selectThemeColor,
      selectedDefaultView,
      selectMobileDefaultView,
      isMobile,
    };
  }, [
    enableLocalStorage,
    selectedDefaultAppearance,
    selectThemeColor,
    selectedDefaultView,
    selectMobileDefaultView,
    isMobile,
    defaultViewForViewport,
    hasStoredViewMode,
    setViewMode,
    setColor,
    setAppearance,
  ]);

  const [statusCardsVisibility, setStatusCardsVisibility] = useStoredState(
    "statusCardsVisibility",
    (() => {
      const visibility: { [key: string]: boolean } = {};
      defaultstatusCardsVisibility.split(",").forEach((item) => {
        const [key, value] = item.split(":");
        if (key) {
          visibility[key.trim()] = value?.trim() === "true";
        }
      });
      return visibility as ThemeContextType["statusCardsVisibility"];
    })()
  );

  const handleSetStatusCardsVisibility = (
    newVisibility: Partial<ThemeContextType["statusCardsVisibility"]>
  ) => {
    setStatusCardsVisibility((prev) => ({ ...prev, ...newVisibility }));
  };

  const resolvedAppearance = useSystemTheme(appearance);

  return {
    appearance: resolvedAppearance,
    rawAppearance: appearance,
    setAppearance,
    color,
    setColor,
    viewMode,
    setViewMode,
    statusCardsVisibility,
    setStatusCardsVisibility: handleSetStatusCardsVisibility,
  };
};
export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};
