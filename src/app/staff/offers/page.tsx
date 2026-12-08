"use client"

import { useCallback, useEffect, useState } from "react"
import Image from "next/image"
import { api, formatBRL } from "@/_lib/utils/apiClient"
import {
    CATEGORY_LABEL,
    TYPE_LABEL,
    type OfferCategory,
    type OfferDTO,
    type OfferType,
} from "@/_lib/types/offers"

/** Estado do formulário: tudo como string, convertido só no envio. */
type OfferForm = {
    name: string
    title: string
    subtitle: string
    category: OfferCategory
    model: string
    type: OfferType
    price: string
    discount: string
    imageUrl: string
    active: boolean
    validUntil: string
    badge: string
}

type TextField = Exclude<keyof OfferForm, "active" | "category" | "type">

const emptyForm: OfferForm = {
    name: "", title: "", subtitle: "", category: "hatch", model: "",
    type: "novo", price: "", discount: "", imageUrl: "",
    active: true, validUntil: "", badge: "",
}

function toForm(offer: OfferDTO): OfferForm {
    return {
        name: offer.name,
        title: offer.title,
        subtitle: offer.subtitle ?? "",
        category: offer.category,
        model: offer.model,
        type: offer.type,
        price: String(Number(offer.price)),
        discount: offer.discount ? String(Number(offer.discount)) : "",
        imageUrl: offer.imageUrl,
        active: offer.active,
        validUntil: offer.validUntil ? offer.validUntil.slice(0, 10) : "",
        badge: offer.badge ?? "",
    }
}

function toPayload(form: OfferForm) {
    return {
        ...form,
        price: form.price === "" ? undefined : Number(form.price),
        discount: form.discount === "" ? null : Number(form.discount),
        validUntil: form.validUntil || null,
    }
}

function isExpired(offer: OfferDTO) {
    return offer.validUntil !== null && new Date(offer.validUntil) < new Date()
}

const inputClass =
    "px-3 py-2 text-sm rounded-lg border-2 border-[var(--white-border)] focus:outline-none focus:border-[var(--dark-blue)] bg-white transition-normal"

export default function StaffOffers() {
    const [offers, setOffers] = useState<OfferDTO[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)

    const [showForm, setShowForm] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [form, setForm] = useState<OfferForm>(emptyForm)
    const [formError, setFormError] = useState<string | null>(null)
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
    const [isSaving, setIsSaving] = useState(false)

    const [busyId, setBusyId] = useState<string | null>(null)
    const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)
    const [notice, setNotice] = useState<string | null>(null)

    const applyOffers = useCallback((res: Awaited<ReturnType<typeof api.get<OfferDTO[]>>>) => {
        if (res.ok && res.data) {
            setOffers(res.data)
            setLoadError(null)
        } else {
            setLoadError(res.error ?? "Erro ao carregar ofertas.")
        }
        setIsLoading(false)
    }, [])

    const fetchOffers = useCallback(async () => {
        applyOffers(await api.get<OfferDTO[]>("/api/staff/offers"))
    }, [applyOffers])

    useEffect(() => {
        let cancelled = false
        api.get<OfferDTO[]>("/api/staff/offers").then(res => { if (!cancelled) applyOffers(res) })
        return () => { cancelled = true }
    }, [applyOffers])

    function openCreate() {
        setEditingId(null)
        setForm(emptyForm)
        setFormError(null)
        setFieldErrors({})
        setShowForm(true)
    }

    function openEdit(offer: OfferDTO) {
        setEditingId(offer.id)
        setForm(toForm(offer))
        setFormError(null)
        setFieldErrors({})
        setShowForm(true)
    }

    async function handleSave(e: React.FormEvent) {
        e.preventDefault()
        setIsSaving(true)
        setFormError(null)
        setFieldErrors({})

        const payload = toPayload(form)
        const res = editingId
            ? await api.patch<OfferDTO>(`/api/staff/offers/${editingId}`, payload)
            : await api.post<OfferDTO>("/api/staff/offers", payload)

        setIsSaving(false)

        if (!res.ok) {
            setFormError(res.error ?? "Erro ao salvar a oferta.")
            setFieldErrors(res.fields ?? {})
            return
        }

        setNotice(res.message ?? "Oferta salva.")
        setShowForm(false)
        setEditingId(null)
        fetchOffers()
    }

    async function toggleActive(offer: OfferDTO) {
        setBusyId(offer.id)
        const res = await api.patch<OfferDTO>(`/api/staff/offers/${offer.id}`, { active: !offer.active })
        setBusyId(null)
        if (res.ok && res.data) {
            setOffers(prev => prev.map(o => (o.id === offer.id ? res.data! : o)))
        } else {
            setNotice(res.error ?? "Erro ao atualizar a oferta.")
        }
    }

    async function handleDelete(id: string) {
        setBusyId(id)
        const res = await api.del(`/api/staff/offers/${id}`)
        setBusyId(null)
        setDeleteConfirm(null)
        if (res.ok) {
            setOffers(prev => prev.filter(o => o.id !== id))
            setNotice("Oferta excluída.")
        } else {
            setNotice(res.error ?? "Erro ao excluir a oferta.")
        }
    }

    const field = (key: TextField, label: string, type = "text", placeholder = "") => (
        <label className="flex flex-col gap-1 text-xs text-[var(--black-text-hover)]">
            {label}
            <input
                type={type}
                placeholder={placeholder}
                value={form[key]}
                min={type === "number" ? 0 : undefined}
                aria-invalid={fieldErrors[key] ? true : undefined}
                onChange={e => setForm(prev => ({ ...prev, [key]: e.target.value }))}
                className={inputClass}
            />
            {fieldErrors[key] && <span className="text-red-600">{fieldErrors[key]}</span>}
        </label>
    )

    const activeCount = offers.filter(o => o.active && !isExpired(o)).length

    return (
        <div className="p-6 lg:p-8 flex flex-col gap-6">
            <div className="flex items-start justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold vw-font">Ofertas</h1>
                    <p className="text-sm text-[var(--black-text-hover)]">
                        {offers.length} ofertas · {activeCount} visíveis no site
                    </p>
                </div>
                <button onClick={openCreate} className="px-4 py-2 rounded-lg bg-[var(--dark-blue)] text-white text-sm hover:bg-[var(--medium-blue)] transition-normal flex-shrink-0 cursor-pointer">
                    + Nova Oferta
                </button>
            </div>

            {notice && (
                <div role="status" className="flex items-center justify-between gap-3 px-4 py-2 rounded-lg bg-[var(--dark-blue)]/5 text-sm">
                    {notice}
                    <button onClick={() => setNotice(null)} aria-label="Fechar aviso" className="cursor-pointer">✕</button>
                </div>
            )}

            {showForm && (
                <form onSubmit={handleSave} className="bg-white rounded-xl border-2 border-[var(--white-border)]/30 p-5 flex flex-col gap-4">
                    <h2 className="font-semibold text-sm">{editingId ? "Editar Oferta" : "Nova Oferta"}</h2>
                    {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {field("name", "Nome do Modelo", "text", "Ex: Jetta")}
                        {field("model", "Identificador do modelo", "text", "Ex: jetta")}
                        {field("title", "Título da Oferta", "text", "Ex: Jetta GLI + Entrada de...")}
                        {field("subtitle", "Subtítulo", "text", "Ex: Parcelas a partir de...")}
                        {field("price", "Preço (R$)", "number", "280000")}
                        {field("discount", "Desconto/Bônus (R$)", "number", "20000")}
                        {field("imageUrl", "Caminho da Imagem", "text", "/assets/cars/...")}
                        {field("validUntil", "Válido até", "date")}
                        {field("badge", "Badge", "text", "Ex: Mais Vendido")}
                        <label className="flex flex-col gap-1 text-xs text-[var(--black-text-hover)]">
                            Categoria
                            <select value={form.category} onChange={e => setForm(prev => ({ ...prev, category: e.target.value as OfferCategory }))} className={inputClass}>
                                {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </select>
                        </label>
                        <label className="flex flex-col gap-1 text-xs text-[var(--black-text-hover)]">
                            Tipo
                            <select value={form.type} onChange={e => setForm(prev => ({ ...prev, type: e.target.value as OfferType }))} className={inputClass}>
                                {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </select>
                        </label>
                    </div>
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <input type="checkbox" checked={form.active} onChange={e => setForm(prev => ({ ...prev, active: e.target.checked }))} />
                        Oferta ativa (visível no site)
                    </label>
                    <div className="flex gap-3">
                        <button type="submit" disabled={isSaving} className="px-5 py-2 rounded-lg bg-[var(--dark-blue)] text-white text-sm hover:bg-[var(--medium-blue)] transition-normal disabled:opacity-60 cursor-pointer">
                            {isSaving ? "Salvando…" : editingId ? "Salvar Alterações" : "Criar Oferta"}
                        </button>
                        <button type="button" onClick={() => setShowForm(false)} className="px-5 py-2 rounded-lg border-2 border-[var(--white-border)] text-sm hover:bg-[var(--white-border)]/10 transition-normal cursor-pointer">
                            Cancelar
                        </button>
                    </div>
                </form>
            )}

            {loadError && <p role="alert" className="text-sm text-red-600">{loadError}</p>}

            {isLoading && offers.length === 0 ? (
                <div className="flex justify-center py-12">
                    <div className="size-8 border-2 border-[var(--dark-blue)] border-t-transparent rounded-full animate-spin" />
                </div>
            ) : offers.length === 0 && !loadError ? (
                <p className="text-sm text-[var(--black-text-hover)]">Nenhuma oferta cadastrada.</p>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {offers.map(offer => {
                        const expired = isExpired(offer)
                        const visible = offer.active && !expired
                        return (
                            <div key={offer.id} className={`bg-white rounded-xl border-2 overflow-hidden transition-normal ${visible ? "border-[var(--white-border)]/30" : "border-[var(--white-border)]/20 opacity-60"}`}>
                                <div className="relative h-44 bg-[#e8e8e6]">
                                    <Image src={offer.imageUrl} alt={offer.name} fill sizes="(min-width: 1280px) 33vw, (min-width: 768px) 50vw, 100vw" className="object-contain p-4" />
                                    {offer.badge && (
                                        <span className="absolute top-2 left-2 text-xs px-2 py-0.5 rounded-full bg-[var(--dark-blue)] text-white font-medium">
                                            {offer.badge}
                                        </span>
                                    )}
                                    <span className={`absolute top-2 right-2 text-xs px-2 py-0.5 rounded-full font-medium ${visible ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                                        {!offer.active ? "Inativa" : expired ? "Vencida" : "Ativa"}
                                    </span>
                                </div>
                                <div className="p-4 flex flex-col gap-2">
                                    <div>
                                        <p className="text-xs">{CATEGORY_LABEL[offer.category]} · {TYPE_LABEL[offer.type]}</p>
                                        <h3 className="font-semibold text-sm leading-snug">{offer.title}</h3>
                                        {offer.subtitle && <p className="text-xs mt-0.5">{offer.subtitle}</p>}
                                    </div>
                                    <div className="flex items-baseline gap-2">
                                        <span className="font-semibold">{formatBRL(offer.price)}</span>
                                        {offer.discount && Number(offer.discount) > 0 && (
                                            <span className="text-xs text-green-600 font-medium">-{formatBRL(offer.discount)}</span>
                                        )}
                                    </div>
                                    <p className="text-xs">
                                        {offer.validUntil
                                            ? `Válido até ${new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(new Date(offer.validUntil))}`
                                            : "Sem data de validade"}
                                    </p>
                                    <div className="flex gap-2 mt-1">
                                        <button onClick={() => openEdit(offer)} className="flex-1 text-xs py-1.5 bg-[var(--dark-blue)] text-[var(--white-text)] rounded-lg hover:bg-[var(--medium-blue)] transition-normal cursor-pointer">
                                            Editar
                                        </button>
                                        <button onClick={() => toggleActive(offer)} disabled={busyId === offer.id} className="flex-1 text-xs py-1.5 bg-[var(--dark-blue)] text-[var(--white-text)] rounded-lg hover:bg-[var(--medium-blue)] transition-normal disabled:opacity-60 cursor-pointer">
                                            {offer.active ? "Desativar" : "Ativar"}
                                        </button>
                                        {deleteConfirm === offer.id ? (
                                            <div className="flex gap-1">
                                                <button onClick={() => handleDelete(offer.id)} disabled={busyId === offer.id} className="text-xs py-1.5 px-2 rounded-lg bg-red-500 text-white hover:bg-red-600 transition-normal disabled:opacity-60 cursor-pointer">
                                                    Confirmar
                                                </button>
                                                <button onClick={() => setDeleteConfirm(null)} aria-label="Cancelar exclusão" className="text-xs py-1.5 px-2 rounded-lg transition-normal cursor-pointer">
                                                    ✕
                                                </button>
                                            </div>
                                        ) : (
                                            <button onClick={() => setDeleteConfirm(offer.id)} className="text-xs py-1.5 px-3 rounded-lg bg-red-500 text-[var(--white-text)] hover:bg-red-900 transition-normal cursor-pointer">
                                                Excluir
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}