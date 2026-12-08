import { z } from "zod"
import { FINANCE_STATUSES, FINANCE_TERMS } from "@/_lib/finance"

export const financeRequestSchema = z.object({
    carId:        z.string().cuid(),
    downPayment:  z.coerce.number().nonnegative().max(100_000_000),
    installments: z.coerce.number().int().refine(
        (n): n is (typeof FINANCE_TERMS)[number] => (FINANCE_TERMS as number[]).includes(n),
        `Prazo deve ser um destes: ${FINANCE_TERMS.join(", ")} meses.`
    ),
    name:         z.string().trim().min(2, "Informe seu nome.").max(80),
    email:        z.string().trim().toLowerCase().email("E-mail inválido."),
    phone:        z.string().trim().regex(/^\+?[\d\s\-()]{8,20}$/, "Telefone inválido."),
})

export const financeQuerySchema = z.object({
    status: z.enum(FINANCE_STATUSES).optional(),
    page:   z.coerce.number().int().positive().default(1),
    limit:  z.coerce.number().int().min(1).max(100).default(20),
})

export const updateFinanceSchema = z
    .object({
        status: z.enum(FINANCE_STATUSES).optional(),
        notes:  z.string().trim().max(1000).optional().nullable().transform(v => (v === undefined ? undefined : v || null)),
    })
    .refine(d => d.status !== undefined || d.notes !== undefined, { message: "Nada para atualizar." })

export type FinanceRequestInput = z.infer<typeof financeRequestSchema>