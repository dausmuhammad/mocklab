"use client";
import { useState } from "react";
import { Empty, Pagination, Table } from "antd";
import styles from "./ResponsiveTable.module.css";
import MobileCard from "./MobileCard";

export default function ResponsiveTable({ dataSource = [], columns = [], rowKey = "id", pagination, onChange, locale, mobileSummary, mobileActions, ...props }) {
  const [page, setPage] = useState(1);
  const config = pagination === false ? null : pagination || {};
  const pageSize = config?.pageSize || 10;
  const total = config?.total ?? dataSource.length;
  const current = Math.max(1, Math.min(config?.current ?? page, Math.ceil(total / pageSize) || 1));
  const rows = !config || config.total !== undefined ? dataSource : dataSource.slice((current - 1) * pageSize, current * pageSize);
  function change(next, size = pageSize) {
    setPage(next);
    onChange?.({ ...config, current: next, pageSize: size }, {}, {}, { action: "paginate", currentDataSource: dataSource });
  }
  return <>
    <div className={styles.desktop}><Table {...props} dataSource={dataSource} columns={columns} rowKey={rowKey} locale={locale} pagination={config ? { ...config, current } : false} onChange={(p, filters, sorter, extra) => { setPage(p.current || 1); onChange?.(p, filters, sorter, extra); }} /></div>
    <div className={styles.mobile}>
      {!rows.length ? (locale?.emptyText || <Empty description="Belum ada data." />) : <div className={styles.cards} role="list" aria-label="Daftar data">
        {rows.map((record, index) => <article role="listitem" key={typeof rowKey === "function" ? rowKey(record) : record[rowKey]}>
          <MobileCard title={record.path ? <code>{record.method} {record.path}</code> : record.name || "Detail"}
            subtitle={mobileSummary ? mobileSummary(record) : record.path ? record.name : record.slug}
            actions={mobileActions?.(record)}>
          {columns.filter(column => !column.hidden && !column.mobileHidden).map((column, columnIndex) => {
            const value = Array.isArray(column.dataIndex) ? column.dataIndex.reduce((item, key) => item?.[key], record) : record[column.dataIndex];
            return <div className={styles.field} key={column.key || column.dataIndex || columnIndex}>
              <div className={styles.label}>{column.title || "Tindakan"}</div>
              <div className={styles.value}>{column.render ? column.render(value, record, index) : value ?? "—"}</div>
            </div>;
          })}
          </MobileCard>
        </article>)}
      </div>}
      {config && (!config.hideOnSinglePage || total > pageSize) && <Pagination {...config} current={current} pageSize={pageSize} total={total} onChange={change} simple showSizeChanger={false} className={styles.pagination} />}
    </div>
  </>;
}
