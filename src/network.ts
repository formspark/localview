import os from "os";

export type InterfaceKind = "wifi" | "ethernet" | "vpn" | "virtual" | "other";
export type Candidate = { name: string; address: string; kind: InterfaceKind };

const KIND_PRIORITY: Record<InterfaceKind, number> = {
  wifi: 0,
  ethernet: 1,
  other: 2,
  vpn: 3,
  virtual: 4,
};

export function classify(name: string): InterfaceKind {
  const n = name.toLowerCase();
  if (/^(wlan|wlp|wlo|wifi)/.test(n) || n.startsWith("wi-fi")) return "wifi";
  if (/^(eth|enp|eno|ens|en\d)/.test(n) || n.startsWith("ethernet"))
    return "ethernet";
  if (/^(tailscale|tun|tap|utun|wg|ppp|ipsec|gpd)/.test(n)) return "vpn";
  if (/^(docker|br-|veth|vmnet|vboxnet|virbr|bridge)/.test(n)) return "virtual";
  return "other";
}

export function collectLanAddresses(
  interfaces: NodeJS.Dict<os.NetworkInterfaceInfo[]> = os.networkInterfaces(),
): Candidate[] {
  const result: Candidate[] = [];
  for (const [name, ifaces] of Object.entries(interfaces)) {
    for (const iface of ifaces ?? []) {
      if (iface.family === "IPv4" && !iface.internal) {
        result.push({ name, address: iface.address, kind: classify(name) });
      }
    }
  }
  result.sort((a, b) => KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind]);
  return result;
}
