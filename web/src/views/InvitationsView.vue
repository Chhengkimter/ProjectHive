<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import { projectService } from '../services/projectService'
import type { ProjectMember } from '../types/projectMember'
import type { Project } from '../types/project'
import type { User } from '../types/user'

const currentUserId = 1

const memberships = ref<ProjectMember[]>([])
const projects = ref<Project[]>([])
const users = ref<User[]>([])
const isLoading = ref(true)
const errorMessage = ref<string | null>(null)
const revokingId = ref<string | null>(null)
const actionFeedback = ref<string | null>(null)

const pendingInvitations = computed(() =>
  memberships.value.filter(
    (m) =>
      String(m.user_id) === String(currentUserId) &&
      m.status.toLowerCase().trim() === 'pending'
  )
)

const ledProjectIds = computed(() => {
  const ids = new Set<string>()
  for (const p of projects.value) {
    if (String(p.created_by) === String(currentUserId)) {
      ids.add(String(p.id))
    }
  }
  for (const m of memberships.value) {
    if (
      String(m.user_id) === String(currentUserId) &&
      m.status.toLowerCase().trim() === 'accepted' &&
      m.role.toLowerCase().trim() === 'leader'
    ) {
      ids.add(String(m.project_id))
    }
  }
  return ids
})

const outgoingInvitations = computed(() =>
  memberships.value.filter(
    (m) =>
      ledProjectIds.value.has(String(m.project_id)) &&
      String(m.user_id) !== String(currentUserId) &&
      m.status.toLowerCase().trim() === 'pending'
  )
)

function getProject(projectId: number | string): Project | undefined {
  return projects.value.find((p) => String(p.id) === String(projectId))
}

function getUser(userId: number | string): User | undefined {
  return users.value.find(
    (u) => String(u.id) === String(userId) || String(u.user_id) === String(userId)
  )
}

function getSenderName(projectId: number | string): string {
  const proj = getProject(projectId)
  if (!proj) return 'A project leader'
  const sender = getUser(proj.created_by)
  return sender ? sender.name : 'Project Leader'
}

function getInviteeLabel(userId: number | string): string {
  const invitee = getUser(userId)
  if (!invitee) return `User #${userId}`
  return invitee.email ? `${invitee.name} (${invitee.email})` : invitee.name
}

function getProjectName(projectId: number | string): string {
  const proj = getProject(projectId)
  return proj ? proj.name : `Project #${projectId}`
}

async function handleRevokeOutgoing(invite: ProjectMember) {
  actionFeedback.value = null
  errorMessage.value = null
  revokingId.value = String(invite.id)
  try {
    const inviteeName = getUser(invite.user_id)?.name ?? `User #${invite.user_id}`
    const projName = getProjectName(invite.project_id)
    await projectService.deleteProjectMember(invite.id)
    memberships.value = memberships.value.filter((m) => String(m.id) !== String(invite.id))
    actionFeedback.value = `Revoked invitation to ${inviteeName} for "${projName}".`
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Failed to revoke invitation'
  } finally {
    revokingId.value = null
  }
}

onMounted(async () => {
  try {
    const [fetchedMembers, fetchedProjects, fetchedUsers] = await Promise.all([
      projectService.getProjectMembers(),
      projectService.getAll(),
      projectService.getUsers()
    ])
    memberships.value = fetchedMembers
    projects.value = fetchedProjects
    users.value = fetchedUsers
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Failed to load invitations'
  } finally {
    isLoading.value = false
  }
})
</script>

<template>
  <div class="invitations-layout">
    <div class="tasks-page-header">
      <h1>Invitations</h1>
      <span v-if="!isLoading && !errorMessage" class="task-count-badge">
        {{ pendingInvitations.length }} incoming · {{ outgoingInvitations.length }} outgoing
      </span>
    </div>

    <p v-if="actionFeedback" class="save-feedback">{{ actionFeedback }}</p>

    <div v-if="isLoading" class="state-loading">
      <p>Loading invitations... please wait</p>
    </div>

    <div v-else-if="errorMessage" class="state-error">
      <p>{{ errorMessage }}</p>
    </div>

    <template v-else>
      <!-- Incoming Invitations -->
      <section class="invitations-section">
        <div class="invitations-section-header">
          <h2>📥 Incoming Invitations</h2>
          <span class="modal-count-pill">{{ pendingInvitations.length }}</span>
        </div>

        <div v-if="pendingInvitations.length === 0" class="tasks-empty-box compact-invite-empty">
          <span class="tasks-empty-icon">✉️</span>
          <p>No pending incoming invitations right now!</p>
          <span class="sub-hint">When a project leader invites you, it will appear here.</span>
        </div>

        <div v-else class="invitation-list">
          <RouterLink
            v-for="invite in pendingInvitations"
            :key="invite.id"
            :to="`/invitations/${invite.id}`"
            class="invitation-row-card"
          >
            <div class="invitation-row-text">
              <span class="invitation-envelope">💌</span>
              <span>
                <strong>{{ getSenderName(invite.project_id) }}</strong>
                has invited you to join
                <strong>{{ getProjectName(invite.project_id) }}</strong>
              </span>
            </div>
            <span class="view-link">View</span>
          </RouterLink>
        </div>
      </section>

      <!-- Outgoing Invitations (Sent from Projects You Lead) -->
      <section class="invitations-section">
        <div class="invitations-section-header">
          <h2>📤 Outgoing Invitations</h2>
          <span class="modal-count-pill">{{ outgoingInvitations.length }}</span>
        </div>

        <div v-if="outgoingInvitations.length === 0" class="tasks-empty-box compact-invite-empty">
          <span class="tasks-empty-icon">🕊️</span>
          <p>No pending outgoing invitations.</p>
          <span class="sub-hint">
            Invitations you send from your projects will show here until accepted or revoked.
          </span>
        </div>

        <div v-else class="invitation-list">
          <div
            v-for="invite in outgoingInvitations"
            :key="invite.id"
            class="invitation-row-card outgoing-invite-card"
          >
            <div class="invitation-row-text">
              <span class="invitation-envelope">📨</span>
              <span>
                Invited <strong>{{ getInviteeLabel(invite.user_id) }}</strong> to join
                <strong>{{ getProjectName(invite.project_id) }}</strong>
              </span>
            </div>

            <div class="invitation-row-actions">
              <span class="role-badge pending">Pending</span>
              <RouterLink :to="`/projects/${invite.project_id}`" class="view-link">
                Project
              </RouterLink>
              <button
                type="button"
                class="btn-revoke"
                :disabled="revokingId === String(invite.id)"
                @click="handleRevokeOutgoing(invite)"
              >
                {{ revokingId === String(invite.id) ? 'Revoking...' : 'Revoke' }}
              </button>
            </div>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>
