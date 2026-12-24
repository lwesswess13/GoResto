export default function RestaurantDetailLoading() {
  return (
    <div className="min-h-screen bg-background animate-pulse">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        <div className="h-72 sm:h-96 w-full rounded-2xl bg-muted" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-4">
            <div className="h-9 w-2/3 rounded-xl bg-muted" />
            <div className="h-4 w-1/2 rounded-lg bg-muted" />
            <div className="h-40 w-full rounded-2xl bg-card border border-border" />
            <div className="h-56 w-full rounded-2xl bg-card border border-border" />
          </div>
          <div className="lg:col-span-4">
            <div className="h-96 w-full rounded-2xl bg-card border border-border" />
          </div>
        </div>
      </div>
    </div>
  );
}
