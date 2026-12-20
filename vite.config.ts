import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/pantheon-party/',
  plugins: [react()],
  server: {
    port: 5176,
  },
});
