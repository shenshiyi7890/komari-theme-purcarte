import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { PublicInfo } from "@/types/node.d";
import { ConfigContext } from "./ConfigContext";
import { DEFAULT_CONFIG, type ConfigOptions, type SiteStatus } from "./default";
import { apiService, getWsService } from "@/services/api";
import Loading from "@/components/loading";
import { defaultTexts, otherTexts } from "./locales";
import { mergeTexts, deepMerge } from "@/utils/localeUtils";
import { resolveThemeConfig, type ThemeSettings } from "./normalize";
import { getActiveConfig } from "./runtime";

// 配置提供者属性类型
interface ConfigProviderProps {
  children: ReactNode;
}

/**
 * 配置提供者组件，用于将配置传递给子组件
 */
export function ConfigProvider({ children }: ConfigProviderProps) {
  const [publicSettings, setPublicSettings] = useState<PublicInfo | null>(null);
  const [config, setConfig] = useState<ConfigOptions | null>(null);
  const [siteStatus, setSiteStatus] = useState<SiteStatus>("public");
  const [previewConfig, setPreviewConfig] = useState<ConfigOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLoaded, setIsLoaded] = useState(false);
  const loadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadConfig = useCallback(async () => {
    try {
      const { status, publicInfo } = await apiService.checkSiteStatus();
      setSiteStatus(status);
      setPublicSettings(publicInfo);

      let mergedConfig: ConfigOptions;
      if (publicInfo) {
        const themeSettings =
          (publicInfo.theme_settings as ThemeSettings) || {};
        mergedConfig = {
          ...resolveThemeConfig(themeSettings),
          titleText:
            themeSettings.titleText ||
            publicInfo.sitename ||
            DEFAULT_CONFIG.titleText,
        };
      } else {
        mergedConfig = DEFAULT_CONFIG;
      }
      setConfig(mergedConfig);

      // Initialize / toggle RPC
      let nextUseRpc = false;
      if (mergedConfig.enableJsonRPC2Api) {
        const versionInfo = await apiService.getVersion();
        if (versionInfo && versionInfo.version) {
          const match = versionInfo.version.match(/(\d+)\.(\d+)\.(\d+)/);
          if (match) {
            const [, major, minor, patch] = match.map(Number);
            if (
              major > 1 ||
              (major === 1 && minor > 0) ||
              (major === 1 && minor === 0 && patch >= 7)
            ) {
              nextUseRpc = true;
            }
          }
        }
      }

      const wsService = getWsService();
      const rpcChanged = wsService.useRpc !== nextUseRpc;
      apiService.useRpc = nextUseRpc;
      wsService.useRpc = nextUseRpc;
      if (nextUseRpc) {
        console.log("RPC has been enabled for API and WebSocket.");
      }
      if (rpcChanged && wsService.isConnectedOrConnecting()) {
        wsService.disconnect();
        wsService.connect();
      }
    } catch (error) {
      console.error("Failed to initialize site:", error);
      setConfig(DEFAULT_CONFIG);
      setSiteStatus("public");
    } finally {
      setLoading(false);
      if (loadTimerRef.current !== null) {
        clearTimeout(loadTimerRef.current);
      }
      loadTimerRef.current = setTimeout(() => {
        loadTimerRef.current = null;
        setIsLoaded(true);
      }, 300);
    }
  }, []);

  useEffect(() => {
    loadConfig();
    return () => {
      if (loadTimerRef.current !== null) {
        clearTimeout(loadTimerRef.current);
        loadTimerRef.current = null;
      }
    };
  }, [loadConfig]);

  const texts = useMemo(() => {
    const activeConfig = getActiveConfig(
      config || DEFAULT_CONFIG,
      previewConfig
    );
    const baseTexts = activeConfig?.customTexts
      ? mergeTexts(defaultTexts, activeConfig.customTexts)
      : defaultTexts;
    return deepMerge(baseTexts, otherTexts);
  }, [config, previewConfig]);

  const updatePreviewConfig = useCallback(
    (newConfig: Partial<ConfigOptions> | null) => {
      setPreviewConfig(
        newConfig === null ? null : resolveThemeConfig(newConfig)
      );
    },
    []
  );

  const reloadConfig = useCallback(async () => {
    setLoading(true);
    await loadConfig();
  }, [loadConfig]);

  const activeConfig = useMemo(
    () => getActiveConfig(config || DEFAULT_CONFIG, previewConfig),
    [config, previewConfig]
  );

  const resolvedTitleText =
    activeConfig.titleText ||
    publicSettings?.sitename ||
    DEFAULT_CONFIG.titleText;

  if (!isLoaded || !config) {
    return (
      <Loading text="加载配置中..." className={!loading ? "fade-out" : ""} />
    );
  }

  return (
    <ConfigContext.Provider
      value={{
        ...activeConfig,
        titleText: resolvedTitleText,
        publicSettings,
        siteStatus,
        texts,
        previewConfig,
        updatePreviewConfig,
        reloadConfig,
      }}>
      {children}
    </ConfigContext.Provider>
  );
}
