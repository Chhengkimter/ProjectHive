# ProjectHive: Milestones & Design Notes

**Course:** Internet Programming  
**Student:** CHHENG Kimter (`p20240007`)  
**Repository:** https://github.com/chhengkimteralt/ProjectHive  

---

## M0: Proposal (Week 3)

### Checklist
- [x] `PROPOSAL.md` follows the template in Appendix A
- [x] Problem stated in two sentences; target users and at least 2 roles named
- [x] 6–10 user stories, with acceptance criteria for the 3 most important
- [x] MVP scope split into must-have and nice-to-have
- [x] Entity list with main attributes and relations; at least 3 entities
- [x] Chosen stretch feature named

### Explain your design
**Which story did you cut from the MVP, and why?**

> I cut *Schedule Meetings* and *Select Meeting Availability*. The core of this project is task assignment, so meeting scheduling is only a bonus, and finding shared time slots is complicated to build.  
> 
> I merged the invitation stories, the task and deadline stories, and the task viewing and progress stories, because each pair describes one flow for the user. *Update Task Progress* is folded into *View My Tasks*, since a status update is needed for tracking tasks. *Monitor Project Progress* and *Project Dashboard* are reduced to one read-only leader overview, which is a nice-to-have and the first thing I would drop if time runs short.  
> 
> I also removed accepting and rejecting tasks, because the team decides tasks together in a meeting, so the leader's assignment is already agreed.

---

## M1: Frontend Prototype (Week 5)

### Checklist
- [x] Wireframes (photo or tool) of the main screens in `docs/`
- [x] Vue 3 + TypeScript app created with Vite; strict mode on; ESLint passes
- [x] At least 4 routes, including a detail page with a route parameter
- [x] At least one form with client-side validation
- [x] A Pinia store and a service layer calling a mock API (json-server or local JSON)
- [x] Loading, empty and error states visible

### Explain your design
**What state lives in the store and what stays inside a component? Why?**

I put the project list and the loading/error flags inside the Pinia store because those are shared between multiple views. For example, the dashboard shows the list of projects, and after I create a new project in the form it needs to show up there too, so it makes sense to keep it in one place that both views can access. Things like the form field values and the validation error messages I kept inside the component using `ref`. Those are only needed while the user is on the create project page, so there is no reason to put them in the store. If the user navigates away, those values should just reset anyway. Same idea for the loading spinner on the detail page, I kept that as a local `ref` inside `ProjectDetailView` because only that page needs to know if it is currently fetching a single project.

---

## M2: Backend API (Week 7)

### Checklist
- [x] API contract (Appendix B) and ERD in `docs/`
- [x] NestJS API with one module per resource (controller, service, DTOs)
- [x] Prisma schema, migrations and a seed script; PostgreSQL runs in Docker
- [x] CRUD endpoints for at least 3 entities, with server-side validation
- [x] Correct status codes (200, 201, 204, 400, 404) and consistent error JSON

### Explain your design
**Why did you choose this relation (1-N or N-N) between two of your entities?**

I chose a many-to-many (N-N) relationship between `User` and `Project`, modeled through an explicit `ProjectMember` join table (`User` 1-N `ProjectMember` and `Project` 1-N `ProjectMember`) with a unique constraint on `(projectId, userId)`. A student can work on multiple group projects in the same semester, and each project has multiple students, so a simple 1-N foreign key would not work. I used an explicit join table instead of an implicit one because the membership itself needs extra fields: `role` (`leader` or `member`, since the same user can lead one project while being a regular member in another), `status` (`pending`, `accepted`, or `rejected` for invitations), and `joinedAt`.

---

## M3: Integrated App (Week 9)

### Checklist
- [x] Frontend calls the real API; the mock is gone
- [x] Registration, login, logout; passwords hashed
- [x] Guards on the API for authentication, roles and ownership
- [x] Route guards in Vue; the UI hides what a role cannot do
- [x] Security checklist from week 9 run on your app; findings fixed or listed
- [ ] 3-minute demo in the practice session

### Explain your design
**Where is the token stored in the browser, and what attack does that choice protect against or expose?**

I store the JWT in an `httpOnly`, `SameSite=Lax` cookie (`access_token`) set by the NestJS backend, rather than in `localStorage`. Because `httpOnly` cookies cannot be read by `document.cookie` or client-side JavaScript, this protects the token from being stolen if an XSS vulnerability ever occurs. The trade-off is that cookies are automatically attached by the browser on requests, which exposes the app to CSRF attacks; to mitigate that, the cookie uses `SameSite=Lax`, CORS is restricted to `WEB_ORIGIN` with `credentials: true`, and `secure: true` is enabled in production over HTTPS.

*(Security audit details and fixes are documented in [`docs/security-checklist.md`](docs/security-checklist.md).)*

---

## M4: Feature Complete (Week 12)

### Checklist
- [x] Every MVP user story works end to end
- [x] Stretch feature implemented
- [x] Unit tests for core services; e2e tests for the main endpoints; all green
- [x] Swagger documentation available

### Explain your design
**Pick one test. What bug would it catch?**

I pick `forbids member from editing leader-only fields like title or deadline` in `api/src/tasks/tasks.service.spec.ts` (also verified over HTTP in `api/test/app.e2e-spec.ts`). It would catch an authorization bug where `TasksService.update()` checks only that the caller is the assigned member and forgets to block edits to leader-only fields (`title`, `description`, `deadline`, `assignedToId`). Even though the Vue frontend hides those inputs from regular members, anyone calling `PATCH /tasks/:id` directly could otherwise change their own deadline or rewrite task requirements without that server-side check.

---

## M5: Deployed (Week 14)

### Checklist
- [ ] Dockerfiles for frontend and backend; docker-compose.yml for the whole stack
- [ ] Running on the school server with HTTPS, or starting locally with one `docker compose up`
- [ ] GitHub Actions workflow runs lint, tests and build on every push
- [ ] README complete (Appendix B); no secrets in the repository

### Explain your design
**What happens, step by step, between git push and your change being live?**
*(To be completed during M5 submission)*
