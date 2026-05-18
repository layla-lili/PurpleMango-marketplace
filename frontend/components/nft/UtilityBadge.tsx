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
    collectible: "bg-primary/30 text-primary border-primary/50",
    membership: "bg-secondary/30 text-secondary border-secondary/50",
    license: "bg-success/30 text-success border-success/50",
  };

  const defaultStyle = "bg-muted/30 text-muted border-muted/50";
  const appliedStyle = typeStyles[type.toLowerCase()] || defaultStyle;

  const label = (() => {
    try {
      return String(type).charAt(0).toUpperCase() + String(type).slice(1);
    } catch {
      return String(type);
    }
  })();

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border-2 px-3 py-1 text-sm font-semibold transition-colors",
        appliedStyle,
        className,
      )}
    >
      {label}
    </span>
  );
}
