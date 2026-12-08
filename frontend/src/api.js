// Small fetch wrapper: adds the signed session token to every API request and
// signs the user out when the backend reports that the session has expired.

const SESSION_KEY = 'civicai_user'
export const AUTH_EXPIRED_EVENT = 'civicai:auth-expired'

export function loadSession() {
  try {
    const saved = localStorage.getItem(SESSION_KEY)
    const user = saved ? JSON.parse(saved) : null
    // sessions saved by older versions have no token -> sign in again
    return user && user.token ? user : null
  } catch {
    return null
  }
}

export function saveSession(user) {
  if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user))
  else localStorage.removeItem(SESSION_KEY)
}

export async function apiFetch(url, options = {}) {
  const token = loadSession()?.token
  const headers = new Headers(options.headers || {})
  if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`)
  const res = await fetch(url, { ...options, headers })
  if (res.status === 401 && res.headers.get('X-Auth-Expired')) {
    window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT))
  }
  return res
}

// JSON POST/PUT/DELETE helper
export function apiJson(url, method, data) {
  return apiFetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data ?? {}),
  })
}
