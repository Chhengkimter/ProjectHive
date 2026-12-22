import { apiRequest } from './apiClient'
import type { Project } from '../types/project'
import type { Milestone } from '../types/milestone'
import type { Task, TaskStatus } from '../types/task'
import type { User } from '../types/user'
import type { InvitationStatus, MemberRole, ProjectMember } from '../types/projectMember'
import type { Attachment } from '../types/attachment'

export interface CreateProjectInput {
  name: string
  description?: string
  scope?: string
  startDate: string
  endDate: string
}

export interface CreateMilestoneInput {
  projectId: number
  name: string
  description?: string
  startDate: string
  endDate: string
}

export interface CreateTaskInput {
  milestoneId: number
  assignedToId?: number
  title: string
  description?: string
  deadline: string
  status?: TaskStatus
}

export interface UpdateTaskInput {
  assignedToId?: number
  title?: string
  description?: string
  deadline?: string
  status?: TaskStatus
}

export interface CreateProjectMemberInput {
  projectId: number
  userId: number
  role?: MemberRole
}

export interface UpdateProjectMemberInput {
  status?: InvitationStatus
  role?: MemberRole
}

export const projectService = {
  getAll(): Promise<Project[]> {
    return apiRequest<Project[]>('/projects')
  },

  getById(id: string | number): Promise<Project> {
    return apiRequest<Project>(`/projects/${id}`)
  },

  create(project: CreateProjectInput): Promise<Project> {
    return apiRequest<Project>('/projects', {
      method: 'POST',
      body: JSON.stringify(project)
    })
  },

  updateProject(id: string | number, data: Partial<CreateProjectInput>): Promise<Project> {
    return apiRequest<Project>(`/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    })
  },

  deleteProject(projectId: string | number): Promise<void> {
    return apiRequest<void>(`/projects/${projectId}`, {
      method: 'DELETE'
    })
  },

  getMilestones(projectId?: string | number): Promise<Milestone[]> {
    const query = projectId !== undefined ? `?projectId=${encodeURIComponent(String(projectId))}` : ''
    return apiRequest<Milestone[]>(`/milestones${query}`)
  },

  createMilestone(milestone: CreateMilestoneInput): Promise<Milestone> {
    return apiRequest<Milestone>('/milestones', {
      method: 'POST',
      body: JSON.stringify(milestone)
    })
  },

  deleteMilestone(milestoneId: string | number): Promise<void> {
    return apiRequest<void>(`/milestones/${milestoneId}`, {
      method: 'DELETE'
    })
  },

  getTasks(filters?: {
    milestoneId?: number | string
    assignedToId?: number | string
    status?: TaskStatus
  }): Promise<Task[]> {
    const params = new URLSearchParams()
    if (filters?.milestoneId !== undefined) {
      params.set('milestoneId', String(filters.milestoneId))
    }
    if (filters?.assignedToId !== undefined) {
      params.set('assignedToId', String(filters.assignedToId))
    }
    if (filters?.status !== undefined) {
      params.set('status', filters.status)
    }
    const qs = params.toString()
    return apiRequest<Task[]>(`/tasks${qs ? `?${qs}` : ''}`)
  },

  getTaskById(id: string | number): Promise<Task> {
    return apiRequest<Task>(`/tasks/${id}`)
  },

  createTask(task: CreateTaskInput): Promise<Task> {
    return apiRequest<Task>('/tasks', {
      method: 'POST',
      body: JSON.stringify(task)
    })
  },

  updateTask(taskId: number | string, data: UpdateTaskInput): Promise<Task> {
    return apiRequest<Task>(`/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    })
  },

  updateTaskStatus(taskId: number | string, newStatus: TaskStatus): Promise<Task> {
    return this.updateTask(taskId, { status: newStatus })
  },

  deleteTask(id: string | number): Promise<void> {
    return apiRequest<void>(`/tasks/${id}`, {
      method: 'DELETE'
    })
  },

  getUsers(): Promise<User[]> {
    return apiRequest<User[]>('/users')
  },

  getUserById(id: string | number): Promise<User> {
    return apiRequest<User>(`/users/${id}`)
  },

  getProjectMembers(projectId?: string | number): Promise<ProjectMember[]> {
    const query = projectId !== undefined ? `?projectId=${encodeURIComponent(String(projectId))}` : ''
    return apiRequest<ProjectMember[]>(`/project-members${query}`)
  },

  getProjectMemberById(id: string | number): Promise<ProjectMember> {
    return apiRequest<ProjectMember>(`/project-members/${id}`)
  },

  createProjectMember(member: CreateProjectMemberInput): Promise<ProjectMember> {
    return apiRequest<ProjectMember>('/project-members', {
      method: 'POST',
      body: JSON.stringify(member)
    })
  },

  updateProjectMember(
    id: string | number,
    data: UpdateProjectMemberInput
  ): Promise<ProjectMember> {
    return apiRequest<ProjectMember>(`/project-members/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    })
  },

  deleteProjectMember(id: string | number): Promise<void> {
    return apiRequest<void>(`/project-members/${id}`, {
      method: 'DELETE'
    })
  },

  getProjectAttachments(projectId: string | number): Promise<Attachment[]> {
    return apiRequest<Attachment[]>(`/projects/${projectId}/attachments`)
  },

  async uploadProjectAttachment(projectId: string | number, file: File): Promise<Attachment> {
    const formData = new FormData()
    formData.append('file', file)
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'
    const res = await fetch(`${baseUrl}/projects/${projectId}/attachments`, {
      method: 'POST',
      credentials: 'include',
      body: formData
    })
    if (!res.ok) {
      let message = `Upload failed (${res.status})`
      try {
        const err = await res.json()
        if (err?.message) {
          message = Array.isArray(err.message) ? err.message.join(', ') : String(err.message)
        }
      } catch {
        // Keep default message
      }
      throw new Error(message)
    }
    return res.json() as Promise<Attachment>
  },

  getAttachmentDownloadUrl(attachmentId: number): string {
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'
    return `${baseUrl}/attachments/${attachmentId}/download`
  },

  deleteAttachment(attachmentId: number): Promise<void> {
    return apiRequest<void>(`/attachments/${attachmentId}`, {
      method: 'DELETE'
    })
  }
}
