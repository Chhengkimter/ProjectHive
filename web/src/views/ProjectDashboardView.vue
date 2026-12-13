<script setup lang="ts">
import { onMounted, ref, computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useProjectStore } from '../stores/projectStore'
import { useAuthStore } from '../stores/authStore'
import { formatDate } from '../utils/date'
import { useModalLock } from '../utils/modalLock'
import type { Project } from '../types/project'
import projectIcon from '../assets/icons/project.png'
import taskIcon from '../assets/icons/task.png'

const projectStore = useProjectStore()
const authStore = useAuthStore()
const currentUserId = computed(() => authStore.user?.id ?? null)
const currentUserName = computed(() => authStore.user?.name ?? 'User')

const projectToDelete = ref<Project | null>(null)
const isDeleting = ref(false)
const deleteError = ref<string | null>(null)
const isDeleteModalOpen = computed(() => projectToDelete.value !== null)

useModalLock(isDeleteModalOpen, () => {
  if (!isDeleting.value) {
    projectToDelete.value = null
  }
})

const myProjects = computed(() => {
  if (currentUserId.value === null) return []
  return projectStore.projects.filter((project) => {
    if (authStore.user?.isAdmin) return true
    if (project.createdById === currentUserId.value) {
      return true
    }
    return projectStore.memberships.some(
      (m) =>
        m.projectId === project.id &&
        m.userId === currentUserId.value &&
        m.status === 'accepted'
    )
  })
})

function getProjectRole(project: Project): string {
  const memberRecord = projectStore.memberships.find(
    (m) =>
      m.projectId === project.id &&
      m.userId === currentUserId.value &&
      m.status === 'accepted'
  )
  if (memberRecord) {
    return memberRecord.role === 'leader' ? 'Leader' : 'Member'
  }
  if (project.createdById === currentUserId.value || authStore.user?.isAdmin) {
    return 'Leader'
  }
  return 'Member'
}

async function handleConfirmDeleteProject() {
  if (!projectToDelete.value) return
  isDeleting.value = true
  deleteError.value = null
  try {
    await projectStore.deleteProject(projectToDelete.value.id)
    projectToDelete.value = null
  } catch (err) {
    deleteError.value = err instanceof Error ? err.message : 'Failed to delete project'
  } finally {
    isDeleting.value = false
  }
}

onMounted(() => {
  projectStore.fetchProjects()
})
</script>

<template>
  <div class="dashboard">
    <div class="header">
      <h1>Projects</h1>
      <RouterLink to="/projects/new" class="btn-create">
        + Create New Project
      </RouterLink>
    </div>

    <div v-if="projectStore.isLoading" class="state-loading">
      <p>Loading projects... please wait</p>
    </div>

    <div v-else-if="projectStore.error" class="state-error">
      <p>Opps! {{ projectStore.error }}</p>
    </div>

    <div v-else-if="myProjects.length === 0" class="state-empty">
      <div class="card">
        <h2>🌲 Welcome to ProjectHive, {{ currentUserName }}!</h2>
        <p>
          A little cozy workspace to manage group projects, divide tasks into milestones,
          and collaborate smoothly with your team.
        </p>

        <div class="button-group">
          <RouterLink to="/projects/new" class="btn-primary">
            <img :src="projectIcon" alt="" class="btn-icon" />
            <span>+ Create New Project</span>
          </RouterLink>
          <RouterLink to="/my-tasks" class="btn-secondary">
            <img :src="taskIcon" alt="" class="btn-icon" />
            <span>View My Tasks</span>
          </RouterLink>
        </div>
      </div>
    </div>

    <div v-else class="project-list">
      <div v-for="project in myProjects" :key="project.id" class="project-card">
        <div class="project-card-header">
          <h3>{{ project.name }}</h3>
          <span
            class="role-badge"
            :class="getProjectRole(project).toLowerCase()"
          >
            {{ getProjectRole(project) }}
          </span>
        </div>

        <p>{{ project.description }}</p>

        <div class="project-card-footer">
          <span class="timeline">{{ formatDate(project.startDate) }} - {{ formatDate(project.endDate) }}</span>
          <div class="card-footer-actions">
            <RouterLink :to="`/projects/${project.id}`" class="view-link">
              View
            </RouterLink>
            <button
              v-if="getProjectRole(project) === 'Leader'"
              type="button"
              class="btn-danger-xs"
              @click="projectToDelete = project"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Delete Project Confirmation Modal -->
    <Teleport to="body">
      <div
        v-if="projectToDelete"
        class="modal-overlay confirm-modal-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dashboard-delete-project-title"
        @click.self="!isDeleting && (projectToDelete = null)"
        @wheel.self.prevent
        @touchmove.self.prevent
      >
        <div class="modal-card confirm-modal-card">
          <div class="modal-header">
            <div class="modal-title-group">
              <h3 id="dashboard-delete-project-title">Delete Project?</h3>
            </div>
            <button
              type="button"
              class="modal-close-btn"
              aria-label="Close confirmation pop-up"
              :disabled="isDeleting"
              @click="projectToDelete = null"
            >
              ✕
            </button>
          </div>

          <div class="modal-body">
            <p class="confirm-modal-message">
              Are you sure you want to delete "{{ projectToDelete.name }}"? All milestones,
              tasks, and team memberships inside this project will also be permanently deleted.
            </p>
            <p v-if="deleteError" class="error-msg">{{ deleteError }}</p>
          </div>

          <div class="modal-footer">
            <button
              type="button"
              class="btn-secondary-outline btn-sm"
              :disabled="isDeleting"
              @click="projectToDelete = null"
            >
              Cancel
            </button>
            <button
              type="button"
              class="btn-reject btn-sm"
              :disabled="isDeleting"
              @click="handleConfirmDeleteProject"
            >
              {{ isDeleting ? 'Deleting...' : 'Delete Project' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
