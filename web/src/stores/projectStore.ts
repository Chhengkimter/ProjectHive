import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Project } from '../types/project'
import type { ProjectMember } from '../types/projectMember'
import { projectService, type CreateProjectInput } from '../services/projectService'

export const useProjectStore = defineStore('projects', () => {
  const projects = ref<Project[]>([])
  const memberships = ref<ProjectMember[]>([])
  const currentProject = ref<Project | null>(null)
  const isLoading = ref<boolean>(false)
  const error = ref<string | null>(null)

  async function fetchProjects() {
    isLoading.value = true
    error.value = null
    try {
      const [fetchedProjects, fetchedMembers] = await Promise.all([
        projectService.getAll(),
        projectService.getProjectMembers()
      ])
      projects.value = fetchedProjects
      memberships.value = fetchedMembers
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'An unexpected error occurred'
    } finally {
      isLoading.value = false
    }
  }

  async function fetchProjectById(id: string): Promise<Project> {
    isLoading.value = true
    error.value = null
    try {
      const project = await projectService.getById(id)
      currentProject.value = project
      return project
    } catch (err) {
      error.value = err instanceof Error ? err.message : `Failed to load project with ID ${id}`
      currentProject.value = null
      throw err
    } finally {
      isLoading.value = false
    }
  }

  async function createProject(newProjectData: CreateProjectInput): Promise<Project> {
    isLoading.value = true
    error.value = null
    try {
      const created = await projectService.create(newProjectData)
      const leaderMember = await projectService.createProjectMember({
        project_id: created.id,
        user_id: newProjectData.created_by,
        role: 'leader',
        status: 'accepted',
        joined_at: new Date().toISOString()
      })
      projects.value.push(created)
      memberships.value.push(leaderMember)
      return created
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to create project'
      throw err
    } finally {
      isLoading.value = false
    }
  }

  async function deleteProject(id: string | number): Promise<void> {
    error.value = null
    try {
      await projectService.deleteProject(id)
      projects.value = projects.value.filter((p) => String(p.id) !== String(id))
      memberships.value = memberships.value.filter(
        (m) => String(m.project_id) !== String(id)
      )
      if (currentProject.value && String(currentProject.value.id) === String(id)) {
        currentProject.value = null
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to delete project'
      throw err
    }
  }

  return {
    projects,
    memberships,
    currentProject,
    isLoading,
    error,
    fetchProjects,
    fetchProjectById,
    createProject,
    deleteProject
  }
})
