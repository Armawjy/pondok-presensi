import type { LoginPayload, LoginResponse, User } from '../types/auth'
import { api, ensureCsrfCookie } from './api'

export async function loginRequest(payload: LoginPayload): Promise<LoginResponse> {
  await ensureCsrfCookie()
  const { data } = await api.post<LoginResponse>('/auth/login', payload)
  return data
}

export async function logoutRequest(): Promise<void> {
  await api.post('/auth/logout')
}

export async function fetchMeRequest(): Promise<User> {
  const { data } = await api.get<{ user: User }>('/auth/me')
  return data.user
}

export async function updateProfileRequest(formData: FormData): Promise<{ message: string; user: User }> {
  const { data } = await api.post<{ message: string; user: User }>('/auth/profile', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function deleteProfileAvatarRequest(): Promise<{ message: string; user: User }> {
  const { data } = await api.delete<{ message: string; user: User }>('/auth/profile/avatar')
  return data
}
