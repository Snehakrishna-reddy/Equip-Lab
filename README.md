# Equip Lab – Smart Laboratory Equipment Management and Accountability System

> **Know what is available. Record what was reported. Verify what was inspected.**

Equip Lab is a full-stack laboratory equipment management and accountability system. It brings equipment discovery, time-slot reservations, role-based checkout and return, student condition reports, incharge inspections, notifications, and an append-only equipment history into one workspace.

## Overview

### The problem

Laboratories often manage equipment loans and condition checks through disconnected spreadsheets, paper forms, or informal messages. That makes it difficult to tell whether an item is actually available, who last used it, whether a reported issue was inspected, or what happened to the equipment over time.

### The solution

Equip Lab gives students, lab incharges, and administrators role-appropriate workflows backed by an Express/Mongoose API and a React client. It separates availability from student-reported condition and staff inspection, checks reservation overlaps, and records reports, inspections, and activity as a traceable condition trail.

## Roles and accountability

| Role | Main capabilities |
|---|---|
| **Student** | Browse equipment, request a reservation, check out an approved booking, return equipment with a condition report, and review personal activity and notifications. |
| **Incharge** | Review and approve/reject bookings, monitor active and overdue loans, compare student reports, submit inspections, and review equipment history. |
| **Admin** | Manage equipment inventory, approve/reject new student registrations, inspect overall dashboard statistics, and access staff workflows. Registration is always student-only; elevated roles must be provisioned by trusted administration. |

### Dual Condition Verification

Student reports and incharge inspections are different records with different authors and purposes:

1. A student submits an **initial** report at checkout and a **return** report when handing equipment back.
2. The return changes the equipment availability and student-reported-condition summaries. A student saying “no issue” does **not** set the inspection state to verified.
3. An incharge reviews the student reports and appends a separate inspection with an outcome and any action taken.
4. The inspection updates the current inspection and availability summaries without rewriting either student report.

The three equipment status dimensions remain independent:

- `availabilityStatus`: `available`, `checked_out`, `returned_pending_inspection`, `inspection_required`, `maintenance`, or `unavailable`
- `studentReportedCondition`: `no_issue`, `issue_reported`, or `not_reported`
- `inspectionStatus`: `pending`, `verified`, `issue_confirmed`, or `issue_not_confirmed`

### Equipment Health Passport / Condition Trail

The equipment detail page presents the chronological **Condition Trail / Equipment Health Passport** by combining equipment `ActivityLog` entries, student `ConditionReport` entries, and incharge `Inspection` entries. Reports, inspections, and activity records are intended to be append-only: corrections should be represented by a later record rather than replacing historical evidence.

## Architecture

```mermaid
flowchart LR
  Browser["React + Vite + Tailwind client"] -->|JSON API / Bearer JWT| API["Express API"]
  API --> Auth["Auth + RBAC middleware"]
  API --> Routes["Domain routes / validators"]
  Routes --> Services["Domain services"]
  Services --> Models["Mongoose models"]
  Models --> DB[("MongoDB")]
  Services --> Audit["ConditionReport + Inspection + ActivityLog"]
  Services --> Notify["Notification"]
```

The server is a **modular monolith**: one Node/Express application, with route, controller, service, validator, middleware, and model boundaries per domain. The client calls the API through a shared Axios instance.

### Repository structure

```text
equip-lab/
├── server/
│   ├── src/
│   │   ├── config/          # MongoDB connection
│   │   ├── controllers/    # HTTP request/response handlers
│   │   ├── middleware/     # JWT auth, RBAC, validation, errors
│   │   ├── models/         # Mongoose schemas and indexes
│   │   ├── routes/         # Auth, equipment, booking, accountability APIs
│   │   ├── services/       # Domain operations and workflows
│   │   ├── tests/          # Jest and Supertest tests
│   │   ├── utils/          # Errors, async helper, seed script
│   │   └── validators/     # Zod request schemas
│   ├── .env.example
│   └── package.json
└── client/
    ├── src/
    │   ├── components/     # Shared route guards and UI states
    │   ├── context/        # Authentication context
    │   ├── layouts/        # Responsive application shell
    │   ├── pages/          # Student, incharge, admin, auth screens
    │   ├── services/       # Axios client and API modules
    │   └── utils/          # Page formatting and error helpers
    ├── vite.config.js
    └── package.json
```

### Technology stack

| Layer | Technologies |
|---|---|
| Client | React, Vite, React Router, Tailwind CSS v4, Axios, lucide-react, qrcode.react |
| Server | Node.js, Express, CommonJS, Mongoose, Zod |
| Authentication | bcryptjs password hashing, JWT Bearer tokens, server-side role authorization |
| Data | MongoDB; MongoDB transactions for atomic multi-document workflows |
| Tests | Jest, Supertest |

## Database collections

All collections use Mongoose timestamps unless otherwise noted. References use MongoDB ObjectIds.

| Collection | Purpose and key relationships |
|---|---|
| `User` | Identity, unique email, password hash, role, account approval status, department, and roll number. The password hash is excluded from default query projections. |
| `Equipment` | Equipment code, description, location, checklist template, checkout inspection policy, and the three separate status dimensions. |
| `Booking` | Student reservation and approval state, equipment, time range, and approver; indexed by equipment and time range. |
| `Transaction` | Checkout lifecycle linked to equipment, student, optional booking, and initial/return condition reports. |
| `ConditionReport` | Student-authored initial, return, or issue report with checklist, issue flag, description, and optional evidence URL. |
| `Inspection` | Incharge-authored outcome linked to equipment and the student reports being compared. |
| `Notification` | Recipient-specific message, related equipment, and read state. |
| `ActivityLog` | Equipment, actor, action, details, and timestamp for the equipment health passport. |

`ConditionReport`, `Inspection`, and `ActivityLog` have append-only Mongoose guards against document updates and query updates/deletes. This is an application-level safeguard, not a substitute for database permissions or backups.

## REST API

Base URL: `http://localhost:5000/api`. Protected endpoints require `Authorization: Bearer <JWT>`. Role restrictions are enforced by the server.

| Group | Method | Endpoint | Access | Purpose |
|---|---|---|---|---|
| Health | `GET` | `/api/health` | Public | Health response |
| Auth | `POST` | `/api/auth/register` | Public | Submit a pending student registration; no login token is issued |
| Auth | `POST` | `/api/auth/login` | Public | Verify credentials and return JWT/user for approved accounts |
| Auth | `GET` | `/api/auth/me` | Signed in | Read current user |
| Users | `GET` | `/api/users/pending` | Admin | List student registrations awaiting approval |
| Users | `PATCH` | `/api/users/:id/status` | Admin | Approve/reject a pending student registration with `{ "accountStatus": "approved" \| "rejected" }` |
| Equipment | `GET` | `/api/equipment` | Public | Search/list with `search`, `category`, `availabilityStatus`, `page`, `limit` |
| Equipment | `GET` | `/api/equipment/code/:equipmentCode` | Public | Look up equipment code |
| Equipment | `GET` | `/api/equipment/:id` | Public | Read equipment details |
| Equipment | `GET` | `/api/equipment/:id/history` | Public | Read chronological equipment history |
| Equipment | `POST` | `/api/equipment` | Admin | Create equipment |
| Equipment | `PATCH` | `/api/equipment/:id` | Admin | Update equipment |
| Bookings | `GET` | `/api/bookings` | Signed in | List bookings (students see their own) |
| Bookings | `GET` | `/api/bookings/availability` | Signed in | Check equipment/time-slot availability (`equipmentId`, `startTime`, `endTime`) |
| Bookings | `POST` | `/api/bookings` | Student | Request a booking |
| Bookings | `POST` | `/api/bookings/:id/approve` | Incharge/Admin | Approve a pending booking |
| Bookings | `POST` | `/api/bookings/:id/reject` | Incharge/Admin | Reject a pending booking |
| Bookings | `POST` | `/api/bookings/:id/cancel` | Owning student | Cancel a pending or approved booking |
| Transactions | `POST` | `/api/transactions/checkout` | Student | Check out an approved booking and create initial condition report |
| Transactions | `POST` | `/api/transactions/return` | Student | Return an active transaction and submit return condition report |
| Transactions | `GET` | `/api/transactions/my` | Student | List personal transactions |
| Transactions | `GET` | `/api/transactions/active` | Incharge/Admin | List active loans with overdue flags |
| Inspections | `GET` | `/api/inspections/pending` | Incharge/Admin | List equipment awaiting inspection and latest student reports |
| Inspections | `POST` | `/api/inspections` | Incharge/Admin | Append an inspection and update equipment summary state |
| Notifications | `GET` | `/api/notifications` | Signed in | List recipient's notifications |
| Notifications | `PATCH` | `/api/notifications/:id/read` | Owning recipient | Mark notification read |
| Dashboard | `GET` | `/api/dashboard` | Signed in | Role-specific summary |

## Local setup

### Prerequisites

- Node.js and npm
- MongoDB deployment with transaction support. A local standalone `mongod` can run simple operations but **cannot run multi-document transaction workflows**; use MongoDB Atlas or a local replica set for checkout, booking, inspection, and related atomic writes.

### Install dependencies

From the repository root:

```bash
npm --prefix server install
npm --prefix client install
```

### Configure environment

Copy `server/.env.example` to `server/.env`, then set values for your own environment:

```dotenv
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/equip-lab
JWT_SECRET=replace-with-a-long-random-secret
CLIENT_URL=http://localhost:5173
```

For Atlas, use the connection string supplied by your own cluster and credentials; do not copy credentials from chat, screenshots, source control, or another developer. Keep `.env` files private and untracked.

Create `client/.env` for Vite:

```dotenv
VITE_API_URL=http://localhost:5000/api
```

The client defaults to this URL when `VITE_API_URL` is unset. Restart Vite after changing its environment.

### Seed demo records

From the repository root:

```bash
npm --prefix server run seed
```

Or run it with the server directory as the working directory:

```bash
cd server
node src/utils/seed.js
```

The seed script upserts the approved local demo users/equipment and adds sample activity entries. It hashes account passwords with bcryptjs and refuses to run in production unless `SEED_ALLOW_PRODUCTION=true` is explicitly set. Change these local demo passwords before using any shared deployment. Loading dotenv is working-directory-sensitive: run the script through the server npm script or from `server/`, so `server/.env` is found.

### Run the applications

Start the API in one terminal:

```bash
npm --prefix server run dev
```

Start the client in another:

```bash
npm --prefix client run dev
```

The server listens on port `5000` by default, and Vite typically serves the UI at `http://localhost:5173`.

### Run tests and checks

```bash
npm --prefix server test
npm --prefix client run lint
npm --prefix client run build
```

## Local demo accounts

These are the local accounts defined in `server/src/utils/seed.js`. They are for local demonstration only.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@gmail.com` | `admin123` |
| Incharge | `incharge@gmail.com` | `incharge123` |
| Student | `student@gmail.com` | `incharge123` |

## Screenshots

Add reviewed, sanitized screenshots under `screenshots/` and update these links. Do not include real personal data, tokens, or database credentials.

- [Login](screenshots/login.png)
- [Student dashboard](screenshots/student-dashboard.png)
- [Equipment catalog and health passport](screenshots/equipment-health-passport.png)
- [Incharge inspection comparison](screenshots/pending-inspections.png)
- [Admin inventory](screenshots/admin-inventory.png)

## Verification results

Latest recorded project checks:

- **Server:** `npm test` — 4 suites, 31 tests passed. Workflow coverage uses mocked persistence; it does not connect to a live MongoDB deployment.
- **Client:** `npm run lint` — passed.
- **Client:** `npm run build` — passed; Vite produced the production bundle.

For reproducible checks from the repository root, use the `npm --prefix ...` commands above. Backend transactional integration against a live replica set remains unverified.

## AI usage disclosure

AI assistance (CodeZero, powered by Copilot) was used to help scaffold application layers, propose and implement workflows, draft focused tests, and prepare project documentation. The repository owner should review the code, test output, screenshots, and all statements in this README before using this project as a portfolio submission. Do not claim independent verification that you did not personally perform.

### CodeZero development progression — fill in your own reflection

The development history progressed through these six stages. The prompts and outcomes below summarize the actual work in this project; personalize the “independently verified” statements to reflect what **you** personally checked.

#### Stage 1 — Architecture proposal

- **What I asked:** Propose a maintainable MERN modular-monolith folder structure supporting strict roles, distinct equipment status dimensions, separate student reports and incharge inspections, reservations, QR checkout, and an append-only condition trail.
- **How CodeZero helped:** Returned a complete server/client folder proposal and highlighted overlap races, atomic checkout/return, and condition-history safeguards.
- **What I independently verified:** **Template:** `[Describe what you personally reviewed or changed in this architecture.]`
- **Final outcome:** Architecture guidance was established before backend implementation; no files were created in this stage.

#### Stage 2 — Backend foundation

- **What I asked:** Create the CommonJS Express/Mongoose foundation, middleware, environment example, and eight domain models.
- **How CodeZero helped:** Added server configuration, health/error handling, models, append-only guards, and focused Jest coverage.
- **What I independently verified:** The recorded check was `npm test -- --runInBand`: 1 suite and 8 tests passed. **Template:** `[Add any additional review you personally performed.]`
- **Final outcome:** The initial backend foundation and eight collections were added.

#### Stage 3 — Auth, equipment, and bookings

- **What I asked:** Add Zod-validated authentication/RBAC, equipment catalog/history, and reservation APIs with overlap protection and activity/notification records.
- **How CodeZero helped:** Implemented those API layers and tests, including a transactionally incremented equipment revision for reservation serialization.
- **What I independently verified:** The recorded suite passed with 2 suites and 18 tests. **Template:** `[Describe any endpoints you personally exercised.]`
- **Final outcome:** Auth, equipment, and booking API modules were mounted under `/api`.

#### Stage 4 — Accountability workflows

- **What I asked:** Build checkout/return, inspection, notifications, role-specific dashboards, and demo seed data.
- **How CodeZero helped:** Added transaction-backed workflows, separate inspection records, notification/dashboard APIs, demo records, and tests.
- **What I independently verified:** The recorded check passed with 3 suites and 28 tests; the seed command was not run in that stage. A later attempted seed from the repository root did **not** connect because dotenv did not load `server/.env`; this README documents running the seed from the server working directory. **Template:** `[Record any successful database setup/verification you personally perform.]`
- **Final outcome:** Core accountability APIs and guarded seed script were added; live DB transaction behavior was not verified.

#### Stage 5 — Workflow test coverage

- **What I asked:** Add focused auth, booking-overlap, and dual Condition Verification flow tests and fix issues they reveal.
- **How CodeZero helped:** Added Supertest/Jest coverage for role boundaries, reservation overlap cases, return and inspection state, report preservation, and activity chronology.
- **What I independently verified:** The recorded `npm test` result was 4 suites and 31 tests passed, with mocked persistence. **Template:** `[Describe any tests you reran or scenario you manually checked.]`
- **Final outcome:** The focused application-level workflow suite passed without a live MongoDB.

#### Stage 6 — React client and role pages

- **What I asked:** Set up Tailwind v4, API services, auth context/guards, responsive layout and login/register, then build role-specific pages.
- **How CodeZero helped:** Added the React client foundation and the student catalog/checkout, incharge inspection, and admin inventory pages.
- **What I independently verified:** The recorded `npm run lint` and `npm run build` commands passed. **Template:** `[Describe any browser/device flows you personally reviewed.]`
- **Final outcome:** Role-based screens and routes replaced the original Vite starter view; live API/browser integration should still be independently exercised.

## Known limitations and future improvements

- **MongoDB transactions:** Booking, checkout/return, and inspection operations use MongoDB transactions and therefore need a replica set (such as Atlas) or sharded deployment. A standalone MongoDB server is insufficient.
- **Live database coverage:** Automated tests mock database persistence. Add integration tests against an ephemeral replica set or dedicated test cluster to verify real transaction behavior, indexes, and rollback semantics.
- **Local seed configuration:** The seed command depends on its current working directory for dotenv discovery. Use `npm --prefix server run seed` or run from `server/`. The prior attempt from the repository root failed before connecting because it did not load `server/.env`.
- **QR scanning:** Equipment QR images and manual code lookup are supported, but camera-based scanning hardware integration is not implemented. Manual equipment-code entry is the desktop fallback.
- **Reservation concurrency:** The application serializes reservation checks by updating an equipment revision inside a transaction. Load-test simultaneous requests on the target MongoDB deployment.
- **Access token storage:** The client stores JWTs in `localStorage`; a production deployment should evaluate a secure, HttpOnly cookie/session strategy and additional CSRF protections.
- **API hardening:** Add production-grade logging/monitoring, tighter CORS and rate-limit configuration, pagination limits for all list endpoints, and comprehensive audit/security review before deployment.
- **UI coverage:** Add end-to-end browser tests for authentication, role navigation, reservation approvals, scan/manual checkout, returns, and inspection comparison.
- **Operational polish:** Add migrations/data lifecycle guidance, account provisioning/password reset flows, notification preferences, and accessible camera scanning.

## Review notes

- The root ignore rules cover `.env` and `server/.env`. Check the Git index before publishing; do not stage any `.env` files.
- The notification dropdown currently treats notification-list and mark-read failures as empty/stale UI state rather than showing an error with a retry action. Improve this before relying on notifications operationally.
- The server package does not define a lint script. The backend Jest tests passed, and the reviewed source did not reveal an obvious unused import; add a server linter/static analysis step to catch future issues consistently.
- At the time of this review, `git diff --cached --name-only` returned no staged paths, so no staged `.env` file or other staged secret was found. The working tree contained untracked project files and a modified `.gitignore`; untracked files are not proof that they will remain unstaged later.
- The client and server checks recorded above are useful regression checks but do not constitute a complete security review or live-deployment validation.
- This README documents current implemented routes and behavior, not an assurance that every UI flow has been exercised against a live database.
