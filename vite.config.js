import { defineConfig } from "vite";
import react from '@vitejs/plugin-react';

export default defineConfig({
plugins: [react()],
  base: '/hospital-queue/',
  server: { proxy: { "/api": "http://127.0.0.1:3000" } },
  build: { target: "es2020" },
});
