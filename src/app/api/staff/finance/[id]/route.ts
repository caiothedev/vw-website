import { NextRequest } from "next/server"
import { prisma } from "@/_lib/prisma"
import { ok, notFound, handleRoute } from "@/_lib/utils/apiResponse"
import { requireRole } from "@/_lib/utils/session"
import { updateFinanceSchema } from "@/_lib/validations/finance"
import { auditLog } from "@/_lib/utils/auditLog"
import { getRequestMeta } from "@/_lib/security/requestHelpers"

type Params = { params: Promise<{ id: string }> }

/** Atualiza status/observações; quem altera vira o analista responsável. */
export async function PATCH(req: NextRequest, { params }: Params) {
    return handleRoute(async () => {
        const actor = await requireRole("STAFF")
        const { id } = await params

        const current = await prisma.financeRequest.findUnique({
            where: { id },
            select: { id: true, status: true },
        })
        if (!current) return notFound("Pedido não encontrado.")

        const data = updateFinanceSchema.parse(await req.json())

        const updated = await prisma.financeRequest.update({
            where: { id },
            data: { ...data, analystId: actor.id },
            include: { analyst: { select: { name: true } } },
        })

        const { ip } = await getRequestMeta(req)
        await auditLog({
            actorId: actor.id,
            actorEmail: actor.email,
            action: "FINANCE_UPDATED",
            targetId: id,
            targetType: "FinanceRequest",
            metadata: { previousStatus: current.status, newStatus: updated.status, notesChanged: data.notes !== undefined },
            ip,
        })

        return ok(updated, "Pedido atualizado.")
    })
}