# Oneiros (contexte projet)

## Objectif
Web app perso : journal de sommeil et de rêves. V1 = un flux plein écran en 4 temps
(accueil → sommeil en cours → réveil « Tu as rêvé ? » → récit éventuel) + un historique (liste, détail,
modification du rêve, suppression confirmée, export JSON). Mobile d’abord (iPhone 390 px), puis ordinateur.
Synchronisation multi-appareils via Supabase (compte e-mail + mot de passe), hébergement GitHub Pages.
Hors périmètre pour l’instant : capteurs, EEG, signaux lumineux, notifications.
Ne pas les ajouter, mais garder des points d’extension propres.

## Stack
Vite + React + TypeScript, CSS simple (variables CSS), Vitest. Dépendances d’exécution : React, @supabase/supabase-js.
- `src/domain/` : logique pure et testée (temps, nuit, machine d'états). Pas d'import React ni navigateur.
- `src/storage.ts` : interface `OneirosStorage` asynchrone (getNights, saveNight, updateNight, deleteNight,
  getActiveSession, setActiveSession, clearActiveSession + brouillon). Implémentation V1 : localStorage.
- `src/cloud/syncedStorage.ts` : local d’abord (instantané, hors ligne), file d’envoi persistée, `sync()` rapatrie.
  Le serveur est abstrait par `RemoteApi` (`cloud/remote.ts`) ; Supabase = `cloud/supabaseRemote.ts`.
- Supabase : projet « prospecteur » (ref rfkwheanpdmftsvditbi), tables `oneiros_nights`, `oneiros_sessions`,
  liste blanche `oneiros_membres` ; RLS = propriétaire ET membre. Schéma dans `supabase/oneiros.sql`.
- Choix du stockage dans `main.tsx` : `AuthGate` si `.env` Supabase présent, sinon local pur.
- `src/useOneiros.ts` : seul endroit où la machine rencontre le stockage.
- Machine (`domain/machine.ts`) : `loading → idle → sleeping → wake → (noDream | dreamForm) → saved → idle`,
  avec `confirmShort` (< 1 min, proposer d’annuler) et `confirmLong` (> 16 h, demander confirmation).
  Le reducer est pur : l’heure arrive dans les événements (`SLEEP {at}`, `WAKE {at}`).
  `EXTERNAL_SESSION` applique une session venue d’un autre appareil (jamais pendant une saisie).
- Les écrans ne touchent jamais localStorage directement.

## Rituel du soir (accueil)

Carte « Ce soir : viser un rêve lucide » sur l’accueil, juste au-dessus de « Je m’endors » (jamais bloquant).

- **Textes** : `src/content.ts` (objet `ritual` : titre, sous-titre, 4 étapes, bonus week-end, phrase sans rêve,
  ligne d’honnêteté, « Passer »). Modifie les chaînes directement ; aucun composant ne les contient en dur.
  Garde les `id` des étapes stables : ils servent à mémoriser les coches.
- **Règles** : `src/domain/ritual.ts` (testées). « Ce soir » = la soirée en cours à Paris, qui ne bascule qu’à
  6 h du matin (`NIGHT_ROLLOVER_HOUR`) : à 0 h 30 samedi, on est encore vendredi soir. `shouldShowWeekendStep`
  affiche le bonus le vendredi et le samedi soir ; l’étape 1 cite les ~120 premiers caractères du dernier rêve.
- **État** : replié/déplié et coches du soir, dans la couche storage (clés `oneiros.ritual.collapsed.v1` et
  `oneiros.ritual.checks.v1`, avec la date de la nuit → remise à zéro automatique). Local à chaque appareil.
- **Composant** : `src/components/RitualCard.tsx` ; sur petit écran la carte défile dans son propre cadre
  (emplacement `aside` du gabarit `Screen`), le bouton reste toujours visible.

## Modèle de données
```ts
Night { id, sleepStart (ISO), wakeEnd (ISO), durationMinutes, dreamed: boolean, dreamText?: string, createdAt }
ActiveSession { sleepStart (ISO), wakeEnd?, stage? }   // wakeEnd/stage : reprise entre réveil et enregistrement
```
`id` est dérivé de `sleepStart` : réenregistrer la même session écrase au lieu de dupliquer.

## Règle non négociable
**La durée est toujours calculée depuis les timestamps** (`durationMinutes(sleepStart, wakeEnd)`, en UTC, arrondie
à la minute). Jamais de compteur `setInterval`. C’est ce qui la garde exacte quand l’onglet dort, à minuit
et aux changements d’heure. Affichage et libellés en fuseau **Europe/Paris** (`domain/time.ts`).

## Design « Aether » / palette « Meridian »
Verre dépoli premium, minimal, calme, beaucoup d’espace. Tokens dans `src/styles.css` (`:root`).
- fond `#0E0F11` · carte `#131416` / bordure `#26282D`
- verre `rgba(255,255,255,.06)`, bordure `rgba(255,255,255,.12)`, `backdrop-filter: blur(24px)`, rayon 28 px
- texte `#F2F2F4` · secondaire `#D9DCE1` · atténué `#8A8F98`
- accent « lume » `#B5F5D8` · acier `#7A93AD`
- Typo Manrope : gros chiffres weight 200, labels en majuscules `letter-spacing: .14em`, texte 300–400.
- Orbe : `radial-gradient(circle at 50% 42%, #B5F5D8 0%, rgba(181,245,216,.22) 38%, transparent 70%)`, opacité .5,
  respiration scale 1 → 1.05 en 6 s, coupée si `prefers-reduced-motion`. Mode sommeil (`html[data-mode=sleep]`) :
  orbe à .12, contraste réduit, aucun blanc.
- Boutons ≥ 64 px de haut, arrondis à fond, un seul bouton principal par écran.

## Qualité
Vrais `<button>`, `<label>`, `<textarea>` ; contraste AA ; clavier ; focus déplacé sur le titre à chaque écran ;
zone `aria-live` unique dans `App.tsx` pour les confirmations. Pas de données inventées : historique vide au départ.
Avant de livrer : `npm test` et `npm run build` doivent passer. Mise en ligne : `npm run deploy` (branche gh-pages).
