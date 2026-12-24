-- Failed deliveries back off and are dropped after a bounded number of attempts.
ALTER TABLE outbound_email ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;
