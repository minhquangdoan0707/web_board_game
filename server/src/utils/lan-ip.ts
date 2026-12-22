import os from 'node:os';

const VIRTUAL_ADAPTER_REGEX = /(vethernet|wsl|vmware|virtualbox|hyper-v|docker|loopback|vboxnet|tun|tap)/i;

function isPrivateLanIpv4(address: string): boolean {
  if (address.startsWith('192.168.')) return true;
  if (address.startsWith('10.')) return true;
  const parts = address.split('.').map(Number);
  return parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31;
}

export function detectLanIp(): string {
  const interfaces = os.networkInterfaces();
  const candidates: Array<{ name: string; address: string; score: number }> = [];

  for (const [name, list] of Object.entries(interfaces)) {
    if (!list) continue;
    for (const info of list) {
      if (info.family !== 'IPv4' || info.internal) continue;
      if (info.address.startsWith('169.254.')) continue;

      let score = 0;
      if (isPrivateLanIpv4(info.address)) score += 10;
      if (info.address.startsWith('192.168.')) score += 4;
      if (/wi-?fi|wlan|wireless/i.test(name)) score += 5;
      if (/ethernet|eth/i.test(name)) score += 2;
      if (VIRTUAL_ADAPTER_REGEX.test(name)) score -= 20;

      candidates.push({ name, address: info.address, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address ?? 'localhost';
}
