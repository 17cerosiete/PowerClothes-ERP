import { useEffect } from 'react';
import { auth } from '../api/endpoints';

export function useHeartbeat(active: boolean = true) {
  useEffect(() => {
    if (!active) return;

    const sendHeartbeat = async () => {
      try {
        await auth.heartbeat();
      } catch (error: any) {
        console.error('Error en heartbeat:', error);
      }
    };

    // First heartbeat on mount/active
    sendHeartbeat();

    // Setup interval for every 30 seconds
    const intervalId = setInterval(sendHeartbeat, 30000);

    return () => clearInterval(intervalId);
  }, [active]);
}
