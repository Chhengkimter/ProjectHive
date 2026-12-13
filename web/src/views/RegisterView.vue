<script setup lang="ts">
import { reactive, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/authStore'

const router = useRouter()
const authStore = useAuthStore()

const form = reactive({
  name: '',
  email: '',
  password: '',
  confirmPassword: ''
})

const errors = reactive({
  name: '',
  email: '',
  password: '',
  confirmPassword: ''
})

const submitError = ref<string | null>(null)
const isSubmitting = ref(false)

function validateForm(): boolean {
  let valid = true
  errors.name = ''
  errors.email = ''
  errors.password = ''
  errors.confirmPassword = ''

  if (!form.name.trim()) {
    errors.name = 'Full name is required'
    valid = false
  } else if (form.name.trim().length < 2) {
    errors.name = 'Name must be at least 2 characters'
    valid = false
  }

  const trimmedEmail = form.email.trim()
  if (!trimmedEmail) {
    errors.email = 'Email is required'
    valid = false
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address'
    valid = false
  }

  if (!form.password) {
    errors.password = 'Password is required'
    valid = false
  } else if (form.password.length < 8) {
    errors.password = 'Password must be at least 8 characters'
    valid = false
  }

  if (form.confirmPassword !== form.password) {
    errors.confirmPassword = 'Passwords do not match'
    valid = false
  }

  return valid
}

async function handleSubmit() {
  submitError.value = null
  if (!validateForm()) return

  isSubmitting.value = true
  try {
    await authStore.register({
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password
    })
    router.push('/')
  } catch (err) {
    submitError.value = err instanceof Error ? err.message : 'Registration failed'
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="auth-container">
    <div class="auth-card">
      <div class="auth-header">
        <h1>🐝 Create Account</h1>
        <p>Join ProjectHive to collaborate on team projects</p>
      </div>

      <div v-if="submitError" class="state-error banner">
        <p>{{ submitError }}</p>
      </div>

      <form @submit.prevent="handleSubmit" novalidate>
        <div class="form-group" :class="{ 'has-error': errors.name }">
          <label for="reg-name">Full Name <span class="required">*</span></label>
          <input
            id="reg-name"
            v-model="form.name"
            type="text"
            autocomplete="name"
            placeholder="e.g. Sokha Lim"
          />
          <span v-if="errors.name" class="error-msg">{{ errors.name }}</span>
        </div>

        <div class="form-group" :class="{ 'has-error': errors.email }">
          <label for="reg-email">Email <span class="required">*</span></label>
          <input
            id="reg-email"
            v-model="form.email"
            type="email"
            autocomplete="email"
            placeholder="you@itc.edu.kh"
          />
          <span v-if="errors.email" class="error-msg">{{ errors.email }}</span>
        </div>

        <div class="form-group" :class="{ 'has-error': errors.password }">
          <label for="reg-password">Password <span class="required">*</span></label>
          <input
            id="reg-password"
            v-model="form.password"
            type="password"
            autocomplete="new-password"
            placeholder="Minimum 8 characters"
          />
          <span v-if="errors.password" class="error-msg">{{ errors.password }}</span>
        </div>

        <div class="form-group" :class="{ 'has-error': errors.confirmPassword }">
          <label for="reg-confirm">Confirm Password <span class="required">*</span></label>
          <input
            id="reg-confirm"
            v-model="form.confirmPassword"
            type="password"
            autocomplete="new-password"
            placeholder="Re-enter your password"
          />
          <span v-if="errors.confirmPassword" class="error-msg">{{ errors.confirmPassword }}</span>
        </div>

        <button
          type="submit"
          class="btn-primary auth-submit-btn"
          :disabled="isSubmitting"
        >
          {{ isSubmitting ? 'Creating account...' : 'Register' }}
        </button>
      </form>

      <p class="auth-footer">
        Already have an account?
        <RouterLink to="/login">Log in</RouterLink>
      </p>
    </div>
  </div>
</template>
