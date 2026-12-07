import { eur } from './format'
import type { Settings } from './types'

/**
 * Les textes des pages légales, en un seul endroit : les pages du site (Info.tsx) et leur version
 * pour Google et les navigateurs sans JavaScript (scripts/seo-prerender.ts) lisent ces sections.
 * Les montants, délais et coordonnées viennent des réglages de l'administration.
 *
 * Quand les conditions de location changent : mettre à jour LEGAL_UPDATED et TERMS_VERSION, et la
 * fonction public.terms_version() en base (nouvelle migration), qui date l'acceptation des réservations.
 */
export const LEGAL_UPDATED = '7 décembre 2026'
export const TERMS_VERSION = '2026-12-07'

export type LegalBlock =
  | { p: string }
  | { ul: string[] }
  /** Lignes d'adresse, sans puces */
  | { lines: string[] }
  /** E-mail et téléphone de l'entreprise, cliquables sur le site */
  | { contact: true }

export interface LegalSection {
  id: string
  title: string
  blocks: LegalBlock[]
}

export interface LegalPage {
  path: string
  title: string
  intro?: string
  /** « L'essentiel » en tête de page : [question, réponse] */
  essentials?: Array<[string, string]>
  sections: LegalSection[]
}

export function cgv(settings: Settings): LegalPage {
  const c = settings.company
  const b = settings.booking
  const mediator = c.mediator_name?.trim()
  return {
    path: '/cgv',
    title: 'Conditions de location',
    intro: `Ces conditions s’appliquent à toute location de matériel de sonorisation et d’éclairage proposée par ${c.name}, ${c.owner} (${c.status}), ${c.address}, ${c.postal_code} ${c.city}, SIRET ${c.siret}, ci-après « le loueur ». « Vous » désigne le client.`,
    essentials: [
      ['À la réservation', `Acompte de ${b.deposit_percent} % ou totalité, par carte.`],
      ['Le solde', 'Par carte depuis votre espace client, ou au plus tard le jour de la remise du matériel.'],
      ['La caution', `${eur(b.caution_amount)}, par ${b.caution_method}.`],
      ['Annulation', 'Gratuite tant que rien n’est payé. Ensuite, voir l’article 7.'],
    ],
    sections: [
      {
        id: 'reservation',
        title: '1. Réservation et devis',
        blocks: [
          {
            p: `Vous composez votre réservation sur le site : dates, matériel et prestations. Les disponibilités affichées tiennent compte des réservations en cours et des indisponibilités du loueur. Les prix sont nets (${c.vat_note}). Pour une durée sur mesure, une livraison en station ou hors zone, ou un article loué sur demande, le loueur établit un devis, valable ${b.quote_validity_days} jours. Les photos du site sont non contractuelles : seul le matériel indiqué sur la réservation fait foi.`,
          },
        ],
      },
      {
        id: 'paiement',
        title: '2. Paiement et confirmation',
        blocks: [
          {
            p: `La réservation est confirmée dès le paiement, à votre choix, d’un acompte de ${b.deposit_percent} % du montant total ou de la totalité, par carte bancaire sur une page de paiement sécurisée. Le matériel vous est réservé pendant le paiement ; tant que rien n’est réglé, la date n’est pas garantie.`,
          },
          { p: 'Si vous avez payé l’acompte, le solde se règle par carte depuis votre espace client, quand vous le souhaitez, ou au plus tard le jour de la remise du matériel.' },
          { p: 'Mairies, associations et entreprises : sur devis, le règlement peut aussi se faire par virement ou par chèque. Les modalités sont indiquées sur le devis.' },
          {
            p: 'Un paiement qui arrive alors qu’il ne peut plus être pris en compte (réservation annulée ou déjà réglée, ou délai de paiement dépassé et matériel réservé entre-temps par un autre client) vous est remboursé intégralement, sous 5 à 10 jours, et vous en êtes informé par e-mail.',
          },
        ],
      },
      {
        id: 'caution',
        title: '3. Caution',
        blocks: [
          {
            p: `Une caution de ${eur(b.caution_amount)} vous est demandée à la remise du matériel (${b.caution_method}). Certains articles et packs, signalés sur leur fiche, demandent une caution plus élevée : c’est alors elle qui s’applique. La caution vous est rendue au retour du matériel, après vérification de son état.`,
          },
        ],
      },
      {
        id: 'duree',
        title: '4. Durée de location',
        blocks: [
          { ul: [`Forfait 24 h : ${b.day_label.toLowerCase()}.`, `Forfait week-end : ${b.weekend_label.toLowerCase()}.`, 'Toute autre durée fait l’objet d’un devis.'] },
          { p: 'Les horaires précis de retrait, de livraison et de retour sont convenus avec vous. Un retard de restitution non prévenu peut être facturé.' },
        ],
      },
      {
        id: 'responsabilite',
        title: '5. Votre responsabilité',
        blocks: [
          {
            p: 'Vous êtes responsable du matériel pendant toute la durée de la location (vol, casse, détérioration). Vous l’utilisez dans des conditions normales, à l’abri de la pluie et de l’humidité, sur une installation électrique conforme, et vous vous assurez que le lieu autorise la machine à fumée et les effets lumineux. Toute dégradation est facturée au prix de la réparation ou du remplacement, déduction faite de la caution.',
          },
          { p: 'Conseil : demandez à votre assureur si votre responsabilité civile couvre le matériel loué.' },
        ],
      },
      {
        id: 'livraison',
        title: '6. Livraison, installation et présence technique',
        blocks: [
          {
            p: 'Les frais de livraison et de reprise dépendent de votre commune : ils sont calculés lors de la réservation, ou indiqués sur le devis pour une station ou une commune hors zone. Vous garantissez un accès praticable et une prise électrique à proximité.',
          },
          {
            p: 'L’installation comprend la mise en place, le réglage et le démontage du matériel loué. En option, un technicien reste pendant l’événement pour gérer le son, les micros et la lumière.',
          },
        ],
      },
      {
        id: 'annulation',
        title: '7. Annulation',
        blocks: [{ ul: [b.cancellation_early, b.cancellation_late] }, { p: 'Une réservation qui n’est pas encore payée peut être annulée sans frais depuis votre espace client.' }],
      },
      {
        id: 'reclamations',
        title: mediator ? '8. Réclamations et médiation' : '8. Réclamations',
        blocks: [
          { p: 'Pour toute réclamation, contactez-nous : une solution amiable est toujours recherchée en premier.' },
          { contact: true },
          ...(mediator
            ? [{ p: `À défaut d’accord, vous pouvez recourir gratuitement au médiateur de la consommation : ${mediator}${c.mediator_url?.trim() ? ` (${c.mediator_url.trim()})` : ''}.` }]
            : []),
        ],
      },
      { id: 'droit', title: '9. Droit applicable', blocks: [{ p: 'Les présentes conditions sont soumises au droit français.' }] },
    ],
  }
}

export function mentions(settings: Settings): LegalPage {
  const c = settings.company
  return {
    path: '/mentions-legales',
    title: 'Mentions légales',
    sections: [
      {
        id: 'editeur',
        title: 'Éditeur du site',
        blocks: [
          { lines: [`${c.name}, ${c.owner}, ${c.status}`, `${c.address}, ${c.postal_code} ${c.city}`, `SIRET : ${c.siret}`, c.vat_note] },
          { contact: true },
          { p: `Directeur de la publication : ${c.owner}.` },
        ],
      },
      {
        id: 'hebergement',
        title: 'Hébergement',
        blocks: [
          { p: 'Site hébergé par Cloudflare, Inc., 101 Townsend Street, San Francisco, CA 94107, États-Unis, téléphone : +1 888 993 5273, cloudflare.com.' },
          {
            p: 'Comptes clients et réservations hébergés par Supabase Pte. Ltd., 65 Chulia Street #38-02/03, OCBC Centre, Singapour 049513, legal@supabase.io, supabase.com, sur des serveurs situés dans l’Union européenne.',
          },
        ],
      },
      {
        id: 'propriete',
        title: 'Propriété intellectuelle',
        blocks: [
          {
            p: `Les textes, le logo et les photos d’installations du site appartiennent à ${c.name} : toute reproduction sans autorisation est interdite. Les marques citées et les visuels de produits fournis par les fabricants restent la propriété de leurs détenteurs respectifs.`,
          },
        ],
      },
    ],
  }
}

export function privacy(settings: Settings): LegalPage {
  const c = settings.company
  return {
    path: '/confidentialite',
    title: 'Confidentialité',
    intro: `${c.name} attache de l’importance à la protection de vos données personnelles. Cette page explique quelles données sont collectées, pourquoi, et comment exercer vos droits.`,
    sections: [
      {
        id: 'responsable',
        title: 'Responsable du traitement',
        blocks: [{ p: `${c.owner}, ${c.name} (${c.status}), ${c.address}, ${c.postal_code} ${c.city}.` }, { contact: true }],
      },
      {
        id: 'donnees',
        title: 'Données collectées',
        blocks: [
          {
            ul: [
              'À la création de votre compte : nom, adresse e-mail, téléphone, mot de passe (enregistré chiffré) et, si vous les indiquez dans votre profil, société ou association et adresse postale.',
              'Pour chaque réservation : dates, matériel, adresse de livraison, type d’événement, nombre d’invités, lieu et votre message.',
              'Par le formulaire de contact : nom, e-mail, téléphone facultatif, message et, pour une demande de devis, les informations sur l’événement.',
              'Données techniques : adresse IP et journaux de connexion, enregistrés par nos hébergeurs pour la sécurité du site.',
            ],
          },
          { p: 'Nom, e-mail et téléphone sont nécessaires pour réserver : sans eux, nous ne pouvons ni confirmer la réservation ni organiser la livraison. Les autres informations sont facultatives.' },
        ],
      },
      {
        id: 'utilisation',
        title: 'Utilisation et bases légales',
        blocks: [
          {
            ul: [
              'Gérer votre compte, vos réservations, la livraison et le paiement : exécution du contrat de location.',
              'Établir et conserver les factures : obligation légale.',
              'Répondre à vos messages et demandes de devis : mesures précontractuelles prises à votre demande.',
              'Sécuriser le site et prévenir les abus : intérêt légitime.',
            ],
          },
          { p: 'Vos données ne sont ni vendues ni cédées, et ne servent à aucune publicité.' },
        ],
      },
      {
        id: 'paiement',
        title: 'Paiement',
        blocks: [{ p: 'Le paiement se fait sur la page de paiement sécurisée de Stripe. Vos données bancaires sont saisies chez Stripe et ne transitent jamais par notre site.' }],
      },
      {
        id: 'destinataires',
        title: 'Destinataires et prestataires',
        blocks: [
          {
            p: `Vos données sont traitées par ${c.owner} et par nos prestataires techniques : Supabase (base de données et comptes, serveurs dans l’Union européenne), Stripe (paiement), Resend (envoi des e-mails du site) et Cloudflare (hébergement du site). Les devis et contrats que nous vous envoyons nous-mêmes par e-mail partent de notre messagerie Gmail (Google). Certains de ces prestataires sont établis hors de l’Union européenne : ces transferts sont encadrés par des garanties prévues par le RGPD (clauses contractuelles types de la Commission européenne ou cadre de protection des données UE–États-Unis).`,
          },
          {
            p: 'Pour calculer le prix de la livraison, le nom de commune que vous tapez est envoyé à l’API officielle des communes de l’État (geo.api.gouv.fr), qui renvoie ses coordonnées. Aucune autre donnée n’est transmise.',
          },
        ],
      },
      {
        id: 'conservation',
        title: 'Durée de conservation',
        blocks: [
          {
            ul: [
              'Compte client : jusqu’à sa suppression, que vous pouvez demander à tout moment.',
              'Réservations et factures : dix ans, durée imposée pour les pièces comptables.',
              'Messages du formulaire de contact : le temps de vous répondre, puis trois ans au plus.',
            ],
          },
        ],
      },
      {
        id: 'cookies',
        title: 'Cookies',
        blocks: [
          {
            p: 'Le site n’utilise ni publicité ni outil de mesure d’audience. Il enregistre seulement dans votre navigateur ce qui est indispensable à son fonctionnement : votre session de connexion, votre sélection en cours, les formulaires en cours de saisie et une copie du catalogue pour un affichage plus rapide. Aucun consentement n’est donc demandé.',
          },
        ],
      },
      {
        id: 'droits',
        title: 'Vos droits',
        blocks: [
          {
            p: `Vous pouvez demander l’accès à vos données, leur rectification, leur effacement, leur portabilité, la limitation de leur traitement ou vous y opposer, en écrivant à ${c.email}. Nous vous répondons dans un délai d’un mois. Si vous estimez que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la CNIL (cnil.fr).`,
          },
        ],
      },
    ],
  }
}

/** Les pages légales, par adresse. */
export const LEGAL_PAGES: Record<string, (settings: Settings) => LegalPage> = {
  '/cgv': cgv,
  '/mentions-legales': mentions,
  '/confidentialite': privacy,
}

/** Texte HTML simple d'une page légale, pour le prérendu (sans JavaScript). */
export function legalHtml(page: LegalPage, settings: Settings, esc: (s: string) => string): string {
  const c = settings.company
  const block = (bl: LegalBlock) =>
    'p' in bl
      ? `<p>${esc(bl.p)}</p>`
      : 'ul' in bl
        ? `<ul>${bl.ul.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`
        : 'lines' in bl
          ? `<p>${bl.lines.map(esc).join('<br>')}</p>`
          : `<p>E-mail : <a href="mailto:${esc(c.email)}">${esc(c.email)}</a> · Téléphone : <a href="tel:${esc(c.phone.replace(/\s/g, ''))}">${esc(c.phone)}</a></p>`
  return `<h1>${esc(page.title)}</h1><p>Dernière mise à jour : ${LEGAL_UPDATED}</p>${page.intro ? `<p>${esc(page.intro)}</p>` : ''}${
    page.essentials ? `<h2>L’essentiel</h2><ul>${page.essentials.map(([k, v]) => `<li>${esc(k)} : ${esc(v)}</li>`).join('')}</ul>` : ''
  }${page.sections.map((s) => `<h2 id="${s.id}">${esc(s.title)}</h2>${s.blocks.map(block).join('')}`).join('')}`
}
