<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/authStore'

const router = useRouter()
const authStore = useAuthStore()

const user = computed(() => authStore.user)
const isLoggingOut = ref(false)

async function handleLogout() {
  isLoggingOut.value = true
  try {
    await authStore.logout()
    router.push('/login')
  } finally {
    isLoggingOut.value = false
  }
}
</script>

<template>
  <div class="settings-layout">
    <div class="tasks-page-header">
      <h1>User Settings</h1>
    </div>

    <div v-if="!user" class="state-error">
      <p>Unable to load user profile.</p>
    </div>

    <div v-else class="card settings-card">
      <div class="profile-info-list">
        <div class="profile-row">
          <span class="profile-label">User Name :</span>
          <span class="profile-value">{{ user.name }}</span>
        </div>
        <div class="profile-row">
          <span class="profile-label">Email Registered :</span>
          <span class="profile-value">{{ user.email }}</span>
        </div>
        <div class="profile-row">
          <span class="profile-label">Account Type :</span>
          <span class="profile-value">{{ user.isAdmin ? 'Administrator' : 'Student Member' }}</span>
        </div>
      </div>

      <div class="settings-actions">
        <button
          type="button"
          class="btn-reject"
          :disabled="isLoggingOut"
          @click="handleLogout"
        >
          {{ isLoggingOut ? 'Logging out...' : 'Log Out' }}
        </button>
      </div>
    </div>
  </div>
</template>
