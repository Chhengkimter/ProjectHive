<script setup lang="ts">
import { ref, reactive, computed, onMounted, onUnmounted, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useProjectStore } from '../stores/projectStore'
import { useAuthStore } from '../stores/authStore'
import { projectService } from '../services/projectService'
import { formatDate, getTodayDateString, isPastDate } from '../utils/date'
import type { Milestone } from '../types/milestone'
import { formatTaskStatus, type Task } from '../types/task'
import type { User } from '../types/user'
import type { ProjectMember } from '../types/projectMember'
import type { Attachment } from '../types/attachment'

const props = defineProps<{
  id: string
}>()

const router = useRouter()
const projectStore = useProjectStore()
const authStore = useAuthStore()

const isProjectLeader = computed(() => {
  const user = authStore.user
  if (!user) return false
  if (user.isAdmin) return true
  const membership = projectMembers.value.find(
    (m) => m.userId === user.id && m.status === 'accepted'
  )
  if (membership) return membership.role === 'leader'
  return projectStore.currentProject?.createdById === user.id
})

const milestones = ref<Milestone[]>([])
const tasks = ref<Task[]>([])
const users = ref<User[]>([])
const projectMembers = ref<ProjectMember[]>([])
const attachments = ref<Attachment[]>([])
const isUploadingFile = ref(false)
const fileUploadError = ref('')
const isLoading = ref<boolean>(true)

const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function canDeleteAttachment(attachment: Attachment): boolean {
  if (isProjectLeader.value) return true
  return attachment.uploadedById === authStore.user?.id
}

async function handleFileUpload(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  fileUploadError.value = ''

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    fileUploadError.value = 'File is too large. Maximum size is 10 MB.'
    input.value = ''
    return
  }

  isUploadingFile.value = true
  try {
    const uploaded = await projectService.uploadProjectAttachment(props.id, file)
    attachments.value.unshift(uploaded)
  } catch (err) {
    fileUploadError.value = err instanceof Error ? err.message : 'Failed to upload file.'
  } finally {
    isUploadingFile.value = false
    input.value = ''
  }
}

async function handleDeleteAttachment(attachment: Attachment) {
  fileUploadError.value = ''
  try {
    await projectService.deleteAttachment(attachment.id)
    attachments.value = attachments.value.filter((a) => a.id !== attachment.id)
  } catch (err) {
    fileUploadError.value = err instanceof Error ? err.message : 'Failed to delete file.'
  }
}
const errorMessage = ref<string | null>(null)

const showTeamModal = ref(false)
const showInviteModal = ref(false)
const showMilestonePanel = ref(false)
const showEditProjectModal = ref(false)
const isUpdatingProject = ref(false)
const editProjectError = ref('')

const editProjectForm = reactive({
  description: '',
  scope: '',
  startDate: '',
  endDate: ''
})

function openEditProjectModal() {
  const proj = projectStore.currentProject
  if (!proj) return
  editProjectForm.description = proj.description ?? ''
  editProjectForm.scope = proj.scope ?? ''
  editProjectForm.startDate = proj.startDate ? proj.startDate.slice(0, 10) : ''
  editProjectForm.endDate = proj.endDate ? proj.endDate.slice(0, 10) : ''
  editProjectError.value = ''
  showEditProjectModal.value = true
}

function closeEditProjectModal() {
  if (!isUpdatingProject.value) {
    showEditProjectModal.value = false
  }
}

async function handleSaveProjectEdit() {
  const proj = projectStore.currentProject
  if (!proj) return
  editProjectError.value = ''

  if (!editProjectForm.startDate || !editProjectForm.endDate) {
    editProjectError.value = 'Start date and end date are required.'
    return
  }
  if (editProjectForm.endDate < editProjectForm.startDate) {
    editProjectError.value = 'End date must be on or after start date.'
    return
  }

  isUpdatingProject.value = true
  try {
    const updated = await projectService.updateProject(proj.id, {
      description: editProjectForm.description.trim(),
      scope: editProjectForm.scope.trim(),
      startDate: editProjectForm.startDate,
      endDate: editProjectForm.endDate
    })
    projectStore.currentProject = { ...proj, ...updated }
    showEditProjectModal.value = false
  } catch (err) {
    editProjectError.value =
      err instanceof Error ? err.message : 'Failed to update project.'
  } finally {
    isUpdatingProject.value = false
  }
}

const inviteSearchQuery = ref('')
const inviteError = ref('')
const inviteSuccess = ref('')
const teamActionNotice = ref('')
const teamActionError = ref('')
const invitingUserId = ref<string | null>(null)
const processingMemberId = ref<string | null>(null)

type ConfirmTarget =
  | { kind: 'project' }
  | { kind: 'milestone'; milestone: Milestone }
  | { kind: 'task'; task: Task }
  | { kind: 'member'; memberId: string; userId: string; name: string }

const confirmTarget = ref<ConfirmTarget | null>(null)
const isConfirmDeleting = ref(false)
const confirmError = ref('')

const todayDate = computed(() => getTodayDateString())

const milestoneForm = reactive({
  name: '',
  description: '',
  startDate: '',
  endDate: ''
})

const milestoneErrors = reactive({
  name: '',
  startDate: '',
  endDate: ''
})

const minMilestoneEndDate = computed(() => {
  if (milestoneForm.startDate && milestoneForm.startDate > todayDate.value) {
    return milestoneForm.startDate
  }
  return todayDate.value
})

const isCreatingMilestone = ref(false)

const invitableUsers = computed(() => {
  const existingIds = new Set(
    projectMembers.value
      .filter((m) => m.status === 'accepted' || m.status === 'pending')
      .map((m) => m.userId)
  )
  if (projectStore.currentProject?.createdById) {
    existingIds.add(projectStore.currentProject.createdById)
  }
  return users.value.filter((u) => !existingIds.has(u.id))
})

const filteredInvitableUsers = computed(() => {
  const query = inviteSearchQuery.value.trim().toLowerCase()
  if (!query) {
    return invitableUsers.value
  }
  return invitableUsers.value.filter(
    (u) =>
      u.name.toLowerCase().includes(query) ||
      u.email.toLowerCase().includes(query)
  )
})

interface DisplayMemberItem {
  id: string
  userId: string
  name: string
  email: string
  role: string
  status: string
  canRemove: boolean
}

const acceptedTeamList = computed<DisplayMemberItem[]>(() => {
  const list: DisplayMemberItem[] = projectMembers.value
    .filter((m) => m.status === 'accepted')
    .map((m) => {
      const u = users.value.find((usr) => usr.id === m.userId)
      const isLeader =
        m.role === 'leader' || m.userId === projectStore.currentProject?.createdById
      return {
        id: String(m.id),
        userId: String(m.userId),
        name: u ? u.name : `User #${m.userId}`,
        email: u ? u.email : '',
        role: isLeader ? 'leader' : m.role,
        status: 'accepted',
        canRemove: !isLeader
      }
    })

  const creatorId = projectStore.currentProject?.createdById
  if (creatorId && !list.some((item) => item.userId === String(creatorId))) {
    const creator = users.value.find((usr) => usr.id === creatorId)
    list.unshift({
      id: `leader-${creatorId}`,
      userId: String(creatorId),
      name: creator ? creator.name : `User #${creatorId}`,
      email: creator ? creator.email : '',
      role: 'leader',
      status: 'accepted',
      canRemove: false
    })
  }

  return list.sort((a, b) => {
    const aLeader = a.role.toLowerCase() === 'leader' ? 0 : 1
    const bLeader = b.role.toLowerCase() === 'leader' ? 0 : 1
    return aLeader - bLeader
  })
})

const outgoingInviteList = computed<DisplayMemberItem[]>(() => {
  return projectMembers.value
    .filter((m) => m.status === 'pending')
    .map((m) => {
      const u = users.value.find((usr) => usr.id === m.userId)
      return {
        id: String(m.id),
        userId: String(m.userId),
        name: u ? u.name : `User #${m.userId}`,
        email: u ? u.email : '',
        role: m.role,
        status: 'pending',
        canRemove: true
      }
    })
})

const confirmDialogDetails = computed(() => {
  if (!confirmTarget.value) return null
  switch (confirmTarget.value.kind) {
    case 'project':
      return {
        title: 'Delete Project?',
        message: `Are you sure you want to delete "${projectStore.currentProject?.name ?? 'this project'}"? All milestones, tasks, and team memberships inside this project will also be permanently deleted.`,
        confirmLabel: 'Delete Project'
      }
    case 'milestone':
      return {
        title: 'Delete Milestone?',
        message: `Are you sure you want to delete milestone "${confirmTarget.value.milestone.name}"? Any tasks inside this milestone will also be deleted.`,
        confirmLabel: 'Delete Milestone'
      }
    case 'task':
      return {
        title: 'Delete Task?',
        message: `Are you sure you want to delete task "${confirmTarget.value.task.title}"?`,
        confirmLabel: 'Delete Task'
      }
    case 'member':
      return {
        title: 'Remove Team Member?',
        message: `Remove ${confirmTarget.value.name} from this project team? Any incomplete tasks assigned to them in this project will become unassigned.`,
        confirmLabel: 'Remove Member'
      }
    default:
      return null
  }
})

function openTeamModal() {
  showInviteModal.value = false
  teamActionNotice.value = ''
  teamActionError.value = ''
  showTeamModal.value = true
}

function closeTeamModal() {
  showTeamModal.value = false
}

function openInviteModal() {
  showTeamModal.value = false
  inviteSearchQuery.value = ''
  inviteError.value = ''
  inviteSuccess.value = ''
  showInviteModal.value = true
}

function closeInviteModal() {
  showInviteModal.value = false
}

function openConfirmDialog(target: ConfirmTarget) {
  confirmError.value = ''
  confirmTarget.value = target
}

function closeConfirmDialog() {
  if (isConfirmDeleting.value) return
  confirmTarget.value = null
  confirmError.value = ''
}

const isAnyModalOpen = computed(
  () => showTeamModal.value || showInviteModal.value || confirmTarget.value !== null
)

function setBackgroundLock(locked: boolean) {
  const appEl = document.getElementById('app')
  if (locked) {
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
    document.documentElement.classList.add('modal-open')
    document.body.classList.add('modal-open')
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`
    }
    if (appEl) {
      appEl.inert = true
      appEl.setAttribute('aria-hidden', 'true')
    }
  } else {
    document.documentElement.classList.remove('modal-open')
    document.body.classList.remove('modal-open')
    document.body.style.paddingRight = ''
    if (appEl) {
      appEl.inert = false
      appEl.removeAttribute('aria-hidden')
    }
  }
}

watch(isAnyModalOpen, (open) => {
  setBackgroundLock(open)
})

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    if (confirmTarget.value) {
      closeConfirmDialog()
      return
    }
    if (showInviteModal.value) closeInviteModal()
    if (showTeamModal.value) closeTeamModal()
  }
}

async function loadProjectData() {
  isLoading.value = true
  errorMessage.value = null

  try {
    await projectStore.fetchProjectById(props.id)

    const [fetchedMilestones, fetchedTasks, fetchedUsers, fetchedMembers] = await Promise.all([
      projectService.getMilestones(props.id),
      projectService.getTasks(),
      projectService.getUsers(),
      projectService.getProjectMembers(props.id)
    ])
    attachments.value = await projectService.getProjectAttachments(props.id).catch(() => [])

    milestones.value = fetchedMilestones
    tasks.value = fetchedTasks
    users.value = fetchedUsers
    projectMembers.value = fetchedMembers
  } catch (err) {
    errorMessage.value =
      err instanceof Error ? err.message : `Failed to load project with ID ${props.id}`
  } finally {
    isLoading.value = false
  }
}

function getAssigneeName(userId?: number | null): string {
  if (!userId) return 'Unassigned'
  const user = users.value.find((u) => u.id === userId)
  return user ? user.name : `Member #${userId}`
}

function getTasksForMilestone(milestone: Milestone): Task[] {
  return tasks.value.filter((t) => t.milestoneId === milestone.id)
}

function getStatusClass(status: string): string {
  if (status === 'complete') {
    return 'status-complete'
  }
  if (status === 'in_progress') {
    return 'status-in-progress'
  }
  return 'status-pending'
}

async function handleInviteUser(user: User) {
  inviteError.value = ''
  inviteSuccess.value = ''

  const targetUserId = String(user.id)
  invitingUserId.value = targetUserId

  try {
    const created = await projectService.createProjectMember({
      projectId: Number(props.id),
      userId: user.id,
      role: 'member'
    })
    projectMembers.value.push(created)
    inviteSuccess.value = `Invitation sent to ${user.name}!`
  } catch (err) {
    inviteError.value = err instanceof Error ? err.message : 'Failed to send invitation'
  } finally {
    invitingUserId.value = null
  }
}

async function handleRevokeInvite(invite: DisplayMemberItem) {
  inviteError.value = ''
  inviteSuccess.value = ''
  teamActionError.value = ''
  teamActionNotice.value = ''
  processingMemberId.value = invite.id

  try {
    await projectService.deleteProjectMember(invite.id)
    projectMembers.value = projectMembers.value.filter((m) => String(m.id) !== invite.id)
    const msg = `Revoked invitation for ${invite.name}.`
    inviteSuccess.value = msg
    teamActionNotice.value = msg
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to revoke invitation'
    inviteError.value = msg
    teamActionError.value = msg
  } finally {
    processingMemberId.value = null
  }
}

function promptRemoveMember(member: DisplayMemberItem) {
  if (!member.canRemove) return
  openConfirmDialog({
    kind: 'member',
    memberId: member.id,
    userId: member.userId,
    name: member.name
  })
}

async function executeConfirmDelete() {
  if (!confirmTarget.value) return
  isConfirmDeleting.value = true
  confirmError.value = ''

  const target = confirmTarget.value
  try {
    if (target.kind === 'project') {
      await projectStore.deleteProject(props.id)
      confirmTarget.value = null
      router.push('/')
      return
    }

    if (target.kind === 'milestone') {
      const ms = target.milestone
      await projectService.deleteMilestone(ms.id)
      milestones.value = milestones.value.filter((m) => m.id !== ms.id)
      tasks.value = tasks.value.filter((t) => t.milestoneId !== ms.id)
      confirmTarget.value = null
      return
    }

    if (target.kind === 'task') {
      const t = target.task
      await projectService.deleteTask(t.id)
      tasks.value = tasks.value.filter((item) => item.id !== t.id)
      confirmTarget.value = null
      return
    }

    if (target.kind === 'member') {
      await projectService.deleteProjectMember(target.memberId)
      projectMembers.value = projectMembers.value.filter(
        (m) => String(m.id) !== target.memberId
      )

      const msg = `Removed ${target.name} from the project team.`
      teamActionNotice.value = msg
      inviteSuccess.value = msg
      confirmTarget.value = null
    }
  } catch (err) {
    confirmError.value = err instanceof Error ? err.message : 'Delete operation failed'
  } finally {
    isConfirmDeleting.value = false
  }
}

function validateMilestone(): boolean {
  let valid = true
  milestoneErrors.name = ''
  milestoneErrors.startDate = ''
  milestoneErrors.endDate = ''

  if (!milestoneForm.name.trim()) {
    milestoneErrors.name = 'Milestone name is required'
    valid = false
  }

  if (!milestoneForm.startDate) {
    milestoneErrors.startDate = 'Start date is required'
    valid = false
  } else if (isPastDate(milestoneForm.startDate)) {
    milestoneErrors.startDate = 'Start date cannot be set in the past'
    valid = false
  }

  if (!milestoneForm.endDate) {
    milestoneErrors.endDate = 'End date is required'
    valid = false
  } else if (isPastDate(milestoneForm.endDate)) {
    milestoneErrors.endDate = 'End date cannot be set in the past'
    valid = false
  }

  if (milestoneForm.startDate && milestoneForm.endDate && !milestoneErrors.endDate) {
    if (milestoneForm.endDate < milestoneForm.startDate) {
      milestoneErrors.endDate = 'End date cannot be earlier than start date'
      valid = false
    }
  }

  return valid
}

async function handleCreateMilestone() {
  if (!validateMilestone()) return

  isCreatingMilestone.value = true
  try {
    const created = await projectService.createMilestone({
      projectId: Number(props.id),
      name: milestoneForm.name.trim(),
      description: milestoneForm.description.trim(),
      startDate: milestoneForm.startDate,
      endDate: milestoneForm.endDate
    })
    milestones.value.push(created)
    milestoneForm.name = ''
    milestoneForm.description = ''
    milestoneForm.startDate = ''
    milestoneForm.endDate = ''
    showMilestonePanel.value = false
  } catch (err) {
    milestoneErrors.name = err instanceof Error ? err.message : 'Failed to create milestone'
  } finally {
    isCreatingMilestone.value = false
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
  loadProjectData()
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
  setBackgroundLock(false)
})

watch(
  () => props.id,
  () => {
    closeTeamModal()
    closeInviteModal()
    confirmTarget.value = null
    loadProjectData()
  }
)
</script>

<template>
  <div class="project-detail-layout">
    <RouterLink to="/" class="back-link">
      <span>← Back to Dashboard</span>
    </RouterLink>

    <div v-if="isLoading" class="state-loading">
      <p>Loading project details...PLEASE WAIT PATIENTLY</p>
    </div>

    <div
      v-else-if="errorMessage || !projectStore.currentProject"
      class="state-error detail-error-container"
    >
      <h3>Oops! Project Not Found</h3>
      <p>{{ errorMessage || 'The project could not be found:(' }}</p>
      <RouterLink to="/" class="btn-secondary">
        Return to Dashboard
      </RouterLink>
    </div>

    <template v-else>
      <section class="project-summary-card">
        <div class="project-summary-top">
          <div class="project-info-block">
            <h1 class="project-detail-title">{{ projectStore.currentProject.name }}</h1>
            <div class="project-dates-badge">
              <span>
                {{ formatDate(projectStore.currentProject.startDate) }} –
                {{ formatDate(projectStore.currentProject.endDate) }}
              </span>
            </div>
            <p class="project-detail-desc">{{ projectStore.currentProject.description }}</p>
          </div>

          <div class="project-header-actions">
            <button
              type="button"
              class="btn-secondary-outline"
              @click="openTeamModal"
            >
              View Team
            </button>
            <button
              v-if="isProjectLeader"
              type="button"
              class="btn-secondary-outline"
              @click="openInviteModal"
            >
              Invite
            </button>
            <button
              v-if="isProjectLeader"
              type="button"
              class="btn-secondary-outline"
              @click="openEditProjectModal"
            >
              Edit Project
            </button>
            <button
              v-if="isProjectLeader"
              type="button"
              class="btn-danger-outline"
              @click="openConfirmDialog({ kind: 'project' })"
            >
              Delete Project
            </button>
          </div>
        </div>

        <div v-if="projectStore.currentProject.scope" class="project-scope-box">
          <div class="scope-header">
            <span class="scope-badge">📜 Project Scope</span>
            <span class="scope-leaf">🍃</span>
          </div>
          <p class="scope-text">{{ projectStore.currentProject.scope }}</p>
        </div>
      </section>

      <!-- Edit Project Pop-up Modal -->
      <Teleport to="body">
        <div
          v-if="showEditProjectModal && projectStore.currentProject"
          class="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-project-modal-title"
          @click.self="closeEditProjectModal"
          @wheel.self.prevent
          @touchmove.self.prevent
        >
          <div class="modal-card">
            <div class="modal-header">
              <div class="modal-title-group">
                <h3 id="edit-project-modal-title">Edit Project</h3>
              </div>
              <button
                type="button"
                class="modal-close-btn"
                aria-label="Close edit project pop-up"
                :disabled="isUpdatingProject"
                @click="closeEditProjectModal"
              >
                ✕
              </button>
            </div>

            <form class="modal-body" @submit.prevent="handleSaveProjectEdit">
              <p v-if="editProjectError" class="error-msg">{{ editProjectError }}</p>

              <div class="form-group">
                <label for="edit-project-desc">Description</label>
                <textarea
                  id="edit-project-desc"
                  v-model="editProjectForm.description"
                  rows="3"
                  placeholder="Describe the project..."
                />
              </div>

              <div class="form-group">
                <label for="edit-project-scope">Scope</label>
                <textarea
                  id="edit-project-scope"
                  v-model="editProjectForm.scope"
                  rows="3"
                  placeholder="Define what is in scope..."
                />
              </div>

              <div class="form-group">
                <label for="edit-project-start">Start Date</label>
                <input
                  id="edit-project-start"
                  v-model="editProjectForm.startDate"
                  type="date"
                  required
                />
              </div>

              <div class="form-group">
                <label for="edit-project-end">End Date</label>
                <input
                  id="edit-project-end"
                  v-model="editProjectForm.endDate"
                  type="date"
                  :min="editProjectForm.startDate"
                  required
                />
              </div>

              <div class="modal-footer">
                <button
                  type="button"
                  class="btn-secondary-outline btn-sm"
                  :disabled="isUpdatingProject"
                  @click="closeEditProjectModal"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  class="btn-primary btn-sm"
                  :disabled="isUpdatingProject"
                >
                  {{ isUpdatingProject ? 'Saving...' : 'Save Changes' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Teleport>

      <!-- View Team Pop-up Modal -->
      <Teleport to="body">
        <div
          v-if="showTeamModal"
          class="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="team-modal-title"
          @click.self="closeTeamModal"
          @wheel.self.prevent
          @touchmove.self.prevent
        >
          <div class="modal-card">
            <div class="modal-header">
              <div class="modal-title-group">
                <h3 id="team-modal-title">👥 Project Team</h3>
                <span class="modal-count-pill">{{ acceptedTeamList.length }}</span>
              </div>
              <button
                type="button"
                class="modal-close-btn"
                aria-label="Close team pop-up"
                @click="closeTeamModal"
              >
                ✕
              </button>
            </div>

            <div class="modal-body">
              <p v-if="teamActionError" class="error-msg">{{ teamActionError }}</p>
              <p v-if="teamActionNotice" class="save-feedback">{{ teamActionNotice }}</p>

              <div class="invite-section">
                <div class="invite-section-label">
                  <span>Team Members</span>
                  <span class="modal-count-pill">{{ acceptedTeamList.length }}</span>
                </div>

                <div v-if="acceptedTeamList.length === 0" class="empty-tasks compact-empty">
                  No members listed for this project yet.
                </div>
                <div v-else class="modal-member-list">
                  <div v-for="member in acceptedTeamList" :key="member.id" class="team-member-item">
                    <div class="modal-member-left">
                      <span class="task-assignee-avatar">👤</span>
                      <div class="team-member-info">
                        <span class="team-member-name">{{ member.name }}</span>
                        <span v-if="member.email" class="team-member-email">{{ member.email }}</span>
                      </div>
                    </div>
                    <div class="member-row-actions">
                      <span class="role-badge" :class="member.role.toLowerCase()">
                        {{ member.role }}
                      </span>
                      <button
                        v-if="isProjectLeader && member.canRemove"
                        type="button"
                        class="btn-danger-xs"
                        :disabled="processingMemberId === member.id"
                        @click="promptRemoveMember(member)"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <template v-if="isProjectLeader && outgoingInviteList.length > 0">
                <hr class="modal-divider" />
                <div class="invite-section">
                  <div class="invite-section-label">
                    <span>Outgoing Invites</span>
                    <span class="modal-count-pill">{{ outgoingInviteList.length }}</span>
                  </div>
                  <div class="modal-member-list">
                    <div
                      v-for="invite in outgoingInviteList"
                      :key="invite.id"
                      class="team-member-item"
                    >
                      <div class="modal-member-left">
                        <span class="task-assignee-avatar">✉️</span>
                        <div class="team-member-info">
                          <span class="team-member-name">{{ invite.name }}</span>
                          <span v-if="invite.email" class="team-member-email">{{ invite.email }}</span>
                        </div>
                      </div>
                      <div class="member-row-actions">
                        <span class="role-badge pending">Pending</span>
                        <button
                          type="button"
                          class="btn-danger-xs"
                          :disabled="processingMemberId === invite.id"
                          @click="handleRevokeInvite(invite)"
                        >
                          {{ processingMemberId === invite.id ? 'Revoking...' : 'Revoke' }}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </template>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn-secondary-outline btn-sm" @click="closeTeamModal">
                Close
              </button>
            </div>
          </div>
        </div>
      </Teleport>

      <!-- Invite Team Member Pop-up Modal -->
      <Teleport to="body">
        <div
          v-if="showInviteModal"
          class="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-modal-title"
          @click.self="closeInviteModal"
          @wheel.self.prevent
          @touchmove.self.prevent
        >
          <div class="modal-card invite-modal-card">
            <div class="modal-header">
              <div class="modal-title-group">
                <h3 id="invite-modal-title">✉️ Invite to Project</h3>
              </div>
              <button
                type="button"
                class="modal-close-btn"
                aria-label="Close invite pop-up"
                @click="closeInviteModal"
              >
                ✕
              </button>
            </div>

            <div class="modal-body invite-modal-body">
              <!-- Top Section: Existing Members -->
              <div class="invite-section">
                <div class="invite-section-label">
                  <span>Existing Members</span>
                  <span class="modal-count-pill">{{ acceptedTeamList.length }}</span>
                </div>

                <div v-if="acceptedTeamList.length === 0" class="empty-tasks compact-empty">
                  No members in this project yet.
                </div>
                <div v-else class="modal-member-list compact-member-list">
                  <div v-for="member in acceptedTeamList" :key="member.id" class="team-member-item">
                    <div class="modal-member-left">
                      <span class="task-assignee-avatar">👤</span>
                      <div class="team-member-info">
                        <span class="team-member-name">{{ member.name }}</span>
                        <span v-if="member.email" class="team-member-email">{{ member.email }}</span>
                      </div>
                    </div>
                    <div class="member-row-actions">
                      <span class="role-badge" :class="member.role.toLowerCase()">
                        {{ member.role }}
                      </span>
                      <button
                        v-if="member.canRemove"
                        type="button"
                        class="btn-danger-xs"
                        @click="promptRemoveMember(member)"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Middle Section: Outgoing Pending Invitations -->
              <div class="invite-section">
                <div class="invite-section-label">
                  <span>Outgoing Invites</span>
                  <span class="modal-count-pill">{{ outgoingInviteList.length }}</span>
                </div>

                <div v-if="outgoingInviteList.length === 0" class="empty-tasks compact-empty">
                  No pending outgoing invitations.
                </div>
                <div v-else class="modal-member-list compact-member-list">
                  <div
                    v-for="invite in outgoingInviteList"
                    :key="invite.id"
                    class="team-member-item"
                  >
                    <div class="modal-member-left">
                      <span class="task-assignee-avatar">✉️</span>
                      <div class="team-member-info">
                        <span class="team-member-name">{{ invite.name }}</span>
                        <span v-if="invite.email" class="team-member-email">{{ invite.email }}</span>
                      </div>
                    </div>
                    <div class="member-row-actions">
                      <span class="role-badge pending">Pending</span>
                      <button
                        type="button"
                        class="btn-danger-xs"
                        :disabled="processingMemberId === invite.id"
                        @click="handleRevokeInvite(invite)"
                      >
                        {{ processingMemberId === invite.id ? 'Revoking...' : 'Revoke' }}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <hr class="modal-divider" />

              <!-- Bottom Section: Search Bar & Add More People -->
              <div class="invite-section">
                <label for="invite-user-search" class="invite-section-label">
                  Add More People
                </label>

                <div class="invite-search-box">
                  <span class="invite-search-icon" aria-hidden="true">🔍</span>
                  <input
                    id="invite-user-search"
                    v-model="inviteSearchQuery"
                    type="text"
                    placeholder="Search users by name or email..."
                    autocomplete="off"
                  />
                  <button
                    v-if="inviteSearchQuery"
                    type="button"
                    class="invite-search-clear"
                    aria-label="Clear search"
                    @click="inviteSearchQuery = ''"
                  >
                    ✕
                  </button>
                </div>

                <p v-if="inviteError" class="error-msg">{{ inviteError }}</p>
                <p v-if="inviteSuccess" class="save-feedback">{{ inviteSuccess }}</p>

                <div v-if="invitableUsers.length === 0" class="empty-tasks compact-empty">
                  All registered users are already members or have pending invitations.
                </div>
                <div
                  v-else-if="filteredInvitableUsers.length === 0"
                  class="empty-tasks compact-empty"
                >
                  No users found matching "{{ inviteSearchQuery.trim() }}".
                </div>
                <div v-else class="invite-user-results">
                  <div
                    v-for="u in filteredInvitableUsers"
                    :key="u.id"
                    class="invite-user-row"
                  >
                    <div class="modal-member-left">
                      <span class="task-assignee-avatar">👤</span>
                      <div class="team-member-info">
                        <span class="team-member-name">{{ u.name }}</span>
                        <span class="team-member-email">{{ u.email }}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      class="btn-primary btn-xs"
                      :disabled="invitingUserId !== null"
                      @click="handleInviteUser(u)"
                    >
                      {{
                        invitingUserId === String(u.id)
                          ? 'Sending...'
                          : '+ Invite'
                      }}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn-secondary-outline btn-sm" @click="closeInviteModal">
                Done
              </button>
            </div>
          </div>
        </div>
      </Teleport>

      <!-- Delete / Remove Confirmation Pop-up Modal -->
      <Teleport to="body">
        <div
          v-if="confirmTarget && confirmDialogDetails"
          class="modal-overlay confirm-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
          @click.self="closeConfirmDialog"
          @wheel.self.prevent
          @touchmove.self.prevent
        >
          <div class="modal-card confirm-modal-card">
            <div class="modal-header">
              <div class="modal-title-group">
                <h3 id="confirm-modal-title">{{ confirmDialogDetails.title }}</h3>
              </div>
              <button
                type="button"
                class="modal-close-btn"
                aria-label="Close confirmation pop-up"
                :disabled="isConfirmDeleting"
                @click="closeConfirmDialog"
              >
                ✕
              </button>
            </div>

            <div class="modal-body">
              <p class="confirm-modal-message">{{ confirmDialogDetails.message }}</p>
              <p v-if="confirmError" class="error-msg">{{ confirmError }}</p>
            </div>

            <div class="modal-footer">
              <button
                type="button"
                class="btn-secondary-outline btn-sm"
                :disabled="isConfirmDeleting"
                @click="closeConfirmDialog"
              >
                Cancel
              </button>
              <button
                type="button"
                class="btn-reject btn-sm"
                :disabled="isConfirmDeleting"
                @click="executeConfirmDelete"
              >
                {{ isConfirmDeleting ? 'Processing...' : confirmDialogDetails.confirmLabel }}
              </button>
            </div>
          </div>
        </div>
      </Teleport>

      <section class="milestones-container">
        <div class="milestones-header-bar">
          <h2 class="milestones-section-title">Milestone</h2>
          <button
            v-if="isProjectLeader"
            type="button"
            class="btn-primary btn-sm"
            @click="showMilestonePanel = !showMilestonePanel"
          >
            {{ showMilestonePanel ? 'Cancel' : '+ Add Milestone' }}
          </button>
        </div>

        <div v-if="isProjectLeader && showMilestonePanel" class="detail-panel-card">
          <div class="detail-panel-header">
            <h3>Create Milestone</h3>
          </div>
          <form @submit.prevent="handleCreateMilestone" novalidate>
            <div class="form-group" :class="{ 'has-error': milestoneErrors.name }">
              <label for="ms-name">Milestone Name <span class="required">*</span></label>
              <input
                id="ms-name"
                v-model="milestoneForm.name"
                type="text"
                placeholder="e.g. Phase 1: Research & Wireframes"
              />
              <span v-if="milestoneErrors.name" class="error-msg">
                {{ milestoneErrors.name }}
              </span>
            </div>

            <div class="form-group">
              <label for="ms-desc">Description</label>
              <textarea
                id="ms-desc"
                v-model="milestoneForm.description"
                rows="2"
                placeholder="Main goals for this stage..."
              ></textarea>
            </div>

            <div class="form-row">
              <div class="form-group" :class="{ 'has-error': milestoneErrors.startDate }">
                <label for="ms-start">Start Date <span class="required">*</span></label>
                <input
                  id="ms-start"
                  v-model="milestoneForm.startDate"
                  type="date"
                  :min="todayDate"
                />
                <span v-if="milestoneErrors.startDate" class="error-msg">
                  {{ milestoneErrors.startDate }}
                </span>
              </div>

              <div class="form-group" :class="{ 'has-error': milestoneErrors.endDate }">
                <label for="ms-end">End Date <span class="required">*</span></label>
                <input
                  id="ms-end"
                  v-model="milestoneForm.endDate"
                  type="date"
                  :min="minMilestoneEndDate"
                />
                <span v-if="milestoneErrors.endDate" class="error-msg">
                  {{ milestoneErrors.endDate }}
                </span>
              </div>
            </div>

            <div class="form-actions">
              <button type="button" class="btn-cancel" @click="showMilestonePanel = false">
                Cancel
              </button>
              <button type="submit" class="btn-primary btn-sm" :disabled="isCreatingMilestone">
                {{ isCreatingMilestone ? 'Saving...' : 'Save Milestone' }}
              </button>
            </div>
          </form>
        </div>

        <div v-if="milestones.length === 0" class="empty-box">
          <p>No milestones created for this project yet.</p>
          <button
            v-if="isProjectLeader"
            type="button"
            class="btn-secondary btn-sm"
            @click="showMilestonePanel = true"
          >
            Create First Milestone
          </button>
        </div>

        <div v-for="milestone in milestones" :key="milestone.id" class="milestone-card">
          <div class="milestone-top">
            <div class="milestone-info">
              <h3 class="milestone-name">{{ milestone.name }}</h3>
              <span class="milestone-dates">
                {{ formatDate(milestone.startDate) }} – {{ formatDate(milestone.endDate) }}
              </span>
              <p v-if="milestone.description" class="milestone-desc">
                {{ milestone.description }}
              </p>
            </div>

            <div v-if="isProjectLeader" class="milestone-actions">
              <RouterLink
                :to="`/projects/${props.id}/tasks/new?milestoneId=${milestone.id}`"
                class="btn-secondary btn-sm"
              >
                + Add Task
              </RouterLink>
              <button
                type="button"
                class="btn-danger-outline btn-sm"
                @click="openConfirmDialog({ kind: 'milestone', milestone })"
              >
                Delete
              </button>
            </div>
          </div>

          <div class="task-table-wrapper">
            <table v-if="getTasksForMilestone(milestone).length > 0" class="task-table">
              <thead>
                <tr>
                  <th>Task Name</th>
                  <th>Assigned Member</th>
                  <th>Deadline</th>
                  <th>Status</th>
                  <th v-if="isProjectLeader" class="task-action-col">Action</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="task in getTasksForMilestone(milestone)" :key="task.id">
                  <td class="task-title-cell">
                    <RouterLink :to="`/tasks/${task.id}`" class="task-row-link">
                      {{ task.title }}
                    </RouterLink>
                    <span v-if="task.description" class="task-desc-subtext">
                      {{ task.description }}
                    </span>
                  </td>
                  <td>
                    <span class="task-assignee-cell">
                      <span class="task-assignee-avatar">👤</span>
                      <span>{{ getAssigneeName(task.assignedToId) }}</span>
                    </span>
                  </td>
                  <td class="task-deadline-cell">
                    {{ formatDate(task.deadline) }}
                  </td>
                  <td>
                    <span class="status-pill" :class="getStatusClass(task.status)">
                      {{ formatTaskStatus(task.status) }}
                    </span>
                  </td>
                  <td v-if="isProjectLeader" class="task-action-cell">
                    <button
                      type="button"
                      class="btn-danger-xs"
                      @click="openConfirmDialog({ kind: 'task', task })"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>

            <div v-else class="empty-tasks">
              No tasks in this milestone yet :D
            </div>
          </div>
        </div>
      </section>

      <section class="milestones-container">
        <div class="milestones-header-bar">
          <h2 class="milestones-section-title">📎 Project Files</h2>
          <label class="btn-secondary-outline" :style="{ cursor: isUploadingFile ? 'wait' : 'pointer' }">
            {{ isUploadingFile ? 'Uploading...' : 'Upload File' }}
            <input
              type="file"
              style="display: none"
              :disabled="isUploadingFile"
              @change="handleFileUpload"
            />
          </label>
        </div>

        <p v-if="fileUploadError" class="error-msg">{{ fileUploadError }}</p>

        <div class="milestone-card">
          <table v-if="attachments.length > 0" class="task-table">
            <thead>
              <tr>
                <th>File Name</th>
                <th>Size</th>
                <th>Uploaded By</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="file in attachments" :key="file.id">
                <td class="task-title-cell">{{ file.fileName }}</td>
                <td>{{ formatFileSize(file.size) }}</td>
                <td>{{ file.uploadedBy?.name ?? `User #${file.uploadedById}` }}</td>
                <td class="task-deadline-cell">{{ formatDate(file.uploadedAt) }}</td>
                <td class="task-action-cell">
                  <div style="display: inline-flex; align-items: center; gap: 8px;">
                    <a
                      :href="projectService.getAttachmentDownloadUrl(file.id)"
                      class="btn-secondary-outline btn-xs"
                      style="text-decoration: none; padding: 4px 10px; font-size: 0.78rem; line-height: 1.2;"
                      target="_blank"
                      rel="noopener"
                    >
                      Download
                    </a>
                    <button
                      v-if="canDeleteAttachment(file)"
                      type="button"
                      class="btn-danger-xs"
                      @click="handleDeleteAttachment(file)"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>

          <div v-else class="empty-tasks">
            No files uploaded for this project yet (max 10 MB).
          </div>
        </div>
      </section>
    </template>
  </div>
</template>
