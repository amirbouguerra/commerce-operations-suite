import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import dns from 'dns'

// This is needed to make localhost work
dns.setDefaultResultOrder('verbatim')

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  
  return {
    plugins: [react()],
    server: {
      // Don't use proxy for subdomain setup - we'll use direct API calls
      cors: {
        // Allow all origins in development
        origin: '*',
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
      },
      hmr: {
        // Use the same port as the server
        clientPort: null,
        // Use the current hostname
        host: null
      },
      // Provide detailed logs for debugging
      watch: {
        usePolling: true
      },
      fs: {
        strict: false
      }
    },
    resolve: {
      alias: {
        '@': '/src'
      }
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-router-dom'],
      force: true
    },
    build: {
      sourcemap: true
    }
  }
})