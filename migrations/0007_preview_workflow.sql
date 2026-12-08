-- Backward-compatible workflow & publish tracking columns for strict Preview/Prod D1 isolation
ALTER TABLE offers ADD COLUMN workflow_status TEXT NOT NULL DEFAULT 'published';
ALTER TABLE offers ADD COLUMN published_at TEXT NOT NULL DEFAULT '';
ALTER TABLE offers ADD COLUMN published_by TEXT NOT NULL DEFAULT '';

UPDATE offers
SET workflow_status = 'unpublished'
WHERE active = 0 AND workflow_status = 'published';

CREATE INDEX IF NOT EXISTS idx_offers_workflow_status ON offers (workflow_status, active, sort_order);
