"use client";
import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useSyncExternalStore,
} from "react";
import { App, ConfigProvider, theme } from "antd";
import idID from "antd/locale/id_ID";
const ThemeContext = createContext(null);
export const useThemeMode = () => useContext(ThemeContext);
let preferredTheme = "light";
function readTheme() {
  try {
    return window.localStorage.getItem("mocklab-theme") || preferredTheme;
  } catch {
    return preferredTheme;
  }
}
function subscribeTheme(callback) {
  window.addEventListener("storage", callback);
  window.addEventListener("mocklab-theme", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("mocklab-theme", callback);
  };
}
export default function Providers({ children }) {
  const dark =
    useSyncExternalStore(subscribeTheme, readTheme, () => "light") === "dark";
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  const setDark = useCallback((value) => {
    preferredTheme = value ? "dark" : "light";
    try {
      window.localStorage.setItem("mocklab-theme", preferredTheme);
    } catch {
      /* In-memory preference still works when storage is unavailable. */
    }
    window.dispatchEvent(new Event("mocklab-theme"));
  }, []);
  return (
    <ThemeContext.Provider value={{ dark, setDark }}>
      <ConfigProvider
        locale={idID}
        theme={{
          algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
          token: {
            colorPrimary: dark ? "#166534" : "#15803d",
            colorInfo: dark ? "#4ade80" : "#15803d",
            colorLink: dark ? "#4ade80" : "#15803d",
            colorSuccess: dark ? "#87dfbc" : "#11644e",
            borderRadius: 11,
            fontSize: 15,
            fontFamily: "var(--studio-font)",
            colorBgLayout: dark ? "#0a0a0a" : "#fafafa",
            colorBgContainer: dark ? "#171717" : "#ffffff",
            colorBgElevated: dark ? "#262626" : "#ffffff",
            colorText: dark ? "#fafafa" : "#0a0a0a",
            colorTextSecondary: dark ? "#a3a3a3" : "#737373",
            colorBorder: dark ? "#404040" : "#e5e5e5",
          },
          components: {
            Button: {
              controlHeight: 44,
              primaryColor: "#f0fdf4",
              primaryShadow: "none",
            },
            Input: { controlHeight: 44 },
            Select: { controlHeight: 44 },
            Card: { headerFontSize: 16 },
            Form: { itemMarginBottom: 14 },
            Table: { cellPaddingBlock: 10, cellPaddingBlockMD: 8 },
          },
        }}
      >
        <App>{children}</App>
      </ConfigProvider>
    </ThemeContext.Provider>
  );
}
