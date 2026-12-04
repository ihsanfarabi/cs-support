import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // FastAPI serves the built page, so running the app doesn't need Node.
  build: { outDir: '../wallet_agent/static', emptyOutDir: true },
  server: { proxy: { '/api': 'http://localhost:8000' } },
});
