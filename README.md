# Oneiros

Journal personnel de sommeil et de rêves. Un seul écran : « Je m’endors » → « Je me réveille » → « Tu as rêvé ? ».
Les nuits sont synchronisées entre appareils via Supabase (connexion e-mail + mot de passe), et l’app
marche aussi hors ligne : tout est écrit d’abord sur l’appareil, puis envoyé dès que le réseau revient.

## Lancer

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # tests unitaires (Vitest)
npm run build      # vérification TypeScript + build de production dans dist/
```

Sur iPhone : lancer `npm run dev -- --host`, ouvrir l’adresse réseau affichée, puis « Sur l’écran d’accueil ».

## Structure

```
src/
  domain/            logique pure, sans React ni navigateur (testée)
    types.ts         Night, ActiveSession
    time.ts          durée depuis les timestamps, formats « 7 h 45 », Europe/Paris, seuils 1 min / 16 h
    night.ts         construction d'une nuit, extrait du rêve, tri, format d'export
    machine.ts       machine d'états du flux (reducer pur) + ce qu'il faut persister
    ritual.ts        rituel du soir : clé de nuit, bonus week-end, extrait du dernier rêve
  content.ts         textes modifiables (rituel du soir)
  storage.ts         interface OneirosStorage + implémentation localStorage
  cloud/             synchronisation : syncedStorage (cache local + file d'envoi), supabaseRemote,
                     AuthGate / Login (connexion), useSyncStatus
  useOneiros.ts      relie la machine au stockage (effets, reprise de session)
  useHashRoute.ts    routage minimal : #/ · #/historique · #/historique/:id
  components/        Orb, Screen (gabarit plein cadre, titres, durées accessibles), RitualCard
  screens/           Home, Sleeping, Confirm, Wake, DreamForm, Saved, History, NightDetail
  styles.css         tokens de design (variables CSS) et styles
```

Flux : `idle → sleeping → wake → (noDream | dreamForm) → saved → idle`, avec deux détours :
`confirmShort` (réveil < 1 min : annuler ?) et `confirmLong` (> 16 h : confirmer ?).

## Rituel du soir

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

## Exporter les données

Historique → **Exporter en JSON**. Le fichier `oneiros-AAAA-MM-JJ.json` contient :

```json
{ "app": "oneiros", "version": 1, "exportedAt": "…", "timeZone": "Europe/Paris", "nights": [ … ] }
```

## Synchronisation (Supabase)

- Config publique dans `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`). Sans ces deux lignes,
  l’app repasse en mode 100 % local, sans connexion.
- Schéma : `supabase/oneiros.sql` (tables `oneiros_*` dans le projet « prospecteur »). Seuls les e-mails listés
  dans `oneiros_membres` peuvent lire/écrire, chacun uniquement ses propres nuits (RLS).
- La session en cours est aussi synchronisée : on peut s’endormir sur un appareil et se réveiller sur l’autre.
- Historique → bas de page : compte connecté, état de synchro, déconnexion.

## Changer de backend

Écrire une implémentation de `RemoteApi` (`src/cloud/remote.ts`, 6 méthodes) — par exemple pour l’API Python
locale — et la passer à `createSyncedStorage`. Les écrans ne changent pas.

## Mettre en ligne (GitHub Pages)

```bash
npm run deploy     # tests + build, puis publie dist/ sur la branche gh-pages
```

Dans GitHub → Settings → Pages : Source « Deploy from a branch », branche `gh-pages`, dossier `/ (root)`.
Le site est alors sur `https://<compte>.github.io/oneiros/`. Les nuits restent stockées dans chaque navigateur
(celles du site en ligne sont distinctes de celles de `localhost`).
