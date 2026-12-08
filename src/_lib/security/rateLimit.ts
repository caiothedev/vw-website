/**
 * Rate limiting em janela fixa.
 *
 * - Com `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN` definidos, a
 *   contagem fica no Redis da Upstash (via API REST, sem dependência extra) e
 *   vale para todas as instâncias/funções serverless.
 * - Sem essas variáveis, ou se o Redis falhar, cai para um contador em memória.
 *   Ele só vale dentro de uma instância: em serverless cada instância tem a
 *   própria contagem, então o limite real pode ser maior que o configurado.
 */
export type RateLimitType = "auth" | "api" | "general"

export interface RateLimitResult {
    limited: boolean
    remaining: number
    resetAt: number
    limit: number
}

const CONFIG = {
    WINDOW_MS: 15 * 60 * 1000, // janela de 15 minutos
    MAX_REQUESTS: {
        auth: 15,
        api: 50,
        general: 100,
    } as Record<RateLimitType, number>,
    BLOCK_DURATION_MS: 60 * 60 * 1000, // 1 hora de bloqueio para IPs reincidentes
    MAX_VIOLATIONS: 3, // violações até o bloqueio prolongado
    VIOLATION_RESET_MS: 24 * 60 * 60 * 1000, // janela de contagem de violações
    MAX_ENTRIES: 10_000, // teto de memória para evitar crescimento ilimitado
}

interface Entry {
    count: number
    resetAt: number
}

interface SuspiciousData {
    blockedUntil: number
    violations: number
    lastViolation: number
}

const store = new Map<string, Entry>()
const suspiciousIPs = new Map<string, SuspiciousData>()

let lastSweep = 0

/**
 * Limpeza preguiçosa: roda no máximo uma vez por minuto, durante uma chamada
 * normal. Evita `setInterval` no escopo do módulo (que não é confiável no Edge
 * Runtime e vaza em ambientes serverless).
 */
function sweep(now: number): void {
    if (now - lastSweep < 60_000) return
    lastSweep = now

    for (const [key, entry] of store) {
        if (entry.resetAt <= now) store.delete(key)
    }
    for (const [ip, data] of suspiciousIPs) {
        if (data.blockedUntil <= now && now - data.lastViolation > CONFIG.VIOLATION_RESET_MS) {
            suspiciousIPs.delete(ip)
        }
    }
}

/** Registra uma violação e, ao atingir o limite, aplica bloqueio prolongado. */
function registerViolation(ip: string, now: number): void {
    const data = suspiciousIPs.get(ip)

    if (!data || now - data.lastViolation > CONFIG.VIOLATION_RESET_MS) {
        suspiciousIPs.set(ip, { blockedUntil: 0, violations: 1, lastViolation: now })
        return
    }

    data.violations += 1
    data.lastViolation = now

    if (data.violations >= CONFIG.MAX_VIOLATIONS) {
        data.blockedUntil = now + CONFIG.BLOCK_DURATION_MS
    }
}

function memoryRateLimit(ip: string, key: string, type: RateLimitType): RateLimitResult {
    const now = Date.now()
    sweep(now)

    const limit = CONFIG.MAX_REQUESTS[type]

    // IP em bloqueio prolongado por reincidência.
    const suspicious = suspiciousIPs.get(ip)
    if (suspicious && now < suspicious.blockedUntil) {
        return { limited: true, remaining: 0, resetAt: suspicious.blockedUntil, limit }
    }

    const storeKey = `${type}:${key}`
    const entry = store.get(storeKey)

    if (!entry || entry.resetAt <= now) {
        // Protege a memória contra crescimento ilimitado sob ataque.
        if (store.size >= CONFIG.MAX_ENTRIES) sweep(now + 60_001)
        const resetAt = now + CONFIG.WINDOW_MS
        store.set(storeKey, { count: 1, resetAt })
        return { limited: false, remaining: limit - 1, resetAt, limit }
    }

    entry.count += 1

    if (entry.count > limit) {
        registerViolation(ip, now)
        return { limited: true, remaining: 0, resetAt: entry.resetAt, limit }
    }

    return { limited: false, remaining: limit - entry.count, resetAt: entry.resetAt, limit }
}

// Backend Upstash (Redis via REST)

type RedisConfig = { url: string; token: string }
type PipelineResult = { result?: unknown; error?: string }[]

const REDIS_TIMEOUT_MS = 1_500
const KEY_PREFIX = "rl"

function getRedisConfig(): RedisConfig | null {
    const url = process.env.UPSTASH_REDIS_REST_URL
    const token = process.env.UPSTASH_REDIS_REST_TOKEN
    if (!url || !token) return null
    return { url: url.replace(/\/$/, ""), token }
}

async function pipeline(config: RedisConfig, commands: (string | number)[][]): Promise<PipelineResult> {
    const res = await fetch(`${config.url}/pipeline`, {
        method: "POST",
        headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
        body: JSON.stringify(commands),
        signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
        cache: "no-store",
    })
    if (!res.ok) throw new Error(`Upstash respondeu ${res.status}`)
    const data = (await res.json()) as PipelineResult
    const failed = data.find(r => r.error)
    if (failed) throw new Error(`Upstash: ${failed.error}`)
    return data
}

async function redisRateLimit(config: RedisConfig, ip: string, key: string, type: RateLimitType): Promise<RateLimitResult> {
    const now = Date.now()
    const limit = CONFIG.MAX_REQUESTS[type]
    const counterKey = `${KEY_PREFIX}:${type}:${key}`
    const blockKey = `${KEY_PREFIX}:block:${ip}`

    const [block, count, , ttl] = await pipeline(config, [
        ["PTTL", blockKey],
        ["INCR", counterKey],
        ["PEXPIRE", counterKey, CONFIG.WINDOW_MS, "NX"],
        ["PTTL", counterKey],
    ])

    const blockTtl = Number(block.result)
    if (blockTtl > 0) {
        return { limited: true, remaining: 0, resetAt: now + blockTtl, limit }
    }

    const current = Number(count.result)
    const windowTtl = Number(ttl.result)
    const resetAt = now + (windowTtl > 0 ? windowTtl : CONFIG.WINDOW_MS)

    if (current > limit) {
        const violationKey = `${KEY_PREFIX}:violations:${ip}`
        const [violations] = await pipeline(config, [
            ["INCR", violationKey],
            ["PEXPIRE", violationKey, CONFIG.VIOLATION_RESET_MS, "NX"],
        ])
        if (Number(violations.result) >= CONFIG.MAX_VIOLATIONS) {
            await pipeline(config, [["SET", blockKey, "1", "PX", CONFIG.BLOCK_DURATION_MS]])
            return { limited: true, remaining: 0, resetAt: now + CONFIG.BLOCK_DURATION_MS, limit }
        }
        return { limited: true, remaining: 0, resetAt, limit }
    }

    return { limited: false, remaining: limit - current, resetAt, limit }
}

let lastRedisErrorLog = 0

export async function isRateLimited(ip: string, key: string, type: RateLimitType): Promise<RateLimitResult> {
    const config = getRedisConfig()
    if (!config) return memoryRateLimit(ip, key, type)

    try {
        return await redisRateLimit(config, ip, key, type)
    } catch (err) {
        // Falha no Redis não pode derrubar o site: usa a memória e loga no máximo 1x/min.
        const now = Date.now()
        if (now - lastRedisErrorLog > 60_000) {
            lastRedisErrorLog = now
            console.error("[rateLimit] Upstash indisponível, usando memória:", err)
        }
        return memoryRateLimit(ip, key, type)
    }
}

/** Indica se o rate limit está compartilhado entre instâncias (Upstash). */
export function isDistributedRateLimit(): boolean {
    return getRedisConfig() !== null
}

/** Headers padrão `X-RateLimit-*` (+ `Retry-After` quando bloqueado). */
export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
    const headers: Record<string, string> = {
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": String(result.remaining),
        "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
    }
    if (result.limited) {
        headers["Retry-After"] = String(Math.max(0, Math.ceil((result.resetAt - Date.now()) / 1000)))
    }
    return headers
}

/** Utilitário para testes: limpa todo o estado em memória. */
export function __resetRateLimitStore(): void {
    store.clear()
    suspiciousIPs.clear()
    lastSweep = 0
}