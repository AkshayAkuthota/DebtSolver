CREATE TABLE IF NOT EXISTS settlements (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(120) NOT NULL DEFAULT 'Untitled settlement',
    person_count INTEGER NOT NULL CHECK (person_count > 0),
    total_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    original_transaction_count INTEGER NOT NULL DEFAULT 0,
    optimized_transaction_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settlement_transactions (
    id BIGSERIAL PRIMARY KEY,
    settlement_id BIGINT NOT NULL REFERENCES settlements(id) ON DELETE CASCADE,
    from_person INTEGER NOT NULL,
    to_person INTEGER NOT NULL,
    amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
    transaction_type VARCHAR(10) NOT NULL CHECK (transaction_type IN ('original', 'optimized'))
);

CREATE INDEX IF NOT EXISTS idx_settlement_transactions_settlement_id
ON settlement_transactions(settlement_id);
