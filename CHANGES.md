# What Was Added / Changed

## Backend (apps/api/src/)

### NEW modules — fully implemented:
| Module | Files | What it does |
|--------|-------|-------------|
| `api-keys/` | service, controller, module | Create/list/revoke SHA-256 hashed API keys with scopes |
| `team/` | service, controller, module | Invite members, update roles, remove members |
| `billing/` | service, controller, module | Razorpay order creation, payment verification, webhook, cancel |
| `usage/` | service, controller, module | Per-project API call + storage stats, 7-day chart data |
| `storage/` | service, controller, module | Cloudflare R2 upload/download/delete/signed URLs |

### UPDATED files:
| File | What changed |
|------|-------------|
| `auth/auth.service.ts` | + `updateProfile`, `changePassword`, `deleteAccount`, proper `forgotPassword`/`resetPassword` using EmailToken model |
| `auth/auth.controller.ts` | + `PATCH /auth/profile`, `PATCH /auth/password`, `DELETE /auth/account` endpoints |
| `app.module.ts` | All new modules wired in |

## Frontend (apps/web/src/)

### NEW pages:
| Route | File |
|-------|------|
| `/` | Landing page with hero, features, pricing, CTA |
| `/dashboard` | Home with stats cards + recent projects |
| `/dashboard/projects` | Project list with search |
| `/dashboard/projects/new` | Create project form |
| `/dashboard/projects/[id]` | Project overview with usage chart |
| `/dashboard/projects/[id]/database` | Table list + REST API reference |
| `/dashboard/projects/[id]/storage` | Bucket management |
| `/dashboard/projects/[id]/api-keys` | Create/copy/revoke keys |
| `/dashboard/projects/[id]/team` | Invite & manage members |
| `/dashboard/projects/[id]/settings` | Rename + delete project |
| `/dashboard/settings` | Profile, password change, delete account |
| `/dashboard/billing` | Plan grid + Razorpay upgrade flow |
| `/auth/reset-password` | Token-based password reset |

### NEW components:
- `components/layout/sidebar.tsx` — Collapsible sidebar with context-aware nav
- `components/layout/topbar.tsx` — Breadcrumb + user dropdown with logout

### NEW infrastructure:
- `middleware.ts` — Auth-based route protection + redirect logic
- `lib/auth-store.ts` — Updated with cookie sync, `updateUser`, `initialize`
- `lib/providers.tsx` — React Query provider
- `lib/utils.ts` — `cn()` utility
- `hooks/useApi.ts` — All data fetching hooks (projects, keys, team, tables, storage)
- `app/layout.tsx` — Root layout with Providers + Sonner toaster
- `app/(dashboard)/layout.tsx` — Protected dashboard shell

## New Dependencies

### Frontend:
```
@tanstack/react-query  @tanstack/react-query-devtools
react-hook-form  @hookform/resolvers  zod
sonner  recharts  clsx  tailwind-merge
```

### Backend:
```
@aws-sdk/client-s3  @aws-sdk/s3-request-presigner
razorpay  uuid  multer  @types/multer  @types/uuid
```

## Quick Start

```bash
# 1. Install deps
pnpm install

# 2. Copy env files
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.local.example apps/web/.env.local
# Fill in your real values

# 3. Run migrations
cd packages/db && npx prisma migrate dev

# 4. Start dev servers
cd ../.. && pnpm dev
# API → http://localhost:3001
# Web → http://localhost:3000
# Swagger → http://localhost:3001/api
```
