import { defineConfig } from 'astro/config';
export default defineConfig({
  site: 'https://equinoterapiatacalalelo.github.io',
  output: 'static',
  i18n: { defaultLocale: 'es', locales: ['es', 'en'], routing: { prefixDefaultLocale: false } },
  build: { format: 'directory' },
  server: { host: '127.0.0.1', port: 4321 },
  vite: { server: { strictPort: true }, preview: { strictPort: true } },
});
