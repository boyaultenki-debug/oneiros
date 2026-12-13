/** Une nuit terminée et enregistrée. Toutes les dates sont des chaînes ISO 8601 (UTC). */
export interface Night {
  id: string;
  sleepStart: string;
  wakeEnd: string;
  /** Toujours dérivé de sleepStart / wakeEnd, jamais d'un compteur. */
  durationMinutes: number;
  dreamed: boolean;
  dreamText?: string;
  createdAt: string;
}

/** Étape du flux à restaurer après un rechargement (absente = sommeil en cours). */
export type SessionStage = 'confirmShort' | 'confirmLong' | 'wake' | 'dreamForm';

/**
 * Session non terminée, persistée pour survivre à un rechargement.
 * `wakeEnd` et `stage` n'existent qu'entre le réveil et l'enregistrement de la nuit.
 */
export interface ActiveSession {
  sleepStart: string;
  wakeEnd?: string;
  stage?: SessionStage;
}
