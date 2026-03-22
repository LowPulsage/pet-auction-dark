import { useMemo } from "react";
import { formatDistanceToNowStrict, isPast } from "date-fns";
import { useNow } from "./use-now";

// Derives countdown from the shared global clock — no own setInterval.
export function useCountdown(targetDateStr: string) {
  const now = useNow();

  return useMemo(() => {
    const targetDate = new Date(targetDateStr);
    if (isNaN(targetDate.getTime())) {
      return { timeLeft: "Invalid date", isEnded: false };
    }
    const ended = now >= targetDate.getTime();
    return {
      timeLeft: ended
        ? "Auction Ended"
        : formatDistanceToNowStrict(targetDate) + " remaining",
      isEnded: ended,
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, targetDateStr]);
}
