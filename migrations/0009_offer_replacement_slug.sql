-- Migration: 0009_offer_replacement_slug.sql
-- Adds optional replacement_slug to support HTTP 301 redirects for expired offers.

ALTER TABLE offers ADD COLUMN replacement_slug TEXT NOT NULL DEFAULT '';
