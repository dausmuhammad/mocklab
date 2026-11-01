"use client";
export default function ErrorPage({ reset }) {
  return (
    <main style={{ padding: 48 }}>
      <h1>Workspace tidak dapat dimuat</h1>
      <p>Periksa koneksi server dan konfigurasi database, lalu coba kembali.</p>
      <button onClick={reset}>Coba lagi</button>
    </main>
  );
}
