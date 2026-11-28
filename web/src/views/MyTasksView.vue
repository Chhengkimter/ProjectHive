<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { RouterLink } from 'vue-router'
import { projectService } from '../services/projectService'
import { isPastDate } from '../utils/date'
import { useModalLock } from '../utils/modalLock'
import type { Task } from '../types/task'
import type { Milestone } from '../types/milestone'
import type { Project } from '../types/project'

const currentUserId = 1

const allTasks = ref<Task[]>([])
const milestones = ref<Milestone[]>([])
const projects = ref<Project[]>([])
const isLoading = ref<boolean>(true)
const errorMessage = ref<string | null>(null)

const activeFilter = ref<string>('all')
const activeMilestone = ref<string>('all')
const sortByDeadline = ref<boolean>(true)

const taskToDelete = ref<Task | null>(null)
const isDeleting = ref(false)
const deleteError = ref<string | null>(null)
const isDeleteModalOpen = computed(() => taskToDelete.value !== null)

useModalLock(isDeleteModalOpen, () => {
  if (!isDeleting.value) {
    taskToDelete.value = null
  }
})

const myTasks = computed(() =>
  allTasks.value.filter(
    (t) => String(t.assigned_to) === String(currentUserId)
  )
)

const myMilestones = computed(() => {
  const milestoneIds = new Set(myTasks.value.map((t) => String(t.milestone_id)))
  return milestones.value.filter(
    (m) => milestoneIds.has(String(m.id)) || milestoneIds.has(String(m.milestone_id))
  )
})

const filteredTasks = computed(() => {
  let base = [...myTasks.value]

  if (activeFilter.value !== 'all') {
    base = base.filter((t) => t.status.toLowerCase().trim() === activeFilter.value)
  }

  if (activeMilestone.value !== 'all') {
    base = base.filter((t) => String(t.milestone_id) === activeMilestone.value)
  }

  if (sortByDeadline.value) {
    base.sort((a, b) => a.deadline.localeCompare(b.deadline))
  }
  return base
})

function findMilestone(milestoneId: number | string): Milestone | undefined {
  return milestones.value.find(
    (m) =>
      String(m.id) === String(milestoneId) ||
      String(m.milestone_id) === String(milestoneId)
  )
}

function getMilestoneName(milestoneId: number | string): string {
  const m = findMilestone(milestoneId)
  return m ? m.name : `Milestone #${milestoneId}`
}

function getProjectName(milestoneId: number | string): string {
  const m = findMilestone(milestoneId)
  if (!m) return 'Unknown Project'
  const proj = projects.value.find((p) => String(p.id) === String(m.project_id))
  return proj ? proj.name : `Project #${m.project_id}`
}

function statusClass(status: string): string {
  const s = status.toLowerCase().trim()
  if (s === 'complete') return 'status-complete'
  if (s === 'in progress') return 'status-in-progress'
  return 'status-pending'
}

function isOverdue(task: Task): boolean {
  if (!task.deadline || task.status.toLowerCase().trim() === 'complete') return false
  return isPastDate(task.deadline)
}

function nextStatus(current: string): string {
  const cycle = ['pending', 'in progress', 'complete']
  const idx = cycle.indexOf(current.toLowerCase().trim())
  return cycle[(idx + 1) % cycle.length]
}

async function toggleStatus(task: Task) {
  const updated = nextStatus(task.status)
  try {
    const result = await projectService.updateTaskStatus(task.id, updated)
    const idx = allTasks.value.findIndex((t) => t.id === task.id)
    if (idx !== -1) allTasks.value[idx] = result
  } catch {
    errorMessage.value = 'Failed to update task status. Please make sure json-server is running.'
  }
}

async function handleConfirmDeleteTask() {
  if (!taskToDelete.value) return
  isDeleting.value = true
  deleteError.value = null
  try {
    const id = taskToDelete.value.id
    await projectService.deleteTask(id)
    allTasks.value = allTasks.value.filter((t) => String(t.id) !== String(id))
    taskToDelete.value = null
  } catch (err) {
    deleteError.value = err instanceof Error ? err.message : 'Failed to delete task'
  } finally {
    isDeleting.value = false
  }
}

onMounted(async () => {
  try {
    const [fetchedTasks, fetchedMilestones, fetchedProjects] = await Promise.all([
      projectService.getTasks(),
      projectService.getMilestones(),
      projectService.getAll()
    ])
    allTasks.value = fetchedTasks
    milestones.value = fetchedMilestones
    projects.value = fetchedProjects
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Failed to load tasks'
  } finally {
    isLoading.value = false
  }
})
</script>

<template>
  <div class="my-tasks-layout">
    <div class="tasks-page-header">
      <h1>My Tasks</h1>
      <span v-if="!isLoading && !errorMessage" class="task-count-badge">
        {{ myTasks.length }} task{{ myTasks.length !== 1 ? 's' : '' }}
      </span>
    </div>

    <div v-if="!isLoading && !errorMessage && myTasks.length > 0" class="tasks-filter-bar">
      <span class="filter-label">Show:</span>
      <button
        v-for="chip in ['all', 'pending', 'in progress', 'complete']"
        :key="chip"
        type="button"
        class="filter-chip"
        :class="{ active: activeFilter === chip }"
        @click="activeFilter = chip"
      >
        {{ chip === 'all' ? 'All' : chip }}
      </button>

      <select v-model="activeMilestone" class="milestone-filter-select">
        <option value="all">All Milestones</option>
        <option
          v-for="m in myMilestones"
          :key="m.id"
          :value="String(m.milestone_id ?? m.id)"
        >
          {{ m.name }}
        </option>
      </select>

      <button
        type="button"
        class="filter-chip"
        :class="{ active: sortByDeadline }"
        @click="sortByDeadline = !sortByDeadline"
      >
        Sort by Deadline
      </button>
    </div>

    <div v-if="isLoading" class="state-loading">
      <p>Loading your tasks... please wait</p>
    </div>

    <div v-else-if="errorMessage" class="state-error">
      <p>{{ errorMessage }}</p>
    </div>

    <div v-else-if="myTasks.length === 0" class="tasks-empty-box">
      <span class="tasks-empty-icon">🌿</span>
      <p>No tasks assigned to you yet!</p>
      <span class="sub-hint">Ask your project leader to assign tasks to you.</span>
    </div>

    <div v-else-if="filteredTasks.length === 0" class="tasks-empty-box">
      <span class="tasks-empty-icon">🍃</span>
      <p>No "{{ activeFilter }}" tasks found.</p>
      <span class="sub-hint">Try a different filter above.</span>
    </div>

    <div v-else class="task-list">
      <div
        v-for="task in filteredTasks"
        :key="task.id"
        class="task-card"
        :class="statusClass(task.status)"
      >
        <div class="task-card-top">
          <div class="task-title-block">
            <h3 class="task-title">
              <RouterLink :to="`/tasks/${task.id}`" class="task-card-link">
                {{ task.title }}
              </RouterLink>
            </h3>
            <span class="task-milestone-label">
              {{ getProjectName(task.milestone_id) }} · {{ getMilestoneName(task.milestone_id) }}
            </span>
          </div>

          <button
            type="button"
            class="task-status-btn"
            :class="statusClass(task.status)"
            title="Click to cycle status"
            @click="toggleStatus(task)"
          >
            {{ task.status }}
          </button>
        </div>

        <p v-if="task.description" class="task-desc">{{ task.description }}</p>

        <div class="task-footer">
          <span
            class="task-deadline-meta"
            :class="{ overdue: isOverdue(task) }"
          >
            {{ isOverdue(task) ? 'Overdue ·' : 'Deadline ·' }} {{ task.deadline }}
          </span>
          <div class="card-footer-actions">
            <RouterLink :to="`/tasks/${task.id}`" class="view-link">
              Details
            </RouterLink>
            <button
              type="button"
              class="btn-danger-xs"
              @click="taskToDelete = task"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Delete Task Confirmation Modal -->
    <Teleport to="body">
      <div
        v-if="taskToDelete"
        class="modal-overlay confirm-modal-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="my-tasks-delete-title"
        @click.self="!isDeleting && (taskToDelete = null)"
        @wheel.self.prevent
        @touchmove.self.prevent
      >
        <div class="modal-card confirm-modal-card">
          <div class="modal-header">
            <div class="modal-title-group">
              <h3 id="my-tasks-delete-title">Delete Task?</h3>
            </div>
            <button
              type="button"
              class="modal-close-btn"
              aria-label="Close confirmation pop-up"
              :disabled="isDeleting"
              @click="taskToDelete = null"
            >
              ✕
            </button>
          </div>

          <div class="modal-body">
            <p class="confirm-modal-message">
              Are you sure you want to delete task "{{ taskToDelete.title }}"?
            </p>
            <p v-if="deleteError" class="error-msg">{{ deleteError }}</p>
          </div>

          <div class="modal-footer">
            <button
              type="button"
              class="btn-secondary-outline btn-sm"
              :disabled="isDeleting"
              @click="taskToDelete = null"
            >
              Cancel
            </button>
            <button
              type="button"
              class="btn-reject btn-sm"
              :disabled="isDeleting"
              @click="handleConfirmDeleteTask"
            >
              {{ isDeleting ? 'Deleting...' : 'Delete Task' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
