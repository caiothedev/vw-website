import { describe, it, expect } from "vitest"
import { prisma } from "@/_lib/prisma"
import { POST as createLead, GET as listLeads } from "@/app/api/leads/route"
import { GET as listConfigs, POST as saveConfig } from "@/app/api/configurations/route"
import { GET as getConfig } from "@/app/api/configurations/[code]/route"
import { createCar, loginAs, makeRequest, params, readJson } from "./helpers"

describe("/api/leads", () => {
    it("aceita lead anônimo e vincula o usuário quando logado", async () => {
        const car = await createCar()

        const anon = await createLead(makeRequest("/api/leads", {
            body: { name: "Visitante", email: "v@test.dev", carId: car.id, message: "Quero um test drive" },
        }))
        expect(anon.status).toBe(201)

        const user = await loginAs()
        await createLead(makeRequest("/api/leads", { body: { name: "Cliente", email: "c@test.dev" } }))

        const leads = await prisma.lead.findMany({ orderBy: { createdAt: "asc" } })
        expect(leads).toHaveLength(2)
        expect(leads[0]).toMatchObject({ userId: null, carId: car.id, status: "PENDING" })
        expect(leads[1].userId).toBe(user.id)
    })

    it("valida o corpo", async () => {
        const res = await createLead(makeRequest("/api/leads", { body: { name: "A", email: "invalido" } }))
        const json = await readJson(res)
        expect(res.status).toBe(400)
        expect(Object.keys(json.fields ?? {})).toEqual(expect.arrayContaining(["name", "email"]))
    })

    it("listagem exige STAFF", async () => {
        expect((await listLeads(makeRequest("/api/leads"))).status).toBe(401)

        await loginAs("USER")
        expect((await listLeads(makeRequest("/api/leads"))).status).toBe(403)

        await loginAs("STAFF")
        await prisma.lead.create({ data: { name: "L", email: "l@test.dev" } })
        const res = await listLeads(makeRequest("/api/leads?limit=10"))
        const json = await readJson<{ leads: unknown[]; pagination: { total: number } }>(res)
        expect(res.status).toBe(200)
        expect(json.data.pagination.total).toBe(1)
    })
})

describe("/api/configurations", () => {
    it("exige login", async () => {
        expect((await listConfigs()).status).toBe(401)
    })

    it("calcula o preço no servidor a partir das opções do carro", async () => {
        const car = await createCar({ basePrice: 100_000 })
        await loginAs()

        const blue = car.colors.find(c => c.name === "Azul")!
        const res = await saveConfig(makeRequest("/api/configurations", {
            body: { carId: car.id, colorId: blue.id, techIds: car.technologies.map(t => t.id) },
        }))
        const json = await readJson<{ code: string; totalPrice: string }>(res)

        // 100.000 + cor 2.500 + roda/banco padrão 0 + tecnologias 4.000 + 6.000
        expect(res.status).toBe(201)
        expect(Number(json.data.totalPrice)).toBe(112_500)

        const saved = await prisma.savedConfiguration.findUniqueOrThrow({ where: { code: json.data.code } })
        expect(saved.colorId).toBe(blue.id)
        expect(saved.wheelId).toBe(car.wheels.find(w => w.price.toNumber() === 0)!.id)
    })

    it("recusa opção que pertence a outro carro", async () => {
        const car = await createCar()
        const other = await createCar()
        await loginAs()

        const res = await saveConfig(makeRequest("/api/configurations", {
            body: { carId: car.id, colorId: other.colors[1].id, techIds: [other.technologies[0].id] },
        }))
        const json = await readJson(res)

        expect(res.status).toBe(400)
        expect(json.fields).toMatchObject({ colorId: expect.any(String), techIds: expect.any(String) })
        expect(await prisma.savedConfiguration.count()).toBe(0)
    })

    it("lista só as configurações do próprio usuário e bloqueia acesso alheio", async () => {
        const car = await createCar()

        await loginAs()
        const created = await readJson<{ code: string }>(
            await saveConfig(makeRequest("/api/configurations", { body: { carId: car.id } }))
        )

        const intruder = await loginAs()
        const list = await readJson<unknown[]>(await listConfigs())
        expect(list.data).toHaveLength(0)

        const res = await getConfig(makeRequest(`/api/configurations/${created.data.code}`), params({ code: created.data.code }))
        expect(res.status).toBe(403)
        expect(intruder.role).toBe("USER")
    })
})