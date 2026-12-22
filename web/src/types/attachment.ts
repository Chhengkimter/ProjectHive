export interface AttachmentUploader {
  id: number
  name: string
  email: string
}

export interface Attachment {
  id: number
  projectId: number
  uploadedById: number
  fileName: string
  filePath: string
  mimeType: string
  size: number
  uploadedAt: string
  uploadedBy?: AttachmentUploader
}
