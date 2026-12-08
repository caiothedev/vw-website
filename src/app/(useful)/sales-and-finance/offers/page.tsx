"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import Image from "next/image"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { api, formatBRL } from "@/_lib/utils/apiClient"
import {
    CATEGORY_LABEL,
    TYPE_LABEL,
    type OfferCategory,
    type OfferDTO,
    type OfferType,
} from "@/_lib/types/offers"

type Filters = {
    category: OfferCategory | ""
    model: string
    type: OfferType | ""
}

const FILTER_KEYS = ["category", "model", "type"] as const

const selectClass =
    "px-3 py-2 rounded-lg border-2 border-[var(--white-border)] focus:border-[var(--dark-blue)] outline-none bg-white cursor-pointer transition-normal"

function readFilters(params: URLSearchParams): Filters {
    const category = params.get("category") ?? ""
    const type = params.get("type") ?? ""
    return {
        category: Object.hasOwn(CATEGORY_LABEL, category) ? (category as OfferCategory) : "",
        model: params.get("model") ?? "",
        type: Object.hasOwn(TYPE_LABEL, type) ? (type as OfferType) : "",
    }
}

function OffersContent() {
    const router = useRouter()
    const pathname = usePathname()
    const searchParams = useSearchParams()
    const filters = useMemo(() => readFilters(searchParams), [searchParams])

    // Resultado da última consulta concluída; "carregando" = a chave atual ainda não chegou.
    const [result, setResult] = useState<{ key: string; offers: OfferDTO[]; error: string | null } | null>(null)
    // Os modelos do seletor vêm da lista completa, para não sumirem ao filtrar.
    const [models, setModels] = useState<{ value: string; label: string }[]>([])

    useEffect(() => {
        api.get<OfferDTO[]>("/api/offers").then(res => {
            if (!res.ok || !res.data) return
            const unique = new Map(res.data.map(o => [o.model, o.name]))
            setModels(
                [...unique]
                    .map(([value, label]) => ({ value, label }))
                    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"))
            )
        })
    }, [])

    const queryString = useMemo(() => {
        const params = new URLSearchParams()
        for (const key of FILTER_KEYS) {
            if (filters[key]) params.set(key, filters[key])
        }
        return params.toString()
    }, [filters])

    useEffect(() => {
        let cancelled = false
        api.get<OfferDTO[]>(`/api/offers${queryString ? `?${queryString}` : ""}`).then(res => {
            if (cancelled) return
            setResult({
                key: queryString,
                offers: res.ok && res.data ? res.data : [],
                error: res.ok ? null : res.error ?? "Não foi possível carregar as ofertas.",
            })
        })
        return () => { cancelled = true }
    }, [queryString])

    const isLoading = result?.key !== queryString
    const offers = isLoading ? [] : result.offers
    const error = isLoading ? null : result.error

    function updateFilter(key: keyof Filters, value: string) {
        const params = new URLSearchParams(searchParams)
        if (value) params.set(key, value)
        else params.delete(key)
        const qs = params.toString()
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    }

    const hasFilters = FILTER_KEYS.some(key => filters[key])

    return (
        <section id="offers" className="flex flex-col gap-6 w-full max-w-350">
            <form
                role="search"
                aria-label="Filtrar ofertas"
                onSubmit={e => e.preventDefault()}
                className="flex flex-col sm:flex-row flex-wrap gap-3 sm:items-end"
            >
                <label className="flex flex-col gap-1 text-sm">
                    Categoria
                    <select
                        value={filters.category}
                        onChange={e => updateFilter("category", e.target.value)}
                        className={selectClass}
                    >
                        <option value="">Todas</option>
                        {Object.entries(CATEGORY_LABEL).map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                        ))}
                    </select>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                    Modelo
                    <select
                        value={filters.model}
                        onChange={e => updateFilter("model", e.target.value)}
                        className={selectClass}
                    >
                        <option value="">Todos</option>
                        {models.map(m => (
                            <option key={m.value} value={m.value}>{m.label}</option>
                        ))}
                    </select>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                    Tipo de compra
                    <select
                        value={filters.type}
                        onChange={e => updateFilter("type", e.target.value)}
                        className={selectClass}
                    >
                        <option value="">Todos</option>
                        {Object.entries(TYPE_LABEL).map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                        ))}
                    </select>
                </label>
                {hasFilters && (
                    <button
                        type="button"
                        onClick={() => router.replace(pathname, { scroll: false })}
                        className="px-4 py-2 rounded-lg border-2 border-[var(--white-border)] hover:bg-[var(--white-border)]/10 text-sm cursor-pointer transition-normal"
                    >
                        Limpar filtros
                    </button>
                )}
            </form>

            <p aria-live="polite" className="text-sm text-[var(--black-text-hover)]">
                {isLoading ? "Carregando ofertas…" : error ? "" : `${offers.length} oferta${offers.length === 1 ? "" : "s"} encontrada${offers.length === 1 ? "" : "s"}`}
            </p>

            {error && <p role="alert" className="text-red-600">{error}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy={isLoading}>
                {isLoading
                    ? Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="h-96 rounded-xl bg-[var(--white-border)]/20 animate-pulse" />
                    ))
                    : offers.map(offer => (
                        <article key={offer.id} className="border-2 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition">
                            <div className="relative">
                                <Image
                                    src={offer.imageUrl}
                                    alt={`${offer.name}: ${offer.title}`}
                                    width={400}
                                    height={200}
                                    className="w-full h-70 object-cover"
                                />
                                {offer.badge && (
                                    <span className="absolute top-3 left-3 text-xs px-2 py-1 rounded-full bg-[var(--dark-blue)] text-white font-medium">
                                        {offer.badge}
                                    </span>
                                )}
                            </div>
                            <div className="p-4">
                                <h3 className="text-sm text-[var(--black-text-hover)] font-semibold vw-font">Modelo {offer.name}</h3>
                                <h2 className="text-xl font-semibold vw-font">{offer.title}</h2>
                                {offer.subtitle && <p className="text-sm mt-0.5">{offer.subtitle}</p>}
                                <p className="text-sm text-[var(--black-text-hover)]">
                                    {CATEGORY_LABEL[offer.category]} • {TYPE_LABEL[offer.type]}
                                </p>
                                <p className="text-xl font-bold mt-1.5">{formatBRL(offer.price)}</p>
                                {offer.discount && Number(offer.discount) > 0 && (
                                    <p className="text-sm text-green-700 font-medium">
                                        Bônus de até {formatBRL(offer.discount)}
                                    </p>
                                )}
                                {offer.validUntil && (
                                    <p className="text-xs text-[var(--black-text-hover)] mt-1">
                                        Válida até {new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(new Date(offer.validUntil))}
                                    </p>
                                )}
                            </div>
                        </article>
                    ))}
            </div>

            {!isLoading && !error && offers.length === 0 && (
                <p>Nenhuma oferta encontrada{hasFilters ? " para esses filtros" : ""}.</p>
            )}
        </section>
    )
}

export default function Offers() {
    return (
        <div className="flex flex-col items-center justify-center gap-16 py-6 md:py-10 lg:py-15 xl:py-20 px-6 md:px-10 lg:px-15 xl:px-20">
            <div id="header" className="w-full max-w-350 pt-8 sm:pt-10 md:pt-12 lg:pt-16">
                <h1 className="text-2xl lg:text-3xl font-semibold vw-font">Encontre seu novo <span className="font-semibold">Volkswagen</span></h1>
                <p className="text-xl vw-font">Oportunidades de ofertas especiais para você</p>
            </div>
            <Suspense fallback={<div className="min-h-96 w-full max-w-350" />}>
                <OffersContent />
            </Suspense>
            <section id="conditions" className="flex flex-col gap-3 max-w-350">
                <h2 className="text-xl font-semibold vw-font">Condições</h2>
                <p>
                    No site real, as condições válidas são para o financiamento pelo Banco Volkswagen com Capitalização de juros mensal. Aqui é apenas um exemplo de como as condições podem ser apresentadas.
                </p>
            </section>
        </div>
    )
}