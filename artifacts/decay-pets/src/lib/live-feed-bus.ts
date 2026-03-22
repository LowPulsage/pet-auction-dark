// Module-level live feed bus — single source of truth for bid activity.
// useAuctionSocket writes here; useLiveFeed reads from here.
// This eliminates the duplicate socket listener pattern.

export interface FeedEntry {
  id: string;
  bidder: string;
  amount: number;
  petName: string;
  petId: number;
  petImageUrl: string | null;
  timestamp: Date;
}

const MAX_FEED = 12;
let entries: FeedEntry[] = [];
let idCounter = 0;
const listeners = new Set<(entries: FeedEntry[]) => void>();

export function addFeedEntry(
  bidder: string,
  amount: number,
  petName: string,
  petId: number,
  petImageUrl: string | null
) {
  const entry: FeedEntry = {
    id: `bid-${++idCounter}`,
    bidder,
    amount,
    petName,
    petId,
    petImageUrl,
    timestamp: new Date(),
  };
  entries = [entry, ...entries].slice(0, MAX_FEED);
  listeners.forEach(fn => fn([...entries]));
}

export function seedFeed(initial: FeedEntry[]) {
  if (entries.length === 0 && initial.length > 0) {
    entries = initial.slice(0, MAX_FEED);
    listeners.forEach(fn => fn([...entries]));
  }
}

export function subscribeFeed(fn: (entries: FeedEntry[]) => void): () => void {
  listeners.add(fn);
  fn([...entries]); // immediate snapshot
  return () => listeners.delete(fn);
}
