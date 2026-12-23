import { useEffect, useState } from 'react';

function isLoopbackHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

interface NetworkInfoResponse {
  lanAddresses?: string[];
  primaryLanIp?: string | null;
}

/**
 * Builds the QR-code join URL.
 * If the host opened the app via localhost/127.0.0.1, automatically replaces
 * the hostname with the server's detected LAN IPv4 address so phones on the
 * same Wi-Fi / hotspot can scan the QR code and connect right away.
 */
export function useJoinUrl(roomCode: string): { joinUrl: string; isLocalhostFallback: boolean } {
  const defaultUrl = `${window.location.origin}/?room=${roomCode}`;
  const [lanIp, setLanIp] = useState<string | null>(null);
  const usingLoopback = isLoopbackHost(window.location.hostname);

  useEffect(() => {
    if (!usingLoopback) return;
    let cancelled = false;
    fetch('/api/network')
      .then((res) => (res.ok ? (res.json() as Promise<NetworkInfoResponse>) : null))
      .then((data) => {
        if (!cancelled && data?.primaryLanIp) {
          setLanIp(data.primaryLanIp);
        }
      })
      .catch(() => {
        // Ignore network info fetch failures
      });
    return () => {
      cancelled = true;
    };
  }, [usingLoopback]);

  if (usingLoopback && lanIp) {
    const portPart = window.location.port ? `:${window.location.port}` : '';
    return {
      joinUrl: `${window.location.protocol}//${lanIp}${portPart}/?room=${roomCode}`,
      isLocalhostFallback: false,
    };
  }

  return {
    joinUrl: defaultUrl,
    isLocalhostFallback: usingLoopback,
  };
}
