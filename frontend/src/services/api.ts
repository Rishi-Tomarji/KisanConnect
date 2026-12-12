import axios, { AxiosInstance, AxiosError, AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import type { AuthTokens } from '../types/auth'
import { handleDemoRequest } from './demoApi'

const rawApiHost = import.meta.env.VITE_API_HOST
const hasExplicitBackend = Boolean(import.meta.env.VITE_API_URL || rawApiHost)
const API_URL =
  import.meta.env.VITE_API_URL ||
  (rawApiHost ? `https://${rawApiHost}/api/v1` : '/api/v1')

class HtmlFallbackError extends Error {
  constructor() {
    super('Received HTML instead of API JSON')
    this.name = 'HtmlFallbackError'
  }
}

class ApiService {
  private client: AxiosInstance
  private tokens: AuthTokens | null = null
  private refreshPromise: Promise<AuthTokens> | null = null
  private demoMode = false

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
      (response) => {
        const contentType = String(response.headers?.['content-type'] || '')
        if (
          contentType.includes('text/html') ||
          (typeof response.data === 'string' && response.data.trimStart().startsWith('<'))
        ) {
          throw new HtmlFallbackError()
        }
        return response
      },
      async (error: AxiosError) => {
        const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined

        if (
          error.response?.status === 401 &&
          originalRequest &&
          !originalRequest._retry &&
          this.tokens?.refreshToken &&
          !this.demoMode
        ) {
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
            window.location.href = `${import.meta.env.BASE_URL}login`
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

  private shouldUseDemoFallback(error: unknown): boolean {
    if (hasExplicitBackend) return false
    if (error instanceof HtmlFallbackError) return true
    if (axios.isAxiosError(error)) {
      if (!error.response) return true
      return error.response.status === 404 || error.response.status >= 500
    }
    return false
  }

  private async runDemo<T>(
    method: string,
    url: string,
    data?: unknown,
    params?: Record<string, unknown>
  ): Promise<AxiosResponse<T>> {
    this.demoMode = true
    const result = (await handleDemoRequest(method, url, data, params)) as T
    return {
      data: result,
      status: 200,
      statusText: 'OK',
      headers: { 'content-type': 'application/json' },
      config: {} as InternalAxiosRequestConfig,
    }
  }

  private async requestWithFallback<T>(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    data?: unknown,
    params?: Record<string, unknown>
  ): Promise<AxiosResponse<T>> {
    if (this.demoMode) {
      return this.runDemo<T>(method, url, data, params)
    }

    try {
      switch (method) {
        case 'GET':
          return await this.client.get<T>(url, { params })
        case 'POST':
          return await this.client.post<T>(url, data)
        case 'PUT':
          return await this.client.put<T>(url, data)
        case 'PATCH':
          return await this.client.patch<T>(url, data)
        case 'DELETE':
          return await this.client.delete<T>(url)
      }
    } catch (error) {
      if (this.shouldUseDemoFallback(error)) {
        return this.runDemo<T>(method, url, data, params)
      }
      throw error
    }
  }

  async get<T>(url: string, params?: Record<string, unknown>) {
    return this.requestWithFallback<T>('GET', url, undefined, params)
  }

  async post<T>(url: string, data?: unknown) {
    return this.requestWithFallback<T>('POST', url, data)
  }

  async put<T>(url: string, data?: unknown) {
    return this.requestWithFallback<T>('PUT', url, data)
  }

  async patch<T>(url: string, data?: unknown) {
    return this.requestWithFallback<T>('PATCH', url, data)
  }

  async delete<T>(url: string) {
    return this.requestWithFallback<T>('DELETE', url)
  }

  async upload<T>(url: string, formData: FormData) {
    if (this.demoMode) {
      return this.runDemo<T>('POST', url, formData)
    }
    try {
      return await this.client.post<T>(url, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    } catch (error) {
      if (this.shouldUseDemoFallback(error)) {
        return this.runDemo<T>('POST', url, formData)
      }
      throw error
    }
  }
}

export const api = new ApiService()
