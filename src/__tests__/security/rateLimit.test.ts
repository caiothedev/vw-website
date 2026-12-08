import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { isRateLimited, isDistributedRateLimit, rateLimitHeaders, __resetRateLimitStore } from "@/_lib/security/rateLimit"

beforeEach(() => {
    __resetRateLimitStore()
})

describe("isRateLimited (in-memory)", () => {
    it("allows requests within the limit", async () => {
        const result = await isRateLimited("1.1.1.1", "1.1.1.1", "auth")
        expect(result.limited).toBe(false)
        expect(result.limit).toBe(15)
        expect(result.remaining).toBe(14)
    })

    it("blocks after exceeding the auth limit (15 requests)", async () => {
        let last = await isRateLimited("2.2.2.2", "2.2.2.2", "auth")
        for (let i = 0; i < 20; i++) {
            last = await isRateLimited("2.2.2.2", "2.2.2.2", "auth")
        }
        expect(last.limited).toBe(true)
        expect(last.remaining).toBe(0)
    })

    it("tracks separate buckets per type and key", async () => {
        const api = await isRateLimited("3.3.3.3", "3.3.3.3", "api")
        const general = await isRateLimited("3.3.3.3", "3.3.3.3", "general")
        expect(api.limit).toBe(50)
        expect(general.limit).toBe(100)
    })

    it("returns a future resetAt timestamp", async () => {
        const result = await isRateLimited("4.4.4.4", "4.4.4.4", "general")
        expect(result.resetAt).toBeGreaterThan(Date.now())
    })
})

describe("escalating block for repeat offenders", () => {
    it("blocks the IP across buckets after repeated violations", async () => {
        const ip = "5.5.5.5"

        for (let i = 0; i < 20; i++) {
            isRateLimited(ip, ip, "auth")
        }

        const blocked = await isRateLimited(ip, "outra-key", "general")
        expect(blocked.limited).toBe(true)
    })

    it("does not block a well-behaved IP", async () => {
        const ip = "8.8.8.8"
        for (let i = 0; i < 10; i++) await isRateLimited(ip, ip, "auth")
        const result = await isRateLimited(ip, "outra-key", "general")
        expect(result.limited).toBe(false)
    })
})

describe("rateLimitHeaders", () => {
    it("emits X-RateLimit-* headers", async () => {
        const result = await isRateLimited("6.6.6.6", "6.6.6.6", "api")
        const headers = rateLimitHeaders(result)
        expect(headers["X-RateLimit-Limit"]).toBe("50")
        expect(headers["X-RateLimit-Remaining"]).toBe("49")
        expect(Number(headers["X-RateLimit-Reset"])).toBeGreaterThan(0)
        expect(headers["Retry-After"]).toBeUndefined()
    })

    it("includes Retry-After when limited", async () => {
        const ip = "7.7.7.7"
        let result = await isRateLimited(ip, ip, "auth")
        for (let i = 0; i < 20; i++) result = await isRateLimited(ip, ip, "auth")
        const headers = rateLimitHeaders(result)
        expect(headers["Retry-After"]).toBeDefined()
        expect(Number(headers["Retry-After"])).toBeGreaterThanOrEqual(0)
    })
})
describe("isRateLimited (Upstash)", () => {
    type Command = (string | number)[]

    // Redis fake em memória que responde no formato do endpoint /pipeline.
    function fakeUpstash() {
        const data = new Map<string, { value: number; expiresAt: number | null }>()
        const calls: Command[][] = []

        function ttl(key: string) {
            const entry = data.get(key)
            if (!entry) return -2
            if (entry.expiresAt === null) return -1
            return entry.expiresAt - Date.now()
        }

        function run(cmd: Command): unknown {
            const [name, key, ...args] = cmd as [string, string, ...(string | number)[]]
            switch (name) {
                case "INCR": {
                    const entry = data.get(key) ?? { value: 0, expiresAt: null }
                    entry.value += 1
                    data.set(key, entry)
                    return entry.value
                }
                case "PEXPIRE": {
                    const entry = data.get(key)
                    if (!entry || (args[1] === "NX" && entry.expiresAt !== null)) return 0
                    entry.expiresAt = Date.now() + Number(args[0])
                    return 1
                }
                case "PTTL":
                    return ttl(key)
                case "SET":
                    data.set(key, { value: Number(args[0]), expiresAt: Date.now() + Number(args[2]) })
                    return "OK"
                default:
                    throw new Error(`comando não suportado: ${name}`)
            }
        }

        const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
            const commands = JSON.parse(String(init.body)) as Command[]
            calls.push(commands)
            return new Response(JSON.stringify(commands.map(c => ({ result: run(c) }))))
        })

        return { fetchMock, calls }
    }

    beforeEach(() => {
        vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.example.upstash.io/")
        vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-token")
    })

    afterEach(() => {
        vi.unstubAllEnvs()
        vi.unstubAllGlobals()
    })

    it("counts requests in Redis and authenticates with the token", async () => {
        const { fetchMock } = fakeUpstash()
        vi.stubGlobal("fetch", fetchMock)

        const first = await isRateLimited("9.9.9.1", "9.9.9.1", "auth")
        const second = await isRateLimited("9.9.9.1", "9.9.9.1", "auth")

        expect(first).toMatchObject({ limited: false, remaining: 14, limit: 15 })
        expect(second.remaining).toBe(13)
        expect(isDistributedRateLimit()).toBe(true)

        const [url, init] = fetchMock.mock.calls[0]
        expect(url).toBe("https://redis.example.upstash.io/pipeline")
        expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-token")
    })

    it("limits after the threshold and blocks repeat offenders", async () => {
        const { fetchMock } = fakeUpstash()
        vi.stubGlobal("fetch", fetchMock)
        const ip = "9.9.9.2"

        let result = await isRateLimited(ip, ip, "auth")
        for (let i = 0; i < 17; i++) result = await isRateLimited(ip, ip, "auth")
        expect(result.limited).toBe(true)

        // Após 3 violações o IP fica bloqueado em qualquer bucket.
        const other = await isRateLimited(ip, "outra-key", "general")
        expect(other.limited).toBe(true)
    })

    it("falls back to memory when Upstash fails", async () => {
        vi.stubGlobal("fetch", vi.fn(async () => new Response("erro", { status: 500 })))
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})

        const result = await isRateLimited("9.9.9.3", "9.9.9.3", "api")

        expect(result).toMatchObject({ limited: false, remaining: 49, limit: 50 })
        errorSpy.mockRestore()
    })
})