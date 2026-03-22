import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { socket } from "@/lib/socket";
import {
  getListPetsQueryKey,
  getGetPetQueryKey,
  getListBidsQueryKey,
} from "@workspace/api-client-react";
import type { PetWithAuction, Bid } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { useRevive } from "@/context/revive-context";
import { addFeedEntry } from "@/lib/live-feed-bus";

type StatsUpdate = { petId: number; health: number; energy: number; rarity: number; desirability?: number; age?: number; intrinsicValue?: number };
type NewBidUpdate = { auctionId: number; petId: number; bid: Bid };
type AuctionEndedUpdate = { auctionId: number; petId: number; winner?: string | null; buyNow?: boolean };
type AuctionRecoveringUpdate = { auctionId: number; petId: number };
type AuctionRecoveredUpdate = { auctionId: number; petId: number };
type AuctionPreparingUpdate = { auctionId: number; petId: number; newAuctionAt: string };
type AuctionStartedUpdate = { auctionId: number; petId: number };
type AuctionRelistedUpdate = {
  oldAuctionId: number;
  petId: number;
  newAuction: {
    id: number; petId: number; startingPrice: number;
    currentBid: null; currentBidder: null; status: string; endsAt: string;
  };
};

function applyStatsToCache(
  queryClient: ReturnType<typeof useQueryClient>,
  data: StatsUpdate
) {
  const patch = {
    health: data.health,
    energy: data.energy,
    rarity: data.rarity,
    ...(data.desirability !== undefined ? { desirability: data.desirability } : {}),
    ...(data.age !== undefined ? { age: data.age } : {}),
  };
  queryClient.setQueryData(getListPetsQueryKey(), (old: PetWithAuction[] | undefined) => {
    if (!old) return old;
    return old.map(item =>
      item.pet.id === data.petId
        ? { ...item, pet: { ...item.pet, ...patch } }
        : item
    );
  });
  queryClient.setQueryData(getGetPetQueryKey(data.petId), (old: PetWithAuction | undefined) => {
    if (!old || old.pet.id !== data.petId) return old;
    return { ...old, pet: { ...old.pet, ...patch } };
  });
}

export function useAuctionSocket() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { markRevived } = useRevive();

  useEffect(() => {
    const handleStatsUpdate = (data: StatsUpdate) => {
      applyStatsToCache(queryClient, data);
    };

    const handlePetRevived = (data: StatsUpdate) => {
      applyStatsToCache(queryClient, data);
      markRevived(data.petId);
      const list = queryClient.getQueryData<PetWithAuction[]>(getListPetsQueryKey());
      const petName = list?.find(item => item.pet.id === data.petId)?.pet.name ?? "A pet";
      toast({
        title: `${petName} has been revived!`,
        description: "Stats restored — the creature stirs once more.",
        duration: 5000,
      });
    };

    const handleNewBid = (data: NewBidUpdate) => {
      // Update React Query cache
      queryClient.setQueryData(getListPetsQueryKey(), (old: PetWithAuction[] | undefined) => {
        if (!old) return old;
        return old.map(item =>
          item.auction.id === data.auctionId
            ? { ...item, auction: { ...item.auction, currentBid: data.bid.amount, currentBidder: data.bid.bidder } }
            : item
        );
      });
      queryClient.setQueryData(getGetPetQueryKey(data.petId), (old: PetWithAuction | undefined) => {
        if (!old || old.auction.id !== data.auctionId) return old;
        return { ...old, auction: { ...old.auction, currentBid: data.bid.amount, currentBidder: data.bid.bidder } };
      });
      queryClient.setQueryData(getListBidsQueryKey(data.auctionId), (old: Bid[] | undefined) =>
        old ? [data.bid, ...old.filter(b => b.id !== data.bid.id)] : [data.bid]
      );

      // Write to the live feed bus — useLiveFeed reads from here, no separate socket listener needed
      const list = queryClient.getQueryData<PetWithAuction[]>(getListPetsQueryKey());
      const entry = list?.find(item => item.pet.id === data.petId);
      addFeedEntry(
        data.bid.bidder,
        data.bid.amount,
        entry?.pet.name ?? "Unknown",
        data.petId,
        entry?.pet.imageUrl ?? null
      );
    };

    const handleAuctionEnded = (data: AuctionEndedUpdate) => {
      const auctionPatch: Partial<PetWithAuction["auction"]> = { status: "ended" };
      if (data.winner !== undefined) auctionPatch.currentBidder = data.winner;

      queryClient.setQueryData(getListPetsQueryKey(), (old: PetWithAuction[] | undefined) => {
        if (!old) return old;
        return old.map(item =>
          item.auction.id === data.auctionId
            ? { ...item, auction: { ...item.auction, ...auctionPatch } }
            : item
        );
      });
      queryClient.setQueryData(getGetPetQueryKey(data.petId), (old: PetWithAuction | undefined) => {
        if (!old || old.auction.id !== data.auctionId) return old;
        return { ...old, auction: { ...old.auction, ...auctionPatch } };
      });
      // Refresh user balance — the winner had funds deducted on the server
      queryClient.invalidateQueries({ queryKey: ["me"] });
    };

    const handleAuctionRecovering = (data: AuctionRecoveringUpdate) => {
      queryClient.setQueryData(getListPetsQueryKey(), (old: PetWithAuction[] | undefined) => {
        if (!old) return old;
        return old.map(item =>
          item.auction.id === data.auctionId
            ? { ...item, auction: { ...item.auction, status: "recovering" } }
            : item
        );
      });
      queryClient.setQueryData(getGetPetQueryKey(data.petId), (old: PetWithAuction | undefined) => {
        if (!old || old.auction.id !== data.auctionId) return old;
        return { ...old, auction: { ...old.auction, status: "recovering" } };
      });
      const list = queryClient.getQueryData<PetWithAuction[]>(getListPetsQueryKey());
      const petName = list?.find(item => item.pet.id === data.petId)?.pet.name ?? "A creature";
      toast({
        title: `${petName} collapsed!`,
        description: "Bidding suspended. The creature is recovering its vital signs.",
        duration: 5000,
      });
    };

    const handleAuctionRecovered = (data: AuctionRecoveredUpdate) => {
      queryClient.setQueryData(getListPetsQueryKey(), (old: PetWithAuction[] | undefined) => {
        if (!old) return old;
        return old.map(item =>
          item.auction.id === data.auctionId
            ? { ...item, auction: { ...item.auction, status: "active" } }
            : item
        );
      });
      queryClient.setQueryData(getGetPetQueryKey(data.petId), (old: PetWithAuction | undefined) => {
        if (!old || old.auction.id !== data.auctionId) return old;
        return { ...old, auction: { ...old.auction, status: "active" } };
      });
      const list = queryClient.getQueryData<PetWithAuction[]>(getListPetsQueryKey());
      const petName = list?.find(item => item.pet.id === data.petId)?.pet.name ?? "A creature";
      toast({
        title: `${petName} is back!`,
        description: "The creature has recovered — bidding resumes.",
        duration: 5000,
      });
    };

    const handleAuctionPreparing = (data: AuctionPreparingUpdate) => {
      queryClient.setQueryData(getListPetsQueryKey(), (old: PetWithAuction[] | undefined) => {
        if (!old) return old;
        return old.map(item =>
          item.auction.id === data.auctionId
            ? { ...item, auction: { ...item.auction, status: "preparing", endsAt: data.newAuctionAt } }
            : item
        );
      });
      queryClient.setQueryData(getGetPetQueryKey(data.petId), (old: PetWithAuction | undefined) => {
        if (!old || old.auction.id !== data.auctionId) return old;
        return { ...old, auction: { ...old.auction, status: "preparing", endsAt: data.newAuctionAt } };
      });
      const list = queryClient.getQueryData<PetWithAuction[]>(getListPetsQueryKey());
      const petName = list?.find(item => item.pet.id === data.petId)?.pet.name ?? "A creature";
      toast({
        title: `${petName} — no bids`,
        description: "Preparing a new auction. Relisting in 3 minutes.",
        duration: 5000,
      });
    };

    const handleAuctionStarted = (data: AuctionStartedUpdate) => {
      queryClient.setQueryData(getListPetsQueryKey(), (old: PetWithAuction[] | undefined) => {
        if (!old) return old;
        return old.map(item =>
          item.auction.id === data.auctionId
            ? { ...item, auction: { ...item.auction, status: "active" } }
            : item
        );
      });
      queryClient.setQueryData(getGetPetQueryKey(data.petId), (old: PetWithAuction | undefined) => {
        if (!old || old.auction.id !== data.auctionId) return old;
        return { ...old, auction: { ...old.auction, status: "active" } };
      });
    };

    const handleAuctionRelisted = (data: AuctionRelistedUpdate) => {
      queryClient.setQueryData(getListPetsQueryKey(), (old: PetWithAuction[] | undefined) => {
        if (!old) return old;
        return old.map(item =>
          item.pet.id === data.petId
            ? { ...item, auction: data.newAuction as any }
            : item
        );
      });
      queryClient.setQueryData(getGetPetQueryKey(data.petId), (old: PetWithAuction | undefined) => {
        if (!old) return old;
        return { ...old, auction: data.newAuction as any };
      });
      const list = queryClient.getQueryData<PetWithAuction[]>(getListPetsQueryKey());
      const petName = list?.find(item => item.pet.id === data.petId)?.pet.name ?? "A creature";
      toast({
        title: `${petName} — back on the block!`,
        description: "A new auction has started. Place your bid!",
        duration: 5000,
      });
    };

    const handlePetModeChanged = (data: { petId: number; mode: string }) => {
      queryClient.setQueryData(getGetPetQueryKey(data.petId), (old: PetWithAuction | undefined) => {
        if (!old || old.pet.id !== data.petId) return old;
        return { ...old, pet: { ...old.pet, mode: data.mode } };
      });
      queryClient.setQueryData(getListPetsQueryKey(), (old: PetWithAuction[] | undefined) => {
        if (!old) return old;
        return old.map(item =>
          item.pet.id === data.petId
            ? { ...item, pet: { ...item.pet, mode: data.mode } }
            : item
        );
      });
    };

    socket.on("stats_update", handleStatsUpdate);
    socket.on("pet_revived", handlePetRevived);
    socket.on("new_bid", handleNewBid);
    socket.on("auction_ended", handleAuctionEnded);
    socket.on("auction_recovering", handleAuctionRecovering);
    socket.on("auction_recovered", handleAuctionRecovered);
    socket.on("auction_preparing", handleAuctionPreparing);
    socket.on("auction_started", handleAuctionStarted);
    socket.on("auction_relisted", handleAuctionRelisted);
    socket.on("pet_mode_changed", handlePetModeChanged);

    return () => {
      socket.off("stats_update", handleStatsUpdate);
      socket.off("pet_revived", handlePetRevived);
      socket.off("new_bid", handleNewBid);
      socket.off("auction_ended", handleAuctionEnded);
      socket.off("auction_recovering", handleAuctionRecovering);
      socket.off("auction_recovered", handleAuctionRecovered);
      socket.off("auction_preparing", handleAuctionPreparing);
      socket.off("auction_started", handleAuctionStarted);
      socket.off("auction_relisted", handleAuctionRelisted);
      socket.off("pet_mode_changed", handlePetModeChanged);
    };
  }, [queryClient, toast, markRevived]);
}
