# ProjectHive — API Contract

Base URL: `http://localhost:3000`  
Interactive Swagger UI: `http://localhost:3000/api/docs` (OpenAPI JSON: `/api/docs-json`)

## Endpoints

### Auth

JWT tokens are issued in an `httpOnly`, `SameSite=Lax` cookie (`access_token`).

| Method | Path | Who can call | Request body | Success | Errors |
|---|---|---|---|---|---|
| POST | `/auth/register` | public | `{ name, email, password }` | 201 `{ user }` + `Set-Cookie` | 400, 409 |
| POST | `/auth/login` | public | `{ email, password }` | 200 `{ user }` + `Set-Cookie` | 400, 401 |
| POST | `/auth/logout` | anyone | - | 204 (clears cookie) | - |
| GET | `/auth/me` | anyone logged in | - | 200 `{ user }` | 401 |

### Projects

| Method | Path | Who can call | Request body | Success | Errors |
|---|---|---|---|---|---|
| GET | `/projects` | anyone logged in | - | 200 `Project[]` | 401 |
| GET | `/projects/:id` | project member, leader | - | 200 `Project` | 400, 401, 403, 404 |
| POST | `/projects` | anyone logged in | `{ name, description?, scope?, startDate, endDate }` | 201 `Project` | 400, 401 |
| PATCH | `/projects/:id` | project leader | `{ name?, description?, scope?, startDate?, endDate? }` | 200 `Project` | 400, 401, 403, 404 |
| DELETE | `/projects/:id` | project leader | - | 204 | 400, 401, 403, 404 |

### Milestones

| Method | Path | Who can call | Request body | Success | Errors |
|---|---|---|---|---|---|
| GET | `/milestones?projectId=` | project member, leader | - | 200 `Milestone[]` | 400, 401, 403 |
| GET | `/milestones/:id` | project member, leader | - | 200 `Milestone` | 400, 401, 403, 404 |
| POST | `/milestones` | project leader | `{ projectId, name, description?, startDate, endDate }` | 201 `Milestone` | 400, 401, 403, 404 |
| PATCH | `/milestones/:id` | project leader | `{ name?, description?, startDate?, endDate? }` | 200 `Milestone` | 400, 401, 403, 404 |
| DELETE | `/milestones/:id` | project leader | - | 204 | 400, 401, 403, 404 |

### Tasks

| Method | Path | Who can call | Request body | Success | Errors |
|---|---|---|---|---|---|
| GET | `/tasks?milestoneId=&assignedToId=&status=` | project member, leader | - | 200 `Task[]` | 400, 401, 403 |
| GET | `/tasks/:id` | project member, leader | - | 200 `Task` | 400, 401, 403, 404 |
| POST | `/tasks` | project leader | `{ milestoneId, assignedToId?, title, description?, deadline, status? }` | 201 `Task` | 400, 401, 403, 404 |
| PATCH | `/tasks/:id` | project leader, assignee | `{ title?, description?, deadline?, status?, assignedToId? }` | 200 `Task` | 400, 401, 403, 404 |
| DELETE | `/tasks/:id` | project leader | - | 204 | 400, 401, 403, 404 |

### Users

| Method | Path | Who can call | Request body | Success | Errors |
|---|---|---|---|---|---|
| GET | `/users` | anyone logged in | - | 200 `User[]` | 401 |
| GET | `/users/:id` | anyone logged in | - | 200 `User` | 400, 401, 404 |
| POST | `/users` | admin | `{ name, email, password }` | 201 `User` | 400, 401, 403, 409 |

### Project Members (Team & Invitations)

| Method | Path | Who can call | Request body | Success | Errors |
|---|---|---|---|---|---|
| GET | `/project-members?projectId=&userId=` | anyone logged in | - | 200 `ProjectMember[]` | 400, 401, 403 |
| GET | `/project-members/:id` | invited user, project member, leader | - | 200 `ProjectMember` | 400, 401, 403, 404 |
| POST | `/project-members` | project leader | `{ projectId, userId, role? }` | 201 `ProjectMember` | 400, 401, 403, 404, 409 |
| PATCH | `/project-members/:id` | invited user, leader | `{ status?, role? }` | 200 `ProjectMember` | 400, 401, 403, 404 |
| DELETE | `/project-members/:id` | project leader, self | - | 204 | 400, 401, 403, 404 |

### Attachments (File Upload)

Multipart uploads (`file` field), max **10 MB**, allowed types: PDF, images (`png`, `jpg`, `jpeg`, `gif`, `webp`), Office docs (`doc`, `docx`, `ppt`, `pptx`, `xls`, `xlsx`), `txt`, `csv`, and `zip`.

| Method | Path | Who can call | Request body | Success | Errors |
|---|---|---|---|---|---|
| GET | `/projects/:projectId/attachments` | project member, leader | - | 200 `Attachment[]` | 400, 401, 403, 404 |
| POST | `/projects/:projectId/attachments` | project member, leader | `multipart/form-data` (`file`) | 201 `Attachment` | 400, 401, 403, 404 |
| GET | `/attachments/:id/download` | project member, leader | - | 200 file stream (`Content-Disposition: attachment`) | 400, 401, 403, 404 |
| DELETE | `/attachments/:id` | uploader, project leader | - | 204 | 400, 401, 403, 404 |

## Error format (all endpoints)

```json
{
  "statusCode": 400,
  "message": ["endDate must be on or after startDate"],
  "error": "Bad Request"
}
```
