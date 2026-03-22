# Decay Pets Auction

## Overview

A real-time auction platform where users bid on decaying animals. Each pet has stats (health, energy, rarity) that decrease every minute, adding urgency to every auction. Built as a pnpm workspace monorepo using TypeScript.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Real-time**: Socket.IO (server) + socket.io-client (frontend)
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **Frontend**: React + Vite + Tailwind CSS + React Query + wouter
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server + Socket.IO
│   └── decay-pets/         # React frontend (at /)
├── lib/
│   ├── api-spec/           # OpenAPI spec
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/
│   ├── src/seed.ts         # Database seed script (6 demo pets)
│   └── src/seed-admin.ts   # Creates initial admin user (admin / admin123)
```

## Database Schema

- **users** — username, passwordHash, name, isAdmin, sessionToken, balance numeric(10,2) default 500.00
- **pets** — name, species, description, imageUrl, health, energy, rarity (all real 0-100)
- **auctions** — petId, startingPrice, currentBid, currentBidder, status (active|ended|recovering|preparing), endsAt, seller (FK→users.username)
- **bids** — auctionId, bidder, amount, createdAt
- **notifications** — userId (FK→users.id), type enum (outbid|won|sold|listing_expired|listing_cancelled), message, petId, auctionId, amount, read bool, createdAt

## Authentication

- Custom username + password auth using `crypto.scrypt` (native Node.js — no bcrypt)
- Session stored as `sessionToken` on the user row, sent as httpOnly cookie named `session`
- **Single active session per account**: each new login invalidates the previous token
- Routes: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
- All responses wrap the user in `{ user: { id, username, name, isAdmin } }`
- `use-auth.ts` queryFn unwraps `data.user` from responses

## API Routes

### Public
- `GET /api/pets` — list all pets with their auctions
- `GET /api/pets/:id` — get single pet with auction
- `POST /api/auctions/:id/bid` — place a bid (`{ bidder, amount }`)
- `GET /api/auctions/:id/bids` — list bids for an auction

### Auth (no middleware required)
- `POST /api/auth/register` — create account, auto-logs in
- `POST /api/auth/login` — log in
- `POST /api/auth/logout` — log out
- `GET /api/auth/me` — returns current user or `{ user: null }`

### Wallet (requires auth)
- `GET /api/wallet` — returns `{ balance: number }`
- `POST /api/wallet/topup` — body: `{ cardNumber, cardExpiry, cardCvv, amount }`. Validates against 17 Braintree sandbox test card numbers; declines all others. Returns `{ success, transactionId, cardBrand, cardLast4, amountAdded, newBalance }`.

### User (requires auth)
- `GET /api/profile` — returns user info, won auctions (with pets), active bids (with isWinning flag), and stats
- `GET /api/dashboard` — full trader summary: wallet (balance/locked/available), stats, owned pets, active listings, active bids, won/sold history
- `GET /api/notifications` — user's notifications (newest first, limit 50) + unread count
- `PATCH /api/notifications/read-all` — mark all as read
- `DELETE /api/notifications/:id` — delete single notification
- `GET /api/my-pets` — owned pets + active listing info
- `POST /api/my-pets/list` — create a peer-to-peer listing (sets auction with seller field)
- `POST /api/my-pets/cancel/:auctionId` — cancel active listing with no bids

### Admin (requires `isAdmin: true`)
- `GET /api/admin/users` — list all users
- `PATCH /api/admin/users/:id/toggle-admin` — toggle admin flag
- `POST /api/admin/pets` — create a pet + auction
- `DELETE /api/admin/pets/:id` — delete pet (cascades to auctions/bids)
- `POST /api/admin/auctions/:id/end` — immediately end an auction

## Socket.IO Events (server → client)

- `stats_update` — `{ petId, health, energy, rarity }` — emitted every 60 seconds
- `new_bid` — `{ auctionId, petId, bid }` — emitted when someone bids
- `auction_ended` — `{ auctionId, petId, winner? }` — emitted when an auction expires or Buy Now triggers
- `auction_preparing` — `{ auctionId, petId, newAuctionAt }` — system pet enters prep before relist
- `pet_deleted` — `{ petId }` — emitted when admin deletes a pet
- `pet_revived` — `{ petId, health, energy, rarity }` — emitted when a pet is revived (all stats hit 0)
- `notification` — `Notification` object — emitted to `user:<id>` room for real-time alerts

### Client → Server
- `join_user_room` — `(userId: number)` — client joins its private `user:<id>` room for notifications

Socket.IO is served at `/api/socket.io`.

## Key Background Processes

- **Decay timer** (`src/decay.ts`): decreases pet stats by 2 points/minute. If all 3 stats hit 0 on an active auction, the pet is **revived** with randomized stats (60–100) and emits `pet_revived`.
- **Expiry timer** (`src/auctionExpiry.ts`): marks auctions as "ended" every 30 seconds

## Frontend Pages

- `/` — Landing page: Hero, Live Stats bar, How It Works, Fading Fast (featured decaying pets), CTA
- `/auctions` — Auctions listing with filter (All/Active/Decaying/Ended) and sort (Time Left/Health/Rarity/Price)
- `/profile` — User profile: avatar with collector tier, stats, Trophy Collection (won auctions), Currently Bidding section
- `/achievements` — Hall of Decay: 4 achievement categories (Collector Ranks, Bidding Milestones, Victories, Fortune of Rot). Guest users see all achievements locked; authenticated users see real progress from profile stats. Total progress counter + animated cards.
- `/login` — Auth page (themed "Acknowledge" / "Enter the Void")
- `/register` — Registration page (themed "Sign the Contract")
- `/admin` — Admin panel: manage pets, auctions, and users
- `/dashboard` — Trader Dashboard: wallet summary (balance/locked/available), stats, active listings, active bids, won/sold history, notification feed
- `/my-pets` — My Pets inventory + list pet for sale (peer-to-peer)

## Frontend Components

- `NavBar` — Fixed top bar with logo, Auctions/Achievements/Arena/Shop links, and auth state:
  - Logged in: Admin link (admin only), notification bell with unread badge, wallet balance button, My Pets, Dashboard, Profile, Log Out
  - Notification bell: dropdown with real-time notifications, mark-all-read, per-notification delete, link to dashboard
  - Mobile: collapsible drawer with all auth links + notification badge on Dashboard item
  - Logged out: Log In / Register buttons
- `StatBar` — Health/Energy/Rarity bar; accepts `compact` boolean prop (hides label, thinner bar)
- `ReviveContext` — tracks revived pet IDs for 4 seconds; shows animated "REVIVED" badge with green glow

## Collector Title System (profile page)

| Wins | Title |
|------|-------|
| 0 | The Uninitiated |
| 1 | Novice Scavenger |
| 2 | Bone Collector |
| 3 | Flesh Merchant |
| 5 | Death Dealer |
| 10 | Lord of Decay |
| 20 | Harbinger of Rot |

## Default Admin Account

Username: `admin` / Password: `admin123` (created by `pnpm --filter @workspace/scripts run seed-admin`)

## Development Commands

- `pnpm --filter @workspace/api-server run dev` — start API server
- `pnpm --filter @workspace/decay-pets run dev` — start frontend
- `pnpm --filter @workspace/db run push` — push schema changes to DB
- `pnpm --filter @workspace/scripts run seed` — seed 6 demo pets
- `pnpm --filter @workspace/scripts run seed-admin` — create admin user
