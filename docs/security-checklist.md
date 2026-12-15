# ProjectHive — Week 9 Security Checklist

Audit performed for **M3 (Integrated App)**. Every item below was checked against both `api/` (NestJS + Prisma) and `web/` (Vue 3).

---

## Checklist Results

| Category | Check | Status | Notes / Evidence |
|---|---|---|---|
| **Authentication** | Passwords hashed with bcrypt/argon2, never stored in plaintext | Pass | `bcryptjs` (10 salt rounds) in `auth.service.ts`, `users.service.ts`, and `prisma/seed.ts`. |
| **Authentication** | Password hashes never returned in API responses or logs | Pass | Explicit Prisma `select` (`id, name, email, isAdmin`) on all user queries; no `console.log` of credentials. |
| **Authentication** | Generic login error message (prevents email enumeration) | Pass | `POST /auth/login` returns `401 Invalid email or password` for both unknown email and wrong password. |
| **Authentication** | Session token stored safely in browser | Pass | JWT stored in `httpOnly`, `SameSite=Lax` cookie (`access_token`), unreadable by client JS (`document.cookie`). `secure: true` enabled when `NODE_ENV=production`. |
| **Authorization** | Global fail-closed auth guard on API | Pass | `JwtAuthGuard` registered via `APP_GUARD`; only `/auth/register`, `/auth/login`, and `/auth/logout` are `@Public()`. |
| **Authorization** | Role & ownership checks on every resource (IDOR prevention) | Pass | `ProjectRoleGuard` + `ProjectAccessService` enforce per-project `leader`/`member` roles; members can only update `status` on their own assigned tasks; users can only accept/reject their own invitations. |
| **Authorization** | Client cannot spoof ownership or escalate privileges | Pass | `createdById` removed from `CreateProjectDto` (derived from JWT `@CurrentUser()`); `POST /users` restricted to admins; `isAdmin` not accepted on `RegisterDto`. |
| **Validation** | Server-side DTO validation & mass-assignment protection | Pass | Global `ValidationPipe` with `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true` in `api/src/setup.ts`. |
| **Validation** | Client-side validation on forms | Pass | Login, Register, Create Project, Create Milestone, and Create Task forms validate before submit and show server errors. |
| **Injection (SQLi)** | Parameterized database queries only | Pass | Prisma ORM used for all API queries; zero `$queryRaw`/`$executeRaw` in `api/src/`. |
| **XSS** | No unsafe HTML rendering in frontend | Pass | Audited `web/src/`: zero `v-html`, `innerHTML`, `outerHTML`, or `eval()`. Vue escapes all template interpolations by default. |
| **CORS** | Strict origin allowlist (no wildcard `*` with credentials) | Pass | `app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:5173', credentials: true })`. |
| **HTTP Headers** | Security headers set on API responses | Fixed | Installed and enabled `helmet()` in `api/src/setup.ts`. |
| **Secrets & Git** | No `.env` or secrets committed to Git | Pass | Verified with `git ls-files`: only `api/.env.example` is tracked; `.env` is ignored in `.gitignore`. `AuthModule` refuses to start if `JWT_SECRET` is missing. |
| **Redirects** | Prevent open redirect on login `?redirect=` query | Fixed | `LoginView.vue` now rejects protocol-relative URLs (`//evil.com`) in addition to non-relative URLs. |
| **Business Logic** | Prevent assigning tasks to non-members or re-opening decided invitations | Fixed | `TasksService` verifies `assignedToId` is an accepted project member; `ProjectMembersService` only allows accepting/rejecting `pending` invitations. |

---

## Findings Fixed During Audit

1. **Missing HTTP security headers (`api/src/setup.ts`)** — Added `helmet()` middleware to set `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and remove `X-Powered-By`.
2. **Protocol-relative open redirect (`web/src/views/LoginView.vue`)** — Tightened `?redirect=` validation from `redirect.startsWith('/')` to `redirect.startsWith('/') && !redirect.startsWith('//')`.
3. **Task assignment outside project (`api/src/tasks/tasks.service.ts`)** — Added a check ensuring `assignedToId` is an `accepted` member of the task's project before creating or reassigning a task.
4. **Invitation state replay (`api/src/project-members/project-members.service.ts`)** — Restricted `status` updates by invited users to `pending` invitations only, preventing a rejected invitation from being re-accepted.

---

## Remaining / Planned Hardening (for M4–M5)

1. **Rate limiting on auth endpoints** — Add `@nestjs/throttler` on `POST /auth/login` and `POST /auth/register` to protect against brute-force attempts.
2. **HTTPS in production** — Serve behind Nginx with TLS in M5 so `NODE_ENV=production` activates `Secure` cookies over HTTPS.
3. **Dependency audit (`npm audit`)** — Review transitive dev/runtime advisories reported by `npm audit` before M5 deployment.
4. **Automated security/auth e2e tests** — Add Supertest e2e tests in M4 covering `401` (unauthenticated) and `403` (member attempting leader/other-user actions).
