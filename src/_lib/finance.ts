/**
 * Regras do simulador de financiamento, compartilhadas entre o front
 * (simulação ao vivo) e a API (valor que fica gravado no pedido).
 * A API sempre recalcula: o que o cliente envia nunca define taxa nem parcela.
 */

/** Taxa mensal (%) por prazo, em meses. */
export const FINANCE_RATES = {
    12: 0.79,
    24: 0.89,
    36: 0.99,
    48: 1.09,
    60: 1.19,
} as const

export type FinanceTerm = keyof typeof FINANCE_RATES

export const FINANCE_TERMS = Object.keys(FINANCE_RATES).map(Number) as FinanceTerm[]

/** Entrada mínima: 20% do valor do veículo. */
export const MIN_DOWN_PAYMENT_RATIO = 0.2

export const FINANCE_STATUSES = ["EM_ANALISE", "APROVADO", "REPROVADO", "EM_ANDAMENTO", "CONCLUIDO"] as const
export type FinanceStatus = (typeof FINANCE_STATUSES)[number]

export const FINANCE_STATUS_LABEL: Record<FinanceStatus, string> = {
    EM_ANALISE: "Em Análise",
    APROVADO: "Aprovado",
    REPROVADO: "Reprovado",
    EM_ANDAMENTO: "Em Andamento",
    CONCLUIDO: "Concluído",
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** Parcela pela tabela Price. `ratePercent` é a taxa mensal em %, ex.: 0.99. */
export function calcMonthlyInstallment(amount: number, ratePercent: number, months: number): number {
    if (amount <= 0 || months <= 0) return 0
    const r = ratePercent / 100
    if (r === 0) return round2(amount / months)
    const factor = Math.pow(1 + r, months)
    return round2((amount * r * factor) / (factor - 1))
}

export type FinanceQuote = {
    vehiclePrice: number
    downPayment: number
    financedAmount: number
    installments: FinanceTerm
    monthlyRate: number
    monthlyPayment: number
    totalPaid: number
}

export type QuoteError = "DOWN_PAYMENT_TOO_LOW" | "DOWN_PAYMENT_TOO_HIGH"

export function minDownPayment(vehiclePrice: number): number {
    return Math.ceil(vehiclePrice * MIN_DOWN_PAYMENT_RATIO)
}

export function buildQuote(
    vehiclePrice: number,
    downPayment: number,
    installments: FinanceTerm
): { quote: FinanceQuote; error: null } | { quote: null; error: QuoteError } {
    if (downPayment < minDownPayment(vehiclePrice)) return { quote: null, error: "DOWN_PAYMENT_TOO_LOW" }
    if (downPayment >= vehiclePrice) return { quote: null, error: "DOWN_PAYMENT_TOO_HIGH" }

    const monthlyRate = FINANCE_RATES[installments]
    const financedAmount = round2(vehiclePrice - downPayment)
    const monthlyPayment = calcMonthlyInstallment(financedAmount, monthlyRate, installments)

    return {
        error: null,
        quote: {
            vehiclePrice,
            downPayment,
            financedAmount,
            installments,
            monthlyRate,
            monthlyPayment,
            totalPaid: round2(downPayment + monthlyPayment * installments),
        },
    }
}