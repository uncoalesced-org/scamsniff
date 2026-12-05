// Engineered by uncoalesced
export function VerdictSkeleton() {
  return (
    <section
      aria-label="Analyzing content"
      className="space-y-4 rounded-md border border-border-dark bg-ground-dark p-5"
    >
      <div className="flex items-center justify-between">
        <div className="h-4 w-28 animate-pulse rounded-sm bg-border-dark" />
        <div className="h-4 w-20 animate-pulse rounded-sm bg-border-dark" />
      </div>
      <div className="h-7 w-4/5 animate-pulse rounded-sm bg-graphite" />
      <div className="space-y-2">
        <div className="h-4 w-full animate-pulse rounded-sm bg-graphite" />
        <div className="h-4 w-5/6 animate-pulse rounded-sm bg-graphite" />
      </div>
      <div className="h-2 w-full animate-pulse rounded-sm bg-border-dark" />
      <div className="space-y-2 border-t border-border-dark pt-4">
        <div className="h-3.5 w-44 animate-pulse rounded-sm bg-border-dark" />
        <div className="h-10 w-full animate-pulse rounded-sm bg-graphite" />
        <div className="h-10 w-full animate-pulse rounded-sm bg-graphite" />
        <div className="h-10 w-11/12 animate-pulse rounded-sm bg-graphite" />
      </div>
    </section>
  );
}
