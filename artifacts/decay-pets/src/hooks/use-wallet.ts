import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

export interface TopUpPayload {
  cardNumber: string;
  cardExpiry: string;
  cardCvv: string;
  amount: number;
}

export interface TopUpResult {
  success: true;
  transactionId: string;
  cardBrand: string;
  cardLast4: string;
  amountAdded: number;
  newBalance: number;
}

export function useWallet() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  async function topUp(payload: TopUpPayload): Promise<TopUpResult> {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/wallet/topup", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Payment failed");

      // Refresh the auth cache so navbar balance updates instantly
      queryClient.setQueryData<unknown>(["me"], (old: unknown) => {
        if (!old || typeof old !== "object") return old;
        return { ...(old as Record<string, unknown>), balance: data.newBalance };
      });

      return data as TopUpResult;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Unknown error";
      setError(msg);
      throw e;
    } finally {
      setLoading(false);
    }
  }

  return { topUp, loading, error, clearError: () => setError(null) };
}
