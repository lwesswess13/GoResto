export default function AdminLoading() {
  return (
    <div className="p-6 space-y-4">
      <div className="h-7 w-48 rounded-lg bg-[var(--muted)] animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-[var(--muted)] animate-pulse" />
        ))}
      </div>
      <div className="h-64 rounded-2xl bg-[var(--muted)] animate-pulse" />
    </div>
  );
}
