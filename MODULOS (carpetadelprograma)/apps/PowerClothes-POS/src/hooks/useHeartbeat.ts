import { useEffect, useRef } from 'react';
import { auth } from '../api/endpoints';

interface HeartbeatCallbacks {
  onOk?: () => void;
  onError?: () => void;
}

export function useHeartbeat(active: boolean = true, callbacks?: HeartbeatCallbacks) {
  const callbacksRef = useRef(callbacks);
  useEffect(() => { callbacksRef.current = callbacks; }, [callbacks]);

  useEffect(() => {
    if (!active) return;

    const sendHeartbeat = async () => {
      try {
        await auth.heartbeat();
        callbacksRef.current?.onOk?.();
      } catch (error: any) {
        // Un 401 lo gestiona el cliente como sesión caducada, no como caída del servidor.
        if (error?.status === 401) return;
        callbacksRef.current?.onError?.();
      }
    };

    void sendHeartbeat();
    const intervalId = setInterval(() => void sendHeartbeat(), 30000);

    return () => clearInterval(intervalId);
  }, [active]);
}
