import type { Metadata } from "next"
import { prisma } from "@/_lib/prisma"
import BuildYourModelGrid, { type CatalogCar } from "@/_components/build-your-model/BuildYourModelGrid"

export const revalidate = 300

export const metadata: Metadata = {
    title: "Monte o seu | Volkswagen do Brasil",
    description: "Escolha um modelo Volkswagen e configure cores, rodas, bancos e tecnologias.",
}

async function getCatalog(): Promise<CatalogCar[]> {
    try {
        const cars = await prisma.car.findMany({
            where: { isActive: true },
            orderBy: [{ isFeatured: "desc" }, { basePrice: "asc" }],
            select: { id: true, name: true, slug: true, fuel: true, transmission: true, imageUrl: true },
        })

        return cars.map(car => ({
            id: car.id,
            name: car.name,
            slug: car.slug,
            fuel: car.fuel.toLowerCase(),
            transmission: car.transmission === "MANUAL" ? "manual" : "automatic",
            image: car.imageUrl ?? "/assets/cars/polo/polo.webp",
        }))
    } catch (err) {
        // Sem banco (ex.: build no CI) a página renderiza vazia em vez de quebrar.
        console.error("[build-your-model] falha ao carregar o catálogo", err)
        return []
    }
}

export default async function BuildYourModel() {
    const cars = await getCatalog()
    return <BuildYourModelGrid cars={cars} />
}