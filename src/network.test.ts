import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { NetworkInterfaceInfo } from "node:os";
import { classify, collectLanAddresses } from "./network.ts";

const ipv4 = (address: string, internal = false): NetworkInterfaceInfo => ({
  address,
  netmask: "255.255.255.0",
  family: "IPv4",
  mac: "00:00:00:00:00:00",
  internal,
  cidr: `${address}/24`,
});

describe("classify", () => {
  for (const [name, kind] of [
    ["wlan0", "wifi"],
    ["wlp3s0", "wifi"],
    ["Wi-Fi", "wifi"],
    ["eth0", "ethernet"],
    ["enp0s31f6", "ethernet"],
    ["en0", "ethernet"],
    ["Ethernet 2", "ethernet"],
    ["tailscale0", "vpn"],
    ["utun3", "vpn"],
    ["wg0", "vpn"],
    ["docker0", "virtual"],
    ["br-1a2b3c", "virtual"],
    ["vboxnet0", "virtual"],
    ["lo", "other"],
  ] as const) {
    it(`classifies ${name} as ${kind}`, () => {
      assert.equal(classify(name), kind);
    });
  }
});

describe("collectLanAddresses", () => {
  it("lists wifi and ethernet first, then other, VPN and virtual", () => {
    const candidates = collectLanAddresses({
      docker0: [ipv4("172.17.0.1")],
      tailscale0: [ipv4("100.64.0.2")],
      custom0: [ipv4("10.0.0.5")],
      eth0: [ipv4("192.168.1.20")],
      wlan0: [ipv4("192.168.1.42")],
    });
    assert.deepEqual(
      candidates.map(({ name }) => name),
      ["wlan0", "eth0", "custom0", "tailscale0", "docker0"],
    );
  });

  it("skips internal and IPv6 addresses", () => {
    const candidates = collectLanAddresses({
      lo: [ipv4("127.0.0.1", true)],
      eth0: [
        {
          ...ipv4("192.168.1.20"),
          family: "IPv6",
          address: "fe80::1",
          scopeid: 2,
        },
        ipv4("192.168.1.20"),
      ],
    });
    assert.deepEqual(candidates, [
      { name: "eth0", address: "192.168.1.20", kind: "ethernet" },
    ]);
  });

  it("keeps the order of interfaces of the same kind", () => {
    const candidates = collectLanAddresses({
      eth1: [ipv4("192.168.2.20")],
      eth0: [ipv4("192.168.1.20")],
    });
    assert.deepEqual(
      candidates.map(({ address }) => address),
      ["192.168.2.20", "192.168.1.20"],
    );
  });

  it("finds no candidates without a LAN address", () => {
    assert.deepEqual(
      collectLanAddresses({ lo: [ipv4("127.0.0.1", true)] }),
      [],
    );
  });
});
