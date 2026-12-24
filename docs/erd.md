# ProjectHive — Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
  User ||--o{ Project : "creates"
  User ||--o{ ProjectMember : "joins / invited"
  Project ||--o{ ProjectMember : "has members"
  Project ||--o{ Milestone : "divides into"
  Milestone ||--o{ Task : "contains"
  User ||--o{ Task : "assigned to"
  Project ||--o{ Attachment : "stores"
  User ||--o{ Attachment : "uploads"

  User {
    int id PK
    string name
    string email UK
    string password
    boolean isAdmin
  }

  Project {
    int id PK
    string name
    string description
    string scope
    datetime startDate
    datetime endDate
    int createdById FK
  }

  ProjectMember {
    int id PK
    int projectId FK
    int userId FK
    enum role "leader | member"
    enum status "pending | accepted | rejected"
    datetime joinedAt
  }

  Milestone {
    int id PK
    int projectId FK
    string name
    string description
    datetime startDate
    datetime endDate
  }

  Task {
    int id PK
    int milestoneId FK
    int assignedToId FK
    string title
    string description
    datetime deadline
    enum status "pending | in_progress | complete"
  }

  Attachment {
    int id PK
    int projectId FK
    int uploadedById FK
    string fileName
    string filePath
    string mimeType
    int size
    datetime uploadedAt
  }
```

## Relationships

- **User → Project (1-N):** One user can create many projects; each project has one creator (`createdById`).
- **User ↔ Project via ProjectMember (N-N):** A user can belong to many projects and a project can have many users. The explicit `ProjectMember` table stores per-project `role` (`leader` or `member`), invitation `status` (`pending`, `accepted`, `rejected`), and `joinedAt`, with a unique constraint on `(projectId, userId)`.
- **Project → Milestone (1-N):** One project has many milestones; deleting a project cascades to its milestones.
- **Milestone → Task (1-N):** One milestone has many tasks; deleting a milestone cascades to its tasks.
- **User → Task (1-N, optional):** One user can be assigned many tasks; a task can optionally be assigned to one user (`assignedToId`).
- **Project → Attachment (1-N):** One project can have many uploaded attachments; deleting a project cascades to its attachments.
- **User → Attachment (1-N):** One user can upload many attachments (`uploadedById`); deleting a user cascades to their attachments.
