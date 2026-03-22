import { useState, useEffect, useCallback } from "react";
import { socket } from "@/lib/socket";
import { useAuth } from "@/hooks/use-auth";
import { playNotificationSound } from "@/lib/sound";

export type NotificationType = "outbid" | "won" | "sold" | "listing_expired" | "listing_cancelled";

export interface AppNotification {
  id: number;
  userId: number;
  type: NotificationType;
  message: string;
  petId: number | null;
  auctionId: number | null;
  amount: string | null;
  read: boolean;
  createdAt: string;
}

export function useNotifications() {
  const { user, isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);

  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      const res = await fetch("/api/notifications", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications ?? []);
        setUnread(data.unread ?? 0);
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  // Join user room on socket connect
  useEffect(() => {
    if (!user?.id) return;

    const joinRoom = () => {
      socket.emit("join_user_room", user.id);
    };

    if (socket.connected) {
      joinRoom();
    }
    socket.on("connect", joinRoom);
    return () => {
      socket.off("connect", joinRoom);
    };
  }, [user?.id]);

  // Listen for real-time notifications
  useEffect(() => {
    const onNotification = (notif: AppNotification) => {
      setNotifications((prev) => [notif, ...prev]);
      setUnread((c) => c + 1);
      playNotificationSound();
    };

    socket.on("notification", onNotification);
    return () => {
      socket.off("notification", onNotification);
    };
  }, []);

  // Initial fetch when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      fetchNotifications();
    } else {
      setNotifications([]);
      setUnread(0);
    }
  }, [isAuthenticated, fetchNotifications]);

  const markAllRead = useCallback(async () => {
    await fetch("/api/notifications/read-all", {
      method: "PATCH",
      credentials: "include",
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnread(0);
  }, []);

  const deleteNotification = useCallback(async (id: number) => {
    await fetch(`/api/notifications/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    setNotifications((prev) => {
      const removed = prev.find((n) => n.id === id);
      if (removed && !removed.read) {
        setUnread((c) => Math.max(0, c - 1));
      }
      return prev.filter((n) => n.id !== id);
    });
  }, []);

  return { notifications, unread, loading, fetchNotifications, markAllRead, deleteNotification };
}
