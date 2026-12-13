<script setup lang="ts">
import { ref, computed } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from './stores/authStore'
import projectIcon from './assets/icons/project.png'
import taskIcon from './assets/icons/task.png'
import invitationIcon from './assets/icons/invitation.png'

const appTitle = ref('ProjectHive')
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const isProjectsActive = computed(
  () => route.path === '/' || route.path.startsWith('/projects')
)
const isTasksActive = computed(
  () => route.path === '/my-tasks' || route.path.startsWith('/tasks')
)
const isInvitationsActive = computed(() => route.path.startsWith('/invitations'))
const isSettingsActive = computed(() => route.path === '/settings')

async function handleLogout() {
  await authStore.logout()
  router.push('/login')
}
</script>

<template>
  <header class="top-header">
    <div class="nav-left">
      <RouterLink :to="authStore.isAuthenticated ? '/' : '/login'" class="brand-logo">
        <span class="bee-icon">🐝</span>
        <span>{{ appTitle }}</span>
      </RouterLink>
      <nav v-if="authStore.isAuthenticated" class="nav-links">
        <RouterLink to="/" :class="{ active: isProjectsActive }">
          <img :src="projectIcon" alt="Projects" class="nav-icon" />
          <span>Projects</span>
        </RouterLink>
        <RouterLink to="/my-tasks" :class="{ active: isTasksActive }">
          <img :src="taskIcon" alt="My Tasks" class="nav-icon" />
          <span>My Tasks</span>
        </RouterLink>
        <RouterLink to="/invitations" :class="{ active: isInvitationsActive }">
          <img :src="invitationIcon" alt="Invitations" class="nav-icon" />
          <span>Invitations</span>
        </RouterLink>
      </nav>
    </div>

    <div v-if="authStore.isAuthenticated && authStore.user" class="nav-right-actions">
      <RouterLink to="/settings" class="user-badge" :class="{ active: isSettingsActive }">
        <span>👤</span>
        <span>Logged in: <strong>{{ authStore.user.name }}</strong></span>
      </RouterLink>
      <button type="button" class="btn-logout-nav" @click="handleLogout">
        Log Out
      </button>
    </div>

    <div v-else class="nav-right-actions">
      <RouterLink to="/login" class="btn-secondary-outline btn-sm">Log In</RouterLink>
      <RouterLink to="/register" class="btn-primary btn-sm">Register</RouterLink>
    </div>
  </header>

  <main>
    <RouterView />
  </main>
</template>
