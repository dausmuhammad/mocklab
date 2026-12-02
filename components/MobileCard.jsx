"use client";
import { DownOutlined } from "@ant-design/icons";
import styles from "./MobileCard.module.css";

export default function MobileCard({ title, subtitle, actions, children }) {
  const heading = <span className={styles.heading}><strong>{title}</strong>{subtitle && <span>{subtitle}</span>}</span>;
  if (actions) return <div className={styles.card}>
    <div className={styles.preview}>{heading}<div className={styles.actions}>{actions}</div></div>
    <details>
      <summary className={styles.summary}>Informasi tambahan <DownOutlined className={styles.arrow} /></summary>
      <div className={styles.body}>{children}</div>
    </details>
  </div>;
  return <details className={styles.card}>
    <summary className={styles.summary}>
      {heading}
      <DownOutlined className={styles.arrow} />
    </summary>
    <div className={styles.body}>{children}</div>
  </details>;
}
