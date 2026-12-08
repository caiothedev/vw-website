"use client"

import { Fragment, useCallback, useEffect, useState } from "react"
import { api } from "@/_lib/utils/apiClient"
import { FINANCE_STATUS_LABEL, type FinanceStatus } from "@/_lib/finance"

interface FinanceRequest {
    id: string
    clientName: string
    clientEmail: string
    clientPhone: string
    carName: string
    carYear: number
    vehiclePrice: string
    downPayment: string
    installments: number
    monthlyRate: string
    monthlyPayment: string
    status: FinanceStatus
    createdAt: string
    updatedAt: string
    notes: string | null
    analyst: { name: string } | null
}

interface FinanceResponse {
    requests: FinanceRequest[]
    counts: Record<FinanceStatus, number>
    summary: { total: number; financedVolume: number }
    pagination: { total: number; page: number; limit: number; pages: number }
}

const STATUS_COLOR: Record<FinanceStatus, string> = {
    EM_ANALISE:    "bg-amber-100 text-amber-800",
    APROVADO:      "bg-blue-100 text-blue-800",
    REPROVADO:     "bg-red-100 text-red-800",
    EM_ANDAMENTO:  "bg-purple-100 text-purple-800",
    CONCLUIDO:     "bg-green-100 text-green-800",
}

const STATUS_ENTRIES = Object.entries(FINANCE_STATUS_LABEL) as [FinanceStatus, string][]

function formatCurrency(v: number | string) {
    return Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

function formatDate(d: string) {
    return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(d))
}

export default function StaffFinance() {
    const [data, setData] = useState<FinanceResponse | null>(null)
    // Chave da consulta já carregada: "carregando" é derivado, sem setState no efeito.
    const [loadedKey, setLoadedKey] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [statusFilter, setStatusFilter] = useState<FinanceStatus | "">("")
    const [page, setPage] = useState(1)

    const [expandedId, setExpandedId] = useState<string | null>(null)
    const [editing, setEditing] = useState<{ id: string; status: FinanceStatus; notes: string } | null>(null)
    const [isSaving, setIsSaving] = useState(false)
    const [saveError, setSaveError] = useState<string | null>(null)

    const queryKey = `${page}|${statusFilter}`
    const isLoading = loadedKey !== queryKey

    const loadRequests = useCallback(async () => {
        const params = new URLSearchParams({ page: String(page), limit: "20" })
        if (statusFilter) params.set("status", statusFilter)
        const res = await api.get<FinanceResponse>(`/api/staff/finance?${params}`)
        return { res, key: `${page}|${statusFilter}` }
    }, [page, statusFilter])

    const applyResult = useCallback(({ res, key }: Awaited<ReturnType<typeof loadRequests>>) => {
        if (res.ok && res.data) {
            setData(res.data)
            setError(null)
        } else {
            setError(res.error ?? "Erro ao carregar financiamentos.")
        }
        setLoadedKey(key)
    }, [])

    const fetchRequests = useCallback(async () => applyResult(await loadRequests()), [applyResult, loadRequests])

    useEffect(() => {
        let cancelled = false
        loadRequests().then(result => { if (!cancelled) applyResult(result) })
        return () => { cancelled = true }
    }, [loadRequests, applyResult])

    function toggleFilter(status: FinanceStatus) {
        setStatusFilter(prev => (prev === status ? "" : status))
        setPage(1)
    }

    function openEdit(req: FinanceRequest) {
        setEditing({ id: req.id, status: req.status, notes: req.notes ?? "" })
        setSaveError(null)
    }

    async function saveEdit() {
        if (!editing) return
        setIsSaving(true)
        setSaveError(null)
        const res = await api.patch(`/api/staff/finance/${editing.id}`, {
            status: editing.status,
            notes: editing.notes,
        })
        setIsSaving(false)

        if (!res.ok) {
            setSaveError(res.error ?? "Erro ao salvar.")
            return
        }
        setEditing(null)
        fetchRequests()
    }

    const requests = data?.requests ?? []
    const pagination = data?.pagination

    return (
        <div className="p-6 lg:p-8 flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold vw-font">Financiamentos</h1>
                    <p className="text-sm text-[var(--black-text-hover)]">
                        {data ? `${data.summary.total} solicitações no total` : "Carregando…"}
                    </p>
                </div>
                {data && (
                    <div className="text-right">
                        <p className="text-xs text-[var(--black-text-hover)]">Volume financiado (aprovados)</p>
                        <p className="text-xl font-semibold vw-font">{formatCurrency(data.summary.financedVolume)}</p>
                    </div>
                )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                {STATUS_ENTRIES.map(([s, label]) => (
                    <button
                        key={s}
                        onClick={() => toggleFilter(s)}
                        aria-pressed={statusFilter === s}
                        className={`rounded-xl border-2 p-3 flex flex-col gap-1 text-left transition-normal cursor-pointer ${
                            statusFilter === s
                                ? "border-[var(--dark-blue)] bg-[var(--dark-blue)]/5"
                                : "border-[var(--white-border)]/30 bg-white hover:border-[var(--dark-blue)]/30"
                        }`}
                    >
                        <span className="text-xs text-[var(--black-text-hover)]">{label}</span>
                        <span className="text-xl font-semibold vw-font">{data?.counts[s] ?? "–"}</span>
                    </button>
                ))}
            </div>

            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

            <div className="bg-white rounded-xl border-2 border-[var(--white-border)]/30 overflow-hidden" aria-busy={isLoading}>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b-2 border-[var(--white-border)]/20 text-left">
                                <th className="px-4 py-3 font-medium text-[var(--black-text-hover)]">Cliente</th>
                                <th className="px-4 py-3 font-medium text-[var(--black-text-hover)] hidden md:table-cell">Veículo</th>
                                <th className="px-4 py-3 font-medium text-[var(--black-text-hover)]">Valor / Parcela</th>
                                <th className="px-4 py-3 font-medium text-[var(--black-text-hover)]">Status</th>
                                <th className="px-4 py-3 font-medium text-[var(--black-text-hover)] hidden lg:table-cell">Data</th>
                                <th className="px-4 py-3 font-medium text-[var(--black-text-hover)]">Ações</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--white-border)]/10">
                            {isLoading && requests.length === 0 ? (
                                <tr><td colSpan={6} className="px-4 py-8 text-center text-[var(--black-text-hover)]">Carregando…</td></tr>
                            ) : requests.length === 0 ? (
                                <tr><td colSpan={6} className="px-4 py-8 text-center text-[var(--black-text-hover)]">Nenhum registro encontrado.</td></tr>
                            ) : requests.map(req => (
                                <Fragment key={req.id}>
                                    <tr className="hover:bg-[#f9f9f8] transition-fast">
                                        <td className="px-4 py-3">
                                            <p className="font-medium">{req.clientName}</p>
                                            <p className="text-xs text-[var(--black-text-hover)]">{req.clientEmail}</p>
                                        </td>
                                        <td className="px-4 py-3 hidden md:table-cell">
                                            <p className="font-medium">{req.carName}</p>
                                            <p className="text-xs text-[var(--black-text-hover)]">{req.carYear}</p>
                                        </td>
                                        <td className="px-4 py-3">
                                            <p className="font-medium">{formatCurrency(req.vehiclePrice)}</p>
                                            <p className="text-xs text-[var(--black-text-hover)]">
                                                {req.installments}x {formatCurrency(req.monthlyPayment)}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[req.status]}`}>
                                                {FINANCE_STATUS_LABEL[req.status]}
                                            </span>
                                            {req.analyst && (
                                                <p className="text-xs text-[var(--black-text-hover)] mt-0.5">{req.analyst.name}</p>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-xs text-[var(--black-text-hover)] hidden lg:table-cell">
                                            <p>Criado: {formatDate(req.createdAt)}</p>
                                            <p>Atualizado: {formatDate(req.updatedAt)}</p>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex flex-col gap-1">
                                                <button onClick={() => setExpandedId(expandedId === req.id ? null : req.id)} aria-expanded={expandedId === req.id} className="text-xs text-[var(--dark-blue)] hover:underline text-left cursor-pointer">
                                                    {expandedId === req.id ? "Fechar" : "Detalhes"}
                                                </button>
                                                <button onClick={() => openEdit(req)} className="text-xs text-[var(--dark-blue)] hover:underline text-left cursor-pointer">
                                                    Atualizar
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                    {expandedId === req.id && (
                                        <tr>
                                            <td colSpan={6} className="px-4 py-4 bg-[#f5f5f3] text-sm">
                                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                                    <div>
                                                        <p className="text-xs text-[var(--black-text-hover)]">Entrada</p>
                                                        <p className="font-semibold">{formatCurrency(req.downPayment)}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-[var(--black-text-hover)]">Valor financiado</p>
                                                        <p className="font-semibold">{formatCurrency(Number(req.vehiclePrice) - Number(req.downPayment))}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-[var(--black-text-hover)]">Taxa mensal</p>
                                                        <p className="font-semibold">{Number(req.monthlyRate).toLocaleString("pt-BR")}%</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-[var(--black-text-hover)]">Telefone</p>
                                                        <p className="font-semibold">{req.clientPhone}</p>
                                                    </div>
                                                    {req.notes && (
                                                        <div className="col-span-2 md:col-span-4">
                                                            <p className="text-xs text-[var(--black-text-hover)]">Observações</p>
                                                            <p>{req.notes}</p>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                    {editing?.id === req.id && (
                                        <tr>
                                            <td colSpan={6} className="px-4 py-4 bg-blue-50 border-l-4 border-[var(--dark-blue)] text-sm">
                                                {saveError && <p role="alert" className="text-xs text-red-600 mb-2">{saveError}</p>}
                                                <div className="flex flex-wrap gap-3 items-end">
                                                    <label className="flex flex-col gap-1 text-xs text-[var(--black-text-hover)]">
                                                        Novo Status
                                                        <select
                                                            value={editing.status}
                                                            onChange={e => setEditing(prev => prev ? { ...prev, status: e.target.value as FinanceStatus } : null)}
                                                            className="px-3 py-2 text-sm rounded-lg border-2 border-[var(--white-border)] bg-white focus:outline-none"
                                                        >
                                                            {STATUS_ENTRIES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                                        </select>
                                                    </label>
                                                    <label className="flex flex-col gap-1 flex-1 min-w-48 text-xs text-[var(--black-text-hover)]">
                                                        Observações
                                                        <input
                                                            type="text"
                                                            value={editing.notes}
                                                            maxLength={1000}
                                                            onChange={e => setEditing(prev => prev ? { ...prev, notes: e.target.value } : null)}
                                                            placeholder="Adicione uma nota..."
                                                            className="px-3 py-2 text-sm rounded-lg border-2 border-[var(--white-border)] focus:outline-none focus:border-[var(--dark-blue)] bg-white"
                                                        />
                                                    </label>
                                                    <div className="flex gap-2">
                                                        <button onClick={saveEdit} disabled={isSaving} className="px-4 py-2 rounded-lg bg-[var(--dark-blue)] text-white text-sm hover:bg-[var(--medium-blue)] transition-normal disabled:opacity-60 cursor-pointer">
                                                            {isSaving ? "Salvando…" : "Salvar"}
                                                        </button>
                                                        <button onClick={() => setEditing(null)} className="px-4 py-2 rounded-lg border-2 border-[var(--white-border)] text-sm hover:bg-[var(--white-border)]/10 transition-normal cursor-pointer">
                                                            Cancelar
                                                        </button>
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </Fragment>
                            ))}
                        </tbody>
                    </table>
                </div>
                {pagination && pagination.pages > 1 && (
                    <div className="flex items-center justify-between px-4 py-3 border-t-2 border-[var(--white-border)]/20 text-xs">
                        <span>Página {pagination.page} de {pagination.pages}</span>
                        <div className="flex gap-2">
                            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                                className="px-3 py-1 rounded-lg border-2 border-[var(--white-border)] disabled:opacity-40 hover:bg-[var(--white-border)]/10 transition-fast">
                                Anterior
                            </button>
                            <button onClick={() => setPage(p => Math.min(pagination.pages, p + 1))} disabled={page === pagination.pages}
                                className="px-3 py-1 rounded-lg border-2 border-[var(--white-border)] disabled:opacity-40 hover:bg-[var(--white-border)]/10 transition-fast">
                                Próxima
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}