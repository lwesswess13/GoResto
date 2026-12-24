export default function RestaurantsLoading() {
  return (
    <div className="min-h-screen bg-[var(--background)] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="h-8 w-56 rounded-lg bg-[var(--muted)] animate-pulse" />
        <div className="h-16 w-full rounded-2xl bg-[var(--muted)] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="rounded-3xl border border-[var(--border)] bg-[var(--card)] overflow-hidden"
            >
              <div className="aspect-[16/10] w-full bg-[var(--muted)] animate-pulse" />
              <div className="p-5 space-y-3">
                <div className="h-4 w-2/3 rounded bg-[var(--muted)] animate-pulse" />
                <div className="h-3 w-1/2 rounded bg-[var(--muted)] animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
