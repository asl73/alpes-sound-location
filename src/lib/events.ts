import { eur } from './format'
import type { EventPage } from './seo'
import type { Pack, Product, Service, Settings, Zone } from './types'

// Contenu des pages « mariage », « anniversaire » et « soirée d'entreprise » : les conseils et les questions
// fréquentes. La page (src/pages/public/Events.tsx) et son texte pour Google (scripts/seo-prerender.ts) le
// partagent. Les prix, packs et zones viennent du catalogue : ils suivent l'administration.

const lowerFirst = (t: string) => t.charAt(0).toLowerCase() + t.slice(1)
const noDot = (t: string) => t.trim().replace(/[.\s]+$/, '')

export interface Moment {
  title: string
  text: string
  /** Articles ou packs cités, en liens (slugs du catalogue). */
  links?: string[]
}

export interface EventContent {
  intro: string
  momentsTitle: string
  /** Les conseils suivent l'ordre d'une journée (liste numérotée) ou non. */
  chronological: boolean
  moments: Moment[]
  faq: Array<[string, string]>
}

export interface EventCatalog {
  settings: Settings
  zones: Zone[]
  packs: Pack[]
  products: Product[]
  services?: Service[]
}

/** Quantité d'un article dans un pack (0 s'il n'y est pas). */
export function qtyInPack(pack: Pack | undefined, productSlug: string, products: Product[]): number {
  const p = products.find((x) => x.slug === productSlug)
  if (!pack || !p) return 0
  return pack.items.find((it) => it.product_id === p.id)?.quantity ?? 0
}

export function contentFor(e: EventPage, cat: EventCatalog): EventContent {
  const { settings, zones, products } = cat
  const services = cat.services ?? []
  const c = settings.company
  const b = settings.booking
  const pack = (slug: string): Pack | undefined => cat.packs.find((k) => k.slug === slug)
  const aud = (k: Pack | undefined) => (k?.audience ? lowerFirst(noDot(k.audience)) : '')
  const install = services.find((s) => s.id === 'installation' && s.visible !== false)
  const tech = services.find((s) => s.id === 'technicien' && s.visible !== false)
  const onQuote = zones.some((z) => z.price === null)

  const installAnswer = install
    ? `Oui, si vous le souhaitez, avec la prestation « ${install.name} » (${eur(install.price)} ${install.unit_label}) : ${lowerFirst(noDot(install.description))}.${
        tech ? ` ${noDot(tech.description)} (${eur(tech.price)} ${tech.unit_label}).` : ''
      }`
    : `Oui : contactez-nous au ${c.phone} pour organiser l’installation.`
  const delivery = `Vous pouvez retirer le matériel gratuitement à ${c.city}, ou le faire livrer : le prix dépend de la distance et couvre la livraison et la reprise.${
    onQuote ? ` Pour les stations et les longues distances, nous vous envoyons un devis ${b.response_delay}.` : ''
  }`
  const howToBook = `Les disponibilités s’affichent en direct sur le site. Votre date est réservée dès le paiement en ligne de l’acompte de ${b.deposit_percent} % ou de la totalité, au moins ${b.min_notice_days} jours avant l’événement.`
  const caution = (k: Pack | undefined) =>
    `Oui, par ${b.caution_method}. Son montant est indiqué sur la page de chaque pack et de chaque article${k?.caution ? ` : ${eur(k.caution)} pour le ${k.name}` : ''}.`
  const noTech = 'Non. Le matériel est réglé et testé avant chaque location, et nous vous montrons les branchements au retrait. Avec l’installation, tout est prêt quand vous arrivez.'

  if (e.path === '/mariage') {
    const wedding = pack('pack-mariage')
    const party = pack('pack-soiree')
    const uplights = qtyInPack(wedding, 'uplight-led', products)
    const effects = qtyInPack(wedding, 'pied-effets-lyre-laser-strobes', products)
    return {
      intro: `Cérémonie laïque, vin d’honneur, discours et piste de danse : le son et la lumière de votre mariage, livrés et installés dans votre salle si vous le souhaitez, ou à retirer gratuitement à ${c.city}.`,
      momentsTitle: 'Une journée, plusieurs ambiances',
      chronological: true,
      moments: [
        {
          title: 'Cérémonie et vin d’honneur',
          text: 'Un micro sans fil pour les vœux, et une musique d’ambiance pour l’apéritif. En plein air, l’enceinte JBL PartyBox fonctionne sur batterie, sans prise à proximité.',
          links: ['micro-sans-fil', 'enceinte-jbl-partybox-on-the-go'],
        },
        {
          title: 'Dîner et discours',
          text: `Une paire de micros sans fil pour les témoins, une musique douce pendant le repas, et des projecteurs posés au sol qui colorent les murs (uplights)${
            uplights && wedding ? ` : le ${wedding.name} en comprend déjà ${uplights}` : ''
          }.`,
          links: ['paire-micros-sans-fil-jbl', 'uplight-led'],
        },
        {
          title: 'Ouverture de bal et soirée',
          text: `Le caisson de basses donne du corps à la musique. Une lumière mobile qui balaie la piste (lyre), un laser et des flashs (stroboscopes) l’animent${
            effects && wedding ? `, déjà dans le ${wedding.name}` : ''
          }. Quelques secondes de fumée rendent les rayons de lumière visibles.`,
          links: ['caisson-alto-ts15s', 'pied-effets-lyre-laser-strobes', 'machine-a-fumee-500w'],
        },
        {
          title: 'Un DJ parmi vos proches ?',
          text: 'La régie Pioneer DJ XDJ-RR réunit deux lecteurs et une table de mixage, sans ordinateur. Elle se loue sur demande, pour les DJ expérimentés ou avec notre présence technique sur place.',
          links: ['pioneer-dj-xdj-rr'],
        },
      ],
      faq: [
        ...(wedding
          ? ([
              [
                'Quel pack pour combien d’invités ?',
                `Le ${wedding.name} convient ${aud(wedding)}.${
                  party ? ` Avec moins d’invités (${aud(party)}), le ${party.name} suffit ; ajoutez quelques uplights pour habiller les murs.` : ''
                } Vous pouvez ajouter des articles à chaque pack, ou composer le vôtre.`,
              ],
            ] as Array<[string, string]>)
          : []),
        ['Installez-vous le matériel dans notre salle ?', installAnswer],
        ['Combien de temps à l’avance réserver ?', `${howToBook} Pour un mariage en juin, réservez plusieurs mois à l’avance.`],
        ['Livrez-vous sur le lieu de la réception ?', delivery],
        ['Y a-t-il une caution ?', caution(wedding)],
      ],
    }
  }

  if (e.path === '/anniversaire') {
    const small = pack('pack-anniversaire')
    const party = pack('pack-soiree')
    return {
      intro: `À la maison, en salle ou en plein air : une sono simple à brancher, un micro pour les discours et quelques jeux de lumière pour la piste. Le matériel se retire gratuitement à ${c.city} ou se fait livrer.`,
      momentsTitle: 'Bien choisir',
      chronological: false,
      moments: [
        ...(small && party
          ? [
              {
                title: `${small.name} ou ${party.name} ?`,
                text: `Le ${small.name} convient ${aud(small)}. Plus de monde, ou envie de danser ? Le ${party.name} convient ${aud(party)}, avec un caisson de basses et des effets de lumière.`,
                links: [small.slug, party.slug],
              },
            ]
          : []),
        {
          title: 'Votre playlist sur votre téléphone',
          text: `La table de mixage${small && qtyInPack(small, 'table-de-mixage-2-voies', products) ? `, déjà dans le ${small.name},` : ''} se branche en Bluetooth, avec une clé USB ou un câble jack : chacun peut passer sa musique, et vous réglez le volume de chaque source.`,
          links: ['table-de-mixage-2-voies'],
        },
        {
          title: 'Une fête en plein air',
          text: 'L’enceinte JBL PartyBox fonctionne sur batterie, avec des lumières qui suivent la musique et un micro sans fil fourni : idéale pour un apéritif, un pique-nique ou un karaoké.',
          links: ['enceinte-jbl-partybox-on-the-go'],
        },
        {
          title: 'De la lumière sur la piste',
          text: 'Un pied de projecteurs colorés avec deux effets disco colore la piste et la fait bouger ; ajoutez la machine à fumée pour rendre les rayons de lumière visibles.',
          links: ['pied-4-par-led-effets-disco', 'machine-a-fumee-500w'],
        },
      ],
      faq: [
        ['24 heures ou week-end ?', `La formule 24 h couvre ${lowerFirst(noDot(b.day_label))} ; la formule week-end va ${lowerFirst(noDot(b.weekend_label))}. Pour une autre durée, choisissez « Durée sur mesure » : nous vous envoyons le prix ${b.response_delay}.`],
        ['Faut-il des connaissances techniques ?', noTech],
        ['Faut-il venir chercher le matériel ?', delivery],
        ['Le matériel peut-il aller dehors ?', 'Oui, à condition qu’il reste à l’abri de la pluie et de l’humidité : prévoyez une tonnelle ou un barnum, et une prise électrique à proximité. L’enceinte JBL PartyBox, elle, fonctionne sur batterie.'],
        ['Comment réserver ?', howToBook],
      ],
    }
  }

  // Soirée d'entreprise
  const corporate = pack('pack-entreprise-ceremonie')
  const party = pack('pack-soiree')
  return {
    intro: `Réunion, séminaire, remise de prix, cérémonie ou soirée du personnel : une voix claire pour vos intervenants et, si vous le souhaitez, de quoi faire danser ensuite. Livraison et installation possibles en ${c.area}.`,
    momentsTitle: 'Ce que nous apportons',
    chronological: false,
    moments: [
      {
        title: 'Plusieurs intervenants',
        text: `${corporate ? `${corporate.name} : ${lowerFirst(noDot(corporate.tagline))}. ` : ''}Une deuxième paire de micros sans fil peut s’ajouter pour les tables rondes et les remises de prix.`,
        links: [...(corporate ? [corporate.slug] : []), 'paire-micros-sans-fil'],
      },
      ...(tech
        ? [
            {
              title: 'Un technicien sur place',
              text: `${noDot(tech.description)} : vos équipes se concentrent sur l’événement (${eur(tech.price)} ${tech.unit_label}).`,
            },
          ]
        : []),
      {
        title: 'Une salle mise en valeur',
        text: 'Des projecteurs posés au sol (uplights) mettent en couleur les murs, les colonnes et le décor de la salle de réception.',
        links: ['uplight-led'],
      },
      ...(party
        ? [
            {
              title: 'Puis la soirée',
              text: `Le ${party.name} prend le relais pour la partie dansante : ${lowerFirst(noDot(party.tagline))}.`,
              links: [party.slug],
            },
          ]
        : []),
    ],
    faq: [
      ['Pouvez-vous établir un devis et une facture ?', `Oui : décrivez votre événement dans une demande de devis, nous vous répondons ${b.response_delay}. Le paiement par virement ou par chèque est possible.`],
      ['Pouvez-vous rester pendant l’événement ?', tech ? `Oui : ${lowerFirst(noDot(tech.description))} (${eur(tech.price)} ${tech.unit_label}).` : `Contactez-nous au ${c.phone} pour en parler.`],
      ['Installez-vous le matériel ?', installAnswer],
      ['La TVA s’applique-t-elle ?', `${noDot(c.vat_note)} : les prix affichés sont les prix à payer.`],
      ['Jusqu’où livrez-vous ?', delivery],
      ['Comment réserver ?', howToBook],
    ],
  }
}
