import { type ReactNode, useCallback, useMemo, useEffect } from "react";
import { useAppConfig } from "@/config/hooks";
import { useIsMobile } from "@/hooks/useMobile";
import { useTheme } from "@/hooks/useTheme";
import { getBlurCssValue } from "@/config/runtime";

const isSafeUrl = (url: string): boolean => {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
};

const formatCssUrl = (url: string): string => {
  if (!isSafeUrl(url)) return "none";
  const escaped = url.trim().replace(/["\\]/g, "\\$&");
  return `url("${escaped}")`;
};

const sanitizeCssColor = (color: string): string | null => {
  const trimmed = color.trim();
  if (!trimmed || /[;{}]/.test(trimmed)) return null;
  if (
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    !CSS.supports("color", trimmed)
  ) {
    return null;
  }
  return trimmed;
};

export function DynamicContent({ children }: { children: ReactNode }) {
  const config = useAppConfig();
  const isMobile = useIsMobile();
  const { appearance } = useTheme();

  const getUrlFromConfig = useCallback(
    (urls: string) => {
      if (!urls) return "";
      const urlList = urls.split("|").map((u) => u.trim());
      if (urlList.length > 1) {
        return appearance === "dark" ? urlList[1] : urlList[0];
      }
      return urlList[0];
    },
    [appearance]
  );

  const imageUrl = useMemo(() => {
    if (!config) return "";
    const { backgroundImage, backgroundImageMobile } = config;
    return isMobile && backgroundImageMobile
      ? getUrlFromConfig(backgroundImageMobile)
      : getUrlFromConfig(backgroundImage);
  }, [config, isMobile, getUrlFromConfig]);

  const videoUrl = useMemo(() => {
    if (!config || !config.enableVideoBackground) return "";
    const { videoBackgroundUrl, videoBackgroundUrlMobile } = config;
    return isMobile && videoBackgroundUrlMobile
      ? getUrlFromConfig(videoBackgroundUrlMobile)
      : getUrlFromConfig(videoBackgroundUrl);
  }, [config, isMobile, getUrlFromConfig]);

  useEffect(() => {
    if (!config) return;
    const rootStyle = document.documentElement.style;
    const { enableBlur, blurValue, blurBackgroundColor } = config;

    rootStyle.setProperty("--body-background-url", formatCssUrl(imageUrl));
    rootStyle.setProperty(
      "--purcarte-blur",
      getBlurCssValue(enableBlur, blurValue)
    );

    const colors = blurBackgroundColor.split("|").map((color) => color.trim());
    const lightColor = sanitizeCssColor(colors[0] || "");
    const darkColor = sanitizeCssColor(colors[1] || colors[0] || "");

    if (lightColor) {
      rootStyle.setProperty("--card-light", lightColor);
    } else {
      rootStyle.removeProperty("--card-light");
    }

    if (darkColor) {
      rootStyle.setProperty("--card-dark", darkColor);
    } else {
      rootStyle.removeProperty("--card-dark");
    }
  }, [config, imageUrl]);

  useEffect(() => {
    document.documentElement.dataset.visualPreset = config.visualPreset;

    return () => {
      if (
        document.documentElement.dataset.visualPreset === config.visualPreset
      ) {
        delete document.documentElement.dataset.visualPreset;
      }
    };
  }, [config.visualPreset]);

  useEffect(() => {
    const imageBackground = document.getElementById("image-background");
    const videoBackground = document.getElementById(
      "video-background"
    ) as HTMLVideoElement | null;
    const [rawSize, rawPosition] = (config.backgroundAlignment || "cover,top")
      .split(",")
      .map((s) => s.trim());
    const size = rawSize || "cover";
    const position = rawPosition || "top";

    if (imageBackground) {
      imageBackground.style.backgroundImage = formatCssUrl(imageUrl);
      imageBackground.style.backgroundSize =
        size === "fill" ? "100% 100%" : size;
      imageBackground.style.backgroundPosition = position;
    }

    if (videoBackground) {
      if (config.enableVideoBackground && isSafeUrl(videoUrl)) {
        if (videoBackground.getAttribute("src") !== videoUrl) {
          videoBackground.src = videoUrl;
        }
        videoBackground.style.objectFit = size;
        videoBackground.style.objectPosition = position;
        videoBackground.style.display = "block";
        void videoBackground.play?.().catch(() => undefined);
      } else {
        videoBackground.pause?.();
        if (videoBackground.hasAttribute("src")) {
          videoBackground.removeAttribute("src");
          videoBackground.load?.();
        }
        videoBackground.style.display = "none";
      }
    }
  }, [
    imageUrl,
    videoUrl,
    config.backgroundAlignment,
    config.enableVideoBackground,
  ]);

  return (
    <div className="fade-in" data-visual-preset={config.visualPreset}>
      {children}
    </div>
  );
}
