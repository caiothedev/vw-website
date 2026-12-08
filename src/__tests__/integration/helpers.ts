import { NextRequest } from "next/server"
import { prisma } from "@/_lib/prisma"
import { hashPassword, generateSecureToken, getSessionExpiry } from "@/_lib/utils/auth"
import { SESSION_COOKIE, type Role } from "@/_lib/utils/sessionConstants"

/** Cookies "do navegador" vistos por `cookies()` durante o teste. */
export const cookieJar = new Map<string, string>()

let tableList: string | null = null

/** Apaga todos os dados (mantém o schema e o histórico de migrations). */
export async function resetDatabase() {
    if (!tableList) {
        const rows = await prisma.$queryRaw<{ tablename: string }[]>`
            SELECT tablename FROM pg_tables
            WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`
        tableList = rows.map(r => `"public"."${r.tablename}"`).join(", ")
    }
    if (tableList) await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tableList} RESTART IDENTITY CASCADE`)
}

let userCounter = 0

export async function createUser(role: Role = "USER", password = "Senha1234") {
    userCounter++
    return prisma.user.create({
        data: {
            name: `${role} ${userCounter}`,
            email: `${role.toLowerCase()}${userCounter}@test.dev`,
            role,
            passwordHash: await hashPassword(password),
        },
    })
}

/** Cria uma sessão válida e coloca o cookie no pote, como se o usuário estivesse logado. */
export async function loginAs(role: Role = "USER") {
    const user = await createUser(role)
    const token = generateSecureToken()
    await prisma.session.create({ data: { userId: user.id, token, expiresAt: getSessionExpiry() } })
    cookieJar.set(SESSION_COOKIE, token)
    return user
}

export async function createCar(overrides: { slug?: string; basePrice?: number; isActive?: boolean } = {}) {
    const slug = overrides.slug ?? `carro-${Math.random().toString(36).slice(2, 8)}`
    return prisma.car.create({
        data: {
            slug,
            name: `Carro ${slug}`,
            basePrice: overrides.basePrice ?? 100_000,
            fuel: "FLEX",
            transmission: "AUTOMATIC",
            year: 2026,
            isActive: overrides.isActive ?? true,
            colors: {
                create: [
                    { name: "Branco", hexCode: "#FFFFFF", price: 0, isDefault: true },
                    { name: "Azul", hexCode: "#1B3A6B", price: 2_500 },
                ],
            },
            wheels: { create: [{ name: "Aro 16", sizeInch: 16, price: 0, isDefault: true }, { name: "Aro 18", sizeInch: 18, price: 3_000 }] },
            seats: { create: [{ name: "Tecido", price: 0, isDefault: true }] },
            technologies: { create: [{ name: "ACC", price: 4_000 }, { name: "Teto solar", price: 6_000 }] },
        },
        include: { colors: true, wheels: true, seats: true, technologies: true },
    })
}

type RequestOptions = {
    method?: string
    body?: unknown
    ip?: string
}

let ipCounter = 0

export function makeRequest(path: string, options: RequestOptions = {}) {
    const headers = new Headers({
        "user-agent": "vitest-integration",
        "x-forwarded-for": options.ip ?? `10.1.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`,
    })
    if (options.body !== undefined) headers.set("content-type", "application/json")

    return new NextRequest(`http://localhost:3000${path}`, {
        method: options.method ?? (options.body !== undefined ? "POST" : "GET"),
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })
}

/** Argumento de contexto das rotas dinâmicas (`params` é uma Promise no Next 16). */
export function params<T extends Record<string, string>>(value: T) {
    return { params: Promise.resolve(value) }
}

export async function readJson<T = Record<string, unknown>>(res: Response) {
    return (await res.json()) as { success: boolean; data: T; message?: string; error?: string; fields?: Record<string, string> }
}