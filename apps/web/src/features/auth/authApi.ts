import { apiRequest } from '../../lib/api/client';
import type { User } from '../../lib/api/types';

export const authKeys = {
  me: ['auth', 'me'] as const,
};

export interface AuthResponse {
  user: User;
}

export function fetchCurrentUser(signal?: AbortSignal): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/me', { signal });
}

export function loginUser(input: { email: string; password: string }): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: input,
  });
}

export function registerUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: input,
  });
}

export function logoutUser(): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/api/auth/logout', {
    method: 'POST',
  });
}
