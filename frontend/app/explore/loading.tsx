import { Skeleton } from "@/components/ui/Skeleton";

export default function ExploreLoading() {
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8 p-4 rounded-xl bg-surface border border-border-color flex flex-col md:flex-row items-center justify-between gap-4">
        <Skeleton className="h-10 w-full md:w-64" />
        <Skeleton className="h-10 w-full md:w-48" />
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl bg-surface border border-border-color overflow-hidden flex flex-col"
          >
            <Skeleton className="aspect-square w-full rounded-none border-b border-border-color" />
            <div className="p-4 flex flex-col gap-3">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <div className="mt-4 flex justify-between items-end">
                <div className="flex flex-col gap-1">
                  <Skeleton className="h-3 w-8" />
                  <Skeleton className="h-5 w-16" />
                </div>
                <Skeleton className="h-9 w-16 rounded-full" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
