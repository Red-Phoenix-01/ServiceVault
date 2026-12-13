-- ServiceVault V2: Multi-Service Equipment Categories, Auth Lifecycle, Case Management, KB & AI Assistant

ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(40);
ALTER TABLE users ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id);

CREATE TABLE IF NOT EXISTS staff_invitations (
    id VARCHAR(36) PRIMARY KEY,
    email VARCHAR(150) NOT NULL,
    name VARCHAR(100) NOT NULL,
    role VARCHAR(30) NOT NULL,
    title VARCHAR(100),
    invite_code VARCHAR(64) NOT NULL UNIQUE,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    invited_by_id VARCHAR(36) REFERENCES users(id),
    expires_at TIMESTAMP NOT NULL,
    accepted_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_staff_invitations_email ON staff_invitations(email);

CREATE TABLE IF NOT EXISTS equipment_categories (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    description TEXT,
    icon VARCHAR(64),
    diagnostic_coverage VARCHAR(40) NOT NULL,
    coverage_note TEXT,
    equipment_types_json TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS equipment (
    id VARCHAR(36) PRIMARY KEY,
    owner_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id VARCHAR(64) NOT NULL REFERENCES equipment_categories(id),
    equipment_type VARCHAR(100) NOT NULL,
    brand VARCHAR(100) NOT NULL,
    model VARCHAR(150),
    serial_number VARCHAR(120),
    installation_date VARCHAR(30),
    warranty_info VARCHAR(255),
    location VARCHAR(255),
    description TEXT,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_equipment_owner ON equipment(owner_id);
CREATE INDEX IF NOT EXISTS idx_equipment_category ON equipment(category_id);

ALTER TABLE symptoms ADD COLUMN IF NOT EXISTS category_id VARCHAR(64) NOT NULL DEFAULT 'hvac';
ALTER TABLE symptoms ADD COLUMN IF NOT EXISTS keywords_json TEXT;

ALTER TABLE causes ADD COLUMN IF NOT EXISTS category_id VARCHAR(64) NOT NULL DEFAULT 'hvac';

ALTER TABLE diagnostic_checks ADD COLUMN IF NOT EXISTS category_id VARCHAR(64) NOT NULL DEFAULT 'hvac';

ALTER TABLE historical_cases ADD COLUMN IF NOT EXISTS category_id VARCHAR(64) NOT NULL DEFAULT 'hvac';

ALTER TABLE service_cases ADD COLUMN IF NOT EXISTS case_number VARCHAR(30);
ALTER TABLE service_cases ADD COLUMN IF NOT EXISTS customer_id VARCHAR(36) REFERENCES users(id);
ALTER TABLE service_cases ADD COLUMN IF NOT EXISTS equipment_id VARCHAR(36) REFERENCES equipment(id);
ALTER TABLE service_cases ADD COLUMN IF NOT EXISTS category_id VARCHAR(64) NOT NULL DEFAULT 'hvac';
ALTER TABLE service_cases ADD COLUMN IF NOT EXISTS custom_symptoms_json TEXT;
ALTER TABLE service_cases ADD COLUMN IF NOT EXISTS ai_observations TEXT;
ALTER TABLE service_cases ADD COLUMN IF NOT EXISTS priority VARCHAR(30) NOT NULL DEFAULT 'MEDIUM';
ALTER TABLE service_cases ADD COLUMN IF NOT EXISTS parts_used TEXT;
ALTER TABLE service_cases ADD COLUMN IF NOT EXISTS review_note TEXT;
ALTER TABLE service_cases ADD COLUMN IF NOT EXISTS reviewed_by_id VARCHAR(36) REFERENCES users(id);
ALTER TABLE service_cases ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP;
ALTER TABLE service_cases ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMP;
ALTER TABLE service_cases ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_service_cases_customer ON service_cases(customer_id);
CREATE INDEX IF NOT EXISTS idx_service_cases_technician ON service_cases(technician_id);
CREATE INDEX IF NOT EXISTS idx_service_cases_status ON service_cases(status);
CREATE INDEX IF NOT EXISTS idx_service_cases_category ON service_cases(category_id);

CREATE TABLE IF NOT EXISTS case_findings (
    id VARCHAR(36) PRIMARY KEY,
    case_id VARCHAR(36) NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
    author_id VARCHAR(36) REFERENCES users(id),
    finding TEXT NOT NULL,
    severity VARCHAR(30),
    created_at TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS repair_actions (
    id VARCHAR(36) PRIMARY KEY,
    case_id VARCHAR(36) NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
    technician_id VARCHAR(36) REFERENCES users(id),
    action_taken TEXT NOT NULL,
    parts_replaced TEXT,
    duration_minutes INTEGER,
    created_at TIMESTAMP NOT NULL
);

ALTER TABLE technician_solutions ADD COLUMN IF NOT EXISTS category_id VARCHAR(64) DEFAULT 'hvac';
CREATE INDEX IF NOT EXISTS idx_solutions_status ON technician_solutions(status);
CREATE INDEX IF NOT EXISTS idx_solutions_category ON technician_solutions(category_id);

CREATE TABLE IF NOT EXISTS knowledge_articles (
    id VARCHAR(36) PRIMARY KEY,
    category_id VARCHAR(64) NOT NULL REFERENCES equipment_categories(id),
    title VARCHAR(200) NOT NULL,
    summary TEXT NOT NULL,
    diagnostic_procedure TEXT,
    repair_solution TEXT,
    safety_warning TEXT,
    equipment_type VARCHAR(100),
    cause_id VARCHAR(100) REFERENCES causes(id),
    source_solution_id VARCHAR(36) REFERENCES technician_solutions(id),
    author_id VARCHAR(36) REFERENCES users(id),
    approved_by_id VARCHAR(36) REFERENCES users(id),
    status VARCHAR(30) NOT NULL DEFAULT 'PUBLISHED',
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_kb_articles_category ON knowledge_articles(category_id);

CREATE TABLE IF NOT EXISTS reviews (
    id VARCHAR(36) PRIMARY KEY,
    target_type VARCHAR(30) NOT NULL,
    target_id VARCHAR(36) NOT NULL,
    reviewer_id VARCHAR(36) NOT NULL REFERENCES users(id),
    decision VARCHAR(30) NOT NULL,
    note TEXT,
    created_at TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(40) NOT NULL,
    reference_id VARCHAR(64),
    read_flag BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);

CREATE TABLE IF NOT EXISTS chat_conversations (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    equipment_id VARCHAR(36) REFERENCES equipment(id),
    category_id VARCHAR(64),
    title VARCHAR(200) NOT NULL,
    linked_case_id VARCHAR(36) REFERENCES service_cases(id),
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chat_conv_user ON chat_conversations(user_id);

CREATE TABLE IF NOT EXISTS chat_messages (
    id VARCHAR(36) PRIMARY KEY,
    conversation_id VARCHAR(36) NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
    sender VARCHAR(30) NOT NULL,
    content TEXT NOT NULL,
    structured_json TEXT,
    provider_mode VARCHAR(40),
    created_at TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chat_msg_conv ON chat_messages(conversation_id);
