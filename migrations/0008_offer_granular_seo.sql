-- Migration: 0008_offer_granular_seo.sql
-- Adds backward-compatible granular SEO, E-E-A-T, structured FAQ JSON,
-- and featured image metadata columns to offers without breaking existing rows.

ALTER TABLE offers ADD COLUMN seo_title TEXT NOT NULL DEFAULT '';
ALTER TABLE offers ADD COLUMN primary_keyword TEXT NOT NULL DEFAULT '';
ALTER TABLE offers ADD COLUMN secondary_keywords TEXT NOT NULL DEFAULT '';
ALTER TABLE offers ADD COLUMN h1_heading TEXT NOT NULL DEFAULT '';
ALTER TABLE offers ADD COLUMN seo_intro TEXT NOT NULL DEFAULT '';
ALTER TABLE offers ADD COLUMN detailed_content TEXT NOT NULL DEFAULT '';
ALTER TABLE offers ADD COLUMN offer_details TEXT NOT NULL DEFAULT '';
ALTER TABLE offers ADD COLUMN faqs TEXT NOT NULL DEFAULT '[]';
ALTER TABLE offers ADD COLUMN verification_source TEXT NOT NULL DEFAULT '';
ALTER TABLE offers ADD COLUMN last_verified_date TEXT NOT NULL DEFAULT '';
ALTER TABLE offers ADD COLUMN featured_image TEXT NOT NULL DEFAULT '';
ALTER TABLE offers ADD COLUMN image_alt TEXT NOT NULL DEFAULT '';

-- Backfill new columns from existing non-empty legacy offer fields
UPDATE offers SET detailed_content = details WHERE detailed_content = '' AND details != '';
UPDATE offers SET offer_details = desc WHERE offer_details = '' AND desc != '';
UPDATE offers SET verification_source = verified_source WHERE verification_source = '' AND verified_source != '';
UPDATE offers SET last_verified_date = last_verified_at WHERE last_verified_date = '' AND last_verified_at != '';
UPDATE offers SET featured_image = image WHERE featured_image = '' AND image != '';
UPDATE offers SET h1_heading = name WHERE h1_heading = '' AND name != '';
UPDATE offers SET image_alt = name || ' - ' || brand || ' ' || amount || ' promotional offer' WHERE image_alt = '' AND name != '';
