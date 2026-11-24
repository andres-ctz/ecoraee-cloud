import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Puerto fijo 5173: es el origen que el backend permite por CORS.
export default defineConfig({ plugins: [react()], server: { port: 5173, strictPort: true } });
