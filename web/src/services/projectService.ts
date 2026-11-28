import type { Project } from '../types/project'
import type { Milestone } from '../types/milestone'
import type { Task } from '../types/task'
import type { User } from '../types/user'
import type { ProjectMember } from '../types/projectMember'

const BASE_URL = 'http://localhost:3000'

export type CreateProjectInput = Omit<Project, 'id'>
export type CreateMilestoneInput = Omit<Milestone, 'id'>
export type CreateTaskInput = Omit<Task, 'id'>
export type CreateProjectMemberInput = Omit<ProjectMember, 'id'>

export const projectService = {
  async getAll(): Promise<Project[]> {
    const response = await fetch(`${BASE_URL}/projects`)
    if (!response.ok) {
      throw new Error(`Failed to fetch projects (Status: ${response.status})`)
    }
    return response.json()
  },

  async getById(id: string | number): Promise<Project> {
    const response = await fetch(`${BASE_URL}/projects/${id}`)
    if (!response.ok) {
      throw new Error(`Project with ID ${id} not found`)
    }
    return response.json()
  },

  async create(project: CreateProjectInput): Promise<Project> {
    const response = await fetch(`${BASE_URL}/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(project)
    })

    if (!response.ok) {
      throw new Error(`Failed to create project (Status: ${response.status})`)
    }
    return response.json()
  },

  async getMilestones(projectId?: string | number): Promise<Milestone[]> {
    const response = await fetch(`${BASE_URL}/milestones`)
    if (!response.ok) {
      throw new Error(`Failed to fetch milestones (Status: ${response.status})`)
    }
    const all: Milestone[] = await response.json()
    if (!projectId) return all
    return all.filter((m) => String(m.project_id) === String(projectId))
  },

  async createMilestone(milestone: CreateMilestoneInput): Promise<Milestone> {
    const response = await fetch(`${BASE_URL}/milestones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(milestone)
    })
    if (!response.ok) {
      throw new Error(`Failed to create milestone (Status: ${response.status})`)
    }
    return response.json()
  },

  async getTasks(): Promise<Task[]> {
    const response = await fetch(`${BASE_URL}/tasks`)
    if (!response.ok) {
      throw new Error(`Failed to fetch tasks (Status: ${response.status})`)
    }
    return response.json()
  },

  async getTaskById(id: string | number): Promise<Task> {
    const response = await fetch(`${BASE_URL}/tasks/${id}`)
    if (!response.ok) {
      throw new Error(`Task with ID ${id} not found`)
    }
    return response.json()
  },

  async createTask(task: CreateTaskInput): Promise<Task> {
    const response = await fetch(`${BASE_URL}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(task)
    })
    if (!response.ok) {
      throw new Error(`Failed to create task (Status: ${response.status})`)
    }
    return response.json()
  },

  async updateTask(taskId: number | string, data: Partial<Task>): Promise<Task> {
    const response = await fetch(`${BASE_URL}/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    if (!response.ok) {
      throw new Error(`Failed to update task (Status: ${response.status})`)
    }
    return response.json()
  },

  async updateTaskStatus(taskId: number | string, newStatus: string): Promise<Task> {
    return this.updateTask(taskId, { status: newStatus })
  },

  async getUsers(): Promise<User[]> {
    const response = await fetch(`${BASE_URL}/users`)
    if (!response.ok) {
      throw new Error(`Failed to fetch users (Status: ${response.status})`)
    }
    return response.json()
  },

  async getUserById(id: string | number): Promise<User> {
    const response = await fetch(`${BASE_URL}/users/${id}`)
    if (!response.ok) {
      throw new Error(`User with ID ${id} not found`)
    }
    return response.json()
  },

  async getProjectMembers(projectId?: string | number): Promise<ProjectMember[]> {
    const response = await fetch(`${BASE_URL}/project_members`)
    if (!response.ok) {
      throw new Error(`Failed to fetch project members (Status: ${response.status})`)
    }
    const all: ProjectMember[] = await response.json()
    if (!projectId) return all
    return all.filter((m) => String(m.project_id) === String(projectId))
  },

  async getProjectMemberById(id: string | number): Promise<ProjectMember> {
    const response = await fetch(`${BASE_URL}/project_members/${id}`)
    if (!response.ok) {
      throw new Error(`Invitation with ID ${id} not found`)
    }
    return response.json()
  },

  async createProjectMember(member: CreateProjectMemberInput): Promise<ProjectMember> {
    const response = await fetch(`${BASE_URL}/project_members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(member)
    })
    if (!response.ok) {
      throw new Error(`Failed to send invitation (Status: ${response.status})`)
    }
    return response.json()
  },

  async updateProjectMember(
    id: string | number,
    data: Partial<ProjectMember>
  ): Promise<ProjectMember> {
    const response = await fetch(`${BASE_URL}/project_members/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    if (!response.ok) {
      throw new Error(`Failed to update membership (Status: ${response.status})`)
    }
    return response.json()
  },

  async deleteProjectMember(id: string | number): Promise<void> {
    const response = await fetch(`${BASE_URL}/project_members/${id}`, {
      method: 'DELETE'
    })
    if (!response.ok) {
      throw new Error(`Failed to remove project member (Status: ${response.status})`)
    }
  },

  async deleteTask(id: string | number): Promise<void> {
    const response = await fetch(`${BASE_URL}/tasks/${id}`, {
      method: 'DELETE'
    })
    if (!response.ok) {
      throw new Error(`Failed to delete task (Status: ${response.status})`)
    }
  },

  async deleteMilestone(milestoneId: string | number): Promise<void> {
    const [allMilestones, allTasks] = await Promise.all([
      this.getMilestones(),
      this.getTasks()
    ])
    const target = allMilestones.find((m) => String(m.id) === String(milestoneId))
    const matchIds = new Set<string>([String(milestoneId)])
    if (target?.milestone_id !== undefined) {
      matchIds.add(String(target.milestone_id))
    }

    const childTasks = allTasks.filter((t) => matchIds.has(String(t.milestone_id)))
    await Promise.all(childTasks.map((t) => this.deleteTask(t.id)))

    const response = await fetch(`${BASE_URL}/milestones/${milestoneId}`, {
      method: 'DELETE'
    })
    if (!response.ok) {
      throw new Error(`Failed to delete milestone (Status: ${response.status})`)
    }
  },

  async deleteProject(projectId: string | number): Promise<void> {
    const [projectMilestones, allTasks, members] = await Promise.all([
      this.getMilestones(projectId),
      this.getTasks(),
      this.getProjectMembers(projectId)
    ])

    const milestoneMatchIds = new Set<string>()
    for (const m of projectMilestones) {
      milestoneMatchIds.add(String(m.id))
      if (m.milestone_id !== undefined) {
        milestoneMatchIds.add(String(m.milestone_id))
      }
    }

    const projectTasks = allTasks.filter((t) => milestoneMatchIds.has(String(t.milestone_id)))
    await Promise.all(projectTasks.map((t) => this.deleteTask(t.id)))
    await Promise.all(
      projectMilestones.map(async (m) => {
        const res = await fetch(`${BASE_URL}/milestones/${m.id}`, { method: 'DELETE' })
        if (!res.ok) {
          throw new Error(`Failed to delete milestone ${m.id}`)
        }
      })
    )
    await Promise.all(members.map((mem) => this.deleteProjectMember(mem.id)))

    const response = await fetch(`${BASE_URL}/projects/${projectId}`, {
      method: 'DELETE'
    })
    if (!response.ok) {
      throw new Error(`Failed to delete project (Status: ${response.status})`)
    }
  }
}
