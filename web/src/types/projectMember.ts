export type MemberRole = 'leader' | 'member'
export type InvitationStatus = 'pending' | 'accepted' | 'rejected'

export interface ProjectMember {
  id: number
  projectId: number
  userId: number
  role: MemberRole
  status: InvitationStatus
  joinedAt: string | null
}
