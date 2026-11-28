<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { projectService } from '../services/projectService'
import { isPastDate } from '../utils/date'
import { useModalLock } from '../utils/modalLock'
import type { Task } from '../types/task'
import type { Milestone } from '../types/milestone'
import type { Project } from '../types/project'
import type { User } from '../types/user'

const props = defineProps<{
  id: string
}>()

const router = useRouter()

const task = ref<Task | null>(null)
const milestones = ref<Milestone[]>([])
const projects = ref<Project[]>([])
const users = ref<User[]>([])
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
  return (
    milestones.value.find(
      (m) =>
        String(m.id) === String(task.value?.milestone_id) ||
        String(m.milestone_id) === String(task.value?.milestone_id)
    ) ?? null
  )
})

const connectedProject = computed(() => {
  if (!connectedMilestone.value) return null
  return (
    projects.value.find(
      (p) => String(p.id) === String(connectedMilestone.value?.project_id)
    ) ?? null
  )
})

const assigneeName = computed(() => {
  if (!task.value?.assigned_to) return 'Unassigned'
  const found = users.value.find(
    (u) =>
      String(u.id) === String(task.value?.assigned_to) ||
      String(u.user_id) === String(task.value?.assigned_to)
  )
  return found ? found.name : `Member #${task.value.assigned_to}`
})

function isOverdue(deadline: string): boolean {
  if (!deadline || task.value?.status === 'complete') return false
  return isPastDate(deadline)
}

function statusClass(status: string): string {
  const s = status.toLowerCase().trim()
  if (s === 'complete') return 'status-complete'
  if (s === 'in progress') return 'status-in-progress'
  return 'status-pending'
}

async function loadTaskDetail() {
  isLoading.value = true
  errorMessage.value = null
  try {
    const [fetchedTask, fetchedMilestones, fetchedProjects, fetchedUsers] = await Promise.all([
      projectService.getTaskById(props.id),
      projectService.getMilestones(),
      projectService.getAll(),
      projectService.getUsers()
    ])
    task.value = fetchedTask
    milestones.value = fetchedMilestones
    projects.value = fetchedProjects
    users.value = fetchedUsers
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Task could not be found'
  } finally {
    isLoading.value = false
  }
}

async function handleStatusChange(event: Event) {
  if (!task.value) return
  const select = event.target as HTMLSelectElement
  const nextStatus = select.value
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

async function handleMediaUpload(event: Event) {
  if (!task.value) return
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  isSaving.value = true
  saveNotice.value = null
  try {
    task.value = await projectService.updateTask(task.value.id, {
      attachment_name: file.name
    })
    saveNotice.value = `Attached "${file.name}"`
    input.value = ''
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Failed to attach media'
  } finally {
    isSaving.value = false
  }
}

async function handleRemoveAttachment() {
  if (!task.value || !task.value.attachment_name) return
  isSaving.value = true
  saveNotice.value = null
  try {
    const removedName = task.value.attachment_name
    task.value = await projectService.updateTask(task.value.id, {
      attachment_name: ''
    })
    saveNotice.value = `Removed attachment "${removedName}"`
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Failed to remove attachment'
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
              {{ isOverdue(task.deadline) ? 'Overdue ·' : 'Deadline ·' }} {{ task.deadline }}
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
            {{ task.status }}
          </span>
          <button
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
            :value="task.status.toLowerCase().trim()"
            :disabled="isSaving"
            @change="handleStatusChange"
          >
            <option value="pending">Not Started (Default)</option>
            <option value="in progress">In Progress</option>
            <option value="complete">Done</option>
          </select>
        </div>

        <div class="form-group task-upload-control">
          <label>Media Attachment <span class="optional-tag">(optional)</span></label>
          <div class="upload-row">
            <label class="btn-secondary-outline upload-btn-label">
              📎 Upload Media
              <input
                type="file"
                class="hidden-file-input"
                accept="image/*,.pdf,.doc,.docx,.ppt,.pptx,.zip"
                @change="handleMediaUpload"
              />
            </label>
            <span v-if="task.attachment_name" class="attached-file-pill">
              <span>📄 {{ task.attachment_name }}</span>
              <button
                type="button"
                class="attachment-remove-btn"
                title="Remove attachment"
                aria-label="Remove attachment"
                :disabled="isSaving"
                @click="handleRemoveAttachment"
              >
                ✕
              </button>
            </span>
          </div>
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
