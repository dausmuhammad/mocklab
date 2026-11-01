"use client";
import { DownOutlined } from "@ant-design/icons";
import styles from "./MobileCard.module.css";

export default function MobileCard({ title, subtitle, children }) {
  return <details className={styles.card}>
    <summary className={styles.summary}>
      <span className={styles.heading}><strong>{title}</strong>{subtitle && <span>{subtitle}</span>}</span>
      <DownOutlined className={styles.arrow} />
    </summary>
    <div className={styles.body}>{children}</div>
  </details>;
}
