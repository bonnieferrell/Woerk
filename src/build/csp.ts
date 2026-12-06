// Used by vite.config.ts at build time; kept in src/ so it is type-checked and tested.

/**
 * The origin API requests go to, if it is not the page's own origin.
 * "/" or a path means same-origin; an absolute URL must be allowed by the CSP.
 */
export function apiOrigin(apiUrl: string | undefined): string | null {
  if (!apiUrl || !/^https?:\/\//i.test(apiUrl.trim())) return null;
  return new URL(apiUrl.trim()).origin;
}

// Content-Security-Policy for production builds. The built app loads only
// its own hashed script and stylesheet files and talks only to its own origin
// (plus the API's origin when VITE_API_URL points elsewhere), so everything
// can be locked down. Applied to `vite build` only: the dev server injects
// inline scripts for hot reloading that this would block. frame-ancestors
// cannot be set from a <meta> tag; configure it (or X-Frame-Options) as an
// HTTP header on whatever host serves dist/.
export function contentSecurityPolicy(connectOrigin: string | null): string {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    connectOrigin ? `connect-src 'self' ${connectOrigin}` : "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}
