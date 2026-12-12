import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
    base: process.env.VITE_BASE_PATH || '/',
    plugins: [react()],
    resolve: {
        alias: {
            '@': '/src',
        },
    },
    build: {
        rollupOptions: {
            output: {
                manualChunks: {
                    'vendor-react': ['react', 'react-dom', 'react-router-dom'],
                    'vendor-query': ['@tanstack/react-query', 'axios', 'react-hot-toast'],
                    'vendor-icons': ['lucide-react'],
                    'vendor-ocr': ['tesseract.js'],
                    'vendor-three': ['three'],
                },
            },
        },
    },
    server: {
        port: 3000,
        proxy: {
            '/api/v1/negotiations/ws': {
                target: 'http://127.0.0.1:8000',
                ws: true,
                changeOrigin: true,
            },
            '/api': {
                target: 'http://127.0.0.1:8000',
                changeOrigin: true,
            },
        },
    },
});
