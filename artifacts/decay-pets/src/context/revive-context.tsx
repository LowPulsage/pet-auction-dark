import { createContext, useContext, useRef, useCallback, useState, type ReactNode } from "react";

type RevivedPets = Set<number>;

interface ReviveContextValue {
  revivedPets: RevivedPets;
  markRevived: (petId: number) => void;
}

const ReviveContext = createContext<ReviveContextValue>({
  revivedPets: new Set(),
  markRevived: () => {},
});

export function ReviveProvider({ children }: { children: ReactNode }) {
  const [revivedPets, setRevivedPets] = useState<RevivedPets>(new Set());
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const markRevived = useCallback((petId: number) => {
    setRevivedPets(prev => new Set([...prev, petId]));

    // Clear existing timer if any
    if (timers.current.has(petId)) {
      clearTimeout(timers.current.get(petId)!);
    }

    // Remove from revived set after 4 seconds
    const t = setTimeout(() => {
      setRevivedPets(prev => {
        const next = new Set(prev);
        next.delete(petId);
        return next;
      });
      timers.current.delete(petId);
    }, 4000);

    timers.current.set(petId, t);
  }, []);

  return (
    <ReviveContext.Provider value={{ revivedPets, markRevived }}>
      {children}
    </ReviveContext.Provider>
  );
}

export function useRevive() {
  return useContext(ReviveContext);
}
