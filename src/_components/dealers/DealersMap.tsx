"use client"

import { useCallback, useMemo, useState } from "react"
import { GoogleMap, InfoWindow, Marker, useLoadScript } from "@react-google-maps/api"
import { env } from "@/_lib/env"

export type MapDealer = {
    id: string
    name: string
    address: string
    city: string
    state: string
    phone: string | null
    lat: number | null
    lng: number | null
}

// Centro aproximado do Brasil, usado quando não há nenhuma coordenada.
const BRAZIL_CENTER = { lat: -14.235, lng: -51.9253 }

export default function DealersMap({ dealers }: { dealers: MapDealer[] }) {
    const { isLoaded, loadError } = useLoadScript({
        googleMapsApiKey: env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
    })
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [state, setState] = useState("")

    const states = useMemo(() => [...new Set(dealers.map(d => d.state))].sort(), [dealers])
    const visible = useMemo(() => (state ? dealers.filter(d => d.state === state) : dealers), [dealers, state])
    const located = useMemo(
        () => visible.filter((d): d is MapDealer & { lat: number; lng: number } => d.lat !== null && d.lng !== null),
        [visible]
    )
    const selected = located.find(d => d.id === selectedId) ?? null

    const fitToDealers = useCallback((map: google.maps.Map) => {
        if (located.length === 0) {
            map.setCenter(BRAZIL_CENTER)
            map.setZoom(4)
            return
        }
        if (located.length === 1) {
            map.setCenter({ lat: located[0].lat, lng: located[0].lng })
            map.setZoom(13)
            return
        }
        const bounds = new window.google.maps.LatLngBounds()
        located.forEach(d => bounds.extend({ lat: d.lat, lng: d.lng }))
        map.fitBounds(bounds)
    }, [located])

    return (
        <div className="w-full flex flex-col gap-8">
            <div className="w-full h-[500px] md:h-[600px] bg-[var(--white-border)]/20">
                {loadError ? (
                    <p role="alert" className="h-full flex items-center justify-center text-center px-6">
                        Não foi possível carregar o mapa. Veja a lista de concessionárias abaixo.
                    </p>
                ) : !isLoaded ? (
                    <div className="h-full flex items-center justify-center">
                        <div className="size-8 border-2 border-[var(--dark-blue)] border-t-transparent rounded-full animate-spin" />
                    </div>
                ) : (
                    <GoogleMap
                        // A key remonta o mapa ao trocar o filtro, reenquadrando os marcadores.
                        key={state || "all"}
                        mapContainerStyle={{ width: "100%", height: "100%", outline: "none", border: "none" }}
                        onLoad={fitToDealers}
                        onClick={() => setSelectedId(null)}
                    >
                        {located.map(dealer => (
                            <Marker
                                key={dealer.id}
                                position={{ lat: dealer.lat, lng: dealer.lng }}
                                title={dealer.name}
                                onClick={() => setSelectedId(dealer.id)}
                            />
                        ))}
                        {selected && (
                            <InfoWindow
                                position={{ lat: selected.lat, lng: selected.lng }}
                                onCloseClick={() => setSelectedId(null)}
                            >
                                <div className="text-sm text-black">
                                    <p className="font-semibold">{selected.name}</p>
                                    <p>{selected.address}</p>
                                    <p>{selected.city} - {selected.state}</p>
                                    {selected.phone && <p>{selected.phone}</p>}
                                </div>
                            </InfoWindow>
                        )}
                    </GoogleMap>
                )}
            </div>

            <section aria-labelledby="dealers-list-title" className="w-full max-w-350 mx-auto px-6 md:px-10 pb-12 flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <h2 id="dealers-list-title" className="text-2xl vw-font font-semibold">
                        {visible.length} concessionária{visible.length === 1 ? "" : "s"}
                    </h2>
                    {states.length > 1 && (
                        <label className="flex flex-col gap-1 text-sm">
                            Estado
                            <select
                                value={state}
                                onChange={e => { setState(e.target.value); setSelectedId(null) }}
                                className="px-3 py-2 rounded-lg border-2 border-[var(--white-border)] bg-white cursor-pointer"
                            >
                                <option value="">Todos</option>
                                {states.map(uf => <option key={uf} value={uf}>{uf}</option>)}
                            </select>
                        </label>
                    )}
                </div>
                {visible.length === 0 ? (
                    <p>Nenhuma concessionária disponível no momento.</p>
                ) : (
                    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {visible.map(dealer => (
                            <li key={dealer.id}>
                                <button
                                    type="button"
                                    onClick={() => setSelectedId(dealer.id)}
                                    disabled={dealer.lat === null || dealer.lng === null}
                                    className={`w-full text-left p-4 rounded-xl border-2 transition-normal cursor-pointer disabled:cursor-default ${selectedId === dealer.id ? "border-[var(--dark-blue)]" : "border-[var(--white-border)] hover:border-[var(--white-border-hover)]"}`}
                                >
                                    <p className="font-semibold">{dealer.name}</p>
                                    <p className="text-sm">{dealer.address}</p>
                                    <p className="text-sm">{dealer.city} - {dealer.state}</p>
                                    {dealer.phone && <p className="text-sm opacity-75">{dealer.phone}</p>}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    )
}