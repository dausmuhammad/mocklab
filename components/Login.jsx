"use client";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Alert, Button, Card, Form, Input, Modal, Typography } from "antd";
import { BookOutlined } from "@ant-design/icons";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { Button as PresetButton } from "@/components/ui/button";
import styles from "./Studio.module.css";
export default function Login() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [intro, setIntro] = useState(false);
  async function login(values) {
    setBusy(true);
    setError("");
    try {
      const result = await signIn("credentials", {
        ...values,
        redirect: false,
      });
      if (result.error)
        setError(
          "Login gagal. Periksa email, password, dan koneksi database server.",
        );
      else {
        router.push("/");
        router.refresh();
      }
    } catch {
      setError("Server tidak dapat dihubungi. Coba kembali.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className={styles.login}>
      <section className={styles.loginStory}>
        <div className={styles.brand}>
          <span className={styles.logo}>
            <span aria-hidden="true">{"{ }"}</span>
          </span>{" "}
          MockLab <b>Studio</b>
        </div>
        <div>
          <h1>Mock REST API untuk uji integrasi</h1>
          <p>
            Siapkan endpoint, tentukan scenario response, lalu kirim request dari frontend atau Playground.
          </p>
          <div className={styles.codeSample}>
            <span>GET</span> /mock/alamat-portal-api/alamat/42
            <p><span>200 OK</span> · application/json</p>
            <pre>
              {'{\n  "id": 42,\n  "label": "Rumah",\n  "kota": "Bandung"\n}'}
            </pre>
          </div>
        </div>
      </section>
      <section className={styles.loginForm}>
        <div className={`${styles.brand} ${styles.loginMobileBrand}`}>
          <span className={styles.logo} aria-hidden="true">{"{ }"}</span> MockLab Studio
        </div>
        <Card variant="borderless">
          <Typography.Title level={2}>Masuk ke MockLab Studio</Typography.Title>
          <Typography.Paragraph type="secondary">
            Gunakan akun yang diberikan administrator.
          </Typography.Paragraph>
          {error && (
            <Alert
              type="error"
              showIcon
              title={error}
              style={{ marginBottom: 20 }}
            />
          )}
          <Form layout="vertical" onFinish={login} requiredMark={false}>
            <Form.Item
              name="email"
              label="Email"
              rules={[
                { required: true, message: "Masukkan email." },
                { type: "email", message: "Email tidak valid." },
              ]}
            >
              <Input
                autoComplete="username"
                placeholder="developer@perusahaan.com"
              />
            </Form.Item>
            <Form.Item
              name="password"
              label="Password"
              rules={[{ required: true, message: "Masukkan password." }]}
            >
              <Input.Password
                autoComplete="current-password"
                placeholder="Masukkan password Anda"
              />
            </Form.Item>
            <PresetButton type="submit" size="lg" className="min-h-[44px] w-full" disabled={busy} aria-busy={busy}>
              {busy ? "Sedang masuk…" : "Masuk"}
              <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
            </PresetButton>
          </Form>
          <Button type="link" icon={<BookOutlined />} onClick={() => setIntro(true)} style={{ paddingInline: 0, marginTop: 16 }}>Cara kerja MockLab</Button>
          <p className={styles.muted}>
            Belum punya akun? Hubungi administrator.
          </p>
        </Card>
      </section>
      <Modal title="Cara kerja MockLab" open={intro} onCancel={() => setIntro(false)} footer={<Button onClick={() => setIntro(false)}>Tutup</Button>}>
        <ol style={{ paddingLeft: 20, lineHeight: 1.9 }}>
          <li>Buat proyek dan endpoint.</li>
          <li>Atur response scenario dan pilih satu sebagai default.</li>
          <li>Kirim request melalui Playground atau frontend.</li>
          <li>Periksa response dan metadata di Request Logs.</li>
        </ol>
        <p>Panduan lengkap beserta contoh JSON tersedia di menu <strong>Panduan</strong> setelah masuk.</p>
      </Modal>
    </main>
  );
}
