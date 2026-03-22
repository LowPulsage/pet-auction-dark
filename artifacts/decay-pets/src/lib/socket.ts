import { io } from "socket.io-client";

// API server's Socket.IO is mounted at /api/socket.io.
// In Replit's proxied environment, /api/* routes to the API server directly.
export const socket = io({
  path: "/api/socket.io",
  transports: ["polling", "websocket"],
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
});

socket.on("connect", () => {
  console.log("[Socket] Connected:", socket.id);
});

socket.on("connect_error", (err) => {
  console.warn("[Socket] Connection error:", err.message);
});

socket.on("disconnect", (reason) => {
  console.log("[Socket] Disconnected:", reason);
});
