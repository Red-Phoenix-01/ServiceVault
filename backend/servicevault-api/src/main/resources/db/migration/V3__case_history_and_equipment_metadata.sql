-- ServiceVault V3: Case Audit History & Extended Equipment Metadata

ALTER TABLE equipment ADD COLUMN IF NOT EXISTS purchase_date VARCHAR(30);
ALTER TABLE equipment ADD COLUMN IF NOT EXISTS metadata_json TEXT;

CREATE TABLE IF NOT EXISTS case_history (
    id VARCHAR(36) PRIMARY KEY,
    case_id VARCHAR(36) NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
    actor_id VARCHAR(36) REFERENCES users(id),
    actor_name VARCHAR(100),
    event_type VARCHAR(40) NOT NULL,
    from_status VARCHAR(30),
    to_status VARCHAR(30),
    note TEXT,
    created_at TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_case_history_case ON case_history(case_id, created_at);
