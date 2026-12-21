<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { projectService } from '../services/projectService'
import { useAuthStore } from '../stores/authStore'
import { formatDate, isPastDate } from '../utils/date'
import { useModalLock } from '../utils/modalLock'
import { formatTaskStatus, type Task, type TaskStatus } from '../types/task'
import type { Milestone } from '../types/milestone'
import type { Project } from '../types/project'
import type { User } from '../types/user'
import type { ProjectMember } from '../types/projectMember'

const props = defineProps<{
  id: string
}>()

const router = useRouter()
const authStore = useAuthStore()

const task = ref<Task | null>(null)
const milestones = ref<Milestone[]>([])
const projects = ref<Project[]>([])
const users = ref<User[]>([])
const memberships = ref<ProjectMember[]>([])
const isLoading = ref(true)
const errorMessage = ref<string | null>(null)
const isSaving = ref(false)
const saveNotice = ref<string | null>(null)

const showDeleteModal = ref(false)
const isDeletingTask = ref(false)
const deleteError = ref<string | null>(null)

useModalLock(showDeleteModal, () => {
  if (!isDeletingTask.value) {
    showDeleteModal.value = false
  }
})

const connectedMilestone = computed(() => {
  if (!task.value) return null
  return milestones.value.find((m) => m.id === task.value?.milestoneId) ?? null
})

const connectedProject = computed(() => {
  if (!connectedMilestone.value) return null
  return (
    projects.value.find((p) => p.id === connectedMilestone.value?.projectId) ?? null
  )
})

const assigneeName = computed(() => {
  if (!task.value?.assignedToId) return 'Unassigned'
  const found = users.value.find((u) => u.id === task.value?.assignedToId)
  return found ? found.name : `Member #${task.value.assignedToId}`
})

const isProjectLeader = computed(() => {
  const user = authStore.user
  if (!user || !connectedProject.value) return false
  if (user.isAdmin) return true
  const member = memberships.value.find(
    (m) => m.projectId === connectedProject.value?.id && m.userId === user.id && m.status === 'accepted'
  )
  return member?.role === 'leader' || connectedProject.value.createdById === user.id
})

const canUpdateStatus = computed(() => {
  if (isProjectLeader.value) return true
  return task.value?.assignedToId === authStore.user?.id
})

const acceptedProjectMembers = computed(() => {
  if (!connectedProject.value) return []
  const memberIds = new Set(
    memberships.value
      .filter((m) => m.projectId === connectedProject.value?.id && m.status === 'accepted')
      .map((m) => m.userId)
  )
  return users.value.filter((u) => memberIds.has(u.id))
})

const deadlineInputValue = computed(() => {
  if (!task.value?.deadline) return ''
  return task.value.deadline.slice(0, 10)
})

function isOverdue(deadline: string): boolean {
  if (!deadline || task.value?.status === 'complete') return false
  return isPastDate(deadline)
}

function statusClass(status: string): string {
  if (status === 'complete') return 'status-complete'
  if (status === 'in_progress') return 'status-in-progress'
  return 'status-pending'
}

async function loadTaskDetail() {
  isLoading.value = true
  errorMessage.value = null
  try {
    const [fetchedTask, fetchedMilestones, fetchedProjects, fetchedUsers, fetchedMembers] =
      await Promise.all([
        projectService.getTaskById(props.id),
        projectService.getMilestones(),
        projectService.getAll(),
        projectService.getUsers(),
        projectService.getProjectMembers()
      ])
    task.value = fetchedTask
    milestones.value = fetchedMilestones
    projects.value = fetchedProjects
    users.value = fetchedUsers
    memberships.value = fetchedMembers
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Task could not be found'
  } finally {
    isLoading.value = false
  }
}

async function handleStatusChange(event: Event) {
  if (!task.value) return
  const select = event.target as HTMLSelectElement
  const nextStatus = select.value as TaskStatus
  isSaving.value = true
  saveNotice.value = null
  try {
    task.value = await projectService.updateTask(task.value.id, { status: nextStatus })
    saveNotice.value = 'Status saved!'
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Failed to update status'
  } finally {
    isSaving.value = false
  }
}

async function handleDeadlineChange(event: Event) {
  if (!task.value) return
  const input = event.target as HTMLInputElement
  const nextDeadline = input.value
  if (!nextDeadline) return
  isSaving.value = true
  saveNotice.value = null
  try {
    task.value = await projectService.updateTask(task.value.id, { deadline: nextDeadline })
    saveNotice.value = 'Deadline updated!'
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Failed to update deadline'
  } finally {
    isSaving.value = false
  }
}

async function handleAssigneeChange(event: Event) {
  if (!task.value) return
  const select = event.target as HTMLSelectElement
  const nextAssigneeId = Number(select.value)
  if (!nextAssigneeId) return
  isSaving.value = true
  saveNotice.value = null
  try {
    task.value = await projectService.updateTask(task.value.id, { assignedToId: nextAssigneeId })
    saveNotice.value = 'Assignee updated!'
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Failed to reassign task'
  } finally {
    isSaving.value = false
  }
}

async function confirmDeleteTask() {
  if (!task.value) return
  isDeletingTask.value = true
  deleteError.value = null
  try {
    const targetProjectId = connectedProject.value?.id
    await projectService.deleteTask(task.value.id)
    showDeleteModal.value = false
    if (targetProjectId) {
      router.push(`/projects/${targetProjectId}`)
    } else {
      router.push('/my-tasks')
    }
  } catch (err) {
    deleteError.value = err instanceof Error ? err.message : 'Failed to delete task'
  } finally {
    isDeletingTask.value = false
  }
}

onMounted(() => {
  loadTaskDetail()
})

watch(
  () => props.id,
  () => {
    showDeleteModal.value = false
    loadTaskDetail()
  }
)
</script>

<template>
  <div class="task-detail-layout">
    <RouterLink to="/my-tasks" class="back-link">
      ← Back to My Tasks
    </RouterLink>

    <div v-if="isLoading" class="state-loading">
      <p>Loading task details... please wait</p>
    </div>

    <div v-else-if="errorMessage || !task" class="state-error detail-error-container">
      <h3>Oops! Task Not Found</h3>
      <p>{{ errorMessage || 'The requested task does not exist.' }}</p>
      <RouterLink to="/my-tasks" class="btn-secondary">
        Return to My Tasks
      </RouterLink>
    </div>

    <section v-else class="project-summary-card task-detail-card">
      <div class="task-detail-header">
        <div>
          <h1 class="project-detail-title">{{ task.title }}</h1>
          <div class="task-detail-meta-row">
            <span
              class="task-deadline-meta"
              :class="{ overdue: isOverdue(task.deadline) }"
            >
              {{ isOverdue(task.deadline) ? 'Overdue ·' : 'Deadline ·' }} {{ formatDate(task.deadline) }}
            </span>

            <span class="meta-divider">|</span>

            <RouterLink
              v-if="connectedProject"
              :to="`/projects/${connectedProject.id}`"
              class="connected-project-link"
            >
              🐝 {{ connectedProject.name }}
            </RouterLink>
            <span v-else class="task-milestone-label">Unlinked Project</span>

            <span v-if="connectedMilestone" class="task-milestone-label">
              {{ connectedMilestone.name }}
            </span>

            <span class="task-milestone-label">
              👤 {{ assigneeName }}
            </span>
          </div>
        </div>

        <div class="task-detail-header-right">
          <span class="status-pill" :class="statusClass(task.status)">
            {{ formatTaskStatus(task.status) }}
          </span>
          <button
            v-if="isProjectLeader"
            type="button"
            class="btn-danger-outline btn-sm"
            @click="showDeleteModal = true"
          >
            Delete Task
          </button>
        </div>
      </div>

      <div class="project-scope-box">
        <div class="scope-header">
          <span class="scope-badge">📝 Description</span>
          <span class="scope-leaf">🍃</span>
        </div>
        <p class="scope-text">
          {{ task.description || 'No description provided for this task.' }}
        </p>
      </div>

      <div class="task-controls-grid">
        <div class="form-group task-status-control">
          <label for="task-status-select">Status</label>
          <select
            id="task-status-select"
            :value="task.status"
            :disabled="isSaving || !canUpdateStatus"
            @change="handleStatusChange"
          >
            <option value="pending">Not Started (Default)</option>
            <option value="in_progress">In Progress</option>
            <option value="complete">Done</option>
          </select>
        </div>

        <div v-if="isProjectLeader" class="form-group task-deadline-control">
          <label for="task-deadline-input">Deadline</label>
          <input
            id="task-deadline-input"
            type="date"
            :value="deadlineInputValue"
            :disabled="isSaving"
            @change="handleDeadlineChange"
          />
        </div>

        <div v-if="isProjectLeader" class="form-group task-assignee-control">
          <label for="task-assignee-select">Assigned Member</label>
          <select
            id="task-assignee-select"
            :value="task.assignedToId ?? ''"
            :disabled="isSaving || task.status === 'complete'"
            @change="handleAssigneeChange"
          >
            <option value="" disabled>Select a member</option>
            <option
              v-for="member in acceptedProjectMembers"
              :key="member.id"
              :value="member.id"
            >
              {{ member.name }} ({{ member.email }})
            </option>
          </select>
          <p v-if="task.status === 'complete'" class="sub-hint">
            Completed tasks cannot be reassigned.
          </p>
        </div>

        <div class="form-group task-upload-control">
          <label>Media Attachment <span class="optional-tag">(M4 stretch feature)</span></label>
          <p class="sub-hint">File attachments will be enabled in Milestone 4.</p>
        </div>
      </div>

      <p v-if="saveNotice" class="save-feedback">{{ saveNotice }}</p>
    </section>

    <!-- Delete Task Confirmation Pop-up Modal -->
    <Teleport to="body">
      <div
        v-if="showDeleteModal && task"
        class="modal-overlay confirm-modal-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-task-modal-title"
        @click.self="!isDeletingTask && (showDeleteModal = false)"
        @wheel.self.prevent
        @touchmove.self.prevent
      >
        <div class="modal-card confirm-modal-card">
          <div class="modal-header">
            <div class="modal-title-group">
              <h3 id="delete-task-modal-title">Delete Task?</h3>
            </div>
            <button
              type="button"
              class="modal-close-btn"
              aria-label="Close confirmation pop-up"
              :disabled="isDeletingTask"
              @click="showDeleteModal = false"
            >
              ✕
            </button>
          </div>

          <div class="modal-body">
            <p class="confirm-modal-message">
              Are you sure you want to delete task "{{ task.title }}"?
            </p>
            <p v-if="deleteError" class="error-msg">{{ deleteError }}</p>
          </div>

          <div class="modal-footer">
            <button
              type="button"
              class="btn-secondary-outline btn-sm"
              :disabled="isDeletingTask"
              @click="showDeleteModal = false"
            >
              Cancel
            </button>
            <button
              type="button"
              class="btn-reject btn-sm"
              :disabled="isDeletingTask"
              @click="confirmDeleteTask"
            >
              {{ isDeletingTask ? 'Deleting...' : 'Delete Task' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
