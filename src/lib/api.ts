/** All calls to the CheatSniper API: cookies travel by themselves, changes also send the CSRF token. */

export class ApiError extends Error {
  status: number
  code: string
  retryAfter?: number

  constructor(status: number, code: string, retryAfter?: number) {
    super(code)
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
  }
}

let csrf = ''
let onSignedOut: () => void = () => {}

export const setCsrf = (token: string) => {
  csrf = token
}
export const whenSignedOut = (listener: () => void) => {
  onSignedOut = listener
}

type Options = {
  method?: string
  body?: unknown
  headers?: Record<string, string>
  signal?: AbortSignal
}

async function send(path: string, options: Options): Promise<Response> {
  const headers: Record<string, string> = { ...options.headers }
  // A form, used for files, sets its own content type.
  const form = options.body instanceof FormData ? options.body : undefined
  if (options.body !== undefined && !form) headers['Content-Type'] = 'application/json'
  if (options.method && options.method !== 'GET') headers['X-CSRF-Token'] = csrf
  try {
    return await fetch(`/api/v1${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: form ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
      signal: options.signal,
      cache: 'no-store',
    })
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error
    throw new ApiError(0, 'offline')
  }
}

let refreshing: Promise<boolean> | null = null

/** One refresh at a time, across tabs too: a refresh token used twice ends the session. */
function refresh(): Promise<boolean> {
  const renew = async () => {
    // Another tab may have renewed the cookies while this one waited.
    const current = await send('/auth/me', {})
    const response = current.ok ? current : await send('/auth/refresh', { method: 'POST' })
    if (!response.ok) return false
    csrf = ((await response.json()) as { csrf_token: string }).csrf_token
    return true
  }
  refreshing ??= (async () => {
    try {
      return navigator.locks
        ? await navigator.locks.request('cheatsniper-refresh', renew)
        : await renew()
    } finally {
      refreshing = null
    }
  })()
  return refreshing
}

async function failure(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as { code?: string } | null
  const wait = Number(response.headers.get('Retry-After')) || undefined
  return new ApiError(response.status, body?.code ?? 'internal_error', wait)
}

/** The response, after one renewal of an expired token if that is what it takes. */
async function checked(path: string, options: Options): Promise<Response> {
  let response = await send(path, options)
  // Sign-in and sign-out speak for themselves; everything else renews an expired token once.
  if (response.status === 401 && path !== '/auth/login' && path !== '/auth/logout') {
    if (!(await refresh())) {
      onSignedOut()
      throw await failure(response)
    }
    response = await send(path, options)
  }
  if (!response.ok) throw await failure(response)
  return response
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const response = await checked(path, options)
  return (response.status === 204 ? undefined : await response.json()) as T
}

/** A file the API builds. The token goes with it, as some downloads record that they happened. */
export async function apiFile(path: string): Promise<Blob> {
  return (await checked(path, { headers: { 'X-CSRF-Token': csrf } })).blob()
}
