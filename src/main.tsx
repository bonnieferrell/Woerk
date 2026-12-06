import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { setApi } from "./api";
import { createHttpApi } from "./api/httpApi";
import { loadSession } from "./api/session";
import { notifySessionExpired } from "./api/sessionEvents";
import { readApiBaseUrl } from "./config";
import "./styles.css";

// With VITE_API_URL set, talk to the Flask API (sign-in required); otherwise
// use the in-memory demo store.
const apiBaseUrl = readApiBaseUrl(import.meta.env);
const serverApi = apiBaseUrl
  ? createHttpApi({
      baseUrl: apiBaseUrl,
      getToken: () => loadSession()?.token ?? null,
      onUnauthorized: notifySessionExpired,
    })
  : null;
if (serverApi) setApi(serverApi);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App serverApi={serverApi} />
  </React.StrictMode>
);
