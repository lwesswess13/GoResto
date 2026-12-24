export default function PosLoading() {
  return (
    <div className="min-h-[84vh] rounded-2xl bg-background border border-border p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 animate-pulse">
      <div className="lg:col-span-8 space-y-4">
        <div className="h-12 rounded-xl bg-muted w-full" />
        <div className="flex gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-9 w-24 rounded-full bg-muted" />
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-card border border-border" />
          ))}
        </div>
      </div>
      <div className="lg:col-span-4 rounded-2xl bg-card border border-border p-4 space-y-3">
        <div className="h-8 rounded-xl bg-muted w-1/2" />
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-14 rounded-xl bg-muted" />
          ))}
        </div>
        <div className="h-12 rounded-xl bg-muted mt-auto" />
      </div>
    </div>
  );
}
