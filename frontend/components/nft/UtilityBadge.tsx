import React from "react";
import { cn } from "@/lib/utils";

interface UtilityBadgeProps {
  type?: "collectible" | "membership" | "license" | string;
  className?: string;
}

export function UtilityBadge({
  type = "collectible",
  className,
}: UtilityBadgeProps) {
  const typeStyles: Record<string, string> = {
    collectible: "bg-primary/20 text-primary border-primary/30",
    membership: "bg-secondary/20 text-secondary border-secondary/30",
    license: "bg-success/20 text-success border-success/30",
  };

  const defaultStyle = "bg-muted/20 text-muted border-muted/30";
  const appliedStyle = typeStyles[type.toLowerCase()] || defaultStyle;

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
        appliedStyle,
        className,
      )}
    >
      {type.charAt(0).toUpperCase() + type.slice(1)}
    </span>
  );
}
