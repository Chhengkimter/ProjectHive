<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import { projectService } from '../services/projectService'
import type { User } from '../types/user'

const currentUserId = 1

const user = ref<User | null>(null)
const isLoading = ref(true)
const errorMessage = ref<string | null>(null)

const showPasswordForm = ref(false)
const passwordSavedMessage = ref<string | null>(null)
const isLoggedOutDemo = ref(false)

const passwordForm = reactive({
  newPassword: '',
  confirmPassword: ''
})

const passwordErrors = reactive({
  newPassword: '',
  confirmPassword: ''
})

function validatePasswordForm(): boolean {
  let valid = true
  passwordErrors.newPassword = ''
  passwordErrors.confirmPassword = ''

  if (!passwordForm.newPassword) {
    passwordErrors.newPassword = 'New password is required'
    valid = false
  } else if (passwordForm.newPassword.length < 8) {
    passwordErrors.newPassword = 'Password must be at least 8 characters'
    valid = false
  }

  if (passwordForm.confirmPassword !== passwordForm.newPassword) {
    passwordErrors.confirmPassword = 'Passwords do not match'
    valid = false
  }

  return valid
}

function handlePasswordReset() {
  passwordSavedMessage.value = null
  if (!validatePasswordForm()) return

  passwordForm.newPassword = ''
  passwordForm.confirmPassword = ''
  showPasswordForm.value = false
  passwordSavedMessage.value = 'Password updated in prototype session!'
}

onMounted(async () => {
  try {
    user.value = await projectService.getUserById(currentUserId)
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Failed to load profile'
  } finally {
    isLoading.value = false
  }
})
</script>

<template>
  <div class="settings-layout">
    <div class="tasks-page-header">
      <h1>User Settings</h1>
    </div>

    <div v-if="isLoading" class="state-loading">
      <p>Loading user profile... please wait</p>
    </div>

    <div v-else-if="errorMessage || !user" class="state-error">
      <p>{{ errorMessage || 'Unable to load user profile.' }}</p>
    </div>

    <div v-else-if="isLoggedOutDemo" class="card settings-card logged-out-card">
      <h2>👋 Signed Out (Prototype Preview)</h2>
      <p>
        Full JWT registration, login, and logout will connect to the NestJS API in Milestone 3.
      </p>
      <div class="button-group">
        <button type="button" class="btn-primary" @click="isLoggedOutDemo = false">
          Log Back In as {{ user.name }}
        </button>
        <RouterLink to="/" class="btn-secondary">
          Go to Dashboard
        </RouterLink>
      </div>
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
      </div>

      <p v-if="passwordSavedMessage" class="save-feedback">{{ passwordSavedMessage }}</p>

      <form
        v-if="showPasswordForm"
        class="password-reset-box"
        @submit.prevent="handlePasswordReset"
        novalidate
      >
        <h3>Reset Password</h3>
        <div class="form-row">
          <div class="form-group" :class="{ 'has-error': passwordErrors.newPassword }">
            <label for="new-password">New Password <span class="required">*</span></label>
            <input
              id="new-password"
              v-model="passwordForm.newPassword"
              type="password"
              placeholder="Minimum 8 characters"
            />
            <span v-if="passwordErrors.newPassword" class="error-msg">
              {{ passwordErrors.newPassword }}
            </span>
          </div>

          <div class="form-group" :class="{ 'has-error': passwordErrors.confirmPassword }">
            <label for="confirm-password">Confirm Password <span class="required">*</span></label>
            <input
              id="confirm-password"
              v-model="passwordForm.confirmPassword"
              type="password"
              placeholder="Re-enter new password"
            />
            <span v-if="passwordErrors.confirmPassword" class="error-msg">
              {{ passwordErrors.confirmPassword }}
            </span>
          </div>
        </div>

        <div class="form-actions">
          <button type="button" class="btn-cancel" @click="showPasswordForm = false">
            Cancel
          </button>
          <button type="submit" class="btn-primary">
            Save Password
          </button>
        </div>
      </form>

      <div class="settings-actions">
        <button
          type="button"
          class="btn-secondary-outline"
          @click="showPasswordForm = !showPasswordForm"
        >
          Reset Password
        </button>
        <button
          type="button"
          class="btn-reject"
          @click="isLoggedOutDemo = true"
        >
          Log Out
        </button>
      </div>
    </div>
  </div>
</template>
