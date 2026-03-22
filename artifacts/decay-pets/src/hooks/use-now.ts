import { useState, useEffect } from "react";

// Single module-level interval — shared by every component in the app.
// React 18 automatic batching means all subscriber setState calls within
// one interval callback are committed in a single render pass.
let currentNow = Date.now();
const listeners = new Set<() => void>();

setInterval(() => {
  currentNow = Date.now();
  listeners.forEach(fn => fn());
}, 1000);

export function useNow(): number {
  const [now, setNow] = useState(currentNow);

  useEffect(() => {
    // Sync immediately in case the component mounted between ticks
    setNow(Date.now());
    const tick = () => setNow(Date.now());
    listeners.add(tick);
    return () => { listeners.delete(tick); };
  }, []);

  return now;
}
