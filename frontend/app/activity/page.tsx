"use client";

import { ActivityFeed } from "@/components/activity/ActivityFeed";

export default function ActivityPage() {
  return (
    <div className="container mx-auto px-4 py-10">
      <div className="mb-8">
        <h1 className="font-heading text-4xl font-bold text-white">Activity</h1>
        <p className="mt-2 text-muted">
          Recent marketplace sales and trade activity, with filtering and a live
          ticker.
        </p>
      </div>

      <ActivityFeed defaultMode="list" />
    </div>
  );
}
