// SPDX-License-Identifier: MIT
// P4 prototype: synthetic files only, no MCP or production integration.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, writeFile, readFile, rm, link, open, readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

// Publish a verified staging file without replacing an existing destination.
// Hard link is atomic and fails closed on unsupported filesystems.
// Only exercised in a private temporary directory; not a general path API.
async function publishFixture(staging, destination, expected, maxBytes = 1024 * 1024) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 0) throw new Error('invalid size limit');
  if (!/^[a-f0-9]{64}$/.test(expected)) throw new Error('invalid checksum');
  // Independent snapshot in a trusted private fixture directory.
  // Never link the caller's mutable staging inode to the destination.
  const dir = await mkdtemp(join(dirname(destination), '.verified-'));
  const snapshot = join(dir, 'snapshot');
  try {
    const hash = createHash('sha256');
    let bytes = 0;
    const output = await open(snapshot, 'wx', 0o600);
    try {
      for await (const chunk of createReadStream(staging)) {
        if (chunk.length > maxBytes - bytes) throw new Error('size limit exceeded');
        let offset = 0;
        while (offset < chunk.length) {
          const {bytesWritten} = await output.write(chunk, offset, chunk.length - offset);
          if (bytesWritten === 0) throw new Error('short write');
          offset += bytesWritten;
        }
        bytes += chunk.length;
        hash.update(chunk);
      }
    } finally {
      await output.close();
    }
    if (hash.digest('hex') !== expected) throw new Error('checksum mismatch');
    await link(snapshot, destination);
  } finally {
    await rm(dir, {recursive:true, force:true});
  }
}
async function fixture(fn) {
  const dir = await mkdtemp(join(tmpdir(), 'ecoagent-integrity-'));
  try { await fn(join(dir, 'download.part'), join(dir, 'download.bin')); }
  finally { await rm(dir, {recursive:true, force:true}); }
}
test('P4 fixture: verified bytes can be published', () => fixture(async (part, dest) => {
  const bytes = Buffer.from('synthetic download');
  await writeFile(part, bytes, {flag:'wx'});
  await publishFixture(part, dest, digest(bytes));
  assert.deepEqual(await readFile(dest), bytes);
}));
test('P4 fixture: corrupted partial download never publishes', () => fixture(async (part, dest) => {
  await writeFile(part, 'partial', {flag:'wx'});
  await assert.rejects(publishFixture(part, dest, digest('complete')), /checksum mismatch/);
  await assert.rejects(readFile(dest), {code:'ENOENT'});
  assert.equal(await readFile(part,'utf8'), 'partial');
}));
test('P4 fixture: existing destination survives attempted publication', () => fixture(async (part, dest) => {
  await writeFile(part, 'new', {flag:'wx'});
  await writeFile(dest, 'old', {flag:'wx'});
  await assert.rejects(publishFixture(part, dest, digest('new')), {code:'EEXIST'});
  assert.equal(await readFile(dest,'utf8'), 'old');
}));
test('P4 fixture: invalid checksum fails closed', () => fixture(async (part, dest) => {
  await writeFile(part, 'new', {flag:'wx'});
  await assert.rejects(publishFixture(part, dest, 'invalid'), /invalid checksum/);
  await assert.rejects(readFile(dest), {code:'ENOENT'});
}));

test('P4 fixture: concurrent publishers cannot replace each other', () => fixture(async (part, dest) => {
  const other = part + '.other';
  await writeFile(part, 'first', {flag:'wx'});
  await writeFile(other, 'second', {flag:'wx'});
  const results = await Promise.allSettled([
    publishFixture(part, dest, digest('first')),
    publishFixture(other, dest, digest('second'))
  ]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  const loser = results.find(r => r.status === 'rejected');
  assert.equal(loser.reason.code, 'EEXIST');
  assert.equal(await readFile(dest, 'utf8'),
    results[0].status === 'fulfilled' ? 'first' : 'second');
  assert.equal(await readFile(part, 'utf8'), 'first');
  assert.equal(await readFile(other, 'utf8'), 'second');
}));
test('P4 fixture: missing staging file cannot publish', () => fixture(async (part, dest) => {
  await assert.rejects(publishFixture(part, dest, digest('missing')), {code:'ENOENT'});
  await assert.rejects(readFile(dest), {code:'ENOENT'});
}));

test('P4 fixture: later staging writes cannot change published bytes', () => fixture(async (part, dest) => {
  await writeFile(part, 'verified', {flag:'wx'});
  await publishFixture(part, dest, digest('verified'));
  await writeFile(part, 'changed');
  assert.equal(await readFile(dest, 'utf8'), 'verified');
}));

test('P4 fixture: failed verification removes private snapshot directory', () => fixture(async (part, dest) => {
  await writeFile(part, 'partial', {flag:'wx'});
  await assert.rejects(publishFixture(part, dest, digest('complete')), /checksum mismatch/);
  assert.deepEqual(await readdir(dirname(dest)), ['download.part']);
}));
test('P4 fixture: successful publication removes private snapshot directory', () => fixture(async (part, dest) => {
  await writeFile(part, 'complete', {flag:'wx'});
  await publishFixture(part, dest, digest('complete'));
  assert.deepEqual((await readdir(dirname(dest))).sort(), ['download.bin', 'download.part']);
}));

// Per-copy logical byte limit; aggregate disk quota remains separate.
test('P4 fixture: exact size limit permits publication', () => fixture(async (part, dest) => {
  await writeFile(part, 'abcd', {flag:'wx'});
  await publishFixture(part, dest, digest('abcd'), 4);
  assert.equal(await readFile(dest, 'utf8'), 'abcd');
}));
test('P4 fixture: oversized snapshot is rejected and cleaned', () => fixture(async (part, dest) => {
  await writeFile(part, 'abcde', {flag:'wx'});
  await assert.rejects(publishFixture(part, dest, digest('abcde'), 4), /size limit exceeded/);
  assert.deepEqual(await readdir(dirname(dest)), ['download.part']);
}));
test('P4 fixture: invalid size limits fail closed', () => fixture(async (part, dest) => {
  await writeFile(part, 'a', {flag:'wx'});
  for (const limit of [-1, NaN, Infinity, 1.5]) {
    await assert.rejects(publishFixture(part, dest, digest('a'), limit), /invalid size limit/);
  }
  assert.deepEqual(await readdir(dirname(dest)), ['download.part']);
}));

test('P4 fixture: multi-chunk oversized source is rejected and cleaned', () => fixture(async (part, dest) => {
  const data = Buffer.alloc(150000, 65);
  await writeFile(part, data, {flag:'wx'});
  await assert.rejects(publishFixture(part, dest, digest(data), 70000), /size limit exceeded/);
  assert.deepEqual(await readdir(dirname(dest)), ['download.part']);
  assert.deepEqual(await readFile(part), data);
}));
test('P4 fixture: empty source fits zero byte limit', () => fixture(async (part, dest) => {
  await writeFile(part, '', {flag:'wx'});
  await publishFixture(part, dest, digest(''), 0);
  assert.equal((await readFile(dest)).length, 0);
}));

// In-process logical reservation budget for synthetic publications only.
// Counts reserved maximum bytes and committed bytes, not physical disk usage.
// No cross-process, restart, or external-writer guarantees.
function fixtureBudget(limit) {
  if (!Number.isSafeInteger(limit) || limit < 0) throw new Error('invalid quota');
  let used = 0;
  return {
    async publish(part, dest, expected, reservation) {
      if (!Number.isSafeInteger(reservation) || reservation < 0)
        throw new Error('invalid reservation');
      if (reservation > limit - used) throw new Error('quota exceeded');
      used += reservation;
      try {
        await publishFixture(part, dest, expected, reservation);
      } catch (error) {
        used -= reservation;
        throw error;
      }
      // Conservatively retain the full reservation on success.
    }
  };
}
test('P4 fixture: concurrent reservations cannot exceed aggregate budget', () => fixture(async (part, dest) => {
  await writeFile(part, 'abcd', {flag:'wx'});
  const budget = fixtureBudget(4);
  const results = await Promise.allSettled([
    budget.publish(part, dest, digest('abcd'), 4),
    budget.publish(part, dest + '.other', digest('abcd'), 4)
  ]);
  assert.equal(results[0].status, 'fulfilled');
  assert.equal(results[1].status, 'rejected');
  assert.match(results[1].reason.message, /quota exceeded/);
  assert.equal(await readFile(dest, 'utf8'), 'abcd');
  assert.deepEqual((await readdir(dirname(dest))).sort(), ['download.bin', 'download.part']);
}));
test('P4 fixture: failed publication releases reservation', () => fixture(async (part, dest) => {
  await writeFile(part, 'abcd', {flag:'wx'});
  const budget = fixtureBudget(4);
  await assert.rejects(budget.publish(part, dest, digest('wrong'), 4), /checksum mismatch/);
  await budget.publish(part, dest, digest('abcd'), 4);
  await assert.rejects(budget.publish(part, dest + '.other', digest('abcd'), 1), /quota exceeded/);
}));
test('P4 fixture: invalid reservations cannot corrupt budget', () => fixture(async (part, dest) => {
  await writeFile(part, 'a', {flag:'wx'});
  const budget = fixtureBudget(1);
  for (const n of [-1, NaN, Infinity, 0.5])
    await assert.rejects(budget.publish(part, dest, digest('a'), n), /invalid reservation/);
  await budget.publish(part, dest, digest('a'), 1);
}));
