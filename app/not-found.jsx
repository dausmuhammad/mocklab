import Link from "next/link";
export default function NotFound() {
  return (
    <main className="studio-state">
      <section className="studio-state-panel">
        <h1>Halaman tidak ditemukan</h1>
        <p>Buka dashboard untuk melanjutkan ke proyek atau endpoint.</p>
        <Link className="studio-state-link" href="/">Kembali ke dashboard</Link>
      </section>
    </main>
  );
}
