# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Particuliers** organisant un mariage, un anniversaire ou une soirée privée en Savoie, Haute-Savoie ou Isère. Souvent non techniciens : ils savent combien d'invités et quel type de soirée, pas quel matériel choisir. Ils cherchent à être rassurés et conseillés.
- **Mairies, collectivités et entreprises** (fêtes de village, cérémonies, séminaires, événements pro). Ils ont besoin d'un devis clair, d'un interlocuteur fiable et parfois d'une livraison/installation.

Le travail du visiteur : trouver le bon matériel (ou un pack), estimer le budget, envoyer une demande de devis avec dates et lieu.

## Product Purpose

Alpes & Sound Location (ASL) loue du matériel de sonorisation, d'éclairage et de régie DJ. Le site présente le catalogue et les packs avec leurs prix (24 h / week-end), affiche les disponibilités réelles, permet de réserver en 5 étapes et de payer en ligne l'acompte de 30 % ou la totalité (Stripe), avec un espace client et un espace d'administration (devis, contrats, planning). Succès : des réservations payées et des demandes de devis complètes.

## Positioning

Un loueur local et à taille humaine : conseil personnalisé pour choisir le bon matériel, livraison et installation possibles, petits prix accessibles aux particuliers, proximité et réactivité (réponse au devis sous 24-48 h). Matériel professionnel contrôlé avant chaque départ.

## Operating Context

Zone : départ de La Chavanne (73800), Savoie, Isère, Haute-Savoie ; livraison tarifée par distance. Parcours : dates → packs ou matériel → livraison/installation → événement → paiement de l'acompte ou de la totalité → réservation confirmée automatiquement. Les cas particuliers passent par un devis envoyé par ASL. Contact téléphone : 07 67 70 64 53.

## Capabilities and Constraints

- Vite + React 19 + React Router + Tailwind 4 + Supabase ; hébergé sur Cloudflare Pages (chaque envoi sur la branche main de GitHub publie le site).
- Catalogue, fiches matériel, packs (Anniversaire, Soirée, Mariage, Entreprise), pack sur mesure, réservation, comptes clients, admin.
- Un mode démo (npm run build:demo / vite --mode demo) affiche des données d'exemple sans serveur.
- Paiement en ligne Stripe (acompte 30 % ou totalité) ; durée sur mesure, stations et articles sur demande passent par devis.
- Pages légales encore à compléter par le propriétaire.

## Brand Commitments

- Nom : Alpes & Sound Location, abrégé **ASL**. Signature : « Sonorisation · Éclairage ».
- Logo officiel : `~/Desktop/Location Sono/Logo/asl_lockup_couleur.png` (cercle avec montagnes et onde sonore, « ASL »).
- Couleurs de marque confirmées par le propriétaire : **bordeaux `#7A2540`** et **or `#B98A34`**. Le site doit être à ces couleurs (fond bordeaux très sombre et or sur le site actuel).
- Ton : vouvoiement, simple, chaleureux, direct, sans jargon technique inutile.

## Evidence on Hand

- Photos réelles du matériel et d'installations : `~/Desktop/Location Sono/site web/images/` (enceintes sur pieds, caisson, jeux de lumière, installation en salle des fêtes).
- Les prix réels sont dans le catalogue (src/data/seed.json, base Supabase) ; des avis Google sont mentionnés dans le code. Ne pas inventer d'avis, de chiffres ni de références clients.

## Product Principles

1. Rassurer un non-technicien : on l'aide à choisir, on ne l'impressionne pas avec des specs.
2. La réservation (ou le devis pour les cas particuliers) est l'action principale ; chaque page y mène simplement.
3. Montrer le vrai matériel et les vraies installations plutôt que des promesses.
4. Local et humain : un interlocuteur joignable, pas une plateforme anonyme.
