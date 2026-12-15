# ServiceVault
### Multi-Service Maintenance, Diagnostic Intelligence & AI Triage Platform

<p align="center">

**A unified platform for equipment maintenance, intelligent diagnostics, service management, and technical knowledge sharing.**

[Live Application](https://servicevault-frontend-ruby.vercel.app/) · [Backend API](https://servicevault-api.onrender.com/api/health) · [GitHub Repository](https://github.com/Red-Phoenix-01/ServiceVault)

</p>

---

## 1. Overview

ServiceVault is a full-stack, multi-service equipment maintenance and diagnostic intelligence platform designed to streamline equipment management, troubleshooting, service operations, and technical knowledge sharing.

The platform connects customers, technicians, senior technicians, and managers through a centralized system that combines structured diagnostic workflows, AI-assisted troubleshooting, equipment lifecycle tracking, and service case management.

ServiceVault integrates AI-powered assistance with a deterministic Rule-Based and Knowledge Base fallback mechanism to ensure that diagnostic support remains available even when external AI providers are unavailable.

The application also introduces **Equipment Passport**, a QR-based equipment identity and lifecycle management feature that allows equipment records to be accessed and managed through unique digital identities.

### Live Deployment

| Component | Technology | Deployment |
|---|---|---|
| Frontend | React Native, Expo, TypeScript | Vercel |
| Backend | Spring Boot, Java 21 | Render |
| Database | PostgreSQL | Neon |
| AI Integration | OpenRouter / Gemini | Backend integration |

**Production URLs**

- Frontend: https://servicevault-frontend-ruby.vercel.app/
- Backend health: https://servicevault-api.onrender.com/api/health
- Repository: https://github.com/Red-Phoenix-01/ServiceVault

---

## 2. Key Features

### Equipment Management
- Centralized equipment registration and management.
- Equipment categorization across multiple service domains.
- Equipment ownership and lifecycle information.
- Equipment metadata and service history.

### Equipment Passport & QR Identity
- Unique QR-based equipment identity.
- Equipment identification through QR codes.
- Digital equipment records.
- Equipment information linked to service and maintenance workflows.

### AI-Powered Diagnostic Assistance
- AI-assisted troubleshooting.
- OpenRouter integration with configurable models.
- Gemini provider support.
- Structured symptom analysis.
- Rule-Based and Knowledge Base fallback.
- Historical case context for diagnostic assistance.

### Service Case Management
- Service request creation.
- Technician assignment.
- Case status tracking.
- Repair and diagnostic records.
- Review and resolution workflows.
- Case history and audit logging.

### Role-Based Access Control
- Customer dashboard.
- Technician workspace.
- Senior technician review interface.
- Manager administration dashboard.
- Role-specific permissions and navigation.

### Knowledge Management
- Technical troubleshooting knowledge.
- Diagnostic checks and causes.
- Technician solutions.
- Knowledge article management and review.

### Dashboard & Analytics
- Operational overview.
- Equipment and service records.
- Case tracking.
- Workload and service insights.

---

## 3. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React Native, Expo, TypeScript |
| Navigation | Expo Router |
| Backend | Java 21, Spring Boot 4 |
| Security | Spring Security, BCrypt, server-side sessions |
| Database | PostgreSQL |
| Database Migrations | Flyway |
| ORM | Spring Data JPA, Hibernate |
| AI Integration | OpenRouter, Gemini |
| API Communication | REST APIs, JSON |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Database Hosting | Neon |
| Version Control | Git, GitHub |

---

## 4. System Architecture

ServiceVault follows a client-server architecture with a centralized backend responsible for business logic, authentication, database operations, and AI provider communication.

```mermaid
flowchart TD
    U[Users]
    F[React Native + Expo Frontend]
    V[Vercel Hosting]
    API[Spring Boot REST API]
    S[Spring Security]
    DB[(Neon PostgreSQL)]
    AI[AI Provider Service]
    OR[OpenRouter]
    GM[Gemini]
    FB[Rule + Knowledge Base Fallback]

    U --> F
    F --> V
    V --> API
    API --> S
    S --> DB
    API --> AI
    AI --> OR
    AI --> GM
    AI --> FB
```

### Request Flow

1. A user interacts with the frontend.
2. The frontend sends HTTP requests to the Spring Boot backend.
3. Spring Security processes authentication and authorization.
4. Backend services execute business logic.
5. Repositories interact with PostgreSQL through JPA and Hibernate.
6. The AI service communicates with the configured provider when AI assistance is requested.
7. Structured responses are returned to the frontend.

---

## 5. User Roles & Permissions

ServiceVault supports four primary roles.

| Role | Responsibilities |
|---|---|
| CUSTOMER | Register equipment, request services, view equipment and service information. |
| TECHNICIAN | Diagnose issues, perform repairs, update service cases and technical findings. |
| SENIOR | Review technical work, validate diagnoses and supervise resolutions. |
| MANAGER | Manage users, assign technicians, administer service operations and monitor analytics. |

### Authentication & Authorization

- Customer self-registration.
- BCrypt password hashing.
- Server-side authentication sessions.
- Bearer-token-based API authentication.
- Role-based endpoint authorization.
- Session expiration and logout revocation.
- Manager-issued staff invitations.

Customer registration does not grant administrative privileges. Staff onboarding and role management are controlled through authorized management workflows.

---

## 6. Equipment Passport

Equipment Passport provides a digital identity for registered equipment.

Each supported equipment record can be associated with a unique QR identity, enabling equipment identification and access to its associated information.

### Core Capabilities

- QR-based equipment identification.
- Digital equipment identity.
- Equipment information management.
- Lifecycle and maintenance context.
- Integration with service management workflows.

### Equipment Data

Equipment records include information such as:

- Equipment type.
- Brand and model.
- Serial number.
- Installation and purchase dates.
- Warranty information.
- Location.
- Description.
- Equipment metadata.
- QR identity.

The feature connects equipment records with the broader ServiceVault maintenance ecosystem.

---

## 7. Multi-Service Categories

ServiceVault is designed to support multiple equipment and maintenance domains.

| Category | Supported Equipment |
|---|---|
| HVAC & Cooling | Split AC, Window AC, Central Air Conditioning, Commercial HVAC, Refrigeration |
| Home Appliances | Refrigerators, Washing Machines, Dishwashers, Microwave Ovens, Water Heaters, Water Purifiers |
| Electrical Systems | Motors, Wiring Systems, Electrical Panels, Transformers, Power Distribution Equipment, Inverter/UPS |
| Industrial Equipment | Pumps, Compressors, Generators, Industrial Machinery, Hydraulic and Pneumatic Systems |
| IT & Electronics | Desktop Computers, Laptops, Printers, Networking Equipment, Routers and Switches |

The platform uses structured diagnostic workflows and domain-specific knowledge to support troubleshooting across these categories.

---

## 8. AI Diagnostic Architecture

ServiceVault includes a centralized AI provider service that handles diagnostic assistance.

### Supported Providers

- OpenRouter
- Gemini

Provider configuration is managed through backend environment variables.

### AI Processing Flow

```mermaid
flowchart TD
    A[User submits equipment problem]
    B[Backend receives diagnostic request]
    C[Build diagnostic context]
    D[Call configured AI provider]
    E{Provider response available?}
    F[Process AI response]
    G[Rule-Based Diagnostic Fallback]
    H[Knowledge Base and Historical Context]
    I[Return structured response]

    A --> B --> C --> D --> E
    E -->|Yes| F
    E -->|No| G
    G --> H
    F --> I
    H --> I
```

### Fallback Mechanism

When external AI assistance is unavailable, ServiceVault can use deterministic diagnostic rules and its knowledge base to provide structured troubleshooting guidance.

This approach improves resilience and prevents the diagnostic workflow from depending entirely on external AI availability.

**Important:** AI provider configuration being active does not guarantee every request is completed by an external model. The application can fall back to its deterministic diagnostic engine.

API keys are stored on the backend and are never exposed through frontend environment variables.

---

## 9. Service Case Lifecycle

ServiceVault supports a structured service case workflow.

```mermaid
flowchart TD
    A[OPEN]
    B[ASSIGNED]
    C[IN_PROGRESS]
    D[WAITING_FOR_PARTS]
    E[PENDING_REVIEW]
    F[RESOLVED]
    G[CLOSED]

    A --> B
    B --> C
    C --> D
    D --> C
    C --> E
    E --> F
    F --> G
```

The lifecycle is supported by case history records, diagnostic findings, repair information, and role-specific workflows.

---

## 10. Database Architecture

ServiceVault uses PostgreSQL as its relational database.

### Database Technologies

- PostgreSQL
- Spring Data JPA
- Hibernate
- Flyway database migrations

### Important Database Entities

The platform includes entities for:

- Users
- Authentication sessions
- Equipment
- Equipment categories
- Service cases
- Case history
- Case findings
- Diagnostic checks
- Causes
- Technician solutions
- Knowledge articles
- Chat conversations
- Chat messages
- Historical cases

### Database Migrations

The production database has successfully applied Flyway migrations through version 5.

| Version | Migration |
|---|---|
| V1 | Baseline schema |
| V2 | Multi-service and lifecycle upgrade |
| V3 | Case history and equipment metadata |
| V4 | Equipment Passport QR identity |
| V5 | Backfill Equipment QR identity |

Hibernate schema validation is used rather than automatically modifying the production database schema.

---

## 11. Project Structure

```text
ServiceVault/
│
├── frontend/
│   ├── app/
│   ├── src/
│   │   ├── screens/
│   │   ├── components/
│   │   ├── services/
│   │   └── ...
│   ├── assets/
│   ├── scripts/
│   ├── package.json
│   └── tsconfig.json
│
├── backend/
│   └── servicevault-api/
│       ├── src/
│       │   ├── main/
│       │   │   ├── java/
│       │   │   │   └── com/servicevault/
│       │   │   │       ├── config/
│       │   │   │       ├── controller/
│       │   │   │       ├── entity/
│       │   │   │       ├── repository/
│       │   │   │       ├── service/
│       │   │   │       └── ...
│       │   │   └── resources/
│       │   │       ├── application.properties
│       │   │       └── db/migration/
│       │   └── test/
│       ├── Dockerfile
│       ├── pom.xml
│       └── mvnw.cmd
│
├── README.md
└── .gitignore
```

*The tree illustrates the main project organization; individual files and packages may evolve.*

---

## 12. Local Development Setup

### Prerequisites

- Java 21 JDK
- Node.js 20+
- npm
- PostgreSQL 15+
- Git

### Step 1: Clone the Repository

```bash
git clone https://github.com/Red-Phoenix-01/ServiceVault.git
cd ServiceVault
```

### Step 2: Configure the Database

Create a PostgreSQL database:

```sql
CREATE DATABASE servicevault_db;
```

Flyway applies the required migrations when the backend starts.

### Step 3: Configure the Backend

Navigate to the backend:

```bash
cd backend/servicevault-api
```

Configure the environment variables.

**Windows PowerShell:**

```powershell
$env:DB_URL="jdbc:postgresql://localhost:5432/servicevault_db"
$env:DB_USERNAME="postgres"
$env:DB_PASSWORD="your_postgres_password"

$env:SPRING_PROFILES_ACTIVE="dev"
$env:AI_PROVIDER="openrouter"
$env:OPENROUTER_MODEL="google/gemini-2.0-flash-001"
$env:OPENROUTER_API_KEY="your_openrouter_key"

.\mvnw.cmd spring-boot:run
```

Never commit real credentials or API keys.

### Step 4: Configure the Frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a frontend environment file:

```env
EXPO_PUBLIC_BACKEND_URL=http://localhost:8080
```

Start Expo:

```bash
npx expo start
```

For browser-based development:

```bash
npx expo start --web
```

---

## 13. Production Deployment

ServiceVault uses a three-part production deployment architecture.

### Frontend — Vercel

- Connected to GitHub.
- Production branch: `main`.
- Root directory: `frontend`.
- Build command: `npx expo export --platform web`.
- Output directory: `dist`.

Frontend environment variable:

```env
EXPO_PUBLIC_BACKEND_URL=https://servicevault-api.onrender.com
```

### Backend — Render

- Spring Boot application deployed using Docker.
- Root directory: `backend/servicevault-api`.
- Production profile: `prod`.
- Connected to Neon PostgreSQL.

Important backend environment variables:

```env
SPRING_PROFILES_ACTIVE=prod

DB_URL=jdbc:postgresql://YOUR_NEON_HOST/neondb?sslmode=require
DB_USERNAME=YOUR_DATABASE_USERNAME
DB_PASSWORD=YOUR_DATABASE_PASSWORD

DEMO_SEED_ENABLED=false
JPA_SHOW_SQL=false

CORS_ALLOWED_ORIGINS=https://servicevault-frontend-ruby.vercel.app

AI_PROVIDER=openrouter
OPENROUTER_MODEL=google/gemini-2.0-flash-001
OPENROUTER_API_KEY=YOUR_OPENROUTER_API_KEY
```

Render provides the application port through its environment.

### Database — Neon

- PostgreSQL hosted on Neon.
- Production database: `neondb`.
- SSL-enabled database connection.
- Flyway-managed schema migrations.

### Deployment Flow

```text
GitHub Repository
       |
       |---- Vercel
       |       |
       |       └── React Native Web Frontend
       |
       |---- Render
       |       |
       |       └── Spring Boot REST API
       |                  |
       |                  ├── Neon PostgreSQL
       |                  └── OpenRouter / Gemini
       |
       └── Version Control
```

---

## 14. API Overview

The backend exposes REST endpoints grouped by application functionality.

| Module | API Prefix |
|---|---|
| Authentication | `/api/auth` |
| Health | `/api/health` |
| Equipment | `/api/equipment` |
| Equipment Passport | `/api/equipment-passport` |
| Service Cases | `/api/cases` |
| Diagnosis | `/api/diagnosis` |
| Assistant | `/api/assistant` |
| Knowledge Base | `/api/knowledge` |
| Analytics | `/api/analytics` |
| Reviews | `/api/reviews` |
| Administration | `/api/admin` |

These are API module prefixes, not an exhaustive list of individual endpoint definitions. Authorization requirements depend on the endpoint and user role.

### Health Check

```http
GET /api/health
```

Production URL:

https://servicevault-api.onrender.com/api/health

The health endpoint reports backend availability, database connectivity, and AI mode information.

---

## 15. Security

Security is implemented through multiple layers.

- BCrypt password hashing.
- Server-side authentication sessions.
- Bearer-token authentication.
- Role-based access control.
- Controlled customer registration.
- Manager-authorized staff onboarding.
- Environment-based secret management.
- Restricted CORS configuration.
- Rate limiting for sensitive authentication and assistant routes.
- Production demo-data seeding disabled.

Database credentials and AI API keys must remain on the backend.

---

## 16. Testing

### Backend Testing

From the backend directory:

```bash
.\mvnw.cmd test
```

### Frontend TypeScript Validation

```bash
npx tsc --noEmit
```

### Frontend Linting

```bash
npx expo lint
```

### Production Web Export

```bash
npx expo export --platform web
```

### Recommended Production Verification

- User registration and authentication.
- Invalid-password rejection.
- Role-based endpoint access.
- Equipment registration and retrieval.
- Equipment Passport QR identity.
- Service case creation and lifecycle updates.
- Database connectivity.
- AI provider response and fallback behavior.
- Cross-origin frontend/backend communication.

---

## 17. Future Enhancements

Potential future development areas include:

- Advanced equipment lifecycle analytics.
- Predictive maintenance capabilities.
- Expanded AI-assisted diagnostics.
- Enhanced QR-based equipment history.
- Mobile-first field technician workflows.
- Service performance analytics.
- Automated maintenance notifications.
- Expanded multi-service diagnostic coverage.

---

## 18. Contributing

Contributions, suggestions, and improvements are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement and test your changes.
4. Commit your changes.
5. Open a Pull Request describing the improvements.

---

## 19. Project Links

| Resource | Link |
|---|---|
| Live Application | https://servicevault-frontend-ruby.vercel.app/ |
| Backend Health | https://servicevault-api.onrender.com/api/health |
| GitHub Repository | https://github.com/Red-Phoenix-01/ServiceVault |

---

## 20. License

Add the appropriate license information here before distributing the project.

---

<p align="center">

**ServiceVault — Connecting Equipment, People, Diagnostics & Intelligence.**

Built with Java, React Native, PostgreSQL and AI.

</p>
