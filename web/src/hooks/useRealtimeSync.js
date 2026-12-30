import { useEffect, useRef } from 'react';
import { getRealtimeSocket } from '../utils/realtimeSocket';

/**
 * Subscribe a page or component to real-time backend `data:updated` events.
 *
 * @param {string | string[]} entities - Entity channel(s) to react to (e.g. ['students', 'classes']).
 *                                       Use '*' to react to any entity update.
 * @param {(payload?: object) => void | Promise<void>} onSync - Callback that silently refreshes page data.
 * @param {object} [options]
 * @param {boolean} [options.enabled=true] - Toggle subscription on/off.
 * @param {number} [options.debounceMs=300] - Coalesce bursts of back-to-back mutations into one refresh.
 * @param {boolean} [options.refetchOnReconnect=true] - Refresh after socket reconnects from a disconnect.
 * @param {boolean} [options.refetchOnFocus=true] - Refresh when switching back to this browser tab.
 */
const useRealtimeSync = (
  entities,
  onSync,
  {
    enabled = true,
    debounceMs = 300,
    refetchOnReconnect = true,
    refetchOnFocus = true,
  } = {}
) => {
  const onSyncRef = useRef(onSync);
  onSyncRef.current = onSync;

  const entitiesKey = Array.isArray(entities)
    ? entities.map((e) => String(e).toLowerCase()).sort().join('|')
    : String(entities || '').toLowerCase();

  useEffect(() => {
    if (!enabled || !entitiesKey) return undefined;

    const watchedSet = new Set(entitiesKey.split('|').filter(Boolean));
    const watchAll = watchedSet.has('*');

    const socket = getRealtimeSocket();
    let timerId = null;
    let inFlight = false;
    let pendingPayload = null;
    let hadDisconnect = false;

    const runSync = async (payload) => {
      if (inFlight) {
        pendingPayload = payload || { entities: [] };
        return;
      }
      inFlight = true;
      try {
        if (typeof onSyncRef.current === 'function') {
          await onSyncRef.current(payload);
        }
      } catch (err) {
        // Keep silent refresh non-intrusive
        console.warn('Realtime sync refresh error:', err?.message || err);
      } finally {
        inFlight = false;
        if (pendingPayload) {
          const next = pendingPayload;
          pendingPayload = null;
          scheduleSync(next);
        }
      }
    };

    const scheduleSync = (payload) => {
      if (timerId) clearTimeout(timerId);
      timerId = setTimeout(() => {
        timerId = null;
        runSync(payload);
      }, debounceMs);
    };

    const handleDataUpdated = (payload) => {
      const incoming = Array.isArray(payload?.entities)
        ? payload.entities.map((e) => String(e).toLowerCase())
        : [];
      if (watchAll || incoming.some((ent) => watchedSet.has(ent))) {
        scheduleSync(payload);
      }
    };

    const handleDisconnect = () => {
      hadDisconnect = true;
    };

    const handleConnect = () => {
      if (hadDisconnect && refetchOnReconnect) {
        hadDisconnect = false;
        scheduleSync({ entities: Array.from(watchedSet), action: 'reconnect' });
      }
    };

    const handleVisibilityChange = () => {
      if (refetchOnFocus && document.visibilityState === 'visible') {
        scheduleSync({ entities: Array.from(watchedSet), action: 'focus' });
      }
    };

    socket.on('data:updated', handleDataUpdated);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect', handleConnect);
    if (refetchOnFocus && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      if (timerId) clearTimeout(timerId);
      socket.off('data:updated', handleDataUpdated);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect', handleConnect);
      if (refetchOnFocus && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [entitiesKey, enabled, debounceMs, refetchOnReconnect, refetchOnFocus]);
};

export default useRealtimeSync;
