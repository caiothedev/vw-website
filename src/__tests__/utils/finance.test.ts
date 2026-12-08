import { describe, it, expect } from "vitest"
import { buildQuote, calcMonthlyInstallment, minDownPayment, FINANCE_RATES } from "@/_lib/finance"

describe("calcMonthlyInstallment (tabela Price)", () => {
    it("calcula a parcela com juros compostos", () => {
        expect(calcMonthlyInstallment(70_000, 1.09, 48)).toBe(1_880.71)
    })

    it("divide igualmente com taxa zero e devolve 0 para valores inválidos", () => {
        expect(calcMonthlyInstallment(12_000, 0, 12)).toBe(1_000)
        expect(calcMonthlyInstallment(0, 1, 12)).toBe(0)
    })
})

describe("buildQuote", () => {
    it("usa a taxa da tabela para o prazo", () => {
        const { quote } = buildQuote(100_000, 30_000, 48)
        expect(quote).toMatchObject({ financedAmount: 70_000, monthlyRate: FINANCE_RATES[48], monthlyPayment: 1_880.71 })
        expect(quote!.totalPaid).toBeCloseTo(30_000 + 1_880.71 * 48, 2)
    })

    it("exige entrada de pelo menos 20% e menor que o preço", () => {
        expect(minDownPayment(100_000)).toBe(20_000)
        expect(buildQuote(100_000, 19_999, 24).error).toBe("DOWN_PAYMENT_TOO_LOW")
        expect(buildQuote(100_000, 100_000, 24).error).toBe("DOWN_PAYMENT_TOO_HIGH")
        expect(buildQuote(100_000, 20_000, 24).error).toBeNull()
    })
})