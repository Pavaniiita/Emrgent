export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  // Required CSRF defense-in-depth header for state-changing endpoints
  headers.set('X-Requested-With', 'coliving-client');

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include'
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detailMsg =
      Array.isArray(payload?.details) && payload.details.length > 0
        ? payload.details.map((d: { message?: string }) => d.message).filter(Boolean).join('; ')
        : '';
    const baseMsg =
      (payload && (payload.error || payload.message)) ||
      `Request failed with status ${response.status}`;
    throw new Error(detailMsg ? `${baseMsg}: ${detailMsg}` : baseMsg);
  }
  return payload as T;
}
