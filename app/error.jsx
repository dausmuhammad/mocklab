"use client";
import { Button } from "antd";

export default function ErrorPage({ retry, unstable_retry, reset }) {
  return (
    <main className="studio-state">
      <section className="studio-state-panel">
        <h1>Workspace tidak dapat dimuat</h1>
        <p>Coba muat ulang. Hubungi administrator jika masalah berlanjut.</p>
        <Button type="primary" onClick={retry ?? unstable_retry ?? reset}>Coba lagi</Button>
      </section>
    </main>
  );
}
