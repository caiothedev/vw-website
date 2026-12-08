import { prisma } from "@/_lib/prisma"
import { requireRole } from "@/_lib/utils/session"
import { ok, handleRoute } from "@/_lib/utils/apiResponse"

/**
 * Lista enxuta de usuários para a equipe. Os campos vêm de um `select`
 * explícito: nunca devolva o modelo inteiro, que inclui `passwordHash`.
 * Para busca e paginação, use `/api/staff/users`.
 */
const PUBLIC_USER_SELECT = {
    id: true,
    name: true,
    email: true,
    role: true,
    phone: true,
    avatarUrl: true,
    createdAt: true,
    lastLoginAt: true,
} as const

export async function GET() {
    return handleRoute(async () => {
        await requireRole("STAFF")

        const users = await prisma.user.findMany({
            select: PUBLIC_USER_SELECT,
            orderBy: { createdAt: "desc" },
            take: 100,
        })

        return ok(users)
    })
}