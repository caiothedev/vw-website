import type { Metadata } from "next"
import { prisma } from "@/_lib/prisma"
import DealersMap, { type MapDealer } from "@/_components/dealers/DealersMap"

export const revalidate = 300

export const metadata: Metadata = {
    title: "Concessionárias | Volkswagen do Brasil",
    description: "Encontre a concessionária Volkswagen mais próxima para vendas e serviços.",
}

async function getDealers(): Promise<MapDealer[]> {
    try {
        return await prisma.dealer.findMany({
            where: { isActive: true },
            orderBy: [{ state: "asc" }, { city: "asc" }, { name: "asc" }],
            select: { id: true, name: true, address: true, city: true, state: true, phone: true, lat: true, lng: true },
        })
    } catch (err) {
        console.error("[dealers] falha ao carregar concessionárias", err)
        return []
    }
}

export default async function Dealers() {
    const dealers = await getDealers()

    return (
        <div className="flex flex-col items-center justify-center gap-16 pt-6 md:pt-10 lg:pt-15 xl:pt-20">
            <div className="flex flex-col gap-2 items-center justify-center px-6">
                <h1 className="text-center text-4xl vw-font">Buscar por <span className="font-semibold">Concessionárias</span></h1>
                <p className="text-center text-2xl vw-font">Encontre seu ponto oficial de vendas e serviços</p>
            </div>
            <DealersMap dealers={dealers} />
        </div>
    )
}