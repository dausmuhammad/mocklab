"use client";
import { playgroundHeaders } from "@/lib/playground";
import { Fragment, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LoadingState, ProcessLink as Link, useProcess, useProcessRouter as useRouter } from "./ProcessFeedback";
import ResponsiveTable from "./ResponsiveTable";
import MobileCard from "./MobileCard";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Alert,
  App,
  Avatar,
  Badge,
  Breadcrumb,
  Button,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Spin,
  Space,
  Switch,
  Tabs,
  Tag,
  Tooltip,
} from "antd";
import {
  BookOutlined,
  ApiOutlined,
  AppstoreOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CodeOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  ExperimentOutlined,
  ExportOutlined,
  FolderOpenOutlined,
  GlobalOutlined,
  HistoryOutlined,
  KeyOutlined,
  LogoutOutlined,
  MenuOutlined,
  MoonOutlined,
  MoreOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  SendOutlined,
  SettingOutlined,
  SunOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { useThemeMode } from "./Providers";
import s from "./Studio.module.css";
import JsonCode from "./JsonCode";
import RequestValidationFields from "./RequestValidationFields";
import { emptyRequestValidation } from "@/lib/request-validation";
const UserGuide = dynamic(() => import("./UserGuide"), { loading: () => <LoadingState label="Memuat panduan…" /> });

const methods = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const statusOptions = [
  { value: "all", label: "Semua status" },
  { value: "active", label: "Aktif" },
  { value: "inactive", label: "Nonaktif" },
];
const formatDate = (value) =>
  new Date(value).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
const pretty = (v) => JSON.stringify(v, null, 2);
async function call(path, method = "GET", body) {
  const response = await fetch(`/api/manage/${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw new Error("Server tidak dapat dihubungi. Periksa koneksi Anda.");
  });
  const data = await response
    .json()
    .catch(() => ({
      error: "Server tidak dapat memproses request. Coba lagi.",
    }));
  if (!response.ok) {
    const details = data.fields
      ?.slice(0, 3)
      .map((f) => `${f.path}: ${f.message}`)
      .join("; ");
    const error = new Error(
      `${data.error || "Operasi gagal."}${details ? ` ${details}` : ""}`,
    );
    error.fields = data.fields;
    throw error;
  }
  return data;
}
function useData(path) {
  const [state, setState] = useState({
    path,
    data: null,
    loading: true,
    error: "",
  });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    call(path)
      .then((data) => {
        if (active) setState({ path, data, loading: false, error: "" });
      })
      .catch((e) => {
        if (active)
          setState({ path, data: null, loading: false, error: e.message });
      });
    return () => {
      active = false;
    };
  }, [path, revision]);
  const reload = useCallback(() => {
    setState((v) => ({ ...v, loading: true, error: "" }));
    setRevision((v) => v + 1);
  }, []);
  return { ...state, loading: state.loading || state.path !== path, reload };
}
export function Method({ value }) {
  return <span className={`${s.method} ${s[value]}`}>{value}</span>;
}
function Failure({ error, retry }) {
  return (
    <Alert
      className={s.error}
      showIcon
      type="error"
      title="Data tidak dapat dimuat"
      description={error}
      action={
        <Button size="small" onClick={retry}>
          Coba lagi
        </Button>
      }
    />
  );
}
function Head({ eyebrow, title, description, children }) {
  return (
    <div className={s.pageHead}>
      <div>
        {eyebrow && <span className={s.eyebrow}>{eyebrow}</span>}
        <h1>{title}</h1>
        <p className={s.subtitle}>{description}</p>
      </div>
      {children}
    </div>
  );
}
function Panel({ title, extra, children, padded = false }) {
  return (
    <section className={s.panel}>
      <div className={s.panelHead}>
        <h2>{title}</h2>
        {extra}
      </div>
      <div className={padded ? s.panelBody : s.tableWrap}>{children}</div>
    </section>
  );
}
function Blank({ title, href, action }) {
  return (
    <div className={s.empty}>
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={title}>
        {href && (
          <Link href={href}>
            <Button type="primary" icon={<PlusOutlined />}>
              {action}
            </Button>
          </Link>
        )}
      </Empty>
    </div>
  );
}
function useCopy() {
  const { message } = App.useApp();
  return async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      message.success("Disalin ke clipboard.");
    } catch {
      message.error("Clipboard tidak tersedia. Salin teks secara manual.");
    }
  };
}
function useMutation() {
  const { message } = App.useApp();
  const { begin } = useProcess();
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(fn, form) {
    if (inFlight.current) return false;
    inFlight.current = true;
    const finish = begin("Memproses perubahan…");
    setBusy(true);
    setError("");
    try {
      const result = await fn();
      message.success("Perubahan berhasil disimpan.");
      return result ?? true;
    } catch (e) {
      setError(e.message);
      if (form && e.fields)
        form.setFields(
          e.fields
            .filter((f) => f.path)
            .map((f) => ({
              name: [f.path.split(".")[0]],
              errors: [f.message],
            })),
        );
      message.error(e.message);
      return false;
    } finally {
      finish();
      inFlight.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run };
}

const subscribeHydration = () => () => {};
export default function Studio({ view, user, guide }) {
  const mounted = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );
  const searchParams = useSearchParams();
  const { dark, setDark } = useThemeMode();
  const router = useRouter();
  const { begin } = useProcess();
  const logoutPending = useRef(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const { message } = App.useApp();
  async function logout() {
    if (logoutPending.current) return;
    logoutPending.current = true;
    setLoggingOut(true);
    const finish = begin("Keluar dari akun…");
    try {
      await signOut({ redirect: false });
      router.replace("/login");
    } catch {
      message.error("Logout gagal. Coba kembali.");
    } finally {
      finish();
      logoutPending.current = false;
      setLoggingOut(false);
    }
  }
  const { data, loading, error, reload } = useData(
    `overview?view=${encodeURIComponent(view.join("/"))}`,
  );
  const [mobile, setMobile] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  const page = view[0] || "dashboard";
  const id = view[1];
  const projects = data?.projects || [];
  const selectedId =
    [
      "projects",
      "playground",
      "settings",
      "endpoint-new",
      "project-edit",
    ].includes(page) && id
      ? id
      : selected || projects[0]?.id;
  const project = projects.find((p) => p.id === selectedId);
  const section =
    page.startsWith("project-") || (page === "projects" && !id)
      ? "projects"
      : page.startsWith("endpoint") || (page === "projects" && id)
        ? "endpoints"
        : page;
  const navigation = [
    {
      key: "dashboard",
      href: "/",
      title: "Dashboard",
      icon: <AppstoreOutlined />,
    },
    {
      key: "projects",
      href: "/projects",
      title: "Proyek API",
      icon: <FolderOpenOutlined />,
      count: projects.length,
    },
    {
      key: "endpoints",
      href: selectedId ? `/projects/${selectedId}` : "/projects",
      title: "Endpoints",
      icon: <ApiOutlined />,
    },
    {
      key: "playground",
      href: selectedId ? `/playground/${selectedId}` : "/projects",
      title: "API Playground",
      icon: <ExperimentOutlined />,
    },
    {
      key: "logs",
      href: "/logs",
      title: "Request Logs",
      icon: <HistoryOutlined />,
    },
    {
      key: "settings",
      href: selectedId ? `/settings/${selectedId}` : "/projects",
      title: "Pengaturan proyek",
      icon: <SettingOutlined />,
    },
    { key: "panduan", href: "/panduan", title: "Panduan", icon: <BookOutlined /> },
  ];
  const nav = (
    <>
      <Link href="/" className={s.brand}>
        <span className={s.logo}>
          <ApiOutlined />
        </span>
        MockLab <b>Studio</b>
      </Link>
      <div className={s.workspaceLabel}>MENU</div>
      <nav aria-label="Navigasi utama">
        {navigation.map((n) => (
          <Link
            key={n.key}
            href={n.href}
            className={`${s.navLink} ${section === n.key ? s.navActive : ""}`}
            onClick={() => setMobile(false)}
          >
            <span className={s.navIcon}>{n.icon}</span>
            {n.title}
            {n.count !== undefined && (
              <span className={s.navCount}>{n.count}</span>
            )}
          </Link>
        ))}
      </nav>
      <div className={s.workspaceLabel}>PROYEK</div>
      {projects.slice(0, 4).map((p) => (
        <Link
          className={s.sideProject}
          key={p.id}
          href={`/projects/${p.id}`}
          onClick={() => {
            setSelected(p.id);
            setMobile(false);
          }}
        >
          <i className={s.projectDot} />
          <span>{p.name}</span>
        </Link>
      ))}
      <Link href="/project-new" className={s.sideProject}>
        <PlusOutlined /> Proyek baru
      </Link>
      <div className={s.sideBottom}>
        <div className={s.profile}>
          <Avatar style={{ background: "#4f4676", color: "#d3caff" }}>
            {user.name?.[0] || "D"}
          </Avatar>
          <div className={s.profileText}>
            <strong>{user.name}</strong>
            <span title={user.email}>{user.email}</span>
          </div>
          <Tooltip title="Logout">
            <Button
              type="text"
              style={{ color: "#a4b0c8" }}
              aria-label="Logout"
              icon={<LogoutOutlined />}
              loading={loggingOut}
              onClick={logout}
            />
          </Tooltip>
        </div>
      </div>
    </>
  );
  if (!mounted)
    return (
      <div style={{ padding: 40 }}>
        <LoadingState />
      </div>
    );
  return (
    <div className={`${s.shell} ${dark ? s.dark : ""}`}>
      <aside className={s.sidebar}>{nav}</aside>
      <Drawer
        title="MockLab Studio"
        placement="left"
        open={mobile}
        onClose={() => setMobile(false)}
        styles={{
          body: {
            background: "#101c34",
            padding: 20,
            display: "flex",
            flexDirection: "column",
          },
        }}
      >
        {nav}
      </Drawer>
      <div className={s.main}>
        <header className={s.header}>
          <div className={s.headerLeft}>
            <Button
              className={s.mobileMenu}
              type="text"
              aria-label="Buka navigasi"
              icon={<MenuOutlined />}
              onClick={() => setMobile(true)}
            />
            <Select
              aria-label="Pilih proyek"
              placeholder="Pilih proyek"
              style={{ width: 205 }}
              value={project?.id}
              options={projects.map((p) => ({ label: p.name, value: p.id }))}
              onChange={(value) => {
                setSelected(value);
                router.push(`/projects/${value}`);
              }}
              prefix={<FolderOpenOutlined />}
            />
            <span className={s.headerDivider} />
            <Breadcrumb
              items={[
                { title: "MockLab" },
                {
                  title:
                    navigation.find((n) => n.key === section)?.title ||
                    "Editor",
                },
              ]}
            />
          </div>
          <div className={s.headerRight}>
            <Input
              className={s.headerSearch}
              aria-label="Cari proyek"
              prefix={<SearchOutlined />}
              placeholder="Cari proyek..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onPressEnter={() =>
                router.push(`/projects?q=${encodeURIComponent(search)}`)
              }
            />
            <Tooltip title={dark ? "Mode terang" : "Mode gelap"}>
              <Button
                type="text"
                aria-label="Ganti tema"
                icon={dark ? <SunOutlined /> : <MoonOutlined />}
                onClick={() => setDark(!dark)}
              />
            </Tooltip>
            <Avatar
              size={32}
              style={{ background: "#eeebff", color: "#7160ce" }}
            >
              {user.name?.[0] || "D"}
            </Avatar>
          </div>
        </header>
        <main className={s.content} aria-busy={loading}>
          <Spin spinning={loading && !!data && page !== "panduan"} description="Memperbarui workspace…">
          <div>
          {page === "panduan" ? <UserGuide sections={guide || []} /> : loading && !data ? (
            <LoadingState label="Memuat workspace…" />
          ) : error ? (
            <>
              <Head
                title="Data tidak dapat dimuat"
                description="Data proyek belum dapat dimuat."
              />
              <Failure error={error} retry={reload} />
              <Alert
                type="info"
                showIcon
                title="Selesaikan konfigurasi database"
                description="Pastikan layanan database tersedia, lalu coba lagi. Hubungi administrator jika masalah berlanjut."
              />
            </>
          ) : (
            <>
              {page === "dashboard" && <Dashboard data={data} />}
              {page === "projects" && !id && (
                <Projects
                  key={searchParams.get("q") || "projects"}
                  projects={projects}
                  reload={reload}
                />
              )}
              {page === "endpoints" && <AllEndpoints />}
              {page === "projects" && id && (
                <Endpoints key={id} id={id} reloadOverview={reload} />
              )}
              {["project-new", "project-edit"].includes(page) && (
                <ProjectEditor
                  key={`${page}-${id}`}
                  id={page === "project-edit" ? id : null}
                  onSaved={reload}
                />
              )}
              {["endpoint-new", "endpoint-edit"].includes(page) && (
                <EndpointEditor
                  key={`${page}-${id}`}
                  id={page === "endpoint-edit" ? id : null}
                  projectId={page === "endpoint-new" ? id : null}
                  onSaved={reload}
                  onProjectChange={setSelected}
                />
              )}
              {page === "playground" && id && <Playground key={id} id={id} />}
              {page === "logs" && <Logs />}
              {page === "settings" && id && (
                <Settings key={id} id={id} onSaved={reload} />
              )}
              {![
                "dashboard",
                "projects",
                "endpoints",
                "project-new",
                "project-edit",
                "endpoint-new",
                "endpoint-edit",
                "playground",
                "logs",
                "settings",
              ].includes(page) && (
                <Blank
                  title="Halaman tidak ditemukan."
                  href="/"
                  action="Ke dashboard"
                />
              )}
            </>
          )}
          </div>
          </Spin>
          <footer className={s.footer}>
            <span>MockLab Studio</span>
            <span>v1.0</span>
          </footer>
        </main>
      </div>
    </div>
  );
}

function Dashboard({ data }) {
  const total = data.requests;
  const success = data.distribution
    .filter((d) => d.status < 400)
    .reduce((n, d) => n + d._count, 0);
  const groups = [
    { label: "Sukses", range: "2xx", value: 200, color: "#25b39c" },
    { label: "Redirect", range: "3xx", value: 300, color: "#7d71e6" },
    { label: "Client error", range: "4xx", value: 400, color: "#e8b159" },
    { label: "Server error", range: "5xx", value: 500, color: "#e57585" },
  ].map((g) => ({
    ...g,
    count: data.distribution
      .filter((d) => d.status >= g.value && d.status < g.value + 100)
      .reduce((n, d) => n + d._count, 0),
  }));
  return (
    <>
      <Head title="Dashboard" description="Ringkasan proyek dan aktivitas API.">
        <Link href="/project-new">
          <Button type="primary" icon={<PlusOutlined />}>
            Buat proyek
          </Button>
        </Link>
      </Head>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <span className={s.tiny}>
          <ClockCircleOutlined /> &nbsp; Aktivitas 7 hari terakhir ·{" "}
          {new Date(data.since).toLocaleDateString("id-ID")} – hari ini
        </span>
        <span className={s.statusPill}>
          <i className={s.projectDot} />
          Database terhubung
        </span>
      </div>
      <div className={s.stats}>
        {[
          {
            label: "Total proyek",
            value: data.projects.length,
            foot: "Proyek yang Anda kelola",
            icon: <FolderOpenOutlined />,
            href: "/projects",
            color: "",
          },
          {
            label: "Endpoint aktif",
            value: data.activeEndpoints,
            foot: "Dari seluruh proyek",
            icon: <ApiOutlined />,
            href: "/endpoints?active=1",
            color: "teal",
          },
          {
            label: "Total request",
            value: total.toLocaleString("id-ID"),
            foot: "Dalam 7 hari terakhir",
            icon: <ThunderboltOutlined />,
            href: "/logs",
            color: "blue",
          },
          {
            label: "Response berhasil",
            value: total ? `${Math.round((success / total) * 100)}%` : "—",
            foot: total
              ? `${success} response dengan status < 400`
              : "Belum ada request masuk",
            icon: <CheckCircleOutlined />,
            href: "/logs?status=success",
            color: "amber",
          },
        ].map((stat) => (
          <Link key={stat.label} className={s.statCard} href={stat.href}>
            <div className={s.statTop}>
              {stat.label}
              <span className={`${s.statIcon} ${s[stat.color] || ""}`}>
                {stat.icon}
              </span>
            </div>
            <div className={s.statValue}>{stat.value}</div>
            <span className={s.statFoot}>{stat.foot}</span>
          </Link>
        ))}
      </div>
      <div className={s.columns}>
        <div>
          <Panel
            title="Proyek Anda"
            extra={
              <Link href="/projects">
                <Button type="link" size="small">
                  Lihat semua <ArrowRightOutlined />
                </Button>
              </Link>
            }
          >
            {!data.projects.length ? (
              <Blank
                title="Mulai dengan proyek API pertama Anda."
                href="/project-new"
                action="Buat proyek"
              />
            ) : (
              <ResponsiveTable
                dataSource={data.projects.slice(0, 4)}
                rowKey="id"
                pagination={false}
                scroll={{ x: 470 }}
                columns={[
                  {
                    title: "NAMA PROYEK",
                    dataIndex: "name",
                    render: (name, p) => (
                      <Link className={s.tableLink} href={`/projects/${p.id}`}>
                        <Avatar
                          shape="square"
                          size={32}
                          style={{
                            background: "#f0edff",
                            color: "#7967db",
                            marginRight: 10,
                          }}
                          icon={<ApiOutlined />}
                        />
                        {name}
                        <div
                          className={s.tiny}
                          style={{ marginLeft: 42, marginTop: 4 }}
                        >
                          {p.slug}
                        </div>
                      </Link>
                    ),
                  },
                  {
                    title: "ENDPOINT",
                    render: (_, p) => (
                      <span className={s.tiny}>
                        {p._count.endpoints} endpoint
                      </span>
                    ),
                  },
                  {
                    title: "STATUS",
                    render: (_, p) => (
                      <Badge
                        status={p.active ? "success" : "default"}
                        text={
                          <span className={s.tiny}>
                            {p.active ? "Aktif" : "Nonaktif"}
                          </span>
                        }
                      />
                    ),
                  },
                  {
                    title: "",
                    render: (_, p) => (
                      <Link
                        href={`/projects/${p.id}`}
                        aria-label={`Buka ${p.name}`}
                      >
                        <ArrowRightOutlined />
                      </Link>
                    ),
                  },
                ]}
              />
            )}
          </Panel>
          <Panel
            title="Request terbaru"
            extra={
              <Link href="/logs">
                <Button type="link" size="small">
                  Semua log <ArrowRightOutlined />
                </Button>
              </Link>
            }
          >
            <LogTable items={data.recent} compact />
          </Panel>
        </div>
        <div>
          <Panel
            title="Distribusi response"
            extra={<small>7 hari terakhir</small>}
            padded
          >
            <div className={s.tiny}>
              Ringkasan status dari request yang tercatat.
            </div>
            <div className={s.responseBar}>
              {groups.map((g) => (
                <div
                  key={g.range}
                  style={{
                    width: `${total ? (g.count / total) * 100 : 0}%`,
                    background: g.color,
                  }}
                />
              ))}
            </div>
            {groups.map((g) => (
              <Link
                href={`/logs?status=${g.value}`}
                className={s.distributionRow}
                key={g.range}
              >
                <span>
                  <i className={s.dot} style={{ background: g.color }} />
                  {g.label} <span className={s.tiny}>({g.range})</span>
                </span>
                <span>
                  <strong>{g.count}</strong>{" "}
                  <span className={s.tiny}>
                    &nbsp; {total ? Math.round((g.count / total) * 100) : 0}%
                  </span>
                </span>
              </Link>
            ))}
            {!total && (
              <p className={s.muted}>
                Kirim request dari playground untuk melihat distribusi.
              </p>
            )}
          </Panel>
          <div className={s.quickStart}>
            <h3>
              <ExperimentOutlined /> &nbsp; Uji endpoint
            </h3>
            <p>Periksa status, headers, dan body response di playground.</p>
            <Link
              href={
                data.projects[0]
                  ? `/playground/${data.projects[0].id}`
                  : "/project-new"
              }
            >
              <Button
                size="small"
                icon={<ArrowRightOutlined />}
                iconPlacement="end"
              >
                {data.projects.length
                  ? "Buka playground"
                  : "Buat proyek pertama"}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}

function Projects({ projects, reload }) {
  const [query, setQuery] = useState(
    () => new URLSearchParams(window.location.search).get("q") || "",
  );
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [quick, setQuick] = useState(null);
  const { run, busy } = useMutation();
  const filtered = projects.filter(
    (p) =>
      `${p.name} ${p.slug}`.toLowerCase().includes(query.toLowerCase()) &&
      (filter === "all" || p.active === (filter === "active")),
  );
  return (
    <>
      <Head title="Proyek API" description="Kelola proyek dan endpoint API.">
        <Link href="/project-new">
          <Button type="primary" icon={<PlusOutlined />}>
            Buat proyek
          </Button>
        </Link>
      </Head>
      <div className={s.toolbar}>
        <Input
          className={s.toolbarSearch}
          prefix={<SearchOutlined />}
          aria-label="Cari proyek"
          placeholder="Cari nama atau slug proyek..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          allowClear
        />
        <Select
          aria-label="Filter status proyek"
          value={filter}
          onChange={(v) => {
            setFilter(v);
            setPage(1);
          }}
          options={statusOptions}
          style={{ width: 160 }}
        />
        <span className={s.tiny}>{filtered.length} proyek</span>
      </div>
      {!filtered.length ? (
        <Blank
          title="Belum ada proyek yang sesuai."
          href="/project-new"
          action="Buat proyek"
        />
      ) : (
        <>
          <div className={s.projectGrid}>
            {filtered.slice((page - 1) * 9, page * 9).map((p) => (
              <Fragment key={p.id}><article className={`${s.projectCard} ${s.projectDesktopCard}`}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <span className={s.projectIcon}>
                    <ApiOutlined />
                  </span>
                  <Badge
                    status={p.active ? "success" : "default"}
                    text={p.active ? "Aktif" : "Nonaktif"}
                  />
                </div>
                <h3>
                  <Link href={`/projects/${p.id}`}>{p.name}</Link>
                </h3>
                <p className={s.projectDesc}>
                  {p.description || "Belum ada deskripsi proyek."}
                </p>
                <code className={s.tiny}>/mock/{p.slug}</code>
                <div className={s.projectMeta}>
                  <span>{p._count.endpoints} endpoint</span>
                  <span>{p._count.logs} request tersimpan</span>
                </div>
                <div className={s.formActions}>
                  <Tooltip title="Quick view">
                    <Button
                      aria-label={`Quick view ${p.name}`}
                      icon={<MoreOutlined />}
                      onClick={() => setQuick(p)}
                    />
                  </Tooltip>
                  <Link href={`/projects/${p.id}`}>
                    <Button
                      type="primary"
                      ghost
                      icon={<ArrowRightOutlined />}
                      iconPlacement="end"
                    >
                      Buka proyek
                    </Button>
                  </Link>
                </div>
              </article>
              <div className={s.projectMobileCard}><MobileCard title={p.name} subtitle={`${p.active ? "Aktif" : "Nonaktif"} · ${p._count.endpoints} endpoint`}>
                <div className={s.projectMobileBody}>
                  <p>{p.description || "Belum ada deskripsi proyek."}</p>
                  <code>/mock/{p.slug}</code><p>{p._count.logs} request tersimpan</p>
                  <div className={s.projectMobileActions}><Button aria-label={`Quick view ${p.name}`} icon={<MoreOutlined />} onClick={() => setQuick(p)}>Ringkasan</Button><Link href={`/projects/${p.id}`}><Button type="primary" icon={<ArrowRightOutlined />}>Buka proyek</Button></Link></div>
                </div>
              </MobileCard></div></Fragment>
            ))}
          </div>
          {filtered.length > 9 && (
            <div className={s.formActions}>
              <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
                Sebelumnya
              </Button>
              <span className={s.muted}>
                {page} / {Math.ceil(filtered.length / 9)}
              </span>
              <Button
                disabled={page * 9 >= filtered.length}
                onClick={() => setPage(page + 1)}
              >
                Berikutnya
              </Button>
            </div>
          )}
        </>
      )}
      <Drawer
        title="Ringkasan proyek"
        open={!!quick}
        onClose={() => setQuick(null)}
        footer={quick ? (
            <div className={s.drawerActions}>
              <Link href={`/project-edit/${quick.id}`}>
                <Button type="primary" icon={<EditOutlined />}>Edit proyek</Button>
              </Link>
              <Popconfirm
                title="Hapus proyek beserta endpoint dan log?"
                description="Tindakan ini tidak dapat dibatalkan."
                onConfirm={async () => {
                  if (
                    await run(() =>
                      call(`projects/${quick.id}`, "DELETE", {
                        version: quick.version,
                      }),
                    )
                  ) {
                    setQuick(null);
                    reload();
                  }
                }}
                okText="Hapus"
                cancelText="Batal"
              >
                <Button danger loading={busy} icon={<DeleteOutlined />}>
                  Hapus
                </Button>
              </Popconfirm>
            </div>
        ) : null}
        size={440}
      >
        {quick && (
          <>
            <Descriptions
              column={1}
              items={[
                { key: "name", label: "Nama", children: quick.name },
                { key: "slug", label: "Slug", children: quick.slug },
                {
                  key: "description",
                  label: "Deskripsi",
                  children: quick.description || "—",
                },
                {
                  key: "access",
                  label: "Akses mock",
                  children:
                    quick.accessMode === "API_KEY" ? "API key" : "Publik",
                },
                {
                  key: "updated",
                  label: "Diperbarui",
                  children: formatDate(quick.updatedAt),
                },
              ]}
            />

          </>
        )}
      </Drawer>
    </>
  );
}

function BaseURL({ project }) {
  const copy = useCopy();
  const url = `${window.location.origin}/mock/${project.slug}`;
  return (
    <>
      <div className={s.baseUrl}>
        <GlobalOutlined style={{ color: "#8c7de4" }} />
        <span className={s.tiny}>BASE URL</span>
        <code>{url}</code>
        <Tag color={project.accessMode === "PUBLIC" ? "cyan" : "purple"}>
          {project.accessMode === "PUBLIC" ? "Publik" : "API key"}
        </Tag>
        <Tooltip title="Salin base URL">
          <Button
            type="text"
            size="small"
            aria-label="Salin base URL"
            icon={<CopyOutlined />}
            onClick={() => copy(url)}
          />
        </Tooltip>
      </div>
      {new URL(url).hostname === "localhost" && (
        <p className={s.tiny}>
          URL localhost hanya dapat digunakan dari perangkat atau jaringan yang
          memiliki akses ke server ini.
        </p>
      )}
    </>
  );
}
function Endpoints({ id, reloadOverview }) {
  const { data, loading, error, reload } = useData(`projects/${id}`);
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState("all");
  const [status, setStatus] = useState("all");
  const [quick, setQuick] = useState(null);
  const { run, busy } = useMutation();
  const router = useRouter();
  if (loading) return <LoadingState />;
  if (error) return <Failure error={error} retry={reload} />;
  const items = data.endpoints.filter(
    (e) =>
      `${e.name} ${e.path}`.toLowerCase().includes(query.toLowerCase()) &&
      (method === "all" || e.method === method) &&
      (status === "all" || e.active === (status === "active")),
  );
  return (
    <>
      <Head
        title={data.name}
        description={
          data.description ||
          "Kelola endpoint dan response scenario proyek Anda."
        }
      >
        <Link href={`/endpoint-new/${id}`}>
          <Button type="primary" icon={<PlusOutlined />}>
            Buat endpoint
          </Button>
        </Link>
      </Head>
      <BaseURL project={data} />
      <div className={s.toolbar}>
        <Input
          prefix={<SearchOutlined />}
          className={s.toolbarSearch}
          aria-label="Cari endpoint"
          placeholder="Cari nama atau path endpoint..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          allowClear
        />
        <Select
          aria-label="Filter method"
          value={method}
          onChange={setMethod}
          style={{ width: 145 }}
          options={[
            { value: "all", label: "Semua method" },
            ...methods.map((m) => ({ value: m, label: m })),
          ]}
        />
        <Select
          aria-label="Filter status endpoint"
          value={status}
          onChange={setStatus}
          options={statusOptions}
          style={{ width: 145 }}
        />
        <Link href={`/playground/${id}`}>
          <Button icon={<ExperimentOutlined />}>Playground</Button>
        </Link>
        <Link href={`/settings/${id}`}>
          <Button icon={<SettingOutlined />} aria-label="Pengaturan proyek"><span className={s.mobileButtonLabel}>Pengaturan</span></Button>
        </Link>
      </div>
      <Panel
        title={`Endpoints (${items.length})`}
        extra={<span className={s.tiny}>Path statis diprioritaskan</span>}
      >
        <ResponsiveTable
          rowKey="id"
          dataSource={items}
          scroll={{ x: 800 }}
          pagination={{
            pageSize: 10,
            showSizeChanger: false,
            hideOnSinglePage: true,
          }}
          locale={{
            emptyText: (
              <Blank
                title="Belum ada endpoint yang sesuai."
                href={`/endpoint-new/${id}`}
                action="Buat endpoint"
              />
            ),
          }}
          columns={[
            {
              title: "METHOD",
              width: 95,
              render: (_, e) => <Method value={e.method} />,
            },
            {
              title: "ENDPOINT",
              render: (_, e) => (
                <Link className={s.tableLink} href={`/endpoint-edit/${e.id}`}>
                  <span className={s.path}>{e.path}</span>
                  <div className={s.tiny} style={{ marginTop: 6 }}>
                    {e.name}
                  </div>
                </Link>
              ),
            },
            {
              title: "SCENARIO DEFAULT",
              render: (_, e) => {
                const d = e.scenarios.find((x) => x.isDefault);
                return d ? (
                  <>
                    <Tag color={d.status < 400 ? "green" : "orange"}>
                      {d.status}
                    </Tag>
                    <span className={s.tiny}>{d.name}</span>
                  </>
                ) : (
                  <Tag color="warning">Belum diatur</Tag>
                );
              },
            },
            {
              title: "STATUS",
              render: (_, e) => (
                <Badge
                  status={e.active ? "success" : "default"}
                  text={
                    <span className={s.tiny}>
                      {e.active ? "Aktif" : "Nonaktif"}
                    </span>
                  }
                />
              ),
            },
            {
              title: "DIPERBARUI",
              render: (_, e) => (
                <span className={s.tiny}>{formatDate(e.updatedAt)}</span>
              ),
            },
            {
              title: "",
              width: 95,
              render: (_, e) => (
                <Space>
                  <Tooltip title="Quick view">
                    <Button
                      type="text"
                      aria-label={`Quick view ${e.name}`}
                      icon={<MoreOutlined />}
                      onClick={() => setQuick(e)}
                    />
                  </Tooltip>
                  <Link href={`/endpoint-edit/${e.id}`}>
                    <Button
                      type="text"
                      aria-label={`Edit ${e.name}`}
                      icon={<EditOutlined />}
                    />
                  </Link>
                </Space>
              ),
            },
          ]}
        />
      </Panel>
      <Drawer
        title="Quick view endpoint"
        open={!!quick}
        onClose={() => setQuick(null)}
        size={500}
      >
        {quick && (
          <>
            <Space>
              <Method value={quick.method} />
              <code>{quick.path}</code>
            </Space>
            <h2>{quick.name}</h2>
            <p className={s.muted}>
              {quick.description || "Tidak ada deskripsi."}
            </p>
            <Descriptions
              column={1}
              items={[
                {
                  key: "created",
                  label: "Dibuat",
                  children: formatDate(quick.createdAt),
                },
                {
                  key: "updated",
                  label: "Diperbarui",
                  children: formatDate(quick.updatedAt),
                },
                {
                  key: "scenarios",
                  label: "Scenario",
                  children: quick.scenarios.length,
                },
              ]}
            />
            {quick.scenarios.map((sc) => (
              <div key={sc.id} className={s.scenarioItem}>
                <span>
                  {sc.name} {sc.isDefault && <Tag color="purple">Default</Tag>}
                </span>
                <Tag>{sc.status}</Tag>
              </div>
            ))}
            <Space wrap style={{ marginTop: 24 }}>
              <Button
                icon={<CopyOutlined />}
                loading={busy}
                onClick={async () => {
                  const result = await run(() =>
                    call(`endpoints/${quick.id}/duplicate`, "POST", {}),
                  );
                  if (result) {
                    reloadOverview();
                    router.push(`/endpoint-edit/${result.id}`);
                  }
                }}
              >
                Duplikasi
              </Button>
              <Popconfirm
                title="Hapus endpoint dan seluruh scenario?"
                okText="Hapus"
                cancelText="Batal"
                onConfirm={async () => {
                  if (
                    await run(() =>
                      call(`endpoints/${quick.id}`, "DELETE", {
                        version: quick.version,
                      }),
                    )
                  ) {
                    setQuick(null);
                    reload();
                    reloadOverview();
                  }
                }}
              >
                <Button danger icon={<DeleteOutlined />} loading={busy}>
                  Hapus
                </Button>
              </Popconfirm>
            </Space>
          </>
        )}
      </Drawer>
    </>
  );
}

function ProjectEditor({ id, onSaved }) {
  const state = useData(id ? `projects/${id}` : "projects");
  const [form] = Form.useForm();
  const mutation = useMutation();
  const router = useRouter();
  if (state.loading) return <LoadingState />;
  if (state.error) return <Failure error={state.error} retry={state.reload} />;
  const p = id
    ? state.data
    : { active: true, accessMode: "PUBLIC", corsOrigins: [] };
  return (
    <>
      <Head
        title={id ? "Edit proyek" : "Buat proyek baru"}
        description="Tentukan nama, URL, dan akses proyek."
      />
      <div className={s.formBox} style={{ maxWidth: 850 }}>
        <Form
          name="project"
          disabled={mutation.busy}
          form={form}
          layout="vertical"
          initialValues={{
            ...p,
            corsOrigins: (p.corsOrigins || []).join("\n"),
          }}
          onFinish={async (values) => {
            const result = await mutation.run(
              () =>
                call(id ? `projects/${id}` : "projects", id ? "PUT" : "POST", {
                  ...values,
                  corsOrigins: (values.corsOrigins || "")
                    .split("\n")
                    .map((x) => x.trim())
                    .filter(Boolean),
                  ...(id ? { version: p.version } : {}),
                }),
              form,
            );
            if (result) {
              onSaved();
              router.push(`/projects/${id || result.id}`);
            }
          }}
        >
          <ProjectFields />
          <Alert
            type="info"
            showIcon
            title="Slug bukan autentikasi"
            description="Pada mode publik, siapa pun yang mengetahui URL dapat memanggil mock. Pilih mode API key untuk membatasi akses."
          />
          <div className={s.formActions}>
            <Button onClick={() => router.back()}>Batal</Button>
            <Button type="primary" htmlType="submit" loading={mutation.busy}>
              Simpan proyek
            </Button>
          </div>
        </Form>
      </div>
    </>
  );
}
function ProjectFields() {
  return (
    <>
      <div className={s.formRow}>
        <Form.Item
          name="name"
          label="Nama proyek"
          rules={[
            {
              required: true,
              min: 2,
              max: 100,
              message: "Nama harus 2–100 karakter.",
            },
          ]}
        >
          <Input placeholder="Customer Portal API" />
        </Form.Item>
        <Form.Item
          name="slug"
          label="Slug proyek"
          extra="Unik dan digunakan pada base URL mock."
          rules={[
            {
              required: true,
              pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
              max: 80,
              message: "Gunakan huruf kecil, angka, dan tanda hubung.",
            },
          ]}
        >
          <Input placeholder="customer-portal-api" />
        </Form.Item>
      </div>
      <Form.Item name="description" label="Deskripsi">
        <Input.TextArea
          rows={3}
          maxLength={1000}
          showCount
          placeholder="Jelaskan kegunaan proyek ini..."
        />
      </Form.Item>
      <div className={s.formRow}>
        <Form.Item name="accessMode" label="Mode akses mock">
          <Select
            options={[
              { label: "Publik", value: "PUBLIC" },
              { label: "API key (X-API-Key)", value: "API_KEY" },
            ]}
          />
        </Form.Item>
        <Form.Item name="active" label="Proyek aktif" valuePropName="checked">
          <Switch />
        </Form.Item>
      </div>
      <Form.Item
        name="corsOrigins"
        label="CORS allowed origins"
        extra="Satu origin per baris, tanpa trailing slash. Contoh: http://localhost:5173. Kosong berarti hanya origin aplikasi ini."
      >
        <Input.TextArea
          rows={3}
          placeholder={"http://localhost:5173\nhttps://frontend.example.com"}
        />
      </Form.Item>
    </>
  );
}

function EndpointEditor({ id, projectId, onSaved, onProjectChange }) {
  const state = useData(id ? `endpoints/${id}` : `projects/${projectId}`);
  const [form] = Form.useForm();
  const { run, busy } = useMutation();
  const router = useRouter();
  const [editing, setEditing] = useState(null);
  useEffect(() => {
    if (id && state.data?.project?.id) onProjectChange(state.data.project.id);
  }, [id, state.data, onProjectChange]);
  if (state.loading) return <LoadingState />;
  if (state.error) return <Failure error={state.error} retry={state.reload} />;
  const endpoint = id ? state.data : null;
  const project = endpoint?.project || state.data;
  return (
    <>
      <Head
        eyebrow={project.name}
        title={id ? "Editor endpoint" : "Buat endpoint"}
        description="Definisikan request dan response untuk integrasi Anda."
      >
        {id && (
          <Link href={`/playground/${project.id}?endpoint=${encodeURIComponent(id)}`}>
            <Button icon={<ExperimentOutlined />}>Uji di playground</Button>
          </Link>
        )}
      </Head>
      <div className={s.editorGrid}>
        <section className={s.formBox}>
          <h2>
            <ApiOutlined /> &nbsp; Konfigurasi request
          </h2>
          <Form
            disabled={busy}
            name="endpoint"
            form={form}
            layout="vertical"
            initialValues={
              endpoint || {
                method: "GET",
                active: true,
                requestValidation: emptyRequestValidation,
              }
            }
            onFinish={async (values) => {
              const result = await run(
                () =>
                  call(
                    id ? `endpoints/${id}` : "endpoints",
                    id ? "PUT" : "POST",
                    {
                      ...values,
                      projectId: project.id,
                      ...(id ? { version: endpoint.version } : {}),
                    },
                  ),
                form,
              );
              if (result) {
                onSaved();
                if (!id) router.push(`/endpoint-edit/${result.id}`);
                else state.reload();
              }
            }}
          >
            <Form.Item
              name="name"
              label="Nama endpoint"
              rules={[
                {
                  required: true,
                  min: 2,
                  max: 100,
                  message: "Nama harus 2–100 karakter.",
                },
              ]}
            >
              <Input placeholder="Dapatkan daftar pengguna" />
            </Form.Item>
            <div className={s.formRow}>
              <Form.Item
                name="method"
                label="HTTP method"
                rules={[{ required: true }]}
              >
                <Select
                  onChange={(method) => {
                    if (method === "GET")
                      form.setFieldValue(
                        ["requestValidation", "enabled"],
                        false,
                      );
                  }}
                  options={methods.map((m) => ({
                    label: <Method value={m} />,
                    value: m,
                  }))}
                />
              </Form.Item>
              <Form.Item
                name="path"
                label="Path endpoint"
                rules={[{ required: true, message: "Masukkan path endpoint." }]}
                extra="Parameter: /users/:id"
              >
                <Input placeholder="/users" className={s.codeInput} />
              </Form.Item>
            </div>
            <Form.Item name="description" label="Deskripsi">
              <Input.TextArea
                rows={3}
                maxLength={1000}
                placeholder="Apa yang dilakukan endpoint ini?"
              />
            </Form.Item>
            <Form.Item
              name="active"
              label="Endpoint aktif"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
            <Alert
              showIcon
              type="info"
              title="Pencocokan path"
              description="Path statis lebih diprioritaskan daripada parameter. Kombinasi method dan pola path harus unik."
            />
            <RequestValidationFields form={form} />
            <div className={s.formActions}>
              <Link href={`/projects/${project.id}`}>
                <Button>Kembali</Button>
              </Link>
              <Button htmlType="submit" type="primary" loading={busy}>
                Simpan endpoint
              </Button>
            </div>
          </Form>
          {id && (
            <p className={s.tiny}>
              Dibuat {formatDate(endpoint.createdAt)} · Diperbarui{" "}
              {formatDate(endpoint.updatedAt)}
            </p>
          )}
        </section>
        <section className={s.formBox}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <h2>
              <CodeOutlined /> &nbsp; Response scenarios
            </h2>
            {id && !editing && (
              <Button
                size="small"
                icon={<PlusOutlined />}
                onClick={() => setEditing({ isNew: true })}
              >
                Tambah
              </Button>
            )}
          </div>
          {!id ? (
            <Blank title="Simpan endpoint terlebih dahulu untuk menambahkan scenario." />
          ) : editing ? (
            <ScenarioEditor
              key={editing.id || "new"}
              scenario={editing}
              endpointId={id}
              onCancel={() => setEditing(null)}
              onSaved={() => {
                setEditing(null);
                state.reload();
              }}
            />
          ) : (
            <>
              {!endpoint.scenarios.length ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Belum ada response scenario."
                >
                  <Button
                    type="primary"
                    onClick={() => setEditing({ isNew: true })}
                  >
                    Buat scenario pertama
                  </Button>
                </Empty>
              ) : (
                endpoint.scenarios.map((sc) => (
                  <div key={sc.id} className={s.scenarioItem}>
                    <div>
                      <strong>{sc.name}</strong>{" "}
                      {sc.isDefault && <Tag color="purple">Default</Tag>}
                      <div className={s.tiny} style={{ marginTop: 8 }}>
                        HTTP {sc.status} &nbsp; · &nbsp; {sc.delay} ms delay
                      </div>
                    </div>
                    <Space>
                      <Button
                        aria-label={`Edit scenario ${sc.name}`}
                        icon={<EditOutlined />}
                        onClick={() => setEditing(sc)}
                      />
                      <Popconfirm
                        title="Hapus scenario ini?"
                        description={
                          sc.isDefault
                            ? "Endpoint tidak dapat dipanggil sebelum default baru dipilih."
                            : undefined
                        }
                        okText="Hapus"
                        cancelText="Batal"
                        onConfirm={async () => {
                          if (
                            await run(() =>
                              call(`scenarios/${sc.id}`, "DELETE", {
                                version: sc.version,
                              }),
                            )
                          )
                            state.reload();
                        }}
                      >
                        <Button
                          aria-label={`Hapus scenario ${sc.name}`}
                          danger
                          icon={<DeleteOutlined />}
                          loading={busy}
                        />
                      </Popconfirm>
                    </Space>
                  </div>
                ))
              )}
              {!endpoint.scenarios.some((sc) => sc.isDefault) && (
                <Alert
                  style={{ marginTop: 20 }}
                  type="warning"
                  showIcon
                  title="Pilih satu scenario sebagai default agar mock dapat dipanggil."
                />
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}

function ScenarioEditor({ scenario, endpointId, onSaved, onCancel }) {
  const [form] = Form.useForm();
  const mutation = useMutation();
  const { message } = App.useApp();
  const isNew = scenario.isNew;
  const bodyPreview = Form.useWatch("body", form);
  const parse = (text, label) => {
    try {
      return JSON.parse(text);
    } catch (e) {
      throw new Error(`${label}: JSON tidak valid. ${e.message}`);
    }
  };
  return (
    <Form
      disabled={mutation.busy}
      name="scenario"
      form={form}
      layout="vertical"
      initialValues={
        isNew
          ? {
              name: "",
              status: 200,
              delay: 0,
              body: '{\n  "success": true\n}',
              headers: "{}",
              isDefault: true,
            }
          : {
              ...scenario,
              body: pretty(scenario.body),
              headers: pretty(scenario.headers),
            }
      }
      onFinish={async (values) => {
        await mutation.run(async () => {
          const payload = {
            ...values,
            body: parse(values.body, "Body"),
            headers: parse(values.headers, "Headers"),
            endpointId,
            ...(isNew ? {} : { version: scenario.version }),
          };
          await call(
            isNew ? "scenarios" : `scenarios/${scenario.id}`,
            isNew ? "POST" : "PUT",
            payload,
          );
          onSaved();
        }, form);
      }}
    >
      <Form.Item
        label="Nama scenario"
        name="name"
        rules={[
          {
            required: true,
            min: 2,
            max: 100,
            message: "Nama harus 2–100 karakter.",
          },
        ]}
      >
        <Input placeholder="Berhasil" />
      </Form.Item>
      <div className={s.formRow}>
        <Form.Item
          label="HTTP status code"
          name="status"
          rules={[
            {
              required: true,
              type: "number",
              min: 200,
              max: 599,
              message: "Status harus 200–599.",
            },
          ]}
        >
          <InputNumber
            style={{ width: "100%" }}
            min={200}
            max={599}
            precision={0}
          />
        </Form.Item>
        <Form.Item
          label="Delay (ms)"
          name="delay"
          extra="Maksimum 5.000 ms"
          rules={[
            {
              required: true,
              type: "number",
              min: 0,
              max: 5000,
              message: "Delay harus 0–5.000 ms.",
            },
          ]}
        >
          <InputNumber
            style={{ width: "100%" }}
            min={0}
            max={5000}
            precision={0}
          />
        </Form.Item>
      </div>
      <Form.Item
        label="Response headers (JSON)"
        name="headers"
        extra="Diizinkan: cache-control, content-language, x-mock-scenario, x-request-id, retry-after."
        rules={[
          {
            validator: (_, value) => {
              try {
                const parsed = JSON.parse(value);
                if (
                  !parsed ||
                  Array.isArray(parsed) ||
                  typeof parsed !== "object" ||
                  Object.values(parsed).some((v) => typeof v !== "string")
                )
                  throw new Error();
                return Promise.resolve();
              } catch {
                return Promise.reject(
                  new Error("Headers harus objek JSON dengan nilai string."),
                );
              }
            },
          },
        ]}
      >
        <Input.TextArea rows={3} className={s.codeInput} spellCheck={false} />
      </Form.Item>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 8,
        }}
      >
        <strong style={{ fontSize: 14 }}>Response body (JSON)</strong>
        <Button
          size="small"
          icon={<CodeOutlined />}
          onClick={() => {
            try {
              form.setFieldValue(
                "body",
                pretty(parse(form.getFieldValue("body"), "Body")),
              );
            } catch (e) {
              message.error(e.message);
            }
          }}
        >
          Format JSON
        </Button>
      </div>
      <Form.Item
        name="body"
        extra="Maksimum 256 KiB. Status 204, 205, dan 304: isi null untuk tanpa body."
        rules={[
          {
            validator: (_, value) => {
              try {
                JSON.parse(value);
                return Promise.resolve();
              } catch (e) {
                return Promise.reject(
                  new Error(`JSON tidak valid: ${e.message}`),
                );
              }
            },
          },
        ]}
      >
        <Input.TextArea
          aria-label="Response body JSON"
          rows={12}
          className={s.codeInput}
          spellCheck={false}
        />
      </Form.Item>
      <details style={{ marginBottom: 20 }}>
        <summary style={{ cursor: "pointer", color: "#8c7de4" }}>
          Pratinjau syntax JSON
        </summary>
        <JsonCode className={s.codeBlock} text={bodyPreview || ""} />
      </details>
      <Form.Item
        name="isDefault"
        label="Gunakan sebagai scenario default"
        valuePropName="checked"
      >
        <Switch />
      </Form.Item>
      <div className={s.formActions}>
        <Button onClick={onCancel}>Batal</Button>
        <Button type="primary" htmlType="submit" loading={mutation.busy}>
          Simpan scenario
        </Button>
      </div>
    </Form>
  );
}

function Playground({ id }) {
  const searchParams = useSearchParams();
  const state = useData(`projects/${id}`);
  const [endpointId, setEndpointId] = useState(searchParams.get("endpoint") || "");
  const [scenarioId, setScenarioId] = useState("");
  const [parameters, setParameters] = useState({});
  const [query, setQuery] = useState("{}");
  const [headers, setHeaders] = useState("{}");
  const [body, setBody] = useState("{}");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [error, setError] = useState("");
  const copy = useCopy();
  if (state.loading) return <LoadingState />;
  if (state.error) return <Failure error={state.error} retry={state.reload} />;
  const project = state.data;
  const endpoint =
    project.endpoints.find((e) => e.id === endpointId) || project.endpoints[0];
  function getURL() {
    let path = endpoint?.path || "/";
    for (const name of path.split("/").filter((v) => v.startsWith(":"))) {
      const value = parameters[name.slice(1)];
      if (!value || [".", ".."].includes(value) || /[\/\\]/.test(value))
        throw new Error(
          `Isi parameter ${name} tanpa slash atau segmen . dan ...`,
        );
      path = path.replace(name, encodeURIComponent(value));
    }
    const url = new URL(
      `/mock/${encodeURIComponent(project.slug)}${path === "/" ? "" : path}`,
      window.location.origin,
    );
    const q = JSON.parse(query);
    if (!q || typeof q !== "object" || Array.isArray(q))
      throw new Error("Query harus objek JSON.");
    for (const [key, value] of Object.entries(q))
      url.searchParams.set(key, String(value));
    return url;
  }
  function getRequestHeaders() {
    return playgroundHeaders(headers, scenarioId);
  }
  async function send() {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const url = getURL();
      const h = getRequestHeaders();
      const parsedBody =
        endpoint.method === "GET"
          ? undefined
          : JSON.stringify(JSON.parse(body));
      const start = performance.now();
      const response = await fetch(url, {
        method: endpoint.method,
        headers: h,
        body: parsedBody,
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      const text = await response.text();
      let formatted = text;
      try {
        formatted = pretty(JSON.parse(text));
      } catch {
        /* Text is rendered safely as text. */
      }
      setResult({
        status: response.status,
        duration: Math.round(performance.now() - start),
        headers: Object.fromEntries(response.headers.entries()),
        body: formatted || "(tanpa body)",
      });
    } catch (e) {
      setError(e.message);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <Head
        title="API Playground"
        description="Kirim request dan periksa response endpoint."
      />
      <BaseURL project={project} />
      {!endpoint ? (
        <Blank
          title="Buat endpoint untuk mulai menguji."
          href={`/endpoint-new/${id}`}
          action="Buat endpoint"
        />
      ) : (
        <>
          <div className={s.toolbar}>
            <Select
              aria-label="Pilih endpoint untuk pengujian"
              disabled={busy}
              style={{ flex: 1, minWidth: 220 }}
              value={endpoint.id}
              onChange={(value) => {
                setEndpointId(value);
                setScenarioId("");
                setParameters({});
                setResult(null);
              }}
              options={project.endpoints.map((e) => ({
                value: e.id,
                label: (
                  <Space>
                    <Method value={e.method} />
                    <code>{e.path}</code>
                    <span className={s.tiny}>{e.name}</span>
                  </Space>
                ),
              }))}
            />
            <Button
              type="primary"
              icon={<SendOutlined />}
              onClick={send}
              loading={busy}
            >
              Kirim request
            </Button>
            <Button
              icon={<CopyOutlined />}
              onClick={() => {
                try {
                  copy(getURL().toString());
                } catch (e) {
                  setError(e.message);
                }
              }}
            >
              URL
            </Button>
            <Button
              icon={<ExportOutlined />}
              onClick={() => {
                try {
                  const url = getURL().toString();
                  const q = (value) => `'${value.replaceAll("'", "'\\''")}'`;
                  const flags = [...getRequestHeaders().entries()]
                    .map(
                      ([k, v]) =>
                        `-H ${q(`${k}: ${k.toLowerCase() === "x-api-key" ? "<API_KEY>" : v}`)}`,
                    )
                    .join(" ");
                  copy(
                    `curl -X ${endpoint.method} ${q(url)} ${flags}${endpoint.method === "GET" ? "" : ` --data-raw ${q(JSON.stringify(JSON.parse(body)))}`}`,
                  );
                } catch (e) {
                  setError(e.message);
                }
              }}
            >
              cURL
            </Button>
          </div>
          {error && (
            <Alert
              type="error"
              showIcon
              title={error}
              style={{ marginBottom: 20 }}
            />
          )}
          <div className={s.editorGrid}>
            <Form disabled={busy} layout="vertical" component="section" className={s.formBox}>
              <h2>Request</h2>
              <Form.Item label="Response scenario" extra="Hanya berlaku untuk request ini. Default endpoint tidak berubah. Pilihan ini mengisi header X-Mock-Scenario.">
                <Select aria-label="Pilih response scenario" value={scenarioId} onChange={value => { setScenarioId(value); setResult(null); }} options={[
                  { value: "", label: `Default endpoint${endpoint.scenarios.find(sc => sc.isDefault) ? ` · ${endpoint.scenarios.find(sc => sc.isDefault).name}` : " · belum dipilih"}` },
                  ...endpoint.scenarios.map(sc => ({ value: sc.id, label: `${sc.status} · ${sc.name}${sc.isDefault ? " (default)" : ""}` })),
                ]} />
              </Form.Item>
              <Space style={{ marginBottom: 20 }}>
                <Method value={endpoint.method} />
                <code>{endpoint.path}</code>
              </Space>
              {endpoint.path
                .split("/")
                .filter((v) => v.startsWith(":"))
                .map((name) => (
                  <Form.Item
                    key={name}
                    label={`Path parameter ${name}`}
                    required
                  >
                    <Input
                      aria-label={`Path parameter ${name}`}
                      value={parameters[name.slice(1)] || ""}
                      onChange={(e) =>
                        setParameters({
                          ...parameters,
                          [name.slice(1)]: e.target.value,
                        })
                      }
                      placeholder="123"
                    />
                  </Form.Item>
                ))}
              <Tabs
                items={[
                  {
                    key: "query",
                    label: "Query",
                    children: (
                      <Form.Item label="Query parameters (JSON)">
                        <Input.TextArea
                          aria-label="Query parameters JSON"
                          rows={8}
                          className={s.codeInput}
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                        />
                      </Form.Item>
                    ),
                  },
                  {
                    key: "headers",
                    label: "Headers",
                    children: (
                      <>
                        <Form.Item label="Request headers (JSON)">
                          <Input.TextArea
                            aria-label="Request headers JSON"
                            rows={8}
                            className={s.codeInput}
                            value={headers}
                            onChange={(e) => setHeaders(e.target.value)}
                            placeholder={'{"X-API-Key": "ml_..."}'}
                          />
                        </Form.Item>
                        <p className={s.muted}>
                          API key hanya digunakan untuk request ini, tidak
                          disimpan. Contoh cURL menyamarkan key.
                        </p>
                      </>
                    ),
                  },
                  {
                    key: "body",
                    label: "Body",
                    disabled: endpoint.method === "GET",
                    children: (
                      <Form.Item label="Request body (JSON)">
                        <Input.TextArea
                          aria-label="Request body JSON"
                          rows={10}
                          className={s.codeInput}
                          value={body}
                          onChange={(e) => setBody(e.target.value)}
                        />
                      </Form.Item>
                    ),
                  },
                ]}
              />
              <p className={s.tiny}>
                Response mengikuti scenario yang dipilih atau default. Body diperiksa jika
                validasi diaktifkan.
              </p>
            </Form>
            <section className={s.formBox}>
              <h2>Response</h2>
              {busy ? (
                <LoadingState label="Menunggu response endpoint…" />
              ) : !result ? (
                <Blank title="Response akan muncul setelah Anda mengirim request." />
              ) : (
                <>
                  <div className={s.responseMeta}>
                    <Tag color={result.status < 400 ? "green" : "red"}>
                      {result.status}
                    </Tag>
                    <span>
                      <ClockCircleOutlined /> {result.duration} ms
                    </span>
                  </div>
                  <Tabs
                    items={[
                      {
                        key: "body",
                        label: "Body",
                        children: (
                          <JsonCode
                            className={s.codeBlock}
                            text={result.body}
                          />
                        ),
                      },
                      {
                        key: "headers",
                        label: "Headers",
                        children: (
                          <JsonCode
                            className={s.codeBlock}
                            text={pretty(result.headers)}
                          />
                        ),
                      },
                    ]}
                  />
                </>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}

function LogTable({ items, compact = false, pagination, onChange }) {
  const [quick, setQuick] = useState(null);
  return (
    <>
      <ResponsiveTable
        rowKey="id"
        dataSource={items}
        pagination={pagination || false}
        onChange={onChange}
        size="middle"
        scroll={{ x: compact ? 530 : 850 }}
        locale={{
          emptyText: (
            <Blank title="Belum ada request pada periode ini. Kirim request melalui playground." />
          ),
        }}
        columns={[
          {
            title: "REQUEST",
            render: (_, log) => (
              <Space>
                <Method value={log.method} />
                <Button
                  type="link"
                  style={{
                    padding: 0,
                    fontSize: 12,
                    fontFamily: "Consolas, monospace",
                  }}
                  onClick={() => setQuick(log)}
                >
                  {log.path}
                </Button>
              </Space>
            ),
          },
          ...(!compact
            ? [
                {
                  title: "PROYEK",
                  render: (_, l) => (
                    <span className={s.tiny}>{l.project?.name}</span>
                  ),
                },
                {
                  title: "SCENARIO",
                  render: (_, l) => (
                    <span className={s.tiny}>{l.scenario?.name || "—"}</span>
                  ),
                },
              ]
            : []),
          {
            title: "STATUS",
            dataIndex: "status",
            render: (status) => (
              <Tag
                color={status < 400 ? "green" : status < 500 ? "orange" : "red"}
              >
                {status}
              </Tag>
            ),
          },
          {
            title: "DURASI",
            dataIndex: "duration",
            render: (duration) => <span className={s.tiny}>{duration} ms</span>,
          },
          {
            title: "WAKTU",
            dataIndex: "createdAt",
            render: (value) => (
              <span className={s.tiny}>{formatDate(value)}</span>
            ),
          },
        ]}
      />
      <Drawer
        title="Metadata request"
        open={!!quick}
        onClose={() => setQuick(null)}
      >
        {quick && (
          <>
            <Descriptions
              column={1}
              items={[
                { key: "method", label: "Method", children: quick.method },
                { key: "path", label: "Pola endpoint", children: quick.path },
                { key: "status", label: "Status", children: quick.status },
                {
                  key: "duration",
                  label: "Durasi",
                  children: `${quick.duration} ms`,
                },
                {
                  key: "scenario",
                  label: "Scenario",
                  children: quick.scenario?.name || "—",
                },
                {
                  key: "time",
                  label: "Waktu",
                  children: formatDate(quick.createdAt),
                },
              ]}
            />
            <Alert
              type="info"
              title="Log hanya menyimpan metadata. Body, query, API key, dan credentials tidak disimpan."
            />
          </>
        )}
      </Drawer>
    </>
  );
}
function Logs() {
  const initial = new URLSearchParams(window.location.search);
  const [project, setProject] = useState(initial.get("project") || "all");
  const [status, setStatus] = useState(initial.get("status") || "all");
  const [method, setMethod] = useState("all");
  const [page, setPage] = useState(1);
  const projects = useData("projects");
  const state = useData(
    `logs?page=${page}${project === "all" ? "" : `&projectId=${project}`}${status === "all" ? "" : `&status=${status}`}${method === "all" ? "" : `&method=${method}`}`,
  );
  return (
    <>
      <Head
        title="Request Logs"
        description="Jejak request dalam 7 hari terakhir. Metadata saja, tanpa data sensitif."
      >
        <Button
          icon={<ReloadOutlined />}
          onClick={state.reload}
          loading={state.loading}
        >
          Refresh
        </Button>
      </Head>
      <div className={s.toolbar}>
        <Select
          aria-label="Filter proyek log"
          value={project}
          style={{ width: 220 }}
          onChange={(v) => {
            setProject(v);
            setPage(1);
          }}
          options={[
            { value: "all", label: "Semua proyek" },
            ...(projects.data || []).map((p) => ({
              value: p.id,
              label: p.name,
            })),
          ]}
        />
        <Select
          aria-label="Filter status log"
          value={status}
          style={{ width: 160 }}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={[
            { value: "all", label: "Semua status" },
            { value: "success", label: "Berhasil (< 400)" },
            ...[200, 300, 400, 500].map((v) => ({
              value: String(v),
              label: `${v / 100}xx`,
            })),
          ]}
        />
        <Select
          aria-label="Filter method log"
          value={method}
          style={{ width: 160 }}
          onChange={(v) => {
            setMethod(v);
            setPage(1);
          }}
          options={[
            { value: "all", label: "Semua method" },
            ...methods.map((m) => ({ value: m, label: m })),
          ]}
        />
      </div>
      {state.error ? (
        <Failure error={state.error} retry={state.reload} />
      ) : state.loading ? (
        <LoadingState />
      ) : (
        <Panel
          title="Aktivitas request"
          extra={<span className={s.tiny}>{state.data.total} request</span>}
        >
          <LogTable
            items={state.data.items}
            pagination={{
              current: page,
              pageSize: 15,
              total: state.data.total,
              showSizeChanger: false,
              hideOnSinglePage: true,
            }}
            onChange={(p) => setPage(p.current)}
          />
        </Panel>
      )}
      <p className={s.muted}>
        Retensi: 7 hari, maksimum sekitar 10.000 log per proyek. Pembersihan
        dilakukan saat request baru diterima. Durasi diukur sebelum penulisan
        log.
      </p>
    </>
  );
}

function Settings({ id, onSaved }) {
  const state = useData(`projects/${id}`);
  const [key, setKey] = useState("");
  const { run, busy } = useMutation();
  const router = useRouter();
  const copy = useCopy();
  if (state.loading) return <LoadingState />;
  if (state.error) return <Failure error={state.error} retry={state.reload} />;
  const p = state.data;
  return (
    <>
      <Head title="Pengaturan proyek" description={p.name}>
        <Link href={`/project-edit/${id}`}>
          <Button icon={<EditOutlined />}>Edit proyek</Button>
        </Link>
      </Head>
      <BaseURL project={p} />
      <div className={s.editorGrid}>
        <Panel title="Konfigurasi proyek" padded>
          <Descriptions
            column={1}
            items={[
              { key: "name", label: "Nama", children: p.name },
              { key: "slug", label: "Slug", children: p.slug },
              {
                key: "status",
                label: "Status",
                children: p.active ? "Aktif" : "Nonaktif",
              },
              {
                key: "access",
                label: "Akses",
                children: p.accessMode === "PUBLIC" ? "Publik" : "API key",
              },
              {
                key: "cors",
                label: "CORS origins",
                children: p.corsOrigins.length
                  ? p.corsOrigins.join(", ")
                  : "Hanya origin aplikasi",
              },
            ]}
          />

        </Panel>
        <Panel title="API key proyek" extra={<KeyOutlined />} padded>
          <p className={s.muted}>
            API key asli hanya ditampilkan saat dibuat atau dirotasi. Database
            hanya menyimpan hash. Rotasi akan mencabut key sebelumnya.
          </p>
          {p.apiKeys.map((k) => (
            <p key={k.id}>
              <code>{k.prefix}••••••••</code>{" "}
              <span className={s.tiny}> · {formatDate(k.createdAt)}</span>
            </p>
          ))}
          {key && (
            <Alert
              style={{ marginBottom: 20 }}
              type="success"
              showIcon
              title="Simpan key ini sekarang"
              description={
                <>
                  <p className={s.keyBox}>
                    <code>{key}</code>
                  </p>
                  <Button
                    size="small"
                    icon={<CopyOutlined />}
                    onClick={() => copy(key)}
                  >
                    Salin API key
                  </Button>
                </>
              }
            />
          )}
          <Popconfirm
            title={
              p.apiKeys.length
                ? "Rotasi dan cabut key lama?"
                : "Buat API key baru?"
            }
            okText="Lanjutkan"
            cancelText="Batal"
            onConfirm={async () => {
              const result = await run(() =>
                call(`projects/${id}/rotate-key`, "POST", {
                  version: p.version,
                }),
              );
              if (result) {
                setKey(result.key);
                state.reload();
                onSaved();
              }
            }}
          >
            <Button type="primary" loading={busy} icon={<KeyOutlined />}>
              {p.apiKeys.length ? "Rotasi API key" : "Buat API key"}
            </Button>
          </Popconfirm>
          {p.accessMode === "PUBLIC" && (
            <p className={s.muted}>
              Mode proyek saat ini publik. Aktifkan mode API key melalui Edit
              proyek untuk mewajibkan key.
            </p>
          )}
        </Panel>
      </div>
      <section className={s.dangerZone} aria-labelledby="delete-project-title"><div><h2 id="delete-project-title">Hapus proyek</h2><p>Proyek beserta endpoint, scenario, API key, dan log akan dihapus permanen.</p></div>
          <Popconfirm
            title="Hapus proyek secara permanen?"
            description="Seluruh endpoint, scenario, key, dan log akan dihapus."
            okText="Hapus proyek"
            cancelText="Batal"
            onConfirm={async () => {
              if (
                await run(() =>
                  call(`projects/${id}`, "DELETE", { version: p.version }),
                )
              ) {
                onSaved();
                router.push("/projects");
              }
            }}
          >
            <Button danger icon={<DeleteOutlined />} loading={busy}>
              Hapus proyek
            </Button>
          </Popconfirm>
      </section>
    </>
  );
}

function AllEndpoints() {
  const state = useData("endpoints");
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState("all");
  const [status, setStatus] = useState(() =>
    new URLSearchParams(window.location.search).get("active")
      ? "active"
      : "all",
  );
  if (state.loading) return <LoadingState />;
  if (state.error) return <Failure error={state.error} retry={state.reload} />;
  const items = state.data.filter(
    (e) =>
      (method === "all" || e.method === method) &&
      (status === "all" || e.active === (status === "active")) &&
      (e.name + e.path + e.project.name)
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <>
      <Head
        title="Semua endpoint"
        description="Jelajahi endpoint dari seluruh proyek yang menjadi hak Anda."
      />
      <div className={s.toolbar}>
        <Input
          className={s.toolbarSearch}
          aria-label="Cari seluruh endpoint"
          prefix={<SearchOutlined />}
          placeholder="Cari endpoint atau proyek..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          allowClear
        />
        <Select
          aria-label="Filter method"
          value={method}
          onChange={setMethod}
          style={{ width: 150 }}
          options={[
            { value: "all", label: "Semua method" },
            ...methods.map((m) => ({ value: m, label: m })),
          ]}
        />
        <Select
          aria-label="Filter status endpoint"
          value={status}
          onChange={setStatus}
          style={{ width: 150 }}
          options={statusOptions}
        />
      </div>
      <Panel title={"Endpoints (" + items.length + ")"}>
        <ResponsiveTable
          rowKey="id"
          dataSource={items}
          scroll={{ x: 650 }}
          pagination={{
            pageSize: 10,
            showSizeChanger: false,
            hideOnSinglePage: true,
          }}
          locale={{
            emptyText: (
              <Blank
                title="Belum ada endpoint yang sesuai."
                href="/projects"
                action="Buka proyek"
              />
            ),
          }}
          columns={[
            { title: "METHOD", render: (_, e) => <Method value={e.method} /> },
            {
              title: "ENDPOINT",
              render: (_, e) => (
                <Link href={"/endpoint-edit/" + e.id}>
                  <code>{e.path}</code>
                  <div className={s.tiny}>{e.name}</div>
                </Link>
              ),
            },
            {
              title: "PROYEK",
              render: (_, e) => (
                <Link href={"/projects/" + e.project.id}>{e.project.name}</Link>
              ),
            },
            {
              title: "STATUS",
              render: (_, e) => (
                <Badge
                  status={e.active ? "success" : "default"}
                  text={e.active ? "Aktif" : "Nonaktif"}
                />
              ),
            },
            { title: "SCENARIO", render: (_, e) => e.scenarios.length },
          ]}
        />
      </Panel>
    </>
  );
}
