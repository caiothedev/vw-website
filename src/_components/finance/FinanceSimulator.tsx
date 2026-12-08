"use client"

import { useMemo, useState } from "react"
import Image from "next/image"
import { useAuth } from "@/_lib/contexts/AuthContext"
import { api, formatBRL } from "@/_lib/utils/apiClient"
import { FormAlert } from "@/_components/ui/FormAlert"
import {
    FINANCE_RATES,
    FINANCE_TERMS,
    buildQuote,
    minDownPayment,
    type FinanceTerm,
} from "@/_lib/finance"

export type SimulatorCar = {
    id: string
    name: string
    year: number
    price: number
    imageUrl: string | null
}

const inputClass =
    "w-full px-3 py-2 rounded-lg border-2 border-[var(--white-border)] focus:border-[var(--dark-blue)] outline-none bg-white transition-normal"

export default function FinanceSimulator({ cars }: { cars: SimulatorCar[] }) {
    const { user } = useAuth()
    const [carId, setCarId] = useState(cars[0]?.id ?? "")
    const car = cars.find(c => c.id === carId) ?? null

    const [downPayment, setDownPayment] = useState(() => (cars[0] ? Math.round(minDownPayment(cars[0].price) * 1.5) : 0))
    const [installments, setInstallments] = useState<FinanceTerm>(48)

    const [isSending, setIsSending] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
    const [success, setSuccess] = useState<string | null>(null)

    const result = useMemo(
        () => (car ? buildQuote(car.price, downPayment, installments) : null),
        [car, downPayment, installments]
    )

    function selectCar(id: string) {
        setCarId(id)
        const next = cars.find(c => c.id === id)
        if (next) setDownPayment(Math.round(minDownPayment(next.price) * 1.5))
        setSuccess(null)
    }

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault()
        if (!car) return
        const form = e.currentTarget
        const value = (name: string) => (form.elements.namedItem(name) as HTMLInputElement).value

        setIsSending(true)
        setError(null)
        setFieldErrors({})

        const res = await api.post("/api/finance", {
            carId: car.id,
            downPayment,
            installments,
            name: value("name"),
            email: value("email"),
            phone: value("phone"),
        })

        setIsSending(false)

        if (!res.ok) {
            setError(res.error ?? "Não foi possível enviar o pedido.")
            setFieldErrors(res.fields ?? {})
            return
        }

        setSuccess(res.message ?? "Pedido enviado!")
        form.reset()
    }

    if (cars.length === 0 || !car) {
        return <p>O simulador está indisponível no momento. Tente novamente mais tarde.</p>
    }

    const min = minDownPayment(car.price)
    const max = Math.floor(car.price * 0.9)
    const quote = result?.quote ?? null

    return (
        <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-8">
            <section aria-labelledby="sim-title" className="flex flex-col gap-5 p-6 rounded-2xl border-2 border-[var(--white-border)]">
                <h2 id="sim-title" className="text-xl font-semibold vw-font">Simule seu financiamento</h2>

                <label className="flex flex-col gap-1 text-sm">
                    Modelo
                    <select value={carId} onChange={e => selectCar(e.target.value)} className={inputClass}>
                        {cars.map(c => (
                            <option key={c.id} value={c.id}>{c.name} {c.year} · {formatBRL(c.price)}</option>
                        ))}
                    </select>
                </label>

                {car.imageUrl && (
                    <Image src={car.imageUrl} alt={car.name} width={640} height={320} className="w-full h-44 object-contain" />
                )}

                <label className="flex flex-col gap-1 text-sm">
                    <span className="flex justify-between">
                        <span>Entrada</span>
                        <strong>{formatBRL(downPayment)} ({Math.round((downPayment / car.price) * 100)}%)</strong>
                    </span>
                    <input
                        type="range"
                        min={min}
                        max={max}
                        step={500}
                        value={Math.min(Math.max(downPayment, min), max)}
                        onChange={e => setDownPayment(Number(e.target.value))}
                        aria-valuetext={formatBRL(downPayment)}
                        className="accent-[var(--dark-blue)]"
                    />
                    <span className="text-xs opacity-70">Mínimo de 20% ({formatBRL(min)})</span>
                </label>

                <fieldset className="flex flex-col gap-2 text-sm">
                    <legend className="mb-1">Prazo</legend>
                    <div className="flex flex-wrap gap-2">
                        {FINANCE_TERMS.map(term => (
                            <label key={term} className={`px-3 py-1.5 rounded-xl border-2 cursor-pointer transition-normal ${installments === term ? "border-[var(--dark-blue)] bg-[var(--dark-blue)]/5" : "border-[var(--white-border)]"}`}>
                                <input
                                    type="radio"
                                    name="term"
                                    value={term}
                                    checked={installments === term}
                                    onChange={() => setInstallments(term)}
                                    className="sr-only"
                                />
                                {term}x · {FINANCE_RATES[term].toLocaleString("pt-BR")}% a.m.
                            </label>
                        ))}
                    </div>
                </fieldset>

                {quote && (
                    <dl aria-live="polite" className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-[var(--dark-blue)] text-white">
                        <div className="col-span-2">
                            <dt className="text-xs opacity-80">Parcela estimada</dt>
                            <dd className="text-3xl font-semibold vw-font">{installments}x {formatBRL(quote.monthlyPayment)}</dd>
                        </div>
                        <div>
                            <dt className="text-xs opacity-80">Valor financiado</dt>
                            <dd className="font-semibold">{formatBRL(quote.financedAmount)}</dd>
                        </div>
                        <div>
                            <dt className="text-xs opacity-80">Total ao final</dt>
                            <dd className="font-semibold">{formatBRL(quote.totalPaid)}</dd>
                        </div>
                    </dl>
                )}
            </section>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-6 rounded-2xl border-2 border-[var(--white-border)]" noValidate>
                <h2 className="text-xl font-semibold vw-font">Solicite a análise de crédito</h2>
                <p className="text-sm opacity-80">
                    Enviamos a simulação acima para a nossa equipe, que retorna com a proposta.
                </p>
                <FormAlert type="error" message={error} />
                <FormAlert type="success" message={success} />
                {(
                    [
                        { name: "name", label: "Nome completo", type: "text", autoComplete: "name", initial: user?.name },
                        { name: "email", label: "E-mail", type: "email", autoComplete: "email", initial: user?.email },
                        { name: "phone", label: "Telefone", type: "tel", autoComplete: "tel", initial: undefined },
                    ] as const
                ).map(f => (
                    <label key={f.name} className="flex flex-col gap-1 text-sm">
                        {f.label}
                        <input
                            name={f.name}
                            type={f.type}
                            autoComplete={f.autoComplete}
                            defaultValue={f.initial ?? ""}
                            key={`${f.name}-${f.initial ?? ""}`}
                            required
                            aria-invalid={fieldErrors[f.name] ? true : undefined}
                            className={inputClass}
                        />
                        {fieldErrors[f.name] && <span className="text-xs text-red-600">{fieldErrors[f.name]}</span>}
                    </label>
                ))}
                {fieldErrors.downPayment && <p className="text-sm text-red-600">{fieldErrors.downPayment}</p>}
                <button
                    type="submit"
                    disabled={isSending || !quote}
                    className="mt-auto w-full py-3 rounded-xl bg-[var(--dark-blue)] hover:bg-[var(--medium-blue)] text-white font-semibold transition-normal active:scale-95 cursor-pointer disabled:opacity-60"
                >
                    {isSending ? "Enviando…" : "Enviar para análise"}
                </button>
                <p className="text-xs opacity-70">
                    Simulação ilustrativa. Taxas e condições reais dependem da análise de crédito.
                </p>
            </form>
        </div>
    )
}