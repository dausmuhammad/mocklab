"use client";
import { Children, cloneElement, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { App, Button, Empty, Input } from "antd";
import { ArrowLeftOutlined, ArrowRightOutlined, CopyOutlined, SearchOutlined } from "@ant-design/icons";
import styles from "./UserGuide.module.css";
import MobileCard from "./MobileCard";

function subscribeHash(callback) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}
const getHash = () => window.location.hash.slice(1);
const getServerHash = () => "";

function GuideTable({ children }) {
  const parts = Children.toArray(children);
  const head = parts.find(part => part.type === "thead");
  const row = Children.toArray(head?.props.children)[0];
  const labels = Children.toArray(row?.props.children).map(cell => cell.props.children);
  const content = parts.map(part => part.type !== "tbody" ? part : cloneElement(part, {}, Children.toArray(part.props.children).map(row => cloneElement(row, {}, Children.toArray(row.props.children).map((cell, index) => cloneElement(cell, { "data-label": labels[index] }, <span className={styles.cellValue}>{cell.props.children}</span>))))));
  const body = parts.find(part => part.type === "tbody");
  const text = value => typeof value === "string" || typeof value === "number" ? String(value) : Children.toArray(value).map(child => child?.props ? text(child.props.children) : String(child)).join("");
  return <div className={styles.tableContainer}>
    <div className={styles.tableScroll}><table>{content}</table></div>
    <div className={styles.guideMobile}>{Children.toArray(body?.props.children).map((row, index) => {
      const cells = Children.toArray(row.props.children);
      const title = cells.slice(0, labels.length > 2 ? 2 : 1).map(cell => text(cell.props.children)).join(" · ");
      return <MobileCard key={index} title={title}>{cells.map((cell, i) => <div className={styles.cardField} key={i}><strong>{labels[i]}</strong><div>{cell.props.children}</div></div>)}</MobileCard>;
    })}</div>
  </div>;
}

function Example({ children }) {
  const { message } = App.useApp();
  const text = children?.props?.children;
  return <div className={styles.example}>
    {typeof text === "string" && <Button size="small" type="text" icon={<CopyOutlined />} className={styles.copy} onClick={async () => {
      try { await navigator.clipboard.writeText(text); message.success("Contoh disalin."); }
      catch { message.error("Clipboard tidak tersedia. Salin contoh secara manual."); }
    }}>Salin</Button>}
    <pre>{children}</pre>
  </div>;
}
export default function UserGuide({ sections = [] }) {
  const titleRef = useRef(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [topicsOpen, setTopicsOpen] = useState(false);
  const hash = useSyncExternalStore(subscribeHash, getHash, getServerHash);
  const filtered = useMemo(() => {
    const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return sections.filter(s => words.every(word => `${s.title} ${s.content}`.toLowerCase().includes(word))).sort((a, b) => Number(b.title.toLowerCase().includes(words.join(" "))) - Number(a.title.toLowerCase().includes(words.join(" "))));
  }, [sections, query]);
  const active = filtered.find(s => s.id === (selected || hash)) || filtered[0];
  const index = sections.findIndex(s => s.id === active?.id);
  function select(section) {
    setSelected(section.id);
    setTopicsOpen(false);
    window.history.replaceState(null, "", `#${section.id}`);
    requestAnimationFrame(() => {
      titleRef.current?.scrollIntoView({ block: "start" });
      titleRef.current?.focus({ preventScroll: true });
    });
  }
  const content = active?.content || "";
  return <>
    <div className={styles.header}><div><h1>Panduan penggunaan</h1><p>Langkah penggunaan, contoh request, dan penanganan error.</p></div><Link href="/project-new"><Button type="primary">Buat proyek</Button></Link></div>
    <div className={styles.layout}>
      <aside className={styles.topics} aria-label="Topik panduan">
        <Input aria-label="Cari panduan" prefix={<SearchOutlined />} placeholder="Cari API key, CORS, 422..." value={query} onChange={e => { setQuery(e.target.value); setTopicsOpen(Boolean(e.target.value.trim())); }} allowClear />
        <Button className={styles.toggleTopics} aria-controls="daftar-topik" aria-expanded={topicsOpen} onClick={() => setTopicsOpen(!topicsOpen)}>
          {topicsOpen ? "Sembunyikan topik" : `Lihat ${filtered.length} topik`}
        </Button>
        <nav id="daftar-topik" className={topicsOpen ? styles.topicsOpen : styles.topicsClosed}>{filtered.map(s => <button key={s.id} className={active?.id === s.id ? styles.active : ""} aria-current={active?.id === s.id ? "page" : undefined} onClick={() => select(s)}>{s.title}</button>)}</nav>
      </aside>
      <article className={styles.article} aria-label="Isi panduan">
        {!active ? <Empty description="Tidak ada topik yang cocok. Coba kata lain." /> : <>
          <h2 ref={titleRef} tabIndex={-1}>{active.title}</h2>
          <Markdown remarkPlugins={[remarkGfm]} skipHtml components={{
            pre: Example,
            table: GuideTable,
            a: ({ href, children }) => {
              if (href?.startsWith("#")) { const target = sections.find(s => s.id === href.slice(1)); return target ? <button className={styles.inlineLink} onClick={() => select(target)}>{children}</button> : <span>{children}</span>; }
              if (href?.endsWith(".md")) return <span>{children}</span>;
              return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
            },
          }}>{content}</Markdown>
          {!query && <div className={styles.pagination}>
            <Button icon={<ArrowLeftOutlined />} disabled={index === 0} onClick={() => select(sections[index - 1])}>Sebelumnya</Button>
            <Button icon={<ArrowRightOutlined />} iconPlacement="end" disabled={index === sections.length - 1} onClick={() => select(sections[index + 1])}>Berikutnya</Button>
          </div>}
        </>}
      </article>
    </div>
  </>;
}
