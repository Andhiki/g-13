import { Preferences, usePreference } from "@ui-sdk/react/preferences";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { cursorPreference } from "./cursor-preference";
import {
  blurPreference,
  darkThemePreference,
  lightThemePreference,
  themeMode,
} from "./theme-preferences";

export type ThemeScheme = "omahti" | "himakom";
export type ThemeMode = "light" | "dark";

export function AppPreferences({ children }: { children: ReactNode }) {
  useEffect(() => {
    const applyBlur = ({ value }: { value: "on" | "off" }) => {
      document.documentElement.toggleAttribute("data-no-blur", value === "off");
    };
    const applyCursor = ({ value }: { value: "default" | "pointer" }) => {
      document.documentElement.style.setProperty("--interactive-cursor", value);
    };
    const syncThemeColor = () => {
      const color =
        themeMode.get().resolved === "dark"
          ? darkThemePreference.get().value === "himakom"
            ? "#191827"
            : "#171717"
          : "#ffffff";
      for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
        meta.content = color;
      }
    };
    const syncMode = () => {
      document.documentElement.classList.toggle("dark", themeMode.get().resolved === "dark");
      syncThemeColor();
    };
    const stopMode = themeMode.subscribe(syncMode);
    const stopThemeColor = darkThemePreference.subscribe(syncThemeColor);
    const stopBlur = blurPreference.subscribe(applyBlur);
    const stopCursor = cursorPreference.subscribe(applyCursor);
    applyCursor(cursorPreference.get());
    syncMode();
    return () => {
      stopMode();
      stopThemeColor();
      stopBlur();
      stopCursor();
    };
  }, []);

  return (
    <Preferences
      preferences={[
        themeMode,
        lightThemePreference,
        darkThemePreference,
        blurPreference,
        cursorPreference,
      ]}
    >
      {children}
    </Preferences>
  );
}

export function useThemePreference() {
  const light = usePreference(lightThemePreference);
  const dark = usePreference(darkThemePreference);
  return {
    schemes: { light: light.value, dark: dark.value },
    setScheme: (mode: ThemeMode, scheme: ThemeScheme) =>
      (mode === "light" ? lightThemePreference : darkThemePreference).set(scheme),
  };
}

export function useThemeMode() {
  return usePreference(themeMode);
}
