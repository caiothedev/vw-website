import { describe, it, expect } from "vitest"
import bcrypt from "bcryptjs"
import { prisma } from "@/_lib/prisma"
import { SESSION_COOKIE } from "@/_lib/utils/sessionConstants"
import { DUMMY_PASSWORD_HASH } from "@/_lib/utils/auth"
import { POST as register } from "@/app/api/auth/register/route"
import { POST as login } from "@/app/api/auth/login/route"
import { POST as logout } from "@/app/api/auth/logout/route"
import { POST as forgotPassword } from "@/app/api/auth/forgot-password/route"
import { POST as resetPassword } from "@/app/api/auth/reset-password/route"
import { GET as me } from "@/app/api/me/route"
import { cookieJar, createUser, loginAs, makeRequest, readJson } from "./helpers"

function sessionCookie(res: Response) {
    const header = res.headers.get("set-cookie") ?? ""
    return header.match(new RegExp(`${SESSION_COOKIE}=([^;]*)`))?.[1]
}

describe("POST /api/auth/register", () => {
    it("cria a conta com senha em hash e sem devolver o hash", async () => {
        const res = await register(makeRequest("/api/auth/register", {
            body: { name: "Ana Teste", email: "ANA@Test.dev", password: "Senha1234" },
        }))
        const json = await readJson(res)

        expect(res.status).toBe(201)
        expect(json.data).not.toHaveProperty("passwordHash")

        const user = await prisma.user.findUniqueOrThrow({ where: { email: "ana@test.dev" } })
        expect(user.role).toBe("USER")
        expect(await bcrypt.compare("Senha1234", user.passwordHash!)).toBe(true)
    })

    it("recusa e-mail já cadastrado com 409", async () => {
        const existing = await createUser()
        const res = await register(makeRequest("/api/auth/register", {
            body: { name: "Outra", email: existing.email, password: "Senha1234" },
        }))
        expect(res.status).toBe(409)
    })

    it("devolve erros por campo para senha fraca", async () => {
        const res = await register(makeRequest("/api/auth/register", {
            body: { name: "Ana", email: "ana@test.dev", password: "fraca" },
        }))
        const json = await readJson(res)
        expect(res.status).toBe(400)
        expect(json.fields?.password).toBeTruthy()
    })
})

describe("POST /api/auth/login", () => {
    it("cria sessão, define cookie httpOnly e não expõe passwordHash", async () => {
        const user = await createUser("USER", "Senha1234")
        const res = await login(makeRequest("/api/auth/login", {
            body: { email: user.email, password: "Senha1234" },
        }))
        const json = await readJson(res)

        expect(res.status).toBe(200)
        expect(json.data).not.toHaveProperty("passwordHash")
        expect(res.headers.get("set-cookie")).toMatch(/HttpOnly/i)

        const token = sessionCookie(res)
        expect(token).toBeTruthy()
        const session = await prisma.session.findUnique({ where: { token } })
        expect(session?.userId).toBe(user.id)
    })

    it("responde 401 genérico para senha errada e para e-mail inexistente", async () => {
        const user = await createUser("USER", "Senha1234")

        const wrong = await login(makeRequest("/api/auth/login", { body: { email: user.email, password: "Errada123" } }))
        const unknown = await login(makeRequest("/api/auth/login", { body: { email: "ninguem@test.dev", password: "Errada123" } }))

        expect(wrong.status).toBe(401)
        expect(unknown.status).toBe(401)
        expect((await readJson(wrong)).error).toBe((await readJson(unknown)).error)
        expect(sessionCookie(wrong)).toBeUndefined()
    })

    it("usa um hash dummy válido (o bcrypt gasta o mesmo tempo)", () => {
        expect(bcrypt.getRounds(DUMMY_PASSWORD_HASH)).toBe(12)
    })

    it("aplica rate limit por IP", async () => {
        let last: Response | undefined
        for (let i = 0; i < 17; i++) {
            last = await login(makeRequest("/api/auth/login", {
                ip: "203.0.113.9",
                body: { email: "x@test.dev", password: "Errada123" },
            }))
        }
        expect(last!.status).toBe(429)
    })
})

describe("sessão: /api/me e logout", () => {
    it("/api/me devolve o usuário logado e 401 sem sessão", async () => {
        const anon = await me()
        expect(anon.status).toBe(401)

        const user = await loginAs("STAFF")
        const res = await me()
        const json = await readJson<{ id: string; role: string }>(res)
        expect(json.data).toMatchObject({ id: user.id, role: "STAFF" })
    })

    it("logout apaga a sessão do banco e zera o cookie", async () => {
        await loginAs()
        const token = cookieJar.get(SESSION_COOKIE)!

        const res = await logout()

        expect(res.status).toBe(200)
        expect(res.headers.get("set-cookie")).toMatch(/Max-Age=0/i)
        expect(await prisma.session.findUnique({ where: { token } })).toBeNull()
    })
})

describe("recuperação de senha", () => {
    it("forgot-password responde igual para e-mail existente ou não", async () => {
        const user = await createUser()

        const known = await forgotPassword(makeRequest("/api/auth/forgot-password", { body: { email: user.email } }))
        const unknown = await forgotPassword(makeRequest("/api/auth/forgot-password", { body: { email: "nada@test.dev" } }))

        expect(known.status).toBe(200)
        expect(unknown.status).toBe(200)
        expect((await readJson(known)).message).toBe((await readJson(unknown)).message)
        expect(await prisma.passwordReset.count({ where: { userId: user.id } })).toBe(1)
    })

    it("reset-password troca a senha, invalida o token e derruba as sessões", async () => {
        const user = await loginAs()
        await forgotPassword(makeRequest("/api/auth/forgot-password", { body: { email: user.email } }))
        const { token } = await prisma.passwordReset.findFirstOrThrow({ where: { userId: user.id } })

        const res = await resetPassword(makeRequest("/api/auth/reset-password", {
            body: { token, password: "NovaSenha1", confirmPassword: "NovaSenha1" },
        }))
        expect(res.status).toBe(200)

        const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
        expect(await bcrypt.compare("NovaSenha1", updated.passwordHash!)).toBe(true)
        expect(await prisma.session.count({ where: { userId: user.id } })).toBe(0)

        const reuse = await resetPassword(makeRequest("/api/auth/reset-password", {
            body: { token, password: "OutraSenha1", confirmPassword: "OutraSenha1" },
        }))
        expect(reuse.status).toBe(400)
    })

    it("reset-password valida a confirmação", async () => {
        const res = await resetPassword(makeRequest("/api/auth/reset-password", {
            body: { token: "qualquer", password: "NovaSenha1", confirmPassword: "Diferente1" },
        }))
        const json = await readJson(res)
        expect(res.status).toBe(400)
        expect(json.fields?.confirmPassword).toBeTruthy()
    })
})