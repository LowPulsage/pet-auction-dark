import { useQuery } from "@tanstack/react-query";

export interface LeaderboardEntry {
  bidder: string;
  totalBids: number;
  totalAmount: string | null;
}

export interface RecentBidEntry {
  id: number;
  bidder: string;
  amount: number;
  createdAt: string;
  petName: string;
  petId: number;
  petImageUrl: string | null;
  auctionId: number;
}

export interface Stats {
  leaderboard: LeaderboardEntry[];
  recentBids: RecentBidEntry[];
}

export function useStats() {
  return useQuery<Stats>({
    queryKey: ["stats"],
    queryFn: async () => {
      const res = await fetch("/api/stats", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch stats");
      return res.json();
    },
    refetchInterval: 15_000,
    staleTime: 10_000,
  });
}
