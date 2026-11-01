import Link from "next/link";
export default function NotFound() {
  return (
    <main style={{ padding: 48 }}>
      <h1>Halaman tidak ditemukan</h1>
      <Link href="/">Kembali ke dashboard</Link>
    </main>
  );
}
