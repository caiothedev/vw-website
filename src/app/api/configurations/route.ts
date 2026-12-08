import { NextRequest } from "next/server"
import { prisma } from "@/_lib/prisma"
import { saveConfigSchema } from "@/_lib/validations/cars"
import { ok, created, notFound, badRequest, serverError, handleRoute } from "@/_lib/utils/apiResponse"
import { requireAuth } from "@/_lib/utils/session"
import { generateShortCode } from "@/_lib/utils/auth"
import { Decimal } from "@prisma/client/runtime/library"

export async function GET() {
    return handleRoute(async () => {
        const user = await requireAuth()

        const configs = await prisma.savedConfiguration.findMany({
            where: { userId: user.id },
            include: { car: { select: { name: true, slug: true, imageUrl: true } } },
            orderBy: { updatedAt: "desc" },
        })

        return ok(configs)
    })
}

export async function POST(req: NextRequest) {
    return handleRoute(async () => {
        const user = await requireAuth()

        const body = await req.json()
        const data = saveConfigSchema.parse(body)

        const car = await prisma.car.findUnique({
            where: { id: data.carId, isActive: true },
            include: {
                colors: { where: data.colorId ? { id: data.colorId } : { isDefault: true } },
                wheels: { where: data.wheelId ? { id: data.wheelId } : { isDefault: true } },
                seats:  { where: data.seatId  ? { id: data.seatId  } : { isDefault: true } },
                technologies: { where: { id: { in: data.techIds } } },
            },
        })

        if (!car) return notFound("Modelo não encontrado.")

        // As opções são buscadas já filtradas pelo carro; um id de outro modelo
        // simplesmente não volta. Recusa em vez de gravar ids inconsistentes.
        const color = car.colors[0] ?? null
        const wheel = car.wheels[0] ?? null
        const seat = car.seats[0] ?? null
        const technologies = car.technologies ?? []

        const invalid: Record<string, string> = {}
        if (data.colorId && !color) invalid.colorId = "Cor não disponível para este modelo."
        if (data.wheelId && !wheel) invalid.wheelId = "Roda não disponível para este modelo."
        if (data.seatId && !seat) invalid.seatId = "Banco não disponível para este modelo."
        if (technologies.length !== new Set(data.techIds).size) {
            invalid.techIds = "Tecnologia não disponível para este modelo."
        }
        if (Object.keys(invalid).length) return badRequest("Dados inválidos.", invalid)

        // O preço é sempre calculado no servidor a partir do banco.
        const total =
            Number(car.basePrice) +
            Number(color?.price ?? 0) +
            Number(wheel?.price ?? 0) +
            Number(seat?.price ?? 0) +
            technologies.reduce((sum, t) => sum + Number(t.price), 0)

        let code: string | null = null
        for (let attempt = 0; attempt < 10 && !code; attempt++) {
            const candidate = generateShortCode()
            const exists = await prisma.savedConfiguration.findUnique({ where: { code: candidate }, select: { id: true } })
            if (!exists) code = candidate
        }
        if (!code) return serverError("Não foi possível gerar um código. Tente novamente.")

        const config = await prisma.savedConfiguration.create({
            data: {
                userId: user.id,
                carId: car.id,
                code,
                colorId: color?.id ?? null,
                wheelId: wheel?.id ?? null,
                seatId: seat?.id ?? null,
                techIds: technologies.map(t => t.id),
                totalPrice: new Decimal(total),
            },
        })

        return created({ code: config.code, totalPrice: config.totalPrice }, "Configuração salva!")
    })
}