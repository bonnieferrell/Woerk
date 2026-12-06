/**
 * The API base URL from VITE_API_URL, or null to use the in-memory demo store.
 * Takes the environment as a parameter so it can be tested.
 */
export function readApiBaseUrl(env: { VITE_API_URL?: string }): string | null {
  const value = env.VITE_API_URL?.trim();
  return value ? value : null;
}
