import { NextRequest } from "next/server"
import { prisma } from "@/_lib/prisma"
import { ok, handleRoute } from "@/_lib/utils/apiResponse"
import { requireRole } from "@/_lib/utils/session"
import { financeQuerySchema } from "@/_lib/validations/finance"
import { FINANCE_STATUSES, type FinanceStatus } from "@/_lib/finance"

export async function GET(req: NextRequest) {
    return handleRoute(async () => {
        await requireRole("STAFF")

        const { searchParams } = new URL(req.url)
        const query = financeQuerySchema.parse({
            status: searchParams.get("status") || undefined,
            page:   searchParams.get("page") ?? undefined,
            limit:  searchParams.get("limit") ?? undefined,
        })

        const where = query.status ? { status: query.status } : {}
        const skip = (query.page - 1) * query.limit

        const [requests, total, byStatus, approvedVolume] = await Promise.all([
            prisma.financeRequest.findMany({
                where,
                skip,
                take: query.limit,
                orderBy: { createdAt: "desc" },
                include: { analyst: { select: { name: true } } },
            }),
            prisma.financeRequest.count({ where }),
            prisma.financeRequest.groupBy({ by: ["status"], _count: { _all: true } }),
            // Volume financiado de pedidos aprovados ou além (aprovado, em andamento, concluído).
            prisma.financeRequest.aggregate({
                where: { status: { in: ["APROVADO", "EM_ANDAMENTO", "CONCLUIDO"] } },
                _sum: { vehiclePrice: true, downPayment: true },
            }),
        ])

        const counts = Object.fromEntries(FINANCE_STATUSES.map(s => [s, 0])) as Record<FinanceStatus, number>
        for (const row of byStatus) counts[row.status] = row._count._all

        const financedVolume =
            Number(approvedVolume._sum.vehiclePrice ?? 0) - Number(approvedVolume._sum.downPayment ?? 0)

        return ok({
            requests,
            counts,
            summary: {
                total: Object.values(counts).reduce((a, b) => a + b, 0),
                financedVolume,
            },
            pagination: {
                total,
                page: query.page,
                limit: query.limit,
                pages: Math.ceil(total / query.limit),
            },
        })
    })
}