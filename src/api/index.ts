import * as localStore from "./dataStore";
import type { OpsDeskApi } from "./types";

export type { OpsDeskApi } from "./types";

/**
 * The backend the app talks to: the in-memory store until a server is
 * configured. Typing it as OpsDeskApi also checks at compile time that the
 * store implements the whole interface.
 */
let activeApi: OpsDeskApi = localStore;

export function getApi(): OpsDeskApi {
  return activeApi;
}

/** Switch backends (done once at start-up when VITE_API_URL is set, and by tests). */
export function setApi(api: OpsDeskApi): void {
  activeApi = api;
}
