/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { apiOrigin, contentSecurityPolicy } from "./src/build/csp";

function contentSecurityPolicyPlugin(policy: string): Plugin {
  return {
    name: "opsdesk:content-security-policy",
    apply: "build",
    transformIndexHtml() {
      return [
        {
          tag: "meta",
          attrs: { "http-equiv": "Content-Security-Policy", content: policy },
          injectTo: "head-prepend",
        },
      ];
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", ["VITE_", "OPSDESK_"]);
  return {
    plugins: [
      react(),
      contentSecurityPolicyPlugin(contentSecurityPolicy(apiOrigin(env.VITE_API_URL))),
    ],
    server: {
      // With VITE_API_URL=/ the dev server forwards /api to the Flask API,
      // so no CORS set-up is needed during development.
      proxy: {
        "/api": {
          target: env.OPSDESK_API_PROXY_TARGET || "http://localhost:5000",
          changeOrigin: true,
        },
      },
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./src/test/setup.ts"],
      css: false,
    },
  };
});
