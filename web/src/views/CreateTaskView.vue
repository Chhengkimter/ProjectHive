<script setup lang="ts">
import { reactive, ref, onMounted, computed } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { projectService } from '../services/projectService'
import { getTodayDateString, isPastDate } from '../utils/date'
import type { Milestone } from '../types/milestone'
import type { User } from '../types/user'
import type { ProjectMember } from '../types/projectMember'
import type { Project } from '../types/project'

const props = defineProps<{
  id: string
}>()

const route = useRoute()
const router = useRouter()

const project = ref<Project | null>(null)
const milestones = ref<Milestone[]>([])
const members = ref<ProjectMember[]>([])
const users = ref<User[]>([])
const isLoading = ref(true)
const loadError = ref<string | null>(null)

const form = reactive({
  milestone_id: '',
  title: '',
  assigned_to: '',
  description: '',
  deadline: ''
})

const errors = reactive({
  milestone_id: '',
  title: '',
  assigned_to: '',
  description: '',
  deadline: ''
})

const isSubmitting = ref(false)
const submitError = ref<string | null>(null)
const todayDate = computed(() => getTodayDateString())

const assignableUsers = computed(() => {
  const acceptedIds = new Set(
    members.value
      .filter((m) => m.status === 'accepted')
      .map((m) => String(m.user_id))
  )
  if (project.value?.created_by) {
    acceptedIds.add(String(project.value.created_by))
  }
  return users.value.filter(
    (u) => acceptedIds.has(String(u.id)) || acceptedIds.has(String(u.user_id))
  )
})

function validateForm(): boolean {
  let isValid = true

  errors.milestone_id = ''
  errors.title = ''
  errors.assigned_to = ''
  errors.description = ''
  errors.deadline = ''

  if (!form.milestone_id) {
    errors.milestone_id = 'Please select a milestone'
    isValid = false
  }

  if (!form.title.trim()) {
    errors.title = 'Task name is required'
    isValid = false
  } else if (form.title.trim().length < 3) {
    errors.title = 'Task name must be at least 3 characters'
    isValid = false
  }

  if (!form.assigned_to) {
    errors.assigned_to = 'Please assign a team member'
    isValid = false
  }

  if (!form.description.trim()) {
    errors.description = 'Description is required'
    isValid = false
  }

  if (!form.deadline) {
    errors.deadline = 'Deadline is required'
    isValid = false
  } else if (isPastDate(form.deadline)) {
    errors.deadline = 'Deadline cannot be set in the past'
    isValid = false
  }

  return isValid
}

async function handleSubmit() {
  submitError.value = null
  if (!validateForm()) {
    return
  }

  isSubmitting.value = true
  try {
    const numericMilestone = Number(form.milestone_id)
    const numericAssignee = Number(form.assigned_to)

    await projectService.createTask({
      milestone_id: Number.isNaN(numericMilestone) ? form.milestone_id : numericMilestone,
      title: form.title.trim(),
      description: form.description.trim(),
      deadline: form.deadline,
      status: 'pending',
      assigned_to: Number.isNaN(numericAssignee) ? form.assigned_to : numericAssignee
    })

    router.push(`/projects/${props.id}`)
  } catch (err) {
    submitError.value = err instanceof Error ? err.message : 'Failed to create task'
  } finally {
    isSubmitting.value = false
  }
}

onMounted(async () => {
  try {
    const [fetchedProject, fetchedMilestones, fetchedMembers, fetchedUsers] = await Promise.all([
      projectService.getById(props.id),
      projectService.getMilestones(props.id),
      projectService.getProjectMembers(props.id),
      projectService.getUsers()
    ])

    project.value = fetchedProject
    milestones.value = fetchedMilestones
    members.value = fetchedMembers
    users.value = fetchedUsers

    const queryMilestone = route.query.milestoneId
    if (typeof queryMilestone === 'string' && queryMilestone) {
      form.milestone_id = queryMilestone
    } else if (fetchedMilestones.length > 0) {
      form.milestone_id = String(fetchedMilestones[0].id)
    }
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : 'Failed to load project info'
  } finally {
    isLoading.value = false
  }
})
</script>

<template>
  <div class="create-project-container">
    <RouterLink :to="`/projects/${props.id}`" class="back-link">
      ← Back to Project
    </RouterLink>

    <div v-if="isLoading" class="state-loading">
      <p>Loading task form... please wait</p>
    </div>

    <div v-else-if="loadError" class="state-error">
      <p>{{ loadError }}</p>
    </div>

    <div v-else-if="milestones.length === 0" class="card form-card">
      <h2>No Milestones Yet</h2>
      <p>Please add at least one milestone to this project before creating tasks.</p>
      <RouterLink :to="`/projects/${props.id}`" class="btn-primary">
        Return to Project
      </RouterLink>
    </div>

    <div v-else class="card form-card">
      <div class="form-header">
        <h2>Create New Task</h2>
        <p v-if="project">{{ project.name }}</p>
      </div>

      <div v-if="submitError" class="state-error banner">
        <p>{{ submitError }}</p>
      </div>

      <form @submit.prevent="handleSubmit" novalidate>
        <div class="form-group" :class="{ 'has-error': errors.milestone_id }">
          <label for="milestone">Milestone <span class="required">*</span></label>
          <select id="milestone" v-model="form.milestone_id">
            <option value="" disabled>Select milestone</option>
            <option v-for="m in milestones" :key="m.id" :value="String(m.id)">
              {{ m.name }}
            </option>
          </select>
          <span v-if="errors.milestone_id" class="error-msg">{{ errors.milestone_id }}</span>
        </div>

        <div class="form-group" :class="{ 'has-error': errors.title }">
          <label for="title">Task Name <span class="required">*</span></label>
          <input
            id="title"
            v-model="form.title"
            type="text"
            placeholder="What needs to be done?"
          />
          <span v-if="errors.title" class="error-msg">{{ errors.title }}</span>
        </div>

        <div class="form-group" :class="{ 'has-error': errors.assigned_to }">
          <label for="assigned_to">Member Assigned <span class="required">*</span></label>
          <select id="assigned_to" v-model="form.assigned_to">
            <option value="" disabled>Select team member</option>
            <option
              v-for="user in assignableUsers"
              :key="user.id"
              :value="String(user.user_id ?? user.id)"
            >
              {{ user.name }} ({{ user.email }})
            </option>
          </select>
          <span v-if="errors.assigned_to" class="error-msg">{{ errors.assigned_to }}</span>
        </div>

        <div class="form-group" :class="{ 'has-error': errors.description }">
          <label for="description">Description <span class="required">*</span></label>
          <textarea
            id="description"
            v-model="form.description"
            rows="3"
            placeholder="Describe acceptance criteria or task details..."
          ></textarea>
          <span v-if="errors.description" class="error-msg">{{ errors.description }}</span>
        </div>

        <div class="form-group" :class="{ 'has-error': errors.deadline }">
          <label for="deadline">Deadline <span class="required">*</span></label>
          <input id="deadline" v-model="form.deadline" type="date" :min="todayDate" />
          <span v-if="errors.deadline" class="error-msg">{{ errors.deadline }}</span>
        </div>

        <div class="form-actions">
          <RouterLink :to="`/projects/${props.id}`" class="btn-cancel">Cancel</RouterLink>
          <button type="submit" class="btn-primary" :disabled="isSubmitting">
            <span v-if="isSubmitting">Creating...</span>
            <span v-else>+ Create</span>
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
