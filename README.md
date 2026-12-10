# DevFlow

[![CI](https://github.com/andreluizruffo/devflow/actions/workflows/ci.yml/badge.svg)](https://github.com/andreluizruffo/devflow/actions/workflows/ci.yml)

DevFlow is a SaaS for freelancers and small teams to manage clients, projects and tasks on a Kanban board, with an AI assistant that suggests tasks from a project description.

> **Status: in progress.** Authentication, the multi-tenant data model and organizations (members, roles, isolation) are done and tested. Clients, projects, the Kanban board, the AI assistant and the public demo are next (see [Roadmap](#roadmap)).

## Tech stack

| Layer    | Tools                                                                                                 |
| -------- | ----------------------------------------------------------------------------------------------------- |
| Frontend | React 19, TypeScript, Vite, React Router, TanStack Query, React Hook Form + Zod, Tailwind CSS         |
| Backend  | Node.js, TypeScript, Express 5, Prisma 7, PostgreSQL 17, Zod, JWT                                     |
| Tests    | Jest + Supertest (API, against a real PostgreSQL test database), Vitest + React Testing Library (UI)  |
| Tooling  | npm workspaces monorepo, ESLint, Prettier, Docker Compose, GitHub Actions (PostgreSQL in a container) |

## What is built so far

- **Authentication**
  - Sign-up creates the user, their organization and an `OWNER` membership in a single transaction.
  - Passwords hashed with bcrypt. Login returns the same error for an unknown email and a wrong password, and takes about the same time in both cases, so it never reveals which emails have an account.
  - Short-lived JWT access token (15 min) kept **in memory only** on the frontend.
  - Refresh token in an `httpOnly`, `SameSite=Strict` cookie, stored in the database **only as a SHA-256 hash**.
  - **Refresh token rotation with reuse detection:** every refresh revokes the token used; if an old token is replayed, every session of that user is revoked.
  - Session restored on page reload; protected and guest-only routes.
- **Organizations, members and roles**
  - A user can belong to many organizations, with one role in each: `OWNER` (everything), `ADMIN` (rename, add and remove members) or `MEMBER` (read only). The owner is the creator and can never be demoted, removed or leave; nobody can change their own role.
  - Members are added by the email of an existing account; roles are changed in place; anyone except the owner can leave.
  - **Isolation is enforced by one middleware**, `requireMembership`: the organization id in the URL is only an address. The middleware looks up, in the database, whether the authenticated user is a member of that organization and with which role. A non-member gets the same `404` as a non-existent id, so nobody can discover which organizations exist. Every later module (clients, projects, tasks) reads the organization from that verified membership, never from the raw request.
  - 17 integration tests cover the cross-organization attempts (read, rename, delete, list/add/change/remove members on someone else's organization) and the whole role matrix.
  - Frontend: organization switcher in the header (remembered across reloads), members page with add/change role/remove/leave, organization rename and deletion, new organization page.
- **Multi-tenant data model**
  - Every business table carries `organizationId`.
  - A **composite foreign key** makes the database itself reject a task that points to a project of another organization — even if the application code has a bug.
- **API conventions:** Zod validation at the boundary, consistent JSON errors (`{ error: { code, message } }`), no stack traces in production responses, environment variables validated at startup.

## Architecture

```
frontend (Vite, :5173) ──/api──▶ backend (Express, :3333) ──▶ PostgreSQL
```

Backend flow: **Route → Controller → Service → Repository → Prisma**. Controllers only deal with HTTP; business rules live in services; database access is isolated in repositories. The backend never trusts `organizationId`, `userId` or roles sent by the client: they always come from the verified token and the database.

### Request pipeline of an organization route

```
PATCH /api/organizations/:organizationId
  authenticate          → user id from the verified JWT
  validateParams        → organizationId must be a UUID (400 otherwise)
  requireMembership     → membership row for (organization, user) must exist (404) with an allowed role (403)
  validateBody          → Zod schema for the payload
  controller → service  → business rules (who can change whose role, owner protection)
```

### API

| Method | Route                                                    | Who                                               |
| ------ | -------------------------------------------------------- | ------------------------------------------------- |
| POST   | `/api/auth/register` · `/login` · `/refresh` · `/logout` | public                                            |
| GET    | `/api/auth/me`                                           | authenticated                                     |
| GET    | `/api/organizations`                                     | authenticated                                     |
| POST   | `/api/organizations`                                     | authenticated (becomes owner)                     |
| GET    | `/api/organizations/:id`                                 | any member                                        |
| PATCH  | `/api/organizations/:id`                                 | owner, admin                                      |
| DELETE | `/api/organizations/:id`                                 | owner                                             |
| GET    | `/api/organizations/:id/members`                         | any member                                        |
| POST   | `/api/organizations/:id/members`                         | owner, admin (admin role: owner only)             |
| PATCH  | `/api/organizations/:id/members/:userId`                 | owner                                             |
| DELETE | `/api/organizations/:id/members/:userId`                 | owner, admin (members only), or yourself to leave |

### Authentication flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant D as PostgreSQL
  B->>A: POST /api/auth/login (email, password)
  A->>D: find user, compare bcrypt hash
  A->>D: store SHA-256 of a new refresh token
  A-->>B: access token (JSON) + refresh token (httpOnly cookie)
  Note over B: access token expires after 15 min
  B->>A: POST /api/auth/refresh (cookie)
  A->>D: revoke old token, store new one (rotation)
  A-->>B: new access token + new cookie
  Note over A,D: an already-revoked token is replayed → revoke all user sessions
```

## Getting started

**Requirements:** Node.js 22+ and PostgreSQL 17 (installed locally, or run `docker compose up db`).

```bash
git clone https://github.com/andreluizruffo/devflow.git
cd devflow
npm install                 # also generates the Prisma client
cp .env.example .env        # then fill in the database password and a long JWT secret
```

Create two databases, `devflow` and `devflow_test`, then:

```bash
npm run db:migrate          # apply migrations
npm run db:seed             # demo data
npm run dev:backend         # API on http://localhost:3333
npm run dev:frontend        # app on http://localhost:5173
```

Demo login after seeding: `demo@devflow.dev` / `devflow123`.

## Scripts

| Command                | What it does                                       |
| ---------------------- | -------------------------------------------------- |
| `npm test`             | API tests (Jest + Supertest) and UI tests (Vitest) |
| `npm run lint`         | ESLint on the whole monorepo                       |
| `npm run typecheck`    | TypeScript in strict mode, backend and frontend    |
| `npm run format:check` | Prettier                                           |
| `npm run build`        | Production build of both apps                      |
| `npm run db:studio`    | Browse the database with Prisma Studio             |

## Roadmap

- [x] Project setup: monorepo, strict TypeScript, lint, tests, CI
- [x] Database: Prisma schema, migrations, seed, tenant constraints
- [x] Authentication: register, login, refresh rotation, logout, protected routes
- [x] Organizations: members, roles, cross-organization isolation tests
- [ ] Clients
- [ ] Projects: budget, deadlines, status
- [ ] Tasks: priority, assignee, due date
- [ ] Kanban board with drag and drop
- [ ] AI assistant that suggests tasks from a project description (output validated with Zod)
- [ ] Docker Compose for all services and public demo deploy
