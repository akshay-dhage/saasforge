# TODO - Day 3 Audit Completion

## Step 1: Create missing e2e test infrastructure
- Create `test/jest-e2e.json` (or `apps/api/test/jest-e2e.json` if conventions require)
- Create `apps/api/test/auth.e2e-spec.ts`
- Ensure tests cover: register, login, me, refresh, forgot-password, reset-password, logout
- Configure tests to run against `http://localhost:3001/v1`

## Step 2: Resend integration verification strategy
- Ensure auth endpoints compile with Resend code path
- If `RESEND_API_KEY` missing, do not fail Day 3 on live email delivery
- Tests should assert endpoints behave correctly and token flows work even if email sending is skipped

## Step 3: Rerun verification
- npm run build --workspace=apps/api
- npm run dev --workspace=apps/api (verify listens)
- npm run dev --workspace=apps/web (verify routes)
- npm run typecheck
- npm run build

## Step 4: Git status
- List uncommitted files
- Confirm ready to push

