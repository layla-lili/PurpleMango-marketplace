import useSWR from "swr";
import { api } from "@/lib/api";
import { PlatformStats } from "@/types";

/**
 * Hook to fetch platform statistics
 * Polls every 10 seconds to keep stats fresh
 */
export function useStats() {
  const { data, error, isLoading } = useSWR<PlatformStats>(
    "/stats",
    () => api.getStats(),
    {
      refreshInterval: 10_000, // Poll every 10s
      revalidateOnFocus: false,
    },
  );

  return {
    stats: data,
    error,
    isLoading,
    activeListings: data?.activeListings || 0,
    totalSales: data?.totalSales || 0,
    totalVolume: data?.totalVolume || 0,
  };
}
