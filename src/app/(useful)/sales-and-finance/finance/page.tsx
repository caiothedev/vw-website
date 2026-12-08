import type { Metadata } from "next"
import { prisma } from "@/_lib/prisma"
import FinanceSimulator, { type SimulatorCar } from "@/_components/finance/FinanceSimulator"

export const revalidate = 300

export const metadata: Metadata = {
    title: "Financiamento | Volkswagen do Brasil",
    description: "Simule o financiamento do seu Volkswagen e solicite a análise de crédito.",
}

async function getCars(): Promise<SimulatorCar[]> {
    try {
        const cars = await prisma.car.findMany({
            where: { isActive: true },
            orderBy: { basePrice: "asc" },
            select: { id: true, name: true, year: true, basePrice: true, imageUrl: true },
        })
        return cars.map(c => ({ id: c.id, name: c.name, year: c.year, imageUrl: c.imageUrl, price: Number(c.basePrice) }))
    } catch (err) {
        console.error("[finance] falha ao carregar modelos", err)
        return []
    }
}

export default async function Finance() {
    const cars = await getCars()

    return (
        <div className="flex flex-col items-center justify-center gap-10 py-6 md:py-10 lg:py-15 xl:py-20 px-6 md:px-10 lg:px-15 xl:px-20">
            <div className="w-full max-w-350 pt-8 sm:pt-10 md:pt-12 lg:pt-16">
                <h1 className="text-2xl lg:text-3xl font-semibold vw-font">Financiamento Volkswagen</h1>
                <p className="text-xl vw-font">Soluções de financiamento para o seu veículo</p>
            </div>
            <div className="w-full max-w-350">
                <FinanceSimulator cars={cars} />
            </div>
        </div>
    )
}