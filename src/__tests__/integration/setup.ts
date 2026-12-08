import { afterAll, beforeEach, vi } from "vitest"

// Trava de segurança: os testes apagam todas as tabelas a cada caso.
const dbUrl = process.env.DATABASE_URL ?? ""
const dbName = dbUrl.split("/").pop()?.split("?")[0] ?? ""
if (!dbName.includes("test")) {
    throw new Error(
        `[integration] DATABASE_URL precisa apontar para um banco de teste (nome contendo "test"). Recebido: "${dbName}".`
    )
}

// `cookies()` do Next só existe dentro de uma requisição real. Aqui ele lê e
// escreve num pote de cookies controlado pelos testes (ver `helpers.ts`).
vi.mock("next/headers", async () => {
    const { cookieJar } = await import("./helpers")
    return {
        cookies: async () => ({
            get: (name: string) => {
                const value = cookieJar.get(name)
                return value === undefined ? undefined : { name, value }
            },
            set: (name: string, value: string) => { cookieJar.set(name, value) },
            delete: (name: string) => { cookieJar.delete(name) },
        }),
        headers: async () => new Headers(),
    }
})

beforeEach(async () => {
    const { resetDatabase, cookieJar } = await import("./helpers")
    const { __resetRateLimitStore } = await import("@/_lib/security/rateLimit")
    cookieJar.clear()
    __resetRateLimitStore()
    await resetDatabase()
})

afterAll(async () => {
    const { prisma } = await import("@/_lib/prisma")
    await prisma.$disconnect()
})