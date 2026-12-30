export type SystemState = 'ok' | 'unavailable' | 'offline'

/** API-124. A reply that is not the expected one counts as unavailable. */
export async function fetchReadiness(signal?: AbortSignal): Promise<SystemState> {
  try {
    const response = await fetch('/api/v1/health/ready', { signal, cache: 'no-store' })
    if (!response.ok) return 'unavailable'
    const body: unknown = await response.json()
    return (body as { status?: string } | null)?.status === 'ok' ? 'ok' : 'unavailable'
  } catch (error) {
    // A reply that is not JSON is a fault on the server; anything else never reached it.
    return error instanceof SyntaxError ? 'unavailable' : 'offline'
  }
}
