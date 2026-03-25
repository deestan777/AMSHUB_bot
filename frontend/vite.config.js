import { defineConfig } from "vite"
import vue from "@vitejs/plugin-vue"
import { fileURLToPath, URL } from "node:url"

export default defineConfig({
  plugins: [vue()],
  base: "/",
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/auth": { target: "http://127.0.0.1:3000", changeOrigin: true },
      "/leads": { target: "http://127.0.0.1:3000", changeOrigin: true },
      "/api": { target: "http://127.0.0.1:3000", changeOrigin: true },
      "/users": { target: "http://127.0.0.1:3000", changeOrigin: true },
      "/stats": { target: "http://127.0.0.1:3000", changeOrigin: true },
      "/me": { target: "http://127.0.0.1:3000", changeOrigin: true },
      "/profiles": { target: "http://127.0.0.1:3000", changeOrigin: true },
      "/uploads": { target: "http://127.0.0.1:3000", changeOrigin: true },
      "/socket.io": {
        target: "http://127.0.0.1:3000",
        ws: true,
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: "../public",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        // Один JS-файл: немає runtime lazy-импортів / __vite__mapDeps — уникаємо поламаних шляхів до чанків під /admin/.
        inlineDynamicImports: true,
        entryFileNames: "[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
})
