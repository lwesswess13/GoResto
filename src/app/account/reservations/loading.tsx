export default function AccountReservationsLoading() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-5 animate-pulse">
      <div className="h-8 w-56 rounded-xl bg-muted" />
      <div className="flex gap-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-9 w-28 rounded-full bg-muted" />
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 rounded-2xl bg-card border border-border p-4 space-y-3">
            <div className="h-5 w-1/3 rounded-lg bg-muted" />
            <div className="h-4 w-1/2 rounded-lg bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
