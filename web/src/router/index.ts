import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '../stores/authStore'
import { useProjectStore } from '../stores/projectStore'
import { projectService } from '../services/projectService'
import LoginView from '../views/LoginView.vue'
import RegisterView from '../views/RegisterView.vue'
import ProjectDashboardView from '../views/ProjectDashboardView.vue'
import CreateProjectView from '../views/CreateProjectView.vue'
import ProjectDetailView from '../views/ProjectDetailView.vue'
import CreateTaskView from '../views/CreateTaskView.vue'
import MyTasksView from '../views/MyTasksView.vue'
import TaskDetailView from '../views/TaskDetailView.vue'
import InvitationsView from '../views/InvitationsView.vue'
import InvitationDetailView from '../views/InvitationDetailView.vue'
import UserSettingsView from '../views/UserSettingsView.vue'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    guestOnly?: boolean
    requiresLeader?: boolean
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { guestOnly: true }
  },
  {
    path: '/register',
    name: 'register',
    component: RegisterView,
    meta: { guestOnly: true }
  },
  {
    path: '/',
    name: 'dashboard',
    component: ProjectDashboardView,
    meta: { requiresAuth: true }
  },
  {
    path: '/projects/new',
    name: 'create-project',
    component: CreateProjectView,
    meta: { requiresAuth: true }
  },
  {
    path: '/projects/:id',
    name: 'project-detail',
    component: ProjectDetailView,
    props: true,
    meta: { requiresAuth: true }
  },
  {
    path: '/projects/:id/tasks/new',
    name: 'create-task',
    component: CreateTaskView,
    props: true,
    meta: { requiresAuth: true, requiresLeader: true }
  },
  {
    path: '/my-tasks',
    name: 'my-tasks',
    component: MyTasksView,
    meta: { requiresAuth: true }
  },
  {
    path: '/tasks/:id',
    name: 'task-detail',
    component: TaskDetailView,
    props: true,
    meta: { requiresAuth: true }
  },
  {
    path: '/invitations',
    name: 'invitations',
    component: InvitationsView,
    meta: { requiresAuth: true }
  },
  {
    path: '/invitations/:id',
    name: 'invitation-detail',
    component: InvitationDetailView,
    props: true,
    meta: { requiresAuth: true }
  },
  {
    path: '/settings',
    name: 'settings',
    component: UserSettingsView,
    meta: { requiresAuth: true }
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

router.beforeEach(async (to) => {
  const authStore = useAuthStore()

  if (!authStore.isInitialized) {
    await authStore.fetchCurrentUser()
  }

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return {
      name: 'login',
      query: to.fullPath !== '/' ? { redirect: to.fullPath } : undefined
    }
  }

  if (to.meta.guestOnly && authStore.isAuthenticated) {
    return { name: 'dashboard' }
  }

  if (to.meta.requiresLeader && authStore.user && !authStore.user.isAdmin) {
    const projectId = Number(to.params.id)
    if (!Number.isInteger(projectId) || projectId <= 0) {
      return { name: 'dashboard' }
    }

    const projectStore = useProjectStore()
    let membership = projectStore.memberships.find(
      (m) => m.projectId === projectId && m.userId === authStore.user?.id
    )

    if (!membership) {
      try {
        const fetched = await projectService.getProjectMembers(projectId)
        membership = fetched.find((m) => m.userId === authStore.user?.id)
      } catch {
        return { name: 'dashboard' }
      }
    }

    if (!membership || membership.status !== 'accepted' || membership.role !== 'leader') {
      return { name: 'project-detail', params: { id: String(projectId) } }
    }
  }

  return true
})

export default router
