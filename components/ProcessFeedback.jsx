"use client";
import { createContext, useCallback, useContext, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoadingOutlined } from "@ant-design/icons";
import { Spin, theme } from "antd";
import styles from "./ProcessFeedback.module.css";

const ProcessContext = createContext(null);

export function LoadingState({ label = "Memuat data…" }) {
  const { token } = theme.useToken();
  return (
    <div className={styles.loading} role="status" aria-live="polite" style={{ color: token.colorTextSecondary }}>
      <Spin indicator={<LoadingOutlined spin />} size="large" />
      <span>{label}</span>
    </div>
  );
}

export function ProcessProvider({ children }) {
  const [tasks, setTasks] = useState([]);
  const [navigating, startTransition] = useTransition();
  const { token } = theme.useToken();
  const begin = useCallback((label) => {
    const id = Symbol();
    setTasks((current) => [...current, { id, label }]);
    let finished = false;
    return () => {
      if (finished) return;
      finished = true;
      setTasks((current) => current.filter((task) => task.id !== id));
    };
  }, []);
  const navigate = useCallback((action) => startTransition(action), []);
  const value = useMemo(() => ({ begin, navigate }), [begin, navigate]);
  const busy = tasks.length > 0 || navigating;
  return (
    <ProcessContext.Provider value={value}>
      <div aria-busy={busy} inert={busy ? true : undefined}>{children}</div>
      {busy && (
        <div className={styles.overlay} style={{ background: token.colorBgMask }}>
          <div className={styles.card} style={{ background: token.colorBgElevated, boxShadow: token.boxShadow }}>
            <LoadingState label={tasks.at(-1)?.label || "Membuka halaman…"} />
          </div>
        </div>
      )}
    </ProcessContext.Provider>
  );
}

export const useProcess = () => useContext(ProcessContext);

export function useProcessRouter() {
  const router = useRouter();
  const { navigate } = useProcess();
  return useMemo(() => ({
    ...router,
    push: (...args) => navigate(() => router.push(...args)),
    replace: (...args) => navigate(() => router.replace(...args)),
    back: () => navigate(() => router.back()),
    refresh: () => navigate(() => router.refresh()),
  }), [router, navigate]);
}

export function ProcessLink({ href, replace, scroll, children, ...props }) {
  const router = useProcessRouter();
  return (
    <Link {...props} href={href} replace={replace} scroll={scroll} onNavigate={(event) => {
      event.preventDefault();
      router[replace ? "replace" : "push"](href, { scroll });
    }}>
      {children}
    </Link>
  );
}
