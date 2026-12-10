import { apiRequest } from './apiClient'
import type { User } from '../types/user'

export interface LoginInput {
  email: string
  password: string
}

export interface RegisterInput {
  name: string
  email: string
  password: string
}

export interface AuthResponse {
  user: User
}

export const authService = {
  register(input: RegisterInput): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(input)
    })
  },

  login(input: LoginInput): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(input)
    })
  },

  logout(): Promise<void> {
    return apiRequest<void>('/auth/logout', {
      method: 'POST'
    })
  },

  me(): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/auth/me')
  }
}
