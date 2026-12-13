export type OrbVariant = 'day' | 'sleep' | 'saved' | 'quiet';

/** L'orbe « lume » : purement décoratif, masqué aux lecteurs d'écran. */
export function Orb({ variant }: { variant: OrbVariant }) {
  return (
    <div className="orb-layer" aria-hidden="true">
      <div className="orb" data-variant={variant} />
    </div>
  );
}
