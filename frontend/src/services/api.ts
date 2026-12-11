import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios'
import type { AuthTokens } from '../types/auth'

const rawApiHost = import.meta.env.VITE_API_HOST
const API_URL =
  import.meta.env.VITE_API_URL ||
  (rawApiHost ? `https://${rawApiHost}/api/v1` : '/api/v1')

class ApiService {
  private client: AxiosInstance
  private tokens: AuthTokens | null = null
  private refreshPromise: Promise<AuthTokens> | null = null

  constructor() {
    this.client = axios.create({
      baseURL: API_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    })

    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        if (this.tokens?.accessToken) {
          config.headers.Authorization = `Bearer ${this.tokens.accessToken}`
        }
        return config
      },
      (error) => Promise.reject(error)
    )

    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

        if (error.response?.status === 401 && !originalRequest._retry && this.tokens?.refreshToken) {
          originalRequest._retry = true

          try {
            if (!this.refreshPromise) {
              this.refreshPromise = this.refreshToken()
            }
            const newTokens = await this.refreshPromise
            this.refreshPromise = null

            originalRequest.headers.Authorization = `Bearer ${newTokens.accessToken}`
            return this.client(originalRequest)
          } catch {
            this.refreshPromise = null
            this.clearTokens()
            window.location.href = '/login'
            return Promise.reject(error)
          }
        }

        return Promise.reject(error)
      }
    )
  }

  setTokens(tokens: AuthTokens) {
    this.tokens = tokens
  }

  clearTokens() {
    this.tokens = null
  }

  private async refreshToken(): Promise<AuthTokens> {
    const response = await axios.post<AuthTokens>(`${API_URL}/auth/refresh`, {
      refreshToken: this.tokens!.refreshToken,
    })
    this.tokens = response.data
    localStorage.setItem('auth_tokens', JSON.stringify(response.data))
    return response.data
  }

  async get<T>(url: string, params?: Record<string, unknown>) {
    const response = await this.client.get<T>(url, { params })
    return response
  }

  async post<T>(url: string, data?: unknown) {
    const response = await this.client.post<T>(url, data)
    return response
  }

  async put<T>(url: string, data?: unknown) {
    const response = await this.client.put<T>(url, data)
    return response
  }

  async patch<T>(url: string, data?: unknown) {
    const response = await this.client.patch<T>(url, data)
    return response
  }

  async delete<T>(url: string) {
    const response = await this.client.delete<T>(url)
    return response
  }

  async upload<T>(url: string, formData: FormData) {
    const response = await this.client.post<T>(url, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response
  }
}

export const api = new ApiService()