import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          const file = id.replaceAll("\\", "/");
          if (file.includes("/node_modules/@mui/x-")) return "data-grid";
          if (file.includes("/node_modules/@mui/") || file.includes("/node_modules/@emotion/")) return "material";
          if (file.includes("/node_modules/zod/")) return "validation";
        },
      },
    },
  },
  test: { environment: "happy-dom" },
});
