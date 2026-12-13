/**
 * Textes modifiables de l'app. Change-les ici : aucun composant ne les contient en dur.
 * Les `id` des étapes servent à mémoriser les coches : si tu en changes un, la coche du soir repart à zéro.
 */

export interface RitualStep {
  id: string;
  title: string;
  body: string;
}

export const ritual = {
  title: 'Ce soir : viser un rêve lucide',
  subtitle: '1 minute. Ça marche mieux avec la régularité qu’avec une grosse séance.',

  steps: [
    {
      id: 'relire',
      title: 'Relis ton dernier rêve',
      body: 'Lis-le lentement. Repère ce qui était bizarre : un lieu impossible, un objet qui change. C’est ça que ton cerveau devra reconnaître.',
    },
    {
      id: 'intention',
      title: 'Choisis ton intention',
      body: 'Répète dix fois, calmement : « Ce soir, je réalise que je rêve. » Pas besoin de forcer, juste de le penser pour de vrai.',
    },
    {
      id: 'visualiser',
      title: 'Visualise-toi dans le rêve',
      body: 'Imagine une scène de rêve. Quelque chose de bizarre arrive. Tu fais ton reality check (nez pincé, relire un texte deux fois) et tu te dis : « Je rêve. » Refais la scène 2 ou 3 fois.',
    },
    {
      id: 'endormir',
      title: 'Endors-toi sur cette intention',
      body: 'Pose le téléphone, écran sombre. Garde « je réalise que je rêve » comme dernière pensée. Si tu t’endors au milieu, c’est parfait.',
    },
  ] satisfies RitualStep[],

  /** Affichée seulement le vendredi et le samedi soir (Europe/Paris). */
  weekendStep: {
    id: 'bonus-week-end',
    title: 'Bonus week-end',
    body: 'Si tu veux aller plus loin : mets une alarme vers 5 h 30 (pas plus tôt). Au réveil, reste 20 minutes éveillé, relis ton journal, répète l’intention, puis rendors-toi. Jamais en semaine : ton sommeil passe avant.',
  } satisfies RitualStep,

  /** Étape 1 : texte quand aucun rêve n'a encore été raconté. */
  noDreamYet: 'Pas encore de rêve noté : ce sera ta première étape demain matin.',
  lastDreamLabel: 'Ton dernier rêve',

  honesty: 'Ça ne marche pas à tous les coups, même avec de l’entraînement. Compte plutôt en semaines qu’en nuits.',
  skip: 'Passer',
};
