import { useQuery } from "@tanstack/react-query";

export type User = {
  id: number;
  username: string;
  name: string;
  isAdmin: boolean;
  balance: number;
};

export function useAuth() {
  const { data: user, isLoading, refetch } = useQuery<User | null>({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/auth/me', {
          credentials: 'include',
        });
        if (!res.ok) {
          return null;
        }
        const data = await res.json();
        return data.user ?? null;
      } catch (err) {
        return null;
      }
    },
    staleTime: Infinity,
    retry: false,
  });

  return {
    user: user ?? null,
    isLoading,
    isAuthenticated: !!user,
    refetch,
  };
}
