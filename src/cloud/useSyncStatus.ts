import { useEffect, useState } from 'react';
import type { SyncedStorage, SyncStatus } from './syncedStorage';

export function useSyncStatus(storage: SyncedStorage | undefined): SyncStatus | null {
  const [status, setStatus] = useState<SyncStatus | null>(() => storage?.getStatus() ?? null);
  useEffect(() => {
    if (!storage) return;
    setStatus(storage.getStatus());
    return storage.subscribe(setStatus);
  }, [storage]);
  return status;
}

export function describeStatus(s: SyncStatus): string {
  if (s.state === 'forbidden') return 'Ce compte n’est pas autorisé à synchroniser.';
  if (s.state === 'offline') return `Hors ligne · ${s.pending} changement${s.pending > 1 ? 's' : ''} en attente`;
  if (s.state === 'syncing' || s.pending > 0) return 'Synchronisation…';
  return 'Synchronisé';
}
