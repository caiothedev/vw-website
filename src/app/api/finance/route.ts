import { NextRequest } from "next/server"
import { prisma } from "@/_lib/prisma"
import { badRequest, created, notFound, tooManyRequests, handleRoute } from "@/_lib/utils/apiResponse"
import { getCurrentUser } from "@/_lib/utils/session"
import { isRateLimited, rateLimitHeaders } from "@/_lib/security/rateLimit"
import { getRequestMeta } from "@/_lib/security/requestHelpers"
import { financeRequestSchema } from "@/_lib/validations/finance"
import { buildQuote, minDownPayment } from "@/_lib/finance"
import { formatBRL } from "@/_lib/utils/format"

/** Pedido de análise de financiamento (público; vincula o usuário se logado). */
export async function POST(req: NextRequest) {
    return handleRoute(async () => {
        const { ip } = await getRequestMeta(req)

        const rl = await isRateLimited(ip, `finance:${ip}`, "auth")
        if (rl.limited) {
            return tooManyRequests("Muitas solicitações. Aguarde alguns minutos.", rateLimitHeaders(rl))
        }

        const data = financeRequestSchema.parse(await req.json())

        const car = await prisma.car.findUnique({
            where: { id: data.carId, isActive: true },
            select: { id: true, name: true, year: true, basePrice: true },
        })
        if (!car) return notFound("Modelo não encontrado.")

        const vehiclePrice = Number(car.basePrice)
        const result = buildQuote(vehiclePrice, data.downPayment, data.installments)

        if (result.error) {
            const message = result.error === "DOWN_PAYMENT_TOO_LOW"
                ? `A entrada mínima é ${formatBRL(minDownPayment(vehiclePrice))}.`
                : "A entrada deve ser menor que o valor do veículo."
            return badRequest("Dados inválidos.", { downPayment: message })
        }

        const { quote } = result
        const user = await getCurrentUser()

        const request = await prisma.financeRequest.create({
            data: {
                userId: user?.id ?? null,
                carId: car.id,
                clientName: data.name,
                clientEmail: data.email,
                clientPhone: data.phone,
                carName: car.name,
                carYear: car.year,
                vehiclePrice: quote.vehiclePrice,
                downPayment: quote.downPayment,
                installments: quote.installments,
                monthlyRate: quote.monthlyRate,
                monthlyPayment: quote.monthlyPayment,
            },
            select: { id: true, status: true },
        })

        return created(
            { ...request, quote },
            "Pedido enviado! Nossa equipe vai analisar e entrar em contato."
        )
    })
}