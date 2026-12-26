import { createColorScheme, createLocalStorage, createPreference } from "@ui-sdk/core";

const schemes = ["omahti", "himakom"] as const;

// The mode is "system" unless an explicit choice is saved under the key
// next-themes used, so existing visitors keep theirs.
export const themeMode = createColorScheme({
  storage: createLocalStorage("curriculum-theme"),
  global: true,
});

export const lightThemePreference = createPreference({
  values: schemes,
  defaultValue: "omahti",
  attribute: "data-light-theme",
  global: true,
  storage: createLocalStorage("g13-theme-light"),
});

export const darkThemePreference = createPreference({
  values: schemes,
  defaultValue: "omahti",
  attribute: "data-dark-theme",
  global: true,
  storage: createLocalStorage("g13-theme-dark"),
});

export const blurPreference = createPreference({
  values: ["on", "off"],
  defaultValue: "on",
  attribute: "data-blur",
  global: true,
  storage: createLocalStorage("g13-blur"),
});

export const cursorPreference = createPreference({
  values: ["default", "pointer"],
  defaultValue: "default",
  attribute: "data-cursor",
  global: true,
  storage: createLocalStorage("g13-cursor"),
});

// The dark styles select on the `.dark` class (design-tokens.css), which the
// preference layer cannot write: preferencesScript only sets data-*
// attributes. This applies the saved mode and blur flag before the first paint.
export const darkModeScript = `try{var theme=localStorage.getItem("curriculum-theme");document.documentElement.classList.toggle("dark",theme==="dark"||(theme!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))}catch(e){}`;
export const blurScript = `try{if(localStorage.getItem("g13-blur")==="off")document.documentElement.setAttribute("data-no-blur","")}catch{}`;
