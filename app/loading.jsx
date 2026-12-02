export default function Loading() {
  return (
    <main className="studio-state" aria-busy="true">
      <section className="studio-state-panel" role="status">
        <h1>Memuat MockLab Studio…</h1>
        <div className="studio-state-skeleton" aria-hidden="true"><span /><span /><span /></div>
      </section>
    </main>
  );
}
