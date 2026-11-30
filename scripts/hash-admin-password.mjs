#!/usr/bin/env node
import { webcrypto } from 'node:crypto';

const password = process.argv[2];
if (!password || password.length < 8) {
  console.error('Usage: node scripts/hash-admin-password.mjs "<password-min-8-chars>"');
  process.exit(1);
}

const encoder = new TextEncoder();
const salt = new Uint8Array(16);
webcrypto.getRandomValues(salt);
const iterations = 100000;

const keyMaterial = await webcrypto.subtle.importKey(
  'raw',
  encoder.encode(password),
  'PBKDF2',
  false,
  ['deriveBits']
);
const bits = await webcrypto.subtle.deriveBits(
  { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
  keyMaterial,
  256
);

const toHex = (b) => Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('');
console.log(`pbkdf2_sha256$${iterations}$${toHex(salt)}$${toHex(new Uint8Array(bits))}`);

