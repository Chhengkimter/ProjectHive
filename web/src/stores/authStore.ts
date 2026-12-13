import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { authService, type LoginInput, type RegisterInput } from '../services/authService'
import { useProjectStore } from './projectStore'
import type { User } from '../types/user'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const isInitialized = ref(false)
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const isAuthenticated = computed(() => user.value !== null)

  let initPromise: Promise<void> | null = null

  async function fetchCurrentUser(): Promise<void> {
    if (initPromise) return initPromise
    initPromise = (async () => {
      isLoading.value = true
      try {
        const res = await authService.me()
        user.value = res.user
      } catch {
        user.value = null
      } finally {
        isInitialized.value = true
        isLoading.value = false
        initPromise = null
      }
    })()
    return initPromise
  }

  async function login(input: LoginInput): Promise<User> {
    isLoading.value = true
    error.value = null
    try {
      const res = await authService.login(input)
      user.value = res.user
      isInitialized.value = true
      return res.user
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Login failed'
      throw err
    } finally {
      isLoading.value = false
    }
  }

  async function register(input: RegisterInput): Promise<User> {
    isLoading.value = true
    error.value = null
    try {
      const res = await authService.register(input)
      user.value = res.user
      isInitialized.value = true
      return res.user
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Registration failed'
      throw err
    } finally {
      isLoading.value = false
    }
  }

  function clearSession() {
    user.value = null
    const projectStore = useProjectStore()
    projectStore.projects = []
    projectStore.memberships = []
    projectStore.currentProject = null
  }

  async function logout(): Promise<void> {
    try {
      await authService.logout()
    } finally {
      clearSession()
    }
  }

  return {
    user,
    isInitialized,
    isLoading,
    error,
    isAuthenticated,
    fetchCurrentUser,
    login,
    register,
    logout,
    clearSession
  }
})
