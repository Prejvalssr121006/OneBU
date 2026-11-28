import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react()],
    server: {
      fs: {
        deny: [
          "**/.env",
          "**/.env.*",
          "**/*.{crt,pem}",
          "**/.git/**",
          "**/.data/**",
          "**/uploads/**",
          "**/server/**",
          "**/worker/**",
        ],
      },
      allowedHosts: true,
      proxy: {
        "/api": {
          target: "http://127.0.0.1:" + (env.PORT || 4000),
          changeOrigin: false,
        },
      },
    },
  };
});
