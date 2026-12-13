-- ServiceVault V1: Baseline Core Schema (matches original JPA schema)

CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL,
    title VARCHAR(100),
    created_at TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_sessions (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMP NOT NULL,
    revoked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS symptoms (
    id VARCHAR(100) PRIMARY KEY,
    label VARCHAR(150) NOT NULL,
    description VARCHAR(500)
);

CREATE TABLE IF NOT EXISTS causes (
    id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    description VARCHAR(1000),
    failure_pattern VARCHAR(500),
    compatibility VARCHAR(200),
    confidence VARCHAR(50)
);

CREATE TABLE IF NOT EXISTS cause_symptoms (
    cause_id VARCHAR(100) NOT NULL REFERENCES causes(id) ON DELETE CASCADE,
    symptom_id VARCHAR(100) NOT NULL REFERENCES symptoms(id) ON DELETE CASCADE,
    PRIMARY KEY (cause_id, symptom_id)
);

CREATE TABLE IF NOT EXISTS diagnostic_checks (
    id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    prompt VARCHAR(1000)
);

CREATE TABLE IF NOT EXISTS cause_checks (
    check_id VARCHAR(100) NOT NULL REFERENCES diagnostic_checks(id) ON DELETE CASCADE,
    cause_id VARCHAR(100) NOT NULL REFERENCES causes(id) ON DELETE CASCADE,
    PRIMARY KEY (check_id, cause_id)
);

CREATE TABLE IF NOT EXISTS historical_cases (
    id VARCHAR(100) PRIMARY KEY,
    equipment_type VARCHAR(255) NOT NULL,
    brand VARCHAR(255),
    model VARCHAR(255),
    cause_id VARCHAR(100) NOT NULL REFERENCES causes(id),
    diagnosis TEXT,
    resolution TEXT,
    successful BOOLEAN NOT NULL,
    created_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS historical_case_symptoms (
    case_id VARCHAR(100) NOT NULL REFERENCES historical_cases(id) ON DELETE CASCADE,
    symptom_id VARCHAR(100) NOT NULL REFERENCES symptoms(id) ON DELETE CASCADE,
    PRIMARY KEY (case_id, symptom_id)
);

CREATE TABLE IF NOT EXISTS service_cases (
    id VARCHAR(36) PRIMARY KEY,
    equipment_type VARCHAR(100) NOT NULL,
    brand VARCHAR(100),
    model VARCHAR(150),
    problem_description TEXT,
    diagnosed_cause_id VARCHAR(100) REFERENCES causes(id),
    technician_id VARCHAR(36) REFERENCES users(id),
    actual_diagnosis TEXT,
    resolution TEXT,
    repair_performed TEXT,
    outcome VARCHAR(30),
    resolution_minutes INTEGER,
    check_results_json TEXT,
    successful BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    knowledge_status VARCHAR(30) NOT NULL DEFAULT 'NOT_SUBMITTED',
    created_at TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS case_symptoms (
    case_id VARCHAR(36) NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
    symptom_id VARCHAR(100) NOT NULL REFERENCES symptoms(id) ON DELETE CASCADE,
    PRIMARY KEY (case_id, symptom_id)
);

CREATE TABLE IF NOT EXISTS technician_solutions (
    id VARCHAR(36) PRIMARY KEY,
    case_id VARCHAR(36) REFERENCES service_cases(id),
    cause_id VARCHAR(100) NOT NULL REFERENCES causes(id),
    technician_id VARCHAR(36) REFERENCES users(id),
    solution TEXT NOT NULL,
    parts_used TEXT,
    verification_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    reviewer_id VARCHAR(36) REFERENCES users(id),
    author VARCHAR(100),
    upvotes INTEGER NOT NULL DEFAULT 0,
    successful_resolutions INTEGER NOT NULL DEFAULT 0,
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    equipment_category VARCHAR(100),
    technician_notes TEXT,
    status VARCHAR(30),
    review_note TEXT,
    created_at TIMESTAMP NOT NULL,
    reviewed_at TIMESTAMP
);
