const net = require('net');
const dns = require('dns');

// Addresses that belong to this server or its private network.
const blocked = new net.BlockList();
[
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
].forEach(([address, prefix]) => blocked.addSubnet(address, prefix, 'ipv4'));

// Only global unicast IPv6 (2000::/3) is public, minus the ranges that wrap IPv4 or are reserved.
const globalV6 = new net.BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');
const reservedV6 = new net.BlockList();
[['2001::', 23], ['2001:db8::', 32], ['2002::', 16]]
  .forEach(([address, prefix]) => reservedV6.addSubnet(address, prefix, 'ipv6'));

function isPublicAddress(address) {
  const family = net.isIP(address);
  if (family === 4) return !blocked.check(address, 'ipv4');
  if (family === 6) return globalV6.check(address, 'ipv6') && !reservedV6.check(address, 'ipv6');
  return false;
}

/** Returns an error message, or null when the URL can be used for a webhook. */
function webhookUrlError(value) {
  let url;
  try { url = new URL(value); } catch { return 'Invalid URL format'; }
  if (url.protocol !== 'https:') return 'The URL must start with https://';
  if (url.username || url.password) return 'The URL must not contain a user name or password';

  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) ? !isPublicAddress(host) : /(^|\.)(localhost|local|internal)\.?$/i.test(host)) {
    return 'The URL must point to a public address';
  }
  return null;
}

/** dns.lookup that refuses private addresses, so the check also holds at connection time. */
function publicLookup(hostname, options, callback) {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err);
    if (addresses.length === 0 || !addresses.every((a) => isPublicAddress(a.address))) {
      return callback(new Error('The URL does not point to a public address'));
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
}

module.exports = { isPublicAddress, webhookUrlError, publicLookup };
