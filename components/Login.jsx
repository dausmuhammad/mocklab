"use client";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Alert, Button, Card, Form, Input, Modal, Typography } from "antd";
import { ApiOutlined, ArrowRightOutlined, BookOutlined } from "@ant-design/icons";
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
    <div className={styles.login}>
      <section className={styles.loginStory}>
        <div className={styles.brand}>
          <span className={styles.logo}>
            <ApiOutlined />
          </span>{" "}
          MockLab <b>Studio</b>
        </div>
        <div>
          <span className={styles.eyebrow}>MOCK REST API</span>
          <h1>
            Kelola endpoint.
            <br />
            Uji integrasi.
          </h1>
          <p>
            Atur response dan validasi request.
            <br />
            Bagikan URL API untuk kebutuhan pengujian.
          </p>
          <div className={styles.codeSample}>
            <span>GET</span> /mock/customer-portal-api/users
            <pre>
              {'{\n  "success": true,\n  "message": "Response berhasil."\n}'}
            </pre>
            <small>● 200 OK &nbsp; · &nbsp; application/json</small>
          </div>
        </div>
        <small>Endpoint, scenario, dan request log.</small>
      </section>
      <section className={styles.loginForm}>
        <Card variant="borderless">
          <Typography.Title level={2}>Masuk ke MockLab Studio</Typography.Title>
          <Typography.Paragraph type="secondary">
            Gunakan email dan password akun Anda.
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
            <Button
              block
              type="primary"
              htmlType="submit"
              loading={busy}
              icon={<ArrowRightOutlined />}
              iconPlacement="end"
            >
              Masuk
            </Button>
          </Form>
          <Button type="link" icon={<BookOutlined />} onClick={() => setIntro(true)} style={{ paddingInline: 0, marginTop: 16 }}>Cara kerja MockLab</Button>
          <p className={styles.muted}>
            Belum punya akun? Hubungi administrator.
          </p>
        </Card>
      </section>
      <Modal title="Cara kerja MockLab" open={intro} onCancel={() => setIntro(false)} footer={<Button onClick={() => setIntro(false)}>Tutup</Button>}>
        <ol style={{ paddingLeft: 20, lineHeight: 1.9 }}>
          <li>Masuk menggunakan akun yang diberikan administrator.</li>
          <li>Buat proyek, lalu tentukan method dan path endpoint.</li>
          <li>Atur response scenario dan pilih satu sebagai default.</li>
          <li>Kirim request melalui playground atau frontend, lalu periksa log.</li>
        </ol>
        <p>Panduan lengkap beserta contoh JSON tersedia di menu <strong>Panduan</strong> setelah masuk.</p>
      </Modal>
    </div>
  );
}
