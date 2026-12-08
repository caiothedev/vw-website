import type { OFFER_CATEGORIES, OFFER_TYPES } from "@/_lib/validations/offers"

export type OfferCategory = (typeof OFFER_CATEGORIES)[number]
export type OfferType = (typeof OFFER_TYPES)[number]

/** Oferta como chega da API: `Decimal` vira string e datas viram ISO string. */
export interface OfferDTO {
    id: string
    name: string
    title: string
    subtitle: string | null
    category: OfferCategory
    model: string
    type: OfferType
    price: string | number
    discount: string | number | null
    imageUrl: string
    active: boolean
    validUntil: string | null
    badge: string | null
    createdAt: string
    updatedAt: string
}

export const CATEGORY_LABEL: Record<OfferCategory, string> = {
    hatch: "Hatch",
    suv: "SUV",
    sedan: "Sedan",
    picape: "Picape",
}

export const TYPE_LABEL: Record<OfferType, string> = {
    novo: "Novo",
    seminovo: "Seminovo",
}