import dns from 'node:dns';
import { BlockList } from 'node:net';
import { isPublicName } from '../site/assets/scripts/entry.js';

/** Numbers of this computer, of local networks, and of other ranges that hold no public site or wrap another number. */
const PRIVATE = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
])
  PRIVATE.addSubnet(network, prefix, 'ipv4');
for (const [network, prefix] of [
  ['::', 96],
  ['::ffff:0:0:0', 96],
  ['64:ff9b::', 96],
  ['64:ff9b:1::', 48],
  ['100::', 64],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['fc00::', 7],
  ['fe80::', 10],
  ['fec0::', 10],
  ['ff00::', 8],
])
  PRIVATE.addSubnet(network, prefix, 'ipv6');

/**
 * True when a request to an address goes to a public host. The name is resolved too, because a public
 * name can stand for a private number. A host can still give another number to the request that follows,
 * so this stops mistakes and plain tricks, and not every attack.
 *
 * @param {string} url
 */
export async function leadsToPublicHost(url) {
  const { protocol, hostname } = new URL(url);
  if (!/^https?:$/.test(protocol) || !isPublicName(hostname)) return false;
  const numbers = await dns.promises.lookup(hostname, { all: true });
  return numbers.every(({ address, family }) => !PRIVATE.check(address, family === 6 ? 'ipv6' : 'ipv4'));
}
