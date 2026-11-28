export type MemberRole = 'leader' | 'member'
export type InvitationStatus = 'pending' | 'accepted' | 'rejected'

export interface ProjectMember {
  id: number | string
  project_member_id?: number
  project_id: number | string
  user_id: number | string
  role: MemberRole | string
  status: InvitationStatus | string
  joined_at: string | null
}
