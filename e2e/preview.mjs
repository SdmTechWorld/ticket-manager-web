import { preview } from 'vite'

// L’aperçu de test ne doit jamais relayer les requêtes à l’API de développement.
await preview({
  configFile: false,
  build: { outDir: '.e2e-dist' },
  preview: {
    host: '127.0.0.1',
    port: 4182,
    strictPort: true,
    proxy: { '/api/': 'http://127.0.0.1:18082' },
  },
})
