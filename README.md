# ServiceVault

### Multi-Service Maintenance, Diagnostic Intelligence & AI Triage Platform

ServiceVault is a full-stack multi-service equipment maintenance, diagnostics, and field-knowledge platform built with **React Native (Expo + TypeScript)**, **Spring Boot (Java 21)**, and **PostgreSQL (Flyway)**.

---

## Architecture

- **Frontend (`frontend/`)**: React Native + Expo + TypeScript (`expo-router`), centralized API client (`src/servicevault.ts`), role-aware navigation, persistent session validation, and modular role/feature screens under `src/screens/`.
- **Backend (`backend/servicevault-api/`)**: Spring Boot 4 / Java 21 REST API, Spring Security with server-side `AuthSession` bearer tokens, BCrypt password hashing, role-based access control, Flyway migrations (`V1`–`V3`), and JPA `ddl-auto=validate`.
- **Database**: PostgreSQL with Flyway schema migrations (`V1__baseline_schema.sql`, `V2__multi_service_and_lifecycle_upgrade.sql`, `V3__case_history_and_equipment_metadata.sql`).
- **AI Integration**: Server-side `AiProviderService` supporting **Gemini** and **OpenRouter** with configurable models, timeouts, rate limiting, and deterministic **Rule + Knowledge Base + Historical Case** fallback (`rule_kb_fallback`). API keys never leave the backend.

---

## Multi-Service Categories

1. **HVAC & Cooling (`hvac`)** — Full structured diagnostic engine (Split AC, Window AC, Central Air Conditioning, Commercial HVAC, Refrigeration, Cooling Equipment).
2. **Home Appliances (`home_appliances`)** — Guided troubleshooting (Refrigerators, Washing Machines, Dishwashers, Microwave Ovens, Water Heaters, Water Purifiers, Other Common Appliances) plus specialized diagnostic sub-categories (`refrigeration`, `washing_machine`, `water_purifier`).
3. **Electrical Systems (`electrical`)** — Safety-first intake & AI triage (Motors, Wiring Systems, Electrical Panels, Transformers, Power Distribution Equipment, Electrical Control Systems, Inverter/UPS).
4. **Industrial Equipment (`industrial`)** — Guided industrial triage with LOTO warnings (Pumps, Compressors, Generators, Industrial Machinery, Production Equipment, Hydraulic & Pneumatic Systems) plus `pump_motor`.
5. **IT & Electronics (`it_electronics`)** — Structured intake & AI triage (Desktop Computers, Laptops, Printers, Networking Equipment, Routers & Switches, Electronic Control Devices).

---

## Roles & Workflow

- **Roles**: `CUSTOMER`, `TECHNICIAN`, `SENIOR` (Senior Technician), `MANAGER`.
- **Security**: Customer self-registration (`POST /api/auth/register`) always assigns `CUSTOMER`. Staff accounts are onboarded via Manager-issued invite codes (`POST /api/admin/invitations` + `POST /api/auth/accept-invite`) or promoted by Managers (`PATCH /api/admin/users/{id}/role`).
- **Service Case Lifecycle**: `OPEN` → `ASSIGNED` → `IN_PROGRESS` ↔ `WAITING_FOR_PARTS` → `PENDING_REVIEW` → `RESOLVED` → `CLOSED`, backed by `case_history` audit logging and in-app user notifications.

---

## Getting Started

### Prerequisites

- Java 21 JDK (Maven Wrapper included: `mvnw` / `mvnw.cmd`)
- PostgreSQL 15+
- Node.js 20+ & npm

### 1. Database Setup (PostgreSQL)

Create the database (default: `servicevault_db`):

```sql
CREATE DATABASE servicevault_db;
```

Flyway runs migrations `V1`, `V2`, and `V3` automatically on Spring Boot startup.

### 2. Configure & Start Backend

Copy `backend/servicevault-api/.env.example` to `.env` (or export environment variables):

```powershell
cd backend/servicevault-api
$env:DB_URL="jdbc:postgresql://localhost:5432/servicevault_db"
$env:DB_USERNAME="postgres"
$env:DB_PASSWORD="your_postgres_password"
# Optional AI keys (server-side only; offline rule+KB fallback works without keys)
$env:AI_PROVIDER="auto"
$env:GEMINI_API_KEY=""
$env:OPENROUTER_API_KEY=""
.\mvnw.cmd spring-boot:run
```

> **Note**: Set `DEMO_SEED_ENABLED=false` in production.

### 3. Configure & Start Frontend

Copy `frontend/.env.example` to `frontend/.env` and point `EXPO_PUBLIC_BACKEND_URL` to your Spring Boot API (e.g. `http://localhost:8080`):

```powershell
cd frontend
npm install
npx expo start
```

---

## Testing & Verification

### Backend Tests

```powershell
cd backend/servicevault-api
.\mvnw.cmd test
```

### Frontend TypeScript & Bundle Verification

```powershell
cd frontend
npx tsc --noEmit
npx expo export --platform web
```

---

## Security & Hygiene

- Never commit `.env` files, database passwords, or AI API keys.
- All secrets are injected via environment variables.
- Passwords use BCrypt; sessions use server-side `auth_sessions` with expiry and revocation on logout.
