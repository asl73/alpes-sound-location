// Pré-rendu des en-têtes pour Google (build du vrai site seulement).
// Pour chaque page publique, écrit une copie de index.html avec son propre titre, sa description,
// son adresse canonique et son aperçu de lien, puis le plan du site (sitemap.xml).
// Le contenu des pages reste affiché par l'application : rien ne change à l'écran.
// Cloudflare Pages sert « materiel/sono-1600w-elokance.html » à l'adresse /materiel/sono-1600w-elokance,
// et la page d'accueil pour toute adresse sans fichier (application d'une seule page).
import fs from 'node:fs'
import path from 'node:path'
import { loadEnv, type Plugin, type ResolvedConfig } from 'vite'
import { faqGroups } from '../src/lib/faq'
import { contentFor } from '../src/lib/events'
import { townContent } from '../src/lib/towns'
import { LEGAL_PAGES, legalHtml } from '../src/lib/legal'
import { DEFAULT_SITE_URL, EVENT_PAGES, PAGES, TOWN_PAGES, absUrl, fullTitle, localBusinessJsonLd, packMeta, productMeta, zoneFor, type Meta } from '../src/lib/seo'
import type { Pack, Product, Service, Settings, Zone } from '../src/lib/types'

interface CatalogData {
  products: Product[]
  packs: Pack[]
  settings: Settings
  zones: Zone[]
  services: Service[]
  source: string
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,100}$/

async function fetchCatalog(url: string, key: string): Promise<CatalogData> {
  const base = url.replace(/\/+$/, '')
  const get = async (query: string) => {
    const res = await fetch(`${base}/rest/v1/${query}`, { headers: { apikey: key }, signal: AbortSignal.timeout(15_000) })
    if (!res.ok) throw new Error(`${query.split('?')[0]} : ${res.status}`)
    return res.json()
  }
  const [products, packs, settings, zones, services] = await Promise.all([
    get('products?select=*&order=sort'),
    get('packs?select=*&order=sort'),
    get('settings?select=data&id=eq.1'),
    get('zones?select=*&order=sort').catch(() => []),
    get('services?select=*&order=sort').catch(() => []),
  ])
  if (!Array.isArray(products) || !Array.isArray(packs) || !settings?.[0]?.data) throw new Error('réponse inattendue')
  return {
    products,
    packs,
    settings: settings[0].data as Settings,
    zones: Array.isArray(zones) ? zones : [],
    services: Array.isArray(services) ? services : [],
    source: 'Supabase',
  }
}

function seedCatalog(root: string): CatalogData {
  const seed = JSON.parse(fs.readFileSync(path.join(root, 'src/data/seed.json'), 'utf8'))
  return { products: seed.products, packs: seed.packs, settings: seed.settings, zones: seed.zones ?? [], services: seed.services ?? [], source: 'données de départ (src/data/seed.json)' }
}

const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function setMeta(html: string, key: 'name' | 'property', name: string, value: string): string {
  const tag = `<meta ${key}="${name}" content="${attr(value)}" />`
  const re = new RegExp(`<meta\\s+${key}="${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\s+content="[^"]*"\\s*/?>`)
  return re.test(html) ? html.replace(re, () => tag) : html.replace('</head>', () => `  ${tag}\n  </head>`)
}

/** Copie de la page d'accueil avec l'en-tête d'une autre page. */
export function withHead(template: string, meta: Meta, pagePath: string, site: string, jsonLd: string): string {
  const url = absUrl(pagePath, site)
  const title = fullTitle(meta.title)
  let html = template.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${attr(title)}</title>`)
  html = setMeta(html, 'name', 'description', meta.description)
  html = setMeta(html, 'property', 'og:title', title)
  html = setMeta(html, 'property', 'og:description', meta.description)
  html = setMeta(html, 'property', 'og:url', url)
  if (meta.image) html = setMeta(html, 'property', 'og:image', absUrl(meta.image, site))
  if (meta.noindex) html = setMeta(html, 'name', 'robots', 'noindex')
  html = html.replace(/\s*<link rel="canonical"[^>]*>/g, '')
  // La page d'accueil sert aussi pour toutes les adresses sans fichier (compte, nouvel article…) :
  // pas d'adresse canonique écrite en dur, l'application la fixe une fois la page affichée.
  if (!meta.noindex && pagePath !== '/') html = html.replace('</head>', () => `  <link rel="canonical" href="${attr(url)}" />\n  </head>`)
  return html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, () => `<script type="application/ld+json">${jsonLd}</script>`)
}

// ------------------------------------------------------------------ Texte de la page pour Google
// Chaque fichier HTML contient le texte principal de sa page (titres, packs, prix, matériel, livraison).
// L'application le remplace dès qu'elle démarre : le visiteur voit la même chose qu'avant, mais un moteur
// de recherche qui lit la page sans exécuter le JavaScript y trouve son vrai contenu.

const esc = (s: string | null | undefined) => (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const euro = (n: number | null | undefined) => (n ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n)} €` : '')
const link = (href: string, text: string) => `<a href="${attr(href)}">${esc(text)}</a>`

function packItem(k: Pack, heading = 'h3'): string {
  const prices = [k.price_24h ? `${euro(k.price_24h)} les 24 h` : '', k.price_weekend ? `${euro(k.price_weekend)} le week-end` : ''].filter(Boolean).join(' · ')
  return `<li><${heading}>${link(`/packs/${k.slug}`, k.name)}</${heading}><p>${esc(k.tagline)}${k.audience ? ` · ${esc(k.audience)}` : ''}</p>${prices ? `<p>${prices}</p>` : ''}</li>`
}

function productItem(p: Product): string {
  const from = p.price_24h ? ` · dès ${euro(p.price_24h)} les 24 h` : ''
  return `<li>${link(`/materiel/${p.slug}`, p.name)}${p.summary ? ` : ${esc(p.summary)}` : ''}${from}</li>`
}

function zonesTable(cat: CatalogData): string {
  if (!cat.zones.length) return ''
  const city = esc(cat.settings.company.city)
  const rows = cat.zones.map((z) => `<tr><td>${esc(z.name)} (${esc(z.description)})</td><td>${z.price === null ? 'Sur devis' : euro(z.price)}</td></tr>`).join('')
  return `<h2>Livraison depuis ${city}</h2><table><tr><td>Retrait à ${city}</td><td>Gratuit</td></tr>${rows}</table>`
}

/** Le texte principal d'une page publique, en HTML simple. */
export function staticBody(route: string, meta: Meta, cat: CatalogData): string {
  const c = cat.settings.company
  const packs = cat.packs.filter((k) => k.visible !== false)
  const products = cat.products.filter((p) => p.visible !== false)
  const nav = [
    ['/', 'Accueil'],
    ['/packs', 'Packs'],
    ['/materiel', 'Matériel'],
    ['/prestations', 'Livraison et installation'],
    ['/contact?devis=1', 'Devis sur mesure'],
    ['/contact', 'Contact'],
  ]
    .map(([h, t]) => link(h, t))
    .join(' · ')
  let main = ''
  const event = EVENT_PAGES.find((e) => e.path === route)
  const town = TOWN_PAGES.find((t) => t.path === route)
  const pack = route.startsWith('/packs/') ? packs.find((k) => `/packs/${k.slug}` === route) : undefined
  const product = route.startsWith('/materiel/') ? products.find((p) => `/materiel/${p.slug}` === route) : undefined

  if (route === '/') {
    main = `<h1>Le son et l’éclairage de votre événement</h1><p>${esc(meta.description)}</p><h2>Quel événement préparez-vous ?</h2><ul>${EVENT_PAGES.map((e) => `<li>${link(e.path, e.heading)} : ${esc(e.teaser)}</li>`).join('')}</ul><h2>Nos packs</h2><ul>${packs.map((k) => packItem(k)).join('')}</ul>${zonesTable(cat)}`
  } else if (event) {
    const shown = event.packs.map((s) => packs.find((k) => k.slug === s)).filter((k): k is Pack => !!k)
    const content = contentFor(event, cat)
    main = `<h1>${esc(event.heading)}</h1><p>${esc(content.intro)}</p><h2>${esc(content.momentsTitle)}</h2>${content.moments
      .map((m) => `<h3>${esc(m.title)}</h3><p>${esc(m.text)}</p>`)
      .join('')}<h2>Les packs conseillés</h2><ul>${shown.map((k) => packItem(k)).join('')}</ul>${zonesTable(cat)}<h2>Questions fréquentes</h2>${content.faq
      .map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`)
      .join('')}`
  } else if (town) {
    const tc = townContent(town, cat)
    main = `<h1>Location de sono et d’éclairage ${esc(town.at)}</h1><p>${esc(town.situation)}</p><h2>Livraison ${esc(town.at)}</h2><p>${esc(tc.deliveryLine)}</p>${
      tc.same.length ? `<p>Même tarif pour : ${esc(tc.same.join(', '))}.</p>` : ''
    }<p>Retrait gratuit à ${esc(c.city)}, ${esc(c.address)}.</p><h2>Les packs livrés ${esc(town.at)}</h2><ul>${packs.map((k) => packItem(k)).join('')}</ul><h2>Questions fréquentes</h2>${tc.faq
      .map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`)
      .join('')}<p>Nous livrons aussi : ${TOWN_PAGES.filter((t) => t !== town).map((t) => link(t.path, t.town)).join(', ')}.</p>`
  } else if (route === '/packs') {
    main = `<h1>Les packs</h1><p>${esc(meta.description)}</p><ul>${packs.map((k) => packItem(k, 'h2')).join('')}</ul>`
  } else if (pack) {
    main = `<h1>${esc(pack.name)}</h1><p>${esc(pack.description || pack.tagline)}</p><ul>${packItem(pack, 'h2')}</ul>`
  } else if (route === '/materiel') {
    main = `<h1>Le matériel</h1><p>${esc(meta.description)}</p><ul>${products.map(productItem).join('')}</ul>`
  } else if (product) {
    main = `<h1>${esc(product.name)}</h1><p>${esc(product.description || product.summary)}</p>${product.price_24h ? `<p>${euro(product.price_24h)} les 24 h${product.price_weekend ? ` · ${euro(product.price_weekend)} le week-end` : ''}</p>` : ''}`
  } else if (route === '/questions-frequentes') {
    main = `<h1>Questions fréquentes</h1>${faqGroups(cat.settings)
      .map((g) => `<h2>${esc(g.title)}</h2>${g.items.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}`)
      .join('')}`
  } else if (route === '/prestations') {
    main = `<h1>Livraison et installation</h1><p>${esc(meta.description)}</p>${zonesTable(cat)}`
  } else if (LEGAL_PAGES[route]) {
    main = legalHtml(LEGAL_PAGES[route](cat.settings), cat.settings, esc)
  } else {
    main = `<h1>${esc(meta.title)}</h1><p>${esc(meta.description)}</p>`
  }
  const footer = `<p>${esc(c.name)} · ${esc(c.address)}, ${esc(c.postal_code)} ${esc(c.city)} · ${link(`tel:${c.phone.replace(/\s/g, '')}`, c.phone)} · ${esc(c.email)}</p><p>Location de sono à ${TOWN_PAGES.map((t) => link(t.path, t.town)).join(', ')}.</p><p>${link('/cgv', 'Conditions de location')} · ${link('/mentions-legales', 'Mentions légales')} · ${link('/confidentialite', 'Confidentialité')}</p>`
  return `<div class="prerender"><nav>${nav}</nav><main>${main}</main><footer>${footer}</footer></div>`
}

/** Les pages publiques et leur en-tête, d'après le catalogue. */
export function routesFor(catalog: CatalogData): Array<[string, Meta]> {
  const routes: Array<[string, Meta]> = Object.entries(PAGES)
  for (const p of catalog.products) if (p.visible !== false && SLUG.test(p.slug)) routes.push([`/materiel/${p.slug}`, productMeta(p)])
  for (const k of catalog.packs) {
    const route = `/packs/${k.slug}`
    if (k.visible !== false && SLUG.test(k.slug) && !PAGES[route]) routes.push([route, packMeta(k)])
  }
  return routes
}

export function sitemap(routes: Array<[string, Meta]>, site: string): string {
  const urls = routes.filter(([, m]) => !m.noindex).map(([p]) => `  <url><loc>${attr(absUrl(p, site))}</loc></url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}

export function seoPrerender(): Plugin {
  let config: ResolvedConfig
  return {
    name: 'asl-seo-prerender',
    apply: 'build',
    configResolved(resolved) {
      config = resolved
    },
    async closeBundle() {
      // Le référencement ne doit jamais empêcher la mise en ligne : en cas de souci, on prévient et on continue.
      try {
        const outDir = path.resolve(config.root, config.build.outDir)
        const indexFile = path.join(outDir, 'index.html')
        if (!fs.existsSync(indexFile)) return
        const env = loadEnv(config.mode, config.envDir || config.root, 'VITE_')
        const site = (env.VITE_SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, '')
        let catalog: CatalogData
        try {
          if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_PUBLISHABLE_KEY) throw new Error('adresse ou clé Supabase absente')
          catalog = await fetchCatalog(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY)
        } catch (e) {
          catalog = seedCatalog(config.root)
          config.logger.warn(`[seo] Catalogue Supabase indisponible (${(e as Error).message}) : en-têtes faits avec les ${catalog.source}.`)
        }
        const template = fs.readFileSync(indexFile, 'utf8')
        const business = localBusinessJsonLd(catalog.settings, site)
        const faqFor = (route: string): Array<[string, string]> | null => {
          const event = EVENT_PAGES.find((e) => e.path === route)
          if (event) return contentFor(event, catalog).faq
          if (route === '/questions-frequentes') return faqGroups(catalog.settings).flatMap((g) => g.items)
          const town = TOWN_PAGES.find((t) => t.path === route)
          if (town) return townContent(town, catalog).faq
          return null
        }
        // Pages villes : un service rattaché à la ville, avec le prix de la livraison
        const townService = (route: string) => {
          const town = TOWN_PAGES.find((t) => t.path === route)
          if (!town) return null
          const zone = zoneFor(catalog.zones, town.town)
          return {
            '@context': 'https://schema.org',
            '@type': 'Service',
            name: `Location de sono et d’éclairage ${town.at}`,
            provider: { '@id': `${site}/#entreprise` },
            areaServed: { '@type': 'City', name: town.town },
            ...(zone && zone.price !== null
              ? { offers: { '@type': 'Offer', name: `Livraison et reprise ${town.at}`, price: zone.price, priceCurrency: 'EUR' } }
              : {}),
          }
        }
        const jsonLdFor = (route: string) => {
          const faq = faqFor(route)
          const service = townService(route)
          const data = faq
            ? [
                business,
                ...(service ? [service] : []),
                {
                  '@context': 'https://schema.org',
                  '@type': 'FAQPage',
                  mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
                },
              ]
            : business
          return JSON.stringify(data).replace(/</g, '\\u003c')
        }
        const routes = routesFor(catalog)
        for (const [route, meta] of routes) {
          const file = route === '/' ? indexFile : path.join(outDir, `${route.slice(1)}.html`)
          if (!file.startsWith(outDir + path.sep)) continue
          fs.mkdirSync(path.dirname(file), { recursive: true })
          const html = withHead(template, meta, route, site, jsonLdFor(route))
          fs.writeFileSync(file, meta.noindex ? html : html.replace('<div id="root"></div>', () => `<div id="root">${staticBody(route, meta, catalog)}</div>`))
        }
        fs.writeFileSync(path.join(outDir, 'sitemap.xml'), sitemap(routes, site))
        config.logger.info(`[seo] ${routes.length} pages avec leur en-tête et sitemap.xml (catalogue : ${catalog.source}).`)
      } catch (e) {
        config.logger.warn(`[seo] Pré-rendu des en-têtes impossible : ${(e as Error).message}. Le site fonctionne quand même.`)
      }
    },
  }
}
