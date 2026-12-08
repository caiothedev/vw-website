import { NextRequest } from "next/server"
import { prisma } from "@/_lib/prisma"
import { ok, tooManyRequests, handleRoute } from "@/_lib/utils/apiResponse"
import { isRateLimited, rateLimitHeaders } from "@/_lib/security/rateLimit"
import { getRequestMeta } from "@/_lib/security/requestHelpers"
import { offerQuerySchema } from "@/_lib/validations/offers"

/** Ofertas públicas: só as ativas e ainda dentro da validade. */
export async function GET(req: NextRequest) {
    return handleRoute(async () => {
        const { ip } = await getRequestMeta(req)

        const rl = await isRateLimited(ip, ip, "api")
        if (rl.limited) {
            return tooManyRequests("Rate limit excedido.", rateLimitHeaders(rl))
        }

        const { searchParams } = new URL(req.url)
        const query = offerQuerySchema.parse({
            category: searchParams.get("category") || undefined,
            model:    searchParams.get("model") || undefined,
            type:     searchParams.get("type") || undefined,
        })

        const offers = await prisma.offer.findMany({
            where: {
                active: true,
                OR: [{ validUntil: null }, { validUntil: { gte: new Date() } }],
                ...(query.category && { category: query.category }),
                ...(query.model && { model: query.model }),
                ...(query.type && { type: query.type }),
            },
            orderBy: { createdAt: "desc" },
        })

        return ok(offers)
    })
}