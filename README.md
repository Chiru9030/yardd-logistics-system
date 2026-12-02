# Yardd — Freight Terminal & Parcel Escrow Platform v1.0.0

![Version](https://img.shields.io/badge/version-v1.0.0-2563eb?style=for-the-badge)
![Next.js](https://img.shields.io/badge/Next.js-16%20%2B%20React%2019-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22%20%2B%20Express%205-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-WAL%20%2B%20Postgres%20Ready-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Non--Root%20Read--Only-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-10b981?style=for-the-badge)

Full-stack **Intermodal Yard Allocation, Cadastral Verification & Escrow Settlement Platform** built with **Next.js 16 (React 19 + Tailwind CSS)**, **Express 5 + Zod + Helmet + Pino**, and **Node 22 SQLite WAL Persistence**.

---

## Live Interactive Demo

![Yardd Logistics Platform Demo](docs/demo.gif)

<details>
<summary>Full-Resolution Freight Exchange Console Screenshot</summary>

![Yardd Logistics Console](docs/screenshot.png)

</details>

---

## System Architecture

```mermaid
flowchart TD
    UI["Next.js 16 Dashboard (React 19 + Tailwind)"] -->|"Bearer JWT + Zod JSON"| API["Express 5 Gateway (backend/src/app.js)"]
    API -->|"Helmet CSP + Rate Limit + CORS"| SEC["Auth & RBAC Layer (authMiddleware.js)"]
    API --> LAND["Parcels & Verification (landController.js)"]
    API --> TX["Escrow Vault Engine (transactionController.js)"]
    API --> STATS["Telemetry & Audit Feed (statsController.js)"]
    LAND & TX & STATS --> DB[("SQLite WAL Registry\n(storeService.js)")]
    DB -->|"Optional Managed DB"| PG[("PostgreSQL / Sequelize")]
```

---

## Key Capabilities

- **Role-Based Cadastral Workflow (`BUYER`, `SELLER`, `VERIFIER`, `ADMIN`)**: Strict RBAC guarantees only `SELLER`/`ADMIN` publish listings and only `VERIFIER`/`ADMIN` attest cadastral title deeds or release escrow funds.
- **Persistent Multi-Signature Escrow Ledger**: Escrow deposits (`UNDER_ESCROW`) and releases (`RELEASED` -> `SOLD`) commit atomically in SQLite WAL with append-only audit events.
- **Zero-Secret Hardened API**: Ephemeral CSPRNG dev JWT fallback, Scrypt (`crypto.scryptSync`) password verification, Zod v3 schema validation, Helmet CSP/DENY headers, rate limiting, and Pino structured JSON logs.

---

## Setup & Deployment

### Local Development
```bash
cp .env.example backend/.env
cd backend && npm install && npm test
npm start
# Frontend dev server:
cd ../frontend && npm install && npm run dev
```

### Docker & Docker Compose
```bash
docker compose up --build -d
curl -s http://127.0.0.1:5000/api/healthz
```

### Kubernetes, Render & VM
- **Kubernetes**: `kubectl apply -f k8s/namespace.yaml -f k8s/configmap.yaml -f k8s/deployment.yaml -f k8s/service.yaml`
- **Render**: Configured in [render.yaml](render.yaml)
- **Ubuntu VM**: Systemd installer at [deploy/vm/bootstrap.sh](deploy/vm/bootstrap.sh)

---

## Testing & Verification

```bash
cd backend && npm test
```
Integration tests verify health probes, security headers, strict RBAC (`403` on unauthorized title verification), Zod negative validation, full parcel creation -> escrow deposit -> verifier fund release lifecycle, and durability across server restarts.

Licensed under the [MIT License](LICENSE).
