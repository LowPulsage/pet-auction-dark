import "dotenv/config";

import { createServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import app from "./app";
import { logger } from "./lib/logger";
import { startDecayTimer } from "./decay";
import { startAuctionExpiryTimer } from "./auctionExpiry";
import { setNotifyIO } from "./lib/notify";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const httpServer = createServer(app);

export const io = new SocketIOServer(httpServer, {
  cors: { origin: "*" },
  path: "/api/socket.io",
});

// Wire up notification helper with the io instance
setNotifyIO(io);

io.on("connection", (socket) => {
  logger.info({ socketId: socket.id }, "Socket.IO client connected");

  // Allow clients to join their private room for notifications
  socket.on("join_user_room", (userId: number) => {
    if (typeof userId === "number" && userId > 0) {
      socket.join(`user:${userId}`);
      logger.info({ socketId: socket.id, userId }, "Client joined user room");
    }
  });

  socket.on("disconnect", () => {
    logger.info({ socketId: socket.id }, "Socket.IO client disconnected");
  });
});

httpServer.listen(port, () => {
  logger.info({ port }, "Server listening");
  startDecayTimer();
  startAuctionExpiryTimer();
});
