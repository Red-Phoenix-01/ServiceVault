# ServiceVault

### AI-Powered Equipment Troubleshooting & Service Knowledge Platform

ServiceVault is an equipment troubleshooting and service knowledge platform designed to help users understand equipment problems, explore possible causes, and access practical troubleshooting guidance.

The platform aims to bridge the gap between equipment users and technical expertise through AI-assisted diagnosis and a centralized knowledge base. Initially focused on air-conditioning and HVAC systems, ServiceVault is designed with the flexibility to support additional equipment categories in the future.

---

## ✨ Features

- **AI-Assisted Diagnosis** – Analyze equipment issues and generate structured diagnostic insights.
- **Intelligent Troubleshooting** – Help users explore possible causes and solutions to reported problems.
- **Service Knowledge Base** – Centralize equipment-related troubleshooting knowledge.
- **Technician Solutions** – Support knowledge sharing through practical repair experiences and solutions.
- **Structured Diagnosis** – Organize reported symptoms and diagnostic information for easier analysis.
- **Extensible Architecture** – Designed to accommodate additional equipment categories and capabilities.

## 🛠️ Tech Stack

| Component           | Technology         |
| ------------------- | ------------------ |
| Mobile Frontend     | React Native, Expo |
| Backend API         | Java, Spring Boot  |
| Supporting Services | Python             |
| Database            | PostgreSQL         |
| Containerization    | Docker             |
| Build Tool          | Maven              |

## 🏗️ Architecture

ServiceVault uses a modular architecture with separate frontend, backend, and supporting service components.

```text
ServiceVault/
│
├── frontend/                 # React Native / Expo application
│
├── backend/
│   └── servicevault-api/     # Spring Boot REST API
│
├── python/                   # Python-based supporting components
│
├── docs/                     # Project documentation
│
├── test_reports/             # Test reports and results
│
└── README.md
```

*The directory overview is representative; individual modules may evolve as development progresses.*

## 🚀 Getting Started

### Prerequisites

Make sure you have the following installed:

- [Git](https://git-scm.com/)
- [Node.js](https://nodejs.org/)
- [Java JDK](https://adoptium.net/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- [Python](https://www.python.org/)
- [PostgreSQL](https://www.postgresql.org/)

### 1. Clone the repository

```bash
git clone https://github.com/Red-Phoenix-01/ServiceVault.git
cd ServiceVault
```

### 2. Configure the backend

Navigate to the Spring Boot backend:

```bash
cd backend/servicevault-api
```

Configure your database connection and required environment variables before starting the application.

The database password should be provided through the `DB_PASSWORD` environment variable rather than hardcoded in the configuration.

### 3. Start the backend

On Windows:

```cmd
set DB_PASSWORD=your_database_password
mvnw.cmd spring-boot:run
```

On Linux/macOS:

```bash
export DB_PASSWORD=your_database_password
./mvnw spring-boot:run
```

### 4. Start the frontend

Open another terminal:

```bash
cd frontend
npm install
npx expo start
```

Follow the Expo CLI instructions to launch the application on a device or emulator.

> Database initialization, Python service configuration, and any additional environment variables should be completed according to the relevant module configuration.

## 🔐 Environment & Security

- Never commit `.env` files, credentials, API keys, or private keys.
- Keep sensitive configuration in environment variables.
- Use `.env.example` files to document required configuration without exposing secrets.
- Do not publish database credentials or production connection details.

## 🗺️ Roadmap

- [ ] Expand equipment coverage beyond HVAC systems.
- [ ] Improve AI-assisted diagnostic accuracy.
- [ ] Expand the troubleshooting and service knowledge base.
- [ ] Enhance technician collaboration and solution sharing.
- [ ] Improve diagnostic history and reporting.
- [ ] Strengthen testing, reliability, and deployment workflows.

## 🤝 Contributing

Contributions, suggestions, and bug reports are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Commit your changes.
4. Push your branch.
5. Open a pull request describing your contribution.

## 📄 License

A license has not yet been specified. Please check the repository for licensing information before reusing or distributing this project.

---

\<p align="center">
&#x20; \<strong>ServiceVault\</strong>\<br/>
&#x20; Making equipment troubleshooting more accessible, structured, and intelligent.
\</p>
