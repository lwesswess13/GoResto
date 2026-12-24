export default function KdsLoading() {
  return (
    <div className="min-h-[82vh] rounded-2xl bg-background border border-border p-4 sm:p-6 space-y-5 animate-pulse">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="h-9 w-56 rounded-xl bg-muted" />
        <div className="flex gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-9 w-24 rounded-full bg-muted" />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-56 rounded-2xl bg-card border border-border p-4 space-y-3">
            <div className="h-5 w-1/2 rounded-lg bg-muted" />
            <div className="h-4 w-3/4 rounded-lg bg-muted" />
            <div className="h-4 w-2/3 rounded-lg bg-muted" />
            <div className="h-10 w-full rounded-xl bg-muted mt-4" />
          </div>
        ))}
      </div>
    </div>
  );
}
