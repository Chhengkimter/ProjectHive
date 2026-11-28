<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { projectService } from '../services/projectService'
import { useProjectStore } from '../stores/projectStore'
import type { ProjectMember } from '../types/projectMember'
import type { Project } from '../types/project'
import type { User } from '../types/user'

const props = defineProps<{
  id: string
}>()

const router = useRouter()
const projectStore = useProjectStore()

const invitation = ref<ProjectMember | null>(null)
const project = ref<Project | null>(null)
const users = ref<User[]>([])
const isLoading = ref(true)
const isResponding = ref(false)
const errorMessage = ref<string | null>(null)

const senderName = computed(() => {
  if (!project.value) return 'Project Leader'
  const sender = users.value.find(
    (u) =>
      String(u.id) === String(project.value?.created_by) ||
      String(u.user_id) === String(project.value?.created_by)
  )
  return sender ? sender.name : 'Project Leader'
})

async function loadInvitation() {
  isLoading.value = true
  errorMessage.value = null
  try {
    const inv = await projectService.getProjectMemberById(props.id)
    invitation.value = inv
    const [proj, fetchedUsers] = await Promise.all([
      projectService.getById(inv.project_id),
      projectService.getUsers()
    ])
    project.value = proj
    users.value = fetchedUsers
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Invitation not found'
  } finally {
    isLoading.value = false
  }
}

async function respond(decision: 'accepted' | 'rejected') {
  if (!invitation.value || !project.value) return
  isResponding.value = true
  errorMessage.value = null
  try {
    await projectService.updateProjectMember(invitation.value.id, {
      status: decision,
      joined_at: decision === 'accepted' ? new Date().toISOString() : null
    })
    await projectStore.fetchProjects()
    if (decision === 'accepted') {
      router.push(`/projects/${project.value.id}`)
    } else {
      router.push('/invitations')
    }
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Failed to respond to invitation'
  } finally {
    isResponding.value = false
  }
}

onMounted(() => {
  loadInvitation()
})

watch(
  () => props.id,
  () => {
    loadInvitation()
  }
)
</script>

<template>
  <div class="invitation-detail-layout">
    <RouterLink to="/invitations" class="back-link">
      ← Back to Invitations
    </RouterLink>

    <div v-if="isLoading" class="state-loading">
      <p>Loading invitation details... please wait</p>
    </div>

    <div v-else-if="errorMessage || !invitation || !project" class="state-error detail-error-container">
      <h3>Oops! Invitation Not Found</h3>
      <p>{{ errorMessage || 'This invitation could not be loaded.' }}</p>
      <RouterLink to="/invitations" class="btn-secondary">
        Return to Invitations
      </RouterLink>
    </div>

    <div v-else class="invitation-detail-wrapper">
      <div class="invitation-sender-banner">
        <span class="sender-label">Invited by</span>
        <strong class="sender-name">{{ senderName }}</strong>
      </div>

      <section class="project-summary-card">
        <div class="project-info-block">
          <h1 class="project-detail-title">{{ project.name }}</h1>
          <div class="project-dates-badge">
            <span>{{ project.start_date || 'N/A' }} – {{ project.end_date || 'N/A' }}</span>
          </div>
          <p class="project-detail-desc">{{ project.description }}</p>
        </div>

        <div v-if="project.scope" class="project-scope-box">
          <div class="scope-header">
            <span class="scope-badge">📜 Project Scope</span>
            <span class="scope-leaf">🍃</span>
          </div>
          <p class="scope-text">{{ project.scope }}</p>
        </div>
      </section>

      <div v-if="invitation.status === 'pending'" class="invitation-actions">
        <button
          type="button"
          class="btn-reject"
          :disabled="isResponding"
          @click="respond('rejected')"
        >
          Reject
        </button>
        <button
          type="button"
          class="btn-primary"
          :disabled="isResponding"
          @click="respond('accepted')"
        >
          Accept
        </button>
      </div>

      <div v-else class="invitation-responded-note">
        You have already marked this invitation as <strong>{{ invitation.status }}</strong>.
      </div>
    </div>
  </div>
</template>
