import { zoneFor } from './seo'
import type { CompanySettings, Zone } from './types'

/**
 * Prix de livraison pour n'importe quelle commune de France.
 *
 * 1. Si la commune est citée dans une zone (« Chambéry », « Val Thorens »…), c'est le prix de cette zone : rien n'est estimé.
 * 2. Sinon, on cherche ses coordonnées dans l'API officielle des communes (geo.api.gouv.fr, gratuite, sans compte),
 *    on mesure la distance à vol d'oiseau depuis le dépôt, multipliée par ROAD_FACTOR pour approcher la route,
 *    et on la range dans les zones d'après leur nom (« Moins de 20 km », « 20 à 50 km », « Plus de 80 km »…).
 *    Le résultat est affiché comme une estimation.
 */

const API = 'https://geo.api.gouv.fr/communes'
/** Les routes de montagne font des détours : 1,3 fois la ligne droite retrouve les zones actuelles des villes citées. */
export const ROAD_FACTOR = 1.3

export interface Commune {
  nom: string
  codeDepartement: string
  codesPostaux?: string[]
  /** [longitude, latitude] */
  centre: { coordinates: [number, number] }
}

export const communeLabel = (c: Pick<Commune, 'nom' | 'codeDepartement'>) => `${c.nom} (${c.codeDepartement})`

export async function searchCommunes(query: string, signal?: AbortSignal): Promise<Commune[]> {
  const q = query.trim()
  if (q.length < 2) return []
  const url = `${API}?nom=${encodeURIComponent(q)}&fields=nom,codesPostaux,centre,codeDepartement&boost=population&limit=8`
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error('Recherche des communes indisponible')
  const list = (await res.json()) as Commune[]
  return list.filter((c) => c.centre?.coordinates)
}

// Coordonnées du dépôt (adresse des réglages), cherchées une fois par visite
let depot: Promise<[number, number] | null> | null = null
function depotCoords(company: CompanySettings): Promise<[number, number] | null> {
  if (!depot) {
    depot = fetch(`${API}?nom=${encodeURIComponent(company.city)}&codePostal=${encodeURIComponent(company.postal_code)}&fields=centre&limit=1`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list: Commune[]) => list[0]?.centre?.coordinates ?? null)
      .catch(() => {
        depot = null
        return null
      })
  }
  return depot
}

/** Distance à vol d'oiseau en km entre deux points [longitude, latitude]. */
function haversine([lon1, lat1]: [number, number], [lon2, lat2]: [number, number]) {
  const rad = (d: number) => (d * Math.PI) / 180
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(a))
}

/** Bornes d'une zone d'après son nom : « Moins de 20 km » → [0, 20], « 20 à 50 km » → [20, 50], « … plus de 80 km » → [80, ∞]. */
export function zoneRange(name: string): [number, number] | null {
  const n = name.toLowerCase()
  const between = /(\d+)\s*(?:à|-)\s*(\d+)\s*km/.exec(n)
  if (between) return [Number(between[1]), Number(between[2])]
  const under = /moins de\s*(\d+)\s*km/.exec(n)
  if (under) return [0, Number(under[1])]
  const over = /plus de\s*(\d+)\s*km/.exec(n)
  if (over) return [Number(over[1]), Infinity]
  return null
}

export interface DeliveryQuote {
  commune: string
  zone: Zone | null
  /** Distance estimée par la route (km), absente quand la commune est citée dans une zone. */
  km: number | null
  estimated: boolean
}

export async function deliveryFor(commune: Commune, zones: Zone[], company: CompanySettings): Promise<DeliveryQuote> {
  const listed = zoneFor(zones, commune.nom)
  if (listed) return { commune: commune.nom, zone: listed, km: null, estimated: false }
  const from = await depotCoords(company)
  if (!from) throw new Error('Distance indisponible')
  const km = Math.round(haversine(from, commune.centre.coordinates) * ROAD_FACTOR)
  const zone =
    zones
      .map((z) => ({ z, r: zoneRange(z.name) }))
      .filter((x): x is { z: Zone; r: [number, number] } => !!x.r)
      .find(({ r }) => km >= r[0] && km < r[1])?.z ?? null
  return { commune: commune.nom, zone, km, estimated: true }
}
