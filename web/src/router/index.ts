import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import ProjectDashboardView from '../views/ProjectDashboardView.vue'
import CreateProjectView from '../views/CreateProjectView.vue'
import ProjectDetailView from '../views/ProjectDetailView.vue'
import CreateTaskView from '../views/CreateTaskView.vue'
import MyTasksView from '../views/MyTasksView.vue'
import TaskDetailView from '../views/TaskDetailView.vue'
import InvitationsView from '../views/InvitationsView.vue'
import InvitationDetailView from '../views/InvitationDetailView.vue'
import UserSettingsView from '../views/UserSettingsView.vue'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'dashboard',
    component: ProjectDashboardView
  },
  {
    path: '/projects/new',
    name: 'create-project',
    component: CreateProjectView
  },
  {
    path: '/projects/:id',
    name: 'project-detail',
    component: ProjectDetailView,
    props: true
  },
  {
    path: '/projects/:id/tasks/new',
    name: 'create-task',
    component: CreateTaskView,
    props: true
  },
  {
    path: '/my-tasks',
    name: 'my-tasks',
    component: MyTasksView
  },
  {
    path: '/tasks/:id',
    name: 'task-detail',
    component: TaskDetailView,
    props: true
  },
  {
    path: '/invitations',
    name: 'invitations',
    component: InvitationsView
  },
  {
    path: '/invitations/:id',
    name: 'invitation-detail',
    component: InvitationDetailView,
    props: true
  },
  {
    path: '/settings',
    name: 'settings',
    component: UserSettingsView
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

export default router
