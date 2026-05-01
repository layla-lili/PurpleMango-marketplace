import { cn } from "@/lib/utils";
import React from "react";

export type SkeletonProps = React.HTMLAttributes<HTMLDivElement>;

export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-surface border border-border-color",
        className,
      )}
      {...props}
    />
  );
}
