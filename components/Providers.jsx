"use client";
import {
  createContext,
  useContext,
  useCallback,
  useSyncExternalStore,
} from "react";
import { App, ConfigProvider, theme } from "antd";
import idID from "antd/locale/id_ID";
import { ProcessProvider } from "./ProcessFeedback";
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
            colorPrimary: dark ? "#9b8bff" : "#6154e8",
            colorInfo: dark ? "#9b8bff" : "#6154e8",
            colorSuccess: "#139b8a",
            borderRadius: 9,
            fontSize: 14,
            fontFamily: "Arial, Helvetica, sans-serif",
            colorBgLayout: dark ? "#101725" : "#f5f7fb",
            colorBgContainer: dark ? "#172133" : "#ffffff",
            colorBgElevated: dark ? "#1c2940" : "#ffffff",
            colorText: dark ? "#e5eaf4" : "#18243c",
            colorBorder: dark ? "#354159" : "#d9dfe9",
          },
          components: {
            Button: {
              controlHeight: 38,
              primaryColor: dark ? "#101725" : "#ffffff",
              primaryShadow: "0 3px 8px #6154e826",
            },
            Input: { controlHeight: 40 },
            Select: { controlHeight: 40 },
            Card: { headerFontSize: 16 },
          },
        }}
      >
        <App><ProcessProvider>{children}</ProcessProvider></App>
      </ConfigProvider>
    </ThemeContext.Provider>
  );
}
