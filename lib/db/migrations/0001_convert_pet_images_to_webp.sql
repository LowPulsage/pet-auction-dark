-- Migration: Convert pet image_url from .png to .webp
-- Applied: 2026-03-22
-- Reason: All pet images were converted from PNG to WebP format for better compression.
--         The original .png files have been deleted from public/pets/.
-- This is idempotent — running it again on already-updated rows is a no-op.

UPDATE pets
SET image_url = REPLACE(image_url, '.png', '.webp')
WHERE image_url LIKE '%.png';
