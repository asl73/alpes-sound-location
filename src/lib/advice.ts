import type { Pack, Product } from './types'

/**
 * Aide au choix pour un non-technicien : on part du nombre d'invités, pas des watts.
 * La jauge se lit dans le texte du catalogue (« Jusqu'à 120 personnes », « … jusqu'à 100 personnes environ ») :
 * il suffit de l'écrire dans l'administration pour qu'elle apparaisse sur le site.
 */
export const capacityOf = (text: string | null | undefined): number | null => {
  const m = /jusqu[’']?\s*à\s*(\d+)\s*personnes/i.exec(text ?? '') ?? /(\d+)\s*personnes/i.exec(text ?? '')
  return m ? Number(m[1]) : null
}

export const GUESTS = [
  { label: 'Moins de 50', max: 50 },
  { label: '50 à 120', max: 120 },
  { label: '120 à 200', max: 200 },
  { label: 'Plus de 200', max: Infinity },
] as const

/** Le plus petit pack dont la jauge couvre le nombre d'invités (null : au-delà, on passe par un devis). */
export function packFor(packs: Pack[], guests: number): Pack | null {
  return (
    packs
      .map((k) => ({ k, cap: capacityOf(k.audience) }))
      .filter((x) => x.cap !== null && x.cap >= guests)
      .sort((a, b) => a.cap! - b.cap!)[0]?.k ?? null
  )
}

/**
 * Ce qu'un article demande pour produire du son. Un caisson, une table de mixage ou des micros
 * ne font rien sans enceinte : on le dit sur la carte pour éviter une réservation inutilisable.
 * Repérage par catégorie et par mots du nom (le catalogue n'a pas de champ dédié).
 */
export function pairingOf(product: Product): 'alone' | 'needs-speaker' | null {
  const name = product.name.toLowerCase()
  if (product.category_id === 'micros' || /caisson|table de mixage|mixeur|\bdj\b|xdj|contr[ôo]leur/.test(name)) return 'needs-speaker'
  if (product.category_id === 'sono' && (/sono\b|enceinte|partybox|autonome|batterie/.test(name) || capacityOf(product.summary) !== null)) return 'alone'
  return null
}

/** Ordre de lecture du contenu d'un pack : le son d'abord, puis la voix, la lumière, les accessoires. */
export const CATEGORY_ORDER = ['sono', 'dj', 'micros', 'eclairage', 'accessoires']
export const CATEGORY_LABEL: Record<string, string> = {
  sono: 'Le son',
  dj: 'Le son',
  micros: 'Les micros',
  eclairage: 'La lumière',
  accessoires: 'Fournis avec',
}
export const categoryRank = (id: string) => {
  const i = CATEGORY_ORDER.indexOf(id)
  return i === -1 ? CATEGORY_ORDER.length : i
}

/** Ce qu'il faut pour comparer deux packs d'un coup d'œil. */
export function packParts(pack: Pack, products: Product[]) {
  const lines = pack.items
    .map((it) => ({ it, p: products.find((x) => x.id === it.product_id) }))
    .filter((x): x is { it: (typeof pack.items)[number]; p: Product } => !!x.p)
  const sound = lines.filter((x) => x.p.category_id === 'sono' && !/table de mixage|mixeur/i.test(x.p.name)).map((x) => `${x.it.quantity} × ${x.p.name}`)
  const mics = lines.filter((x) => x.p.category_id === 'micros').reduce((n, x) => n + x.it.quantity * (/paire/i.test(x.p.name) ? 2 : 1), 0)
  const lights = lines.filter((x) => x.p.category_id === 'eclairage').reduce((n, x) => n + x.it.quantity, 0)
  return { sound, mics, lights }
}
