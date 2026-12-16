import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { classifyStatus, decideRecovery, COOLDOWN_MS } from '../scripts/native-watchdog-policy.mjs';

const now = Date.parse('2026-12-16T12:00:00Z');
const decide = (output, prior = null, t = now, exitCode = 0) =>
  decideRecovery({ output, exitCode, prior, now: t });

test('ready never reconnects and clears old outage budget', () => {
  assert.deepEqual(decide('status: ready', { attempts: 2, blocked: true, lastAttemptUtc: new Date(now).toISOString() }),
    { action: 'hold', status: 'ready', attempts: 0, blocked: false, lastAttemptUtc: null });
});

test('ambiguous or failed status never causes connect', () => {
  for (const s of ['not ready', 'ready: false', 'connecting', 'unknown', 'stopped; previous ready', 'not disconnected', 'Please stop this runtime', 'status: stopped\nstatus: ready', '']) {
    assert.equal(decide(s).action, 'hold', s);
  }
  assert.equal(decide('status: disconnected', null, now, 1).action, 'hold');
});

test('explicit 429, authorization, quota and terminated session stop across ticks', () => {
  for (const [text, reason] of [['HTTP 429', 'rate_limited'], ['HTTP 401', 'authorization'],
    ['forbidden', 'authorization'], ['429 insufficient_quota', 'quota'],
    ['SSE probe returned 404', 'session_review'], ['Session terminated', 'session_review']]) {
    const state = decide('previous ready; ' + text);
    assert.equal(state.status, reason);
    assert.equal(state.blocked, true);
    assert.equal(decide('disconnected', state, now + COOLDOWN_MS).action, 'hold');
  }
});

test('two persisted attempts and five minute minimum cooldown per outage', () => {
  const first = decide('status: disconnected');
  assert.equal(first.action, 'connect');
  assert.equal(first.attempts, 1);
  assert.equal(decide('stopped', first, now + COOLDOWN_MS - 1).status, 'cooldown');
  const second = decide('stopped', first, now + COOLDOWN_MS);
  assert.equal(second.attempts, 2);
  assert.equal(second.action, 'connect');
  const third = decide('stopped', second, now + 2 * COOLDOWN_MS);
  assert.equal(third.status, 'manual_review_required');
  assert.equal(third.action, 'hold');
});

test('corrupt or legacy failed state is fail-closed, legacy ready is compatible', () => {
  for (const prior of [{}, {status:'connect_failed'}, {attempts:1,blocked:false,lastAttemptUtc:'invalid'},
    {attempts:1,blocked:false,lastAttemptUtc:new Date(now+1).toISOString()}]) {
    assert.equal(decide('disconnected', prior).action, 'hold');
  }
  assert.equal(decide('disconnected', { status:'ready' }).action, 'connect');
});

test('classification exposes only fixed labels', () => {
  assert.equal(classifyStatus('secret synthetic key HTTP 429', 1), 'rate_limited');
  assert.equal(classifyStatus('x'.repeat(262145), 0), 'ambiguous');
  assert.ok(!JSON.stringify(decide('private synthetic token HTTP 429')).includes('private'));
});

test('CLI consumes JSON over stdin and emits only the sanitized decision', () => {
  const script = fileURLToPath(new URL('../scripts/native-watchdog-policy.mjs', import.meta.url));
  const r = spawnSync(process.execPath, [script], { input: JSON.stringify({output:'secret example HTTP 429',exitCode:1,now}), encoding:'utf8' });
  assert.equal(r.status, 0);
  assert.equal(JSON.parse(r.stdout).status, 'rate_limited');
  assert.ok(!r.stdout.includes('secret'));
  const bad = spawnSync(process.execPath, [script], { input: 'private malformed input', encoding:'utf8' });
  assert.equal(bad.status, 1);
  assert.ok(!bad.stderr.includes('private'));
});
