export type TaskStatus = 'pending' | 'in_progress' | 'complete'

export interface Task {
  id: number
  milestoneId: number
  assignedToId: number | null
  title: string
  description: string
  deadline: string
  status: TaskStatus
}

export function formatTaskStatus(status: TaskStatus | string): string {
  if (status === 'in_progress') return 'In Progress'
  if (status === 'complete') return 'Complete'
  return 'Pending'
}
