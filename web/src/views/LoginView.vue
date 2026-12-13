<script setup lang="ts">
import { reactive, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/authStore'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const form = reactive({
  email: '',
  password: ''
})

const errors = reactive({
  email: '',
  password: ''
})

const submitError = ref<string | null>(null)
const isSubmitting = ref(false)

function validateForm(): boolean {
  let valid = true
  errors.email = ''
  errors.password = ''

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
  }

  return valid
}

async function handleSubmit() {
  submitError.value = null
  if (!validateForm()) return

  isSubmitting.value = true
  try {
    await authStore.login({
      email: form.email.trim(),
      password: form.password
    })
    const redirect = route.query.redirect
    const safeRedirect =
      typeof redirect === 'string' &&
      redirect.startsWith('/') &&
      !redirect.startsWith('//')
        ? redirect
        : '/'
    router.push(safeRedirect)
  } catch (err) {
    submitError.value = err instanceof Error ? err.message : 'Invalid email or password'
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="auth-container">
    <div class="auth-card">
      <div class="auth-header">
        <h1>🐝 Welcome Back</h1>
        <p>Log in to manage your ProjectHive workspaces</p>
      </div>

      <div v-if="submitError" class="state-error banner">
        <p>{{ submitError }}</p>
      </div>

      <form @submit.prevent="handleSubmit" novalidate>
        <div class="form-group" :class="{ 'has-error': errors.email }">
          <label for="login-email">Email <span class="required">*</span></label>
          <input
            id="login-email"
            v-model="form.email"
            type="email"
            autocomplete="email"
            placeholder="you@itc.edu.kh"
          />
          <span v-if="errors.email" class="error-msg">{{ errors.email }}</span>
        </div>

        <div class="form-group" :class="{ 'has-error': errors.password }">
          <label for="login-password">Password <span class="required">*</span></label>
          <input
            id="login-password"
            v-model="form.password"
            type="password"
            autocomplete="current-password"
            placeholder="Enter your password"
          />
          <span v-if="errors.password" class="error-msg">{{ errors.password }}</span>
        </div>

        <button
          type="submit"
          class="btn-primary auth-submit-btn"
          :disabled="isSubmitting"
        >
          {{ isSubmitting ? 'Logging in...' : 'Log In' }}
        </button>
      </form>

      <p class="auth-footer">
        New to ProjectHive?
        <RouterLink to="/register">Create an account</RouterLink>
      </p>
    </div>
  </div>
</template>
