import { describe, it, expect } from "vitest"
import { prisma } from "@/_lib/prisma"
import { GET as publicOffers } from "@/app/api/offers/route"
import { GET as staffOffers, POST as createOffer } from "@/app/api/staff/offers/route"
import { PATCH as updateOffer, DELETE as deleteOffer } from "@/app/api/staff/offers/[id]/route"
import { POST as requestFinance } from "@/app/api/finance/route"
import { GET as staffFinance } from "@/app/api/staff/finance/route"
import { PATCH as updateFinance } from "@/app/api/staff/finance/[id]/route"
import { createCar, loginAs, makeRequest, params, readJson } from "./helpers"

const baseOffer = {
    name: "Polo",
    title: "Polo TSI com bônus",
    category: "hatch",
    model: "polo",
    type: "novo",
    price: 99_990,
    imageUrl: "/assets/cars/polo/offer.webp",
}

describe("/api/offers (público)", () => {
    it("filtra por categoria, modelo e tipo e esconde inativas e vencidas", async () => {
        const yesterday = new Date(Date.now() - 86_400_000)
        await prisma.offer.createMany({
            data: [
                { ...baseOffer, category: "hatch", model: "polo", type: "novo" },
                { ...baseOffer, name: "Nivus", category: "suv", model: "nivus", type: "seminovo" },
                { ...baseOffer, name: "Inativa", active: false },
                { ...baseOffer, name: "Vencida", validUntil: yesterday },
            ] as never,
        })

        const all = await readJson<{ name: string }[]>(await publicOffers(makeRequest("/api/offers")))
        expect(all.data.map(o => o.name).sort()).toEqual(["Nivus", "Polo"])

        const suv = await readJson<{ name: string }[]>(await publicOffers(makeRequest("/api/offers?category=suv")))
        expect(suv.data.map(o => o.name)).toEqual(["Nivus"])

        const combo = await readJson<unknown[]>(await publicOffers(makeRequest("/api/offers?model=polo&type=seminovo")))
        expect(combo.data).toHaveLength(0)
    })

    it("recusa filtro inválido", async () => {
        const res = await publicOffers(makeRequest("/api/offers?category=moto"))
        expect(res.status).toBe(400)
    })
})

describe("/api/staff/offers (CRUD)", () => {
    it("exige STAFF", async () => {
        await loginAs("USER")
        expect((await staffOffers()).status).toBe(403)
        expect((await createOffer(makeRequest("/api/staff/offers", { body: baseOffer }))).status).toBe(403)
    })

    it("cria, lista (inclusive inativas), atualiza e exclui", async () => {
        await loginAs("STAFF")

        const created = await createOffer(makeRequest("/api/staff/offers", { body: { ...baseOffer, badge: "Novo" } }))
        const { data: offer } = await readJson<{ id: string }>(created)
        expect(created.status).toBe(201)

        const patched = await updateOffer(
            makeRequest(`/api/staff/offers/${offer.id}`, { method: "PATCH", body: { active: false, discount: null } }),
            params({ id: offer.id })
        )
        expect(patched.status).toBe(200)

        const list = await readJson<{ id: string; active: boolean; badge: string }[]>(await staffOffers())
        expect(list.data).toEqual([expect.objectContaining({ id: offer.id, active: false, badge: "Novo" })])

        const removed = await deleteOffer(makeRequest(`/api/staff/offers/${offer.id}`, { method: "DELETE" }), params({ id: offer.id }))
        expect(removed.status).toBe(204)
        expect(await prisma.offer.count()).toBe(0)
    })

    it("valida o caminho da imagem", async () => {
        await loginAs("STAFF")
        const res = await createOffer(makeRequest("/api/staff/offers", {
            body: { ...baseOffer, imageUrl: "https://evil.example.com/x.png" },
        }))
        expect(res.status).toBe(400)
        expect((await readJson(res)).fields?.imageUrl).toBeTruthy()
    })
})

describe("financiamento", () => {
    it("calcula taxa e parcela no servidor, ignorando o preço enviado", async () => {
        const car = await createCar({ basePrice: 100_000 })

        const res = await requestFinance(makeRequest("/api/finance", {
            body: {
                carId: car.id, downPayment: 30_000, installments: 48,
                name: "Cliente", email: "cliente@test.dev", phone: "+55 11 99999-0000",
                monthlyRate: 0, vehiclePrice: 1,
            },
        }))
        expect(res.status).toBe(201)

        const saved = await prisma.financeRequest.findFirstOrThrow()
        expect(Number(saved.vehiclePrice)).toBe(100_000)
        expect(Number(saved.monthlyRate)).toBe(1.09)
        // Price: 70.000 a 1,09% a.m. em 48x
        expect(Number(saved.monthlyPayment)).toBeCloseTo(1_880.71, 2)
        expect(saved.status).toBe("EM_ANALISE")
    })

    it("exige entrada mínima de 20% e prazo válido", async () => {
        const car = await createCar({ basePrice: 100_000 })
        const body = { carId: car.id, name: "Cliente", email: "c@test.dev", phone: "+55 11 99999-0000" }

        const low = await requestFinance(makeRequest("/api/finance", { body: { ...body, downPayment: 10_000, installments: 48 } }))
        expect(low.status).toBe(400)
        expect((await readJson(low)).fields?.downPayment).toMatch(/mínima/)

        const term = await requestFinance(makeRequest("/api/finance", { body: { ...body, downPayment: 30_000, installments: 50 } }))
        expect(term.status).toBe(400)
        expect((await readJson(term)).fields?.installments).toBeTruthy()
    })

    it("staff lista com contagem por status e atualiza virando analista", async () => {
        const car = await createCar({ basePrice: 100_000 })
        await requestFinance(makeRequest("/api/finance", {
            body: { carId: car.id, downPayment: 40_000, installments: 24, name: "Cliente", email: "c@test.dev", phone: "+55 11 99999-0000" },
        }))
        const { id } = await prisma.financeRequest.findFirstOrThrow()

        await loginAs("USER")
        expect((await staffFinance(makeRequest("/api/staff/finance"))).status).toBe(403)

        const staff = await loginAs("STAFF")
        const res = await updateFinance(
            makeRequest(`/api/staff/finance/${id}`, { method: "PATCH", body: { status: "APROVADO", notes: "Ok" } }),
            params({ id })
        )
        expect(res.status).toBe(200)

        const list = await readJson<{
            requests: { analyst: { name: string } | null }[]
            counts: Record<string, number>
            summary: { financedVolume: number }
        }>(await staffFinance(makeRequest("/api/staff/finance?status=APROVADO")))

        expect(list.data.counts).toMatchObject({ APROVADO: 1, EM_ANALISE: 0 })
        expect(list.data.requests[0].analyst?.name).toBe(staff.name)
        expect(list.data.summary.financedVolume).toBe(60_000)
    })
})