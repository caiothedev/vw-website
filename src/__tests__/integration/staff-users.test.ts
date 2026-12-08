import { describe, it, expect } from "vitest"
import { prisma } from "@/_lib/prisma"
import { GET as listUsers } from "@/app/api/users/route"
import { GET as getUser, PATCH as patchUser } from "@/app/api/users/[userId]/route"
import { GET as staffUsers } from "@/app/api/staff/users/route"
import { PATCH as changeRole } from "@/app/api/staff/users/[id]/route"
import { GET as stats } from "@/app/api/staff/stats/route"
import { createUser, loginAs, makeRequest, params, readJson } from "./helpers"

describe("/api/users", () => {
    it("nunca devolve passwordHash", async () => {
        await createUser()
        await loginAs("STAFF")

        const res = await listUsers()
        const json = await readJson<Record<string, unknown>[]>(res)

        expect(res.status).toBe(200)
        expect(json.data.length).toBeGreaterThanOrEqual(2)
        for (const user of json.data) expect(user).not.toHaveProperty("passwordHash")
    })

    it("usuário comum só lê e edita o próprio perfil", async () => {
        const other = await createUser()
        const me = await loginAs("USER")

        const own = await getUser(makeRequest(`/api/users/${me.id}`), params({ userId: me.id }))
        expect(own.status).toBe(200)

        const foreign = await getUser(makeRequest(`/api/users/${other.id}`), params({ userId: other.id }))
        expect(foreign.status).toBe(403)

        const edit = await patchUser(
            makeRequest(`/api/users/${other.id}`, { method: "PATCH", body: { name: "Hacker" } }),
            params({ userId: other.id })
        )
        expect(edit.status).toBe(403)
        expect((await prisma.user.findUniqueOrThrow({ where: { id: other.id } })).name).toBe(other.name)
    })
})

describe("/api/staff/users", () => {
    it("busca por nome/e-mail com paginação", async () => {
        await loginAs("STAFF")
        const target = await createUser()

        const res = await staffUsers(makeRequest(`/api/staff/users?search=${encodeURIComponent(target.email)}`))
        const json = await readJson<{ users: { id: string }[]; pagination: { total: number } }>(res)

        expect(json.data.pagination.total).toBe(1)
        expect(json.data.users[0].id).toBe(target.id)
        expect(json.data.users[0]).not.toHaveProperty("passwordHash")
    })

    it("só ADMIN muda cargo, e nunca o próprio", async () => {
        const target = await createUser()

        await loginAs("STAFF")
        const byStaff = await changeRole(
            makeRequest(`/api/staff/users/${target.id}`, { method: "PATCH", body: { role: "ADMIN" } }),
            params({ id: target.id })
        )
        expect(byStaff.status).toBe(403)

        const admin = await loginAs("ADMIN")
        const self = await changeRole(
            makeRequest(`/api/staff/users/${admin.id}`, { method: "PATCH", body: { role: "USER" } }),
            params({ id: admin.id })
        )
        expect(self.status).toBe(403)

        const ok = await changeRole(
            makeRequest(`/api/staff/users/${target.id}`, { method: "PATCH", body: { role: "STAFF" } }),
            params({ id: target.id })
        )
        expect(ok.status).toBe(200)
        expect((await prisma.user.findUniqueOrThrow({ where: { id: target.id } })).role).toBe("STAFF")
    })
})

describe("/api/staff/stats", () => {
    it("conta leads do mês anterior inteiro (inclusive o último dia)", async () => {
        await loginAs("STAFF")
        const now = new Date()
        const lastDayOfPrevMonth = new Date(now.getFullYear(), now.getMonth(), 0, 18, 0)

        await prisma.lead.create({ data: { name: "Antigo", email: "a@test.dev", createdAt: lastDayOfPrevMonth } })
        await prisma.lead.create({ data: { name: "Atual", email: "b@test.dev" } })

        const json = await readJson<{ leads: { thisMonth: number; lastMonth: number; total: number } }>(await stats())
        expect(json.data.leads).toMatchObject({ total: 2, thisMonth: 1, lastMonth: 1 })
    })
})