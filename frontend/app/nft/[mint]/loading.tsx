import { Skeleton } from "@/components/ui/Skeleton";

export default function NFTDetailLoading() {
  return (
    <div className="container mx-auto px-4 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        {/* Left Column (Image) */}
        <div className="flex flex-col gap-4">
          <Skeleton className="aspect-square w-full rounded-2xl" />
        </div>

        {/* Right Column (Details) */}
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-6 w-1/3" />
          </div>

          <Skeleton className="h-24 w-full" />

          {/* Owners Details Skeleton */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-surface border border-border-color p-4 rounded-xl">
              <Skeleton className="h-4 w-16 mb-2" />
              <Skeleton className="h-6 w-32" />
            </div>
            <div className="bg-surface border border-border-color p-4 rounded-xl">
              <Skeleton className="h-4 w-16 mb-2" />
              <Skeleton className="h-6 w-32" />
            </div>
          </div>

          {/* Price Box Skeleton */}
          <div className="mt-8 p-6 rounded-2xl border border-primary/30 bg-surface">
            <Skeleton className="h-5 w-24 mb-4" />
            <Skeleton className="h-12 w-48 mb-6" />
            <Skeleton className="h-12 w-full rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
