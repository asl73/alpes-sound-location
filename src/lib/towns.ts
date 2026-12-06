import { eur } from './format'
import { TOWN_PAGES, zoneFor, type TownPage } from './seo'
import type { Service, Settings, Zone } from './types'

// Contenu des pages « Location sono à Chambéry », « à Annecy »… partagé par la page (Town.tsx) et son texte
// pour Google (scripts/seo-prerender.ts). Tout vient des zones, prestations et réglages : rien d'inventé.

const noDot = (t: string) => t.trim().replace(/[.\s]+$/, '')
const lowerFirst = (t: string) => t.charAt(0).toLowerCase() + t.slice(1)

export interface TownCatalog {
  settings: Settings
  zones: Zone[]
  services?: Service[]
}

/** « 20 à 50 km » → « à 20-50 km de notre dépôt », « Moins de 20 km » → « à moins de 20 km de notre dépôt ». */
function distanceFrom(zone: Zone, city: string): string {
  const range = /^(\d+)\s*à\s*(\d+)\s*km$/i.exec(zone.name.trim())
  if (range) return `à ${range[1]}-${range[2]} km de notre dépôt de ${city}`
  if (/^moins de/i.test(zone.name.trim())) return `à ${lowerFirst(zone.name.trim())} de notre dépôt de ${city}`
  return `dans notre zone « ${zone.name} » depuis ${city}`
}

/** Les autres communes citées dans la même zone de livraison (même tarif). */
export function sameRateTowns(zone: Zone | null, town: string): string[] {
  if (!zone) return []
  return zone.description
    .split(/,\s*/)
    .map((t) => t.trim())
    .filter((t) => t && t.toLowerCase() !== town.toLowerCase())
}

/** Page ville d'une commune, si elle existe (pour faire des liens depuis les tableaux de zones). */
export const townPageFor = (name: string) => TOWN_PAGES.find((t) => t.town.toLowerCase() === name.trim().toLowerCase()) ?? null

export function townContent(page: TownPage, cat: TownCatalog) {
  const { settings, zones } = cat
  const services = cat.services ?? []
  const c = settings.company
  const b = settings.booking
  const zone = zoneFor(zones, page.town)
  const install = services.find((s) => s.id === 'installation' && s.visible !== false)
  const tech = services.find((s) => s.id === 'technicien' && s.visible !== false)
  const same = sameRateTowns(zone, page.town)

  const deliveryLine = zone
    ? zone.price === null
      ? `${page.town} est ${distanceFrom(zone, c.city)} : la livraison se fait sur devis, envoyé ${b.response_delay}.`
      : `${page.town} est ${distanceFrom(zone, c.city)} : la livraison et la reprise du matériel coûtent ${eur(zone.price)}.`
    : `Appelez-nous au ${c.phone} pour connaître le prix de la livraison ${page.at}.`

  const faq: Array<[string, string]> = [
    [
      `Et les communes autour de ${page.town} ?`,
      `${same.length ? `Même tarif pour ${same.join(', ')}. ` : ''}Pour une autre commune, tapez son nom sur notre page Livraison et installation, ou appelez-nous au ${c.phone}.`,
    ],
    [
      'Pouvez-vous installer la sono sur place ?',
      install
        ? `Oui, si vous le souhaitez, avec la prestation « ${install.name} » (${eur(install.price)} ${install.unit_label}) : ${lowerFirst(noDot(install.description))}.${
            tech ? ` En option, ${lowerFirst(noDot(tech.description))} (${eur(tech.price)} ${tech.unit_label}).` : ''
          }`
        : `Oui : appelez-nous au ${c.phone} pour organiser l’installation.`,
    ],
    [
      'Comment réserver ?',
      `Choisissez vos dates sur le site : les disponibilités s’affichent en direct. La réservation est confirmée dès le paiement en ligne de l’acompte de ${b.deposit_percent} % ou de la totalité.`,
    ],
    [
      'Et pour une mairie, une association ou une entreprise ?',
      `Décrivez votre événement dans une demande de devis : nous vous répondons ${b.response_delay}, avec une facture. Le paiement par virement ou par chèque est possible.`,
    ],
  ]

  return { zone, install, deliveryLine, same, faq }
}
