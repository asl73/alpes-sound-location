import { eur } from './format'
import type { Settings } from './types'

export interface FaqGroup {
  id: string
  title: string
  items: Array<[string, string]>
}

/**
 * Les questions fréquentes, en un seul endroit : la page /questions-frequentes et son texte pour Google
 * (scripts/seo-prerender.ts) lisent cette liste. Les montants et délais viennent des réglages de l'administration.
 */
export function faqGroups(settings: Settings): FaqGroup[] {
  const b = settings.booking
  const c = settings.company
  const discount = Math.round(b.custom_discount_percent ?? 0)
  return [
    {
      id: 'reservation',
      title: 'Réservation et paiement',
      items: [
        ['Combien de temps à l’avance réserver ?', `Au moins ${b.min_notice_days} jours avant. Pour un mariage ou un week-end de juin, réservez plusieurs mois à l’avance.`],
        ['Comment payer ?', `Par carte en ligne au moment de réserver : l’acompte de ${b.deposit_percent} % ou la totalité, au choix. Mairies, associations et entreprises : sur devis, par carte, virement ou chèque.`],
        ['Quand régler le solde ?', 'Si vous avez payé l’acompte : par carte depuis votre espace client, quand vous le souhaitez, ou au plus tard le jour de la remise du matériel.'],
        ['Et si j’annule ?', `${b.cancellation_early} ${b.cancellation_late}`],
        ['Et pour une durée sur mesure ?', `Choisissez « Durée sur mesure » dans votre réservation : nous vous envoyons le prix ${b.response_delay}, puis vous réglez en ligne l’acompte ou la totalité.`],
        ...(discount > 0
          ? ([
              [
                'Peut-on composer son propre pack ?',
                `Oui, avec « Composez votre pack » : choisissez le son, les micros et la lumière article par article. Dès ${b.custom_discount_min_items ?? 3} articles différents loués à l’unité, ${discount} % de remise s’appliquent automatiquement.`,
              ],
            ] as Array<[string, string]>)
          : []),
      ],
    },
    {
      id: 'livraison',
      title: 'Livraison et installation',
      items: [
        ['Ma commune n’est pas dans la liste', `Indiquez-la dans une demande de devis ou appelez le ${c.phone} : nous vous donnons le prix de la livraison.`],
        ['Livrez-vous en station ?', `Oui, sur devis : nous vous envoyons le prix ${b.response_delay}.`],
        ['Peut-on faire installer le matériel si on vient le chercher ?', 'Non : l’installation se fait avec la livraison, c’est nous qui apportons et branchons le matériel. Au retrait, nous vous montrons les branchements.'],
        ['Que faut-il prévoir sur place ?', 'Une prise électrique à proximité. Dehors, le matériel doit rester à l’abri de la pluie et de l’humidité : prévoyez une tonnelle ou un barnum.'],
      ],
    },
    {
      id: 'materiel',
      title: 'Le matériel',
      items: [
        ['Faut-il des connaissances techniques ?', 'Non. Le matériel est réglé et testé avant chaque location, et nous vous montrons les branchements au retrait. Avec l’installation, tout est prêt quand vous arrivez.'],
        ['Peut-on brancher un téléphone ?', 'Oui, en Bluetooth ou avec un câble jack, sur la table de mixage ou directement sur les enceintes.'],
        ['Que se passe-t-il en cas de casse ?', `Le matériel est sous votre responsabilité pendant la location. La caution (${eur(b.caution_amount)}, par ${b.caution_method}) couvre les dégâts éventuels ; elle vous est rendue au retour si tout est en ordre.`],
      ],
    },
  ]
}
