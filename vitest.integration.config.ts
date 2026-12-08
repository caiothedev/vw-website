import { defineConfig } from "vitest/config"
import path from "path"

/**
 * Testes de integração das rotas de API contra um PostgreSQL real.
 * Rode com `npm run test:integration` apontando DATABASE_URL para um banco
 * DESCARTÁVEL cujo nome contenha "test": as tabelas são truncadas a cada teste.
 */
export default defineConfig({
    test: {
        environment: "node",
        globals: true,
        include: ["src/__tests__/integration/**/*.test.ts"],
        setupFiles: ["./src/__tests__/integration/setup.ts"],
        // Um banco compartilhado: os arquivos rodam em sequência.
        fileParallelism: false,
        testTimeout: 20_000,
        hookTimeout: 30_000,
        env: {
            NODE_ENV: "test",
            NEXTAUTH_URL: "http://localhost:3000",
            NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: "test-placeholder-maps-key",
        },
    },
    resolve: {
        alias: {
            "@": path.resolve(__dirname, "./src"),
        },
    },
})