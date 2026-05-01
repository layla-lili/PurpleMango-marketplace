import { Skeleton } from "@/components/ui/Skeleton";

export function NFTGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex flex-col space-y-3">
          <Skeleton className="h-62.5 w-full rounded-2xl" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-50" />
            <Skeleton className="h-4 w-37.5" />
          </div>
        </div>
      ))}
    </div>
  );
}
