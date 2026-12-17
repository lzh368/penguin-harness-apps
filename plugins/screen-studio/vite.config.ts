import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    outDir: "workbenches/screen_studio/ui",
    emptyOutDir: false,
    assetsDir: "assets",
  },
  server: {
    port: 5188,
    strictPort: true,
  },
});
