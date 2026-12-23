import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { UPLOADS_DIR } from '../src/attachments/attachments.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { configureApp } from '../src/setup.js';

interface UserRow {
  id: number;
  name: string;
  email: string;
  password: string;
  isAdmin: boolean;
}

interface ProjectRow {
  id: number;
  name: string;
  description: string;
  scope: string;
  startDate: Date;
  endDate: Date;
  createdById: number;
}

interface ProjectMemberRow {
  id: number;
  projectId: number;
  userId: number;
  role: 'leader' | 'member';
  status: 'pending' | 'accepted' | 'rejected';
  joinedAt: Date | null;
}

interface MilestoneRow {
  id: number;
  projectId: number;
  name: string;
  description: string;
  startDate: Date;
  endDate: Date;
}

interface TaskRow {
  id: number;
  milestoneId: number;
  assignedToId: number | null;
  title: string;
  description: string;
  deadline: Date;
  status: 'pending' | 'in_progress' | 'complete';
}

interface AttachmentRow {
  id: number;
  projectId: number;
  uploadedById: number;
  fileName: string;
  filePath: string;
  mimeType: string;
  size: number;
  uploadedAt: Date;
}

function createMockPrisma() {
  let nextId = 1;
  const users: UserRow[] = [];
  const projects: ProjectRow[] = [];
  const members: ProjectMemberRow[] = [];
  const milestones: MilestoneRow[] = [];
  const tasks: TaskRow[] = [];
  const attachments: AttachmentRow[] = [];
  const uploadedPaths: string[] = [];

  const reset = () => {
    for (const p of uploadedPaths) {
      try {
        if (existsSync(p)) unlinkSync(p);
      } catch {
        // Ignore cleanup errors
      }
    }
    uploadedPaths.length = 0;
    nextId = 1;
    users.length = 0;
    projects.length = 0;
    members.length = 0;
    milestones.length = 0;
    tasks.length = 0;
    attachments.length = 0;
  };

  const selectUser = (u: UserRow, select?: Record<string, boolean>) => {
    if (!select) return { ...u };
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(select)) {
      if (v) out[k] = u[k as keyof UserRow];
    }
    return out;
  };

  const prisma = {
    reset,
    trackUpload: (filename: string) => uploadedPaths.push(join(UPLOADS_DIR, filename)),
    $connect: async () => undefined,
    $disconnect: async () => undefined,
    user: {
      findUnique: async ({ where, select }: { where: { id?: number; email?: string }; select?: Record<string, boolean> }) => {
        const found = users.find((u) =>
          where.id !== undefined ? u.id === where.id : u.email === where.email,
        );
        return found ? selectUser(found, select) : null;
      },
      findMany: async ({ select }: { select?: Record<string, boolean> } = {}) =>
        users.map((u) => selectUser(u, select)),
      create: async ({ data, select }: { data: Omit<UserRow, 'id' | 'isAdmin'> & { isAdmin?: boolean }; select?: Record<string, boolean> }) => {
        const row: UserRow = {
          id: nextId++,
          name: data.name,
          email: data.email,
          password: data.password,
          isAdmin: data.isAdmin ?? false,
        };
        users.push(row);
        return selectUser(row, select);
      },
    },
    project: {
      findMany: async ({ where }: { where?: { members?: { some?: { userId?: number; status?: string } } } } = {}) => {
        if (!where?.members?.some) return [...projects];
        const { userId, status } = where.members.some;
        return projects.filter((p) =>
          members.some(
            (m) =>
              m.projectId === p.id &&
              (userId === undefined || m.userId === userId) &&
              (status === undefined || m.status === status),
          ),
        );
      },
      findUnique: async ({ where, include }: { where: { id: number }; include?: { milestones?: unknown; members?: unknown } }) => {
        const found = projects.find((p) => p.id === where.id);
        if (!found) return null;
        return {
          ...found,
          ...(include?.milestones
            ? { milestones: milestones.filter((m) => m.projectId === found.id) }
            : {}),
          ...(include?.members
            ? { members: members.filter((m) => m.projectId === found.id) }
            : {}),
        };
      },
      create: async ({ data, include }: { data: Record<string, unknown>; include?: { members?: unknown } }) => {
        const row: ProjectRow = {
          id: nextId++,
          name: data.name as string,
          description: (data.description as string) ?? '',
          scope: (data.scope as string) ?? '',
          startDate: data.startDate as Date,
          endDate: data.endDate as Date,
          createdById: data.createdById as number,
        };
        projects.push(row);
        const memberCreate = (data.members as { create?: Omit<ProjectMemberRow, 'id' | 'projectId'> } | undefined)?.create;
        if (memberCreate) {
          members.push({
            id: nextId++,
            projectId: row.id,
            userId: memberCreate.userId,
            role: memberCreate.role,
            status: memberCreate.status,
            joinedAt: memberCreate.joinedAt ?? null,
          });
        }
        return {
          ...row,
          ...(include?.members
            ? { members: members.filter((m) => m.projectId === row.id) }
            : {}),
        };
      },
      update: async ({ where, data }: { where: { id: number }; data: Partial<ProjectRow> }) => {
        const found = projects.find((p) => p.id === where.id);
        if (!found) throw new Error('Not found');
        for (const [k, v] of Object.entries(data)) {
          if (v !== undefined) (found as Record<string, unknown>)[k] = v;
        }
        return { ...found };
      },
      delete: async ({ where }: { where: { id: number } }) => {
        const idx = projects.findIndex((p) => p.id === where.id);
        if (idx >= 0) projects.splice(idx, 1);
      },
    },
    projectMember: {
      findUnique: async ({ where }: { where: { id?: number; projectId_userId?: { projectId: number; userId: number } } }) => {
        if (where.id !== undefined) {
          return members.find((m) => m.id === where.id) ?? null;
        }
        if (where.projectId_userId) {
          const { projectId, userId } = where.projectId_userId;
          return members.find((m) => m.projectId === projectId && m.userId === userId) ?? null;
        }
        return null;
      },
      findMany: async ({ where }: { where?: { userId?: number; projectId?: number; status?: string } } = {}) => {
        return members.filter((m) => {
          if (where?.userId !== undefined && m.userId !== where.userId) return false;
          if (where?.projectId !== undefined && m.projectId !== where.projectId) return false;
          if (where?.status !== undefined && m.status !== where.status) return false;
          return true;
        });
      },
      create: async ({ data }: { data: Omit<ProjectMemberRow, 'id' | 'joinedAt'> & { joinedAt?: Date | null } }) => {
        const row: ProjectMemberRow = {
          id: nextId++,
          projectId: data.projectId,
          userId: data.userId,
          role: data.role,
          status: data.status,
          joinedAt: data.joinedAt ?? null,
        };
        members.push(row);
        return { ...row };
      },
      update: async ({ where, data }: { where: { id: number }; data: Partial<ProjectMemberRow> }) => {
        const found = members.find((m) => m.id === where.id);
        if (!found) throw new Error('Not found');
        for (const [k, v] of Object.entries(data)) {
          if (v !== undefined) (found as Record<string, unknown>)[k] = v;
        }
        return { ...found };
      },
      delete: async ({ where }: { where: { id: number } }) => {
        const idx = members.findIndex((m) => m.id === where.id);
        if (idx >= 0) members.splice(idx, 1);
      },
    },
    milestone: {
      findMany: async ({ where }: { where?: { projectId?: number } } = {}) =>
        milestones.filter((m) => where?.projectId === undefined || m.projectId === where.projectId),
      findUnique: async ({ where }: { where: { id: number } }) =>
        milestones.find((m) => m.id === where.id) ?? null,
      create: async ({ data }: { data: Omit<MilestoneRow, 'id'> }) => {
        const row: MilestoneRow = { id: nextId++, ...data };
        milestones.push(row);
        return { ...row };
      },
      update: async ({ where, data }: { where: { id: number }; data: Partial<MilestoneRow> }) => {
        const found = milestones.find((m) => m.id === where.id);
        if (!found) throw new Error('Not found');
        for (const [k, v] of Object.entries(data)) {
          if (v !== undefined) (found as Record<string, unknown>)[k] = v;
        }
        return { ...found };
      },
      delete: async ({ where }: { where: { id: number } }) => {
        const idx = milestones.findIndex((m) => m.id === where.id);
        if (idx >= 0) milestones.splice(idx, 1);
      },
    },
    task: {
      findMany: async ({ where }: { where?: { milestoneId?: number; assignedToId?: number; status?: string } } = {}) =>
        tasks.filter((t) => {
          if (where?.milestoneId !== undefined && t.milestoneId !== where.milestoneId) return false;
          if (where?.assignedToId !== undefined && t.assignedToId !== where.assignedToId) return false;
          if (where?.status !== undefined && t.status !== where.status) return false;
          return true;
        }),
      findUnique: async ({ where, include }: { where: { id: number }; include?: { milestone?: unknown } }) => {
        const found = tasks.find((t) => t.id === where.id);
        if (!found) return null;
        if (include?.milestone) {
          const ms = milestones.find((m) => m.id === found.milestoneId);
          return { ...found, milestone: { projectId: ms?.projectId } };
        }
        return { ...found };
      },
      create: async ({ data }: { data: Omit<TaskRow, 'id'> & { assignedToId?: number | null } }) => {
        const row: TaskRow = {
          id: nextId++,
          milestoneId: data.milestoneId,
          assignedToId: data.assignedToId ?? null,
          title: data.title,
          description: data.description,
          deadline: data.deadline,
          status: data.status,
        };
        tasks.push(row);
        return { ...row };
      },
      update: async ({ where, data }: { where: { id: number }; data: Partial<TaskRow> }) => {
        const found = tasks.find((t) => t.id === where.id);
        if (!found) throw new Error('Not found');
        for (const [k, v] of Object.entries(data)) {
          if (v !== undefined) (found as Record<string, unknown>)[k] = v;
        }
        return { ...found };
      },
      delete: async ({ where }: { where: { id: number } }) => {
        const idx = tasks.findIndex((t) => t.id === where.id);
        if (idx >= 0) tasks.splice(idx, 1);
      },
    },
    attachment: {
      findMany: async ({ where }: { where: { projectId: number } }) =>
        attachments
          .filter((a) => a.projectId === where.projectId)
          .map((a) => ({
            ...a,
            uploadedBy: users
              .filter((u) => u.id === a.uploadedById)
              .map((u) => ({ id: u.id, name: u.name, email: u.email }))[0],
          })),
      findUnique: async ({ where }: { where: { id: number } }) =>
        attachments.find((a) => a.id === where.id) ?? null,
      create: async ({ data }: { data: Omit<AttachmentRow, 'id' | 'uploadedAt'> }) => {
        const row: AttachmentRow = {
          id: nextId++,
          ...data,
          uploadedAt: new Date(),
        };
        attachments.push(row);
        prisma.trackUpload(row.filePath);
        const uploader = users.find((u) => u.id === row.uploadedById);
        return {
          ...row,
          uploadedBy: uploader
            ? { id: uploader.id, name: uploader.name, email: uploader.email }
            : undefined,
        };
      },
      delete: async ({ where }: { where: { id: number } }) => {
        const idx = attachments.findIndex((a) => a.id === where.id);
        if (idx >= 0) attachments.splice(idx, 1);
      },
    },
  };

  return prisma;
}

describe('ProjectHive API (e2e)', () => {
  let app: INestApplication;
  const mockPrisma = createMockPrisma();

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret-for-e2e';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  beforeEach(() => {
    mockPrisma.reset();
  });

  afterAll(async () => {
    mockPrisma.reset();
    if (app) {
      await app.close();
    }
  });

  async function registerAndGetCookie(name: string, email: string, password = 'Password123!') {
    const res = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ name, email, password })
      .expect(201);
    const cookies = res.headers['set-cookie'];
    const cookieHeader = Array.isArray(cookies) ? cookies[0] : cookies;
    return { user: res.body.user ?? res.body, cookie: cookieHeader };
  }

  it('serves Swagger OpenAPI JSON at /api/docs-json', async () => {
    const res = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    expect(res.body.info.title).toBe('ProjectHive API');
    expect(res.body.paths).toHaveProperty('/auth/login');
  });

  it('handles register, login, me, logout, and rejects unauthenticated requests', async () => {
    await request(app.getHttpServer()).get('/projects').expect(401);

    const { cookie } = await registerAndGetCookie('Alice', 'alice@example.com');

    const meRes = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie)
      .expect(200);
    const meUser = meRes.body.user ?? meRes.body;
    expect(meUser.email).toBe('alice@example.com');
    expect(meUser).not.toHaveProperty('password');

    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', cookie)
      .expect(204);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'alice@example.com', password: 'Password123!' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'alice@example.com', password: 'WrongPassword!' })
      .expect(401);
  });

  it('runs full project, invitation, milestone, task, and RBAC flow', async () => {
    const leader = await registerAndGetCookie('Leader', 'leader@example.com');
    const member = await registerAndGetCookie('Member', 'member@example.com');
    const outsider = await registerAndGetCookie('Outsider', 'outsider@example.com');

    // Validation error (400)
    await request(app.getHttpServer())
      .post('/projects')
      .set('Cookie', leader.cookie)
      .send({ name: '' })
      .expect(400);

    // Create project (201)
    const projectRes = await request(app.getHttpServer())
      .post('/projects')
      .set('Cookie', leader.cookie)
      .send({
        name: 'Capstone App',
        description: 'Build ProjectHive',
        scope: 'MVP',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
      })
      .expect(201);
    const projectId = projectRes.body.id;

    // 404 for unknown project
    await request(app.getHttpServer())
      .get('/projects/99999')
      .set('Cookie', leader.cookie)
      .expect(404);

    // Invite member (201), duplicate invite (409)
    const inviteRes = await request(app.getHttpServer())
      .post('/project-members')
      .set('Cookie', leader.cookie)
      .send({ projectId, userId: member.user.id })
      .expect(201);

    await request(app.getHttpServer())
      .post('/project-members')
      .set('Cookie', leader.cookie)
      .send({ projectId, userId: member.user.id })
      .expect(409);

    // Member accepts invitation
    await request(app.getHttpServer())
      .patch(`/project-members/${inviteRes.body.id}`)
      .set('Cookie', member.cookie)
      .send({ status: 'accepted' })
      .expect(200);

    // Non-leader member cannot update project (403)
    await request(app.getHttpServer())
      .patch(`/projects/${projectId}`)
      .set('Cookie', member.cookie)
      .send({ name: 'Hijacked' })
      .expect(403);

    // Outsider cannot view project (403)
    await request(app.getHttpServer())
      .get(`/projects/${projectId}`)
      .set('Cookie', outsider.cookie)
      .expect(403);

    // Leader creates milestone & assigns task
    const milestoneRes = await request(app.getHttpServer())
      .post('/milestones')
      .set('Cookie', leader.cookie)
      .send({
        projectId,
        name: 'Milestone 4',
        startDate: '2026-12-10',
        endDate: '2026-12-25',
      })
      .expect(201);

    const taskRes = await request(app.getHttpServer())
      .post('/tasks')
      .set('Cookie', leader.cookie)
      .send({
        milestoneId: milestoneRes.body.id,
        assignedToId: member.user.id,
        title: 'Write tests',
        deadline: '2026-12-23',
      })
      .expect(201);

    // Assigned member can update status (200)
    await request(app.getHttpServer())
      .patch(`/tasks/${taskRes.body.id}`)
      .set('Cookie', member.cookie)
      .send({ status: 'in_progress' })
      .expect(200);

    // Assigned member cannot edit title (403)
    await request(app.getHttpServer())
      .patch(`/tasks/${taskRes.body.id}`)
      .set('Cookie', member.cookie)
      .send({ title: 'Renamed by member' })
      .expect(403);
  });

  it('handles attachment upload, validation, listing, access control, and deletion', async () => {
    const leader = await registerAndGetCookie('Leader', 'leader@example.com');
    const outsider = await registerAndGetCookie('Outsider', 'outsider@example.com');

    const projectRes = await request(app.getHttpServer())
      .post('/projects')
      .set('Cookie', leader.cookie)
      .send({
        name: 'Files Project',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
      })
      .expect(201);
    const projectId = projectRes.body.id;

    // Reject disallowed file type (.exe)
    await request(app.getHttpServer())
      .post(`/projects/${projectId}/attachments`)
      .set('Cookie', leader.cookie)
      .attach('file', Buffer.from('binary'), {
        filename: 'script.exe',
        contentType: 'application/x-msdownload',
      })
      .expect(400);

    // Upload valid text file
    const uploadRes = await request(app.getHttpServer())
      .post(`/projects/${projectId}/attachments`)
      .set('Cookie', leader.cookie)
      .attach('file', Buffer.from('hello projecthive'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      })
      .expect(201);
    expect(uploadRes.body.fileName).toBe('notes.txt');

    // Outsider cannot list attachments (403)
    await request(app.getHttpServer())
      .get(`/projects/${projectId}/attachments`)
      .set('Cookie', outsider.cookie)
      .expect(403);

    // Leader can list & delete attachment
    const listRes = await request(app.getHttpServer())
      .get(`/projects/${projectId}/attachments`)
      .set('Cookie', leader.cookie)
      .expect(200);
    expect(listRes.body).toHaveLength(1);

    await request(app.getHttpServer())
      .delete(`/attachments/${uploadRes.body.id}`)
      .set('Cookie', leader.cookie)
      .expect(204);
  });
});
