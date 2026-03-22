import { useState, useEffect } from "react";
import { subscribeFeed, seedFeed } from "@/lib/live-feed-bus";
import type { FeedEntry } from "@/lib/live-feed-bus";

export type { FeedEntry };

// Reads from the module-level feed bus — no own socket listener.
// useAuctionSocket (App.tsx) is the single writer to the bus.
export function useLiveFeed(initialEntries: FeedEntry[] = []) {
  const [feed, setFeed] = useState<FeedEntry[]>([]);

  useEffect(() => {
    // Seed the bus with server-fetched initial entries (only if bus is empty)
    if (initialEntries.length > 0) {
      seedFeed(initialEntries);
    }
    // Subscribe: receive the current snapshot and all future updates
    return subscribeFeed(setFeed);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return feed;
}
