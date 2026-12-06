/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * Base URL of the OpsDesk API (server/), e.g. "http://localhost:5000", or "/"
   * when the API is served from the same origin (as with the dev proxy). Leave
   * unset to run against the in-memory demo store with no sign-in.
   */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
