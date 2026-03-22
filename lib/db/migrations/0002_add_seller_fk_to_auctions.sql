-- Task #2: Add seller column + FK constraint to auctions table
-- seller is nullable: NULL = system auction, non-NULL = user-listed (peer-to-peer)

-- Step 1: Add the column if it does not already exist
ALTER TABLE auctions
  ADD COLUMN IF NOT EXISTS seller text;

-- Step 2: Add FK constraint referencing users.username
-- ON DELETE SET NULL: if the user is deleted, their listings become seller=null (system takes over)
-- ON UPDATE CASCADE: if a username changes, the seller field updates automatically
ALTER TABLE auctions
  DROP CONSTRAINT IF EXISTS auctions_seller_fk;

ALTER TABLE auctions
  ADD CONSTRAINT auctions_seller_fk
    FOREIGN KEY (seller)
    REFERENCES users(username)
    ON DELETE SET NULL
    ON UPDATE CASCADE;
