import type { Milestone } from './milestone'
import type { ProjectMember } from './projectMember'

export interface Project {
  id: number
  name: string
  description: string
  scope: string
  startDate: string
  endDate: string
  createdById: number
  milestones?: Milestone[]
  members?: ProjectMember[]
}
