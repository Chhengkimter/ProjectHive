import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "Task", "Milestone", "ProjectMember", "Project", "User" RESTART IDENTITY CASCADE',
  );

  const defaultPasswordHash = await bcrypt.hash('Password123!', 10);

  const kimter = await prisma.user.create({
    data: {
      name: 'Kimter Chheng',
      email: 'kimter@itc.edu.kh',
      password: defaultPasswordHash,
      isAdmin: false,
    },
  });

  const alice = await prisma.user.create({
    data: {
      name: 'Alice Sok',
      email: 'alice@itc.edu.kh',
      password: defaultPasswordHash,
      isAdmin: false,
    },
  });

  const bob = await prisma.user.create({
    data: {
      name: 'Bob Chan',
      email: 'bob@itc.edu.kh',
      password: defaultPasswordHash,
      isAdmin: false,
    },
  });

  const dara = await prisma.user.create({
    data: {
      name: 'Dara Vann',
      email: 'dara@itc.edu.kh',
      password: defaultPasswordHash,
      isAdmin: false,
    },
  });

  const project1 = await prisma.project.create({
    data: {
      name: 'ProjectHive Web App',
      description: 'Group task and milestone tracker for university students.',
      scope: 'Build MVP with Vue 3 frontend, NestJS REST API, Prisma ORM, and PostgreSQL.',
      startDate: new Date('2026-10-13'),
      endDate: new Date('2026-12-20'),
      createdById: kimter.id,
    },
  });

  const project2 = await prisma.project.create({
    data: {
      name: 'Database Systems Lab',
      description: 'Relational database design and normalization group assignment.',
      scope: 'Deliver ERD, SQL DDL schema, sample seed queries, and indexing report.',
      startDate: new Date('2026-11-01'),
      endDate: new Date('2026-12-05'),
      createdById: alice.id,
    },
  });

  await prisma.projectMember.createMany({
    data: [
      {
        projectId: project1.id,
        userId: kimter.id,
        role: 'leader',
        status: 'accepted',
        joinedAt: new Date('2026-10-13'),
      },
      {
        projectId: project1.id,
        userId: alice.id,
        role: 'member',
        status: 'accepted',
        joinedAt: new Date('2026-10-15'),
      },
      {
        projectId: project1.id,
        userId: bob.id,
        role: 'member',
        status: 'pending',
        joinedAt: null,
      },
      {
        projectId: project2.id,
        userId: alice.id,
        role: 'leader',
        status: 'accepted',
        joinedAt: new Date('2026-11-01'),
      },
      {
        projectId: project2.id,
        userId: kimter.id,
        role: 'member',
        status: 'accepted',
        joinedAt: new Date('2026-11-02'),
      },
      {
        projectId: project2.id,
        userId: dara.id,
        role: 'member',
        status: 'pending',
        joinedAt: null,
      },
    ],
  });

  const milestone1 = await prisma.milestone.create({
    data: {
      projectId: project1.id,
      name: 'M1: Frontend Prototype',
      description: 'Wireframes, Vue Router, Pinia store, and mock API.',
      startDate: new Date('2026-10-20'),
      endDate: new Date('2026-11-10'),
    },
  });

  const milestone2 = await prisma.milestone.create({
    data: {
      projectId: project1.id,
      name: 'M2: Backend API',
      description: 'NestJS modules, Prisma schema, PostgreSQL, and CRUD endpoints.',
      startDate: new Date('2026-11-11'),
      endDate: new Date('2026-12-02'),
    },
  });

  const milestone3 = await prisma.milestone.create({
    data: {
      projectId: project2.id,
      name: 'Schema & Normalization',
      description: 'Design entity relationships and write PostgreSQL DDL scripts.',
      startDate: new Date('2026-11-01'),
      endDate: new Date('2026-11-15'),
    },
  });

  await prisma.task.createMany({
    data: [
      {
        milestoneId: milestone1.id,
        assignedToId: kimter.id,
        title: 'Draw screen wireframes in docs/',
        description: 'Create wireframes for project dashboard, detail, tasks, and invitations.',
        deadline: new Date('2026-11-05'),
        status: 'complete',
      },
      {
        milestoneId: milestone1.id,
        assignedToId: kimter.id,
        title: 'Setup Vue Router and Pinia Store',
        description: 'Configure routes including /projects/:id and connect to json-server.',
        deadline: new Date('2026-11-09'),
        status: 'in_progress',
      },
      {
        milestoneId: milestone1.id,
        assignedToId: alice.id,
        title: 'Build Create Project Form Validation',
        description: 'Validate required fields and ensure endDate is after startDate.',
        deadline: new Date('2026-11-08'),
        status: 'pending',
      },
      {
        milestoneId: milestone2.id,
        assignedToId: kimter.id,
        title: 'Draft API Contract and ERD',
        description: 'Document all REST endpoints in docs/api.md before writing NestJS code.',
        deadline: new Date('2026-11-28'),
        status: 'complete',
      },
      {
        milestoneId: milestone3.id,
        assignedToId: alice.id,
        title: 'Normalize tables to 3NF',
        description: 'Review all entities and remove transitive dependencies.',
        deadline: new Date('2026-11-12'),
        status: 'in_progress',
      },
    ],
  });

  console.log(
    `Seeded ${await prisma.user.count()} users, ${await prisma.project.count()} projects, ${await prisma.projectMember.count()} members, ${await prisma.milestone.count()} milestones, ${await prisma.task.count()} tasks`,
  );
}

await main();
await prisma.$disconnect();
