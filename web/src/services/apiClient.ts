const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:3000'
).replace(/\/$/, '')

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

let unauthorizedHandler: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as {
      message?: string | string[]
      error?: string
    }
    if (Array.isArray(data.message) && data.message.length > 0) {
      return data.message.join(', ')
    }
    if (typeof data.message === 'string' && data.message.length > 0) {
      return data.message
    }
    if (typeof data.error === 'string' && data.error.length > 0) {
      return data.error
    }
  } catch {
    // Response body is not JSON
  }
  return `Request failed with status ${response.status}`
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers)
  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include'
  })

  if (!response.ok) {
    const message = await parseErrorMessage(response)
    if (response.status === 401 && unauthorizedHandler && !path.startsWith('/auth/')) {
      unauthorizedHandler()
    }
    throw new ApiError(response.status, message)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}
