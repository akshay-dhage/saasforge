# Nexus BaaS

> AI-powered Backend-as-a-Service — build production backends in minutes.

Built following the **20-Day Execution Plan** (May 24 – June 12, 2026).

---

## Stack

| Layer | Technology |
|-------|-----------|
| API | NestJS + TypeScript |
| Frontend | Next.js 14 (App Router) + Tailwind CSS |
| Database | PostgreSQL 15 (Neon.tech) + Prisma |
| Cache | Redis 7 (Upstash) |
| Storage | Cloudflare R2 |
| Email | Resend |
| Payments | Razorpay |
| CI/CD | GitHub Actions → Railway (API) + Vercel (Web) |
| Monorepo | Turborepo |

---

## Quick Start (Local)

### Prerequisites
- Node.js 20+
- Docker + Docker Compose
- Git

### 1. Clone and install
```bash
git clone https://github.com/YOUR_ORG/nexus-baas.git
cd nexus-baas
npm install
```

### 2. Set up environment
```bash
cp .env.example .env
# Edit .env and fill in your values
```

### 3. Start all services with Docker
```bash
docker-compose up -d
```
This starts PostgreSQL, Redis, the NestJS API on `:3001`, and Next.js on `:3000`.

### 4. Run database migrations
```bash
npm run db:migrate
```

### 5. Open the app
- **Web Dashboard**: http://localhost:3000
- **API**: http://localhost:3001/v1
- **Swagger Docs**: http://localhost:3001/api/docs

---

## Development (without Docker)

```bash
# Terminal 1 — Start PostgreSQL + Redis only
docker-compose up postgres redis -d

# Terminal 2 — API
cd apps/api
npm run dev

# Terminal 3 — Web
cd apps/web
npm run dev

# Terminal 4 — Prisma Studio
npm run db:studio
```

---

## Project Structure

```
nexus-baas/
├── apps/
│   ├── api/                 # NestJS backend
│   │   └── src/
│   │       ├── auth/        # JWT auth, register, login, refresh
│   │       ├── projects/    # Project CRUD + member management
│   │       ├── database/    # Dynamic table engine + auto-REST API
│   │       ├── storage/     # R2 file upload (Day 8)
│   │       ├── api-keys/    # API key management (Day 7)
│   │       ├── team/        # RBAC + invites (Day 7)
│   │       ├── email/       # Resend integration (Day 13)
│   │       └── billing/     # Razorpay subscriptions (Day 16)
│   └── web/                 # Next.js 14 dashboard
│       └── src/
│           ├── app/         # App Router pages
│           │   ├── auth/    # Login, register, verify, reset
│           │   └── dashboard/ # Main app (Day 9+)
│           ├── components/  # Shared UI components
│           └── lib/         # API client, stores, utils
├── packages/
│   ├── db/                  # Prisma schema + client
│   └── sdk/                 # @nexus/js SDK (Day 14)
└── .github/workflows/       # CI/CD pipelines
```

---

## 20-Day Build Plan

| Day | Date | Focus | Status |
|-----|------|-------|--------|
| 1 | May 25 | Monorepo, Auth backend, DB engine, Frontend scaffold | ✅ Done |
| 2 | May 26 | PostgreSQL schema, Docker, CI/CD | ✅ Done |
| 3 | May 27 | Full auth system (register/login/refresh/reset) | 🔄 Next |
| 4 | May 28 | Auth UI forms, Projects CRUD | — |
| 5 | May 29 | Dynamic table engine, auto-REST API | — |
| 6 | May 30 | API Keys, RBAC, Invite system | — |
| 7 | May 31 | Storage (R2), File manager UI | — |
| 8 | Jun 1 | Dashboard layout, Project overview | — |
| 9 | Jun 2 | Table browser UI | — |
| 10 | Jun 3 | Settings, Team management | — |
| 11 | Jun 4 | Full UI testing + dark mode | — |
| 12 | Jun 5 | Email (Resend), Rate limiting | — |
| 13 | Jun 6 | JS/TS SDK, npm publish | — |
| 14 | Jun 7 | Swagger docs, Onboarding wizard | — |
| 15 | Jun 8 | Razorpay billing | — |
| 16 | Jun 9 | Usage limits, Landing page | — |
| 17 | Jun 10 | Security audit, Docs site | — |
| 18 | Jun 11 | Analytics (PostHog), SEO | — |
| 19 | Jun 12 | ProductHunt assets, Launch prep | — |
| 20 | Jun 12 | Retrospective + Month 4 plan | — |

---

## Environment Variables

See [`.env.example`](.env.example) for all required variables.

**Required to get started:**
- `DATABASE_URL` — PostgreSQL connection string (Neon.tech free tier)
- `REDIS_URL` — Redis connection (local or Upstash free tier)
- `JWT_SECRET` — 64+ char random string
- `JWT_REFRESH_SECRET` — 64+ char random string (different from above)

---

## API Endpoints (Day 1)

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/v1/auth/register` | Register new user |
| POST | `/v1/auth/login` | Login, receive JWT tokens |
| POST | `/v1/auth/refresh` | Refresh access token |
| POST | `/v1/auth/logout` | Logout, blacklist tokens |
| GET | `/v1/auth/me` | Get current user |
| GET | `/v1/auth/verify/:token` | Verify email |
| POST | `/v1/auth/forgot-password` | Send reset email |
| POST | `/v1/auth/reset-password` | Reset with token |

### Projects
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/v1/projects` | List all projects |
| POST | `/v1/projects` | Create project |
| GET | `/v1/projects/:id` | Get project |
| PATCH | `/v1/projects/:id` | Update project |
| DELETE | `/v1/projects/:id` | Delete project |
| GET | `/v1/projects/:id/usage` | Usage stats |

### Database (Auto-REST)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/v1/projects/:id/tables` | Create a table |
| GET | `/v1/projects/:id/tables` | List tables |
| GET | `/v1/db/:projectId/:table` | Fetch rows (filters, sort, pagination) |
| POST | `/v1/db/:projectId/:table` | Insert row |
| PATCH | `/v1/db/:projectId/:table/:rowId` | Update row |
| DELETE | `/v1/db/:projectId/:table/:rowId` | Delete row |

---

## License

MIT
