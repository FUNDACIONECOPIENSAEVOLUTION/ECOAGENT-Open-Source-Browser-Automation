// Pure Windows watchdog decisions. No network, process, credential or filesystem changes.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const MAX_ATTEMPTS = 2;
export const COOLDOWN_MS = 5 * 60_000;

export function classifyStatus(output, exitCode) {
  const text = String(output ?? '');
  if (text.length > 262144) return 'ambiguous';
  // Explicit service rejection takes precedence over historical "ready" messages.
  if (/insufficient_quota|billing_hard_limit/i.test(text)) return 'quota';
  if (/invalid_api_key|\b(?:401|403)\b|unauthori[sz]ed|forbidden|permission denied/i.test(text)) return 'authorization';
  if (/\b429\b|rate.limit/i.test(text)) return 'rate_limited';
  if (/\b404\b|session (?:terminated|expired)|invalid session id/i.test(text)) return 'session_review';
  if (exitCode !== 0) return 'ambiguous';
  if (/\b(?:not\s+ready|unready|connecting|starting|reconnecting)\b|\bready\s*[:=]\s*false\b/i.test(text)) return 'ambiguous';
  // Require an unambiguous status field or standalone state, not prose
  // mentioning a previous outage or an instruction to stop a running runtime.
  const observed = new Set(Array.from(text.matchAll(
    /^[ \t]*(?:(?:runtime[ \t]+)?(?:state|status)[ \t]*[:=][ \t]*)?(ready|disconnected|stopped|not running)[ \t]*\r?$/gim
  ), match => match[1].toLowerCase() === 'ready' ? 'ready' : 'disconnected'));
  if (observed.size !== 1) return 'ambiguous';
  return [...observed][0];
}

const terminal = new Set(['quota', 'authorization', 'rate_limited', 'session_review']);

function parsePrior(prior, now) {
  if (prior == null) return { attempts: 0, blocked: false, lastAttemptUtc: null };
  // The old status format had no budget. Preserve a previous successful state,
  // but do not assume an old failure means a new retry budget.
  if (prior.attempts === undefined && ['ready', 'reconnected'].includes(prior.status)) {
    return { attempts: 0, blocked: false, lastAttemptUtc: null };
  }
  if (!Number.isInteger(prior.attempts) || prior.attempts < 0 ||
      prior.attempts > MAX_ATTEMPTS || typeof prior.blocked !== 'boolean') {
    return { attempts: MAX_ATTEMPTS, blocked: true, lastAttemptUtc: null };
  }
  const parsed = Date.parse(prior.lastAttemptUtc);
  if (prior.attempts > 0 && (!Number.isFinite(parsed) || parsed > now)) {
    return { attempts: MAX_ATTEMPTS, blocked: true, lastAttemptUtc: null };
  }
  return { attempts: prior.attempts, blocked: prior.blocked,
    lastAttemptUtc: prior.attempts ? new Date(parsed).toISOString() : null };
}

export function decideRecovery({ output, exitCode, prior = null, now = Date.now() }) {
  if (!Number.isFinite(now)) throw new Error('Invalid clock');
  const status = classifyStatus(output, exitCode);
  if (status === 'ready') return { action: 'hold', status: 'ready', attempts: 0, blocked: false, lastAttemptUtc: null };
  const state = parsePrior(prior, now);
  if (terminal.has(status)) return { action: 'hold', status, ...state, blocked: true };
  if (state.blocked || state.attempts >= MAX_ATTEMPTS) {
    return { action: 'hold', status: 'manual_review_required', ...state, blocked: true };
  }
  if (status !== 'disconnected') return { action: 'hold', status: 'ambiguous_status', ...state };
  if (state.attempts && now - Date.parse(state.lastAttemptUtc) < COOLDOWN_MS) {
    return { action: 'hold', status: 'cooldown', ...state };
  }
  return { action: 'connect', status: 'attempt_started', attempts: state.attempts + 1,
    blocked: false, lastAttemptUtc: new Date(now).toISOString() };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const input = JSON.parse(readFileSync(0, 'utf8').replace(/^\uFEFF/, ''));
    const result = input.operation === 'classify'
      ? { status: classifyStatus(input.output, input.exitCode) }
      : decideRecovery(input);
    process.stdout.write(JSON.stringify(result));
  } catch {
    process.stderr.write('Watchdog policy failed; no diagnostic content emitted.\n');
    process.exitCode = 1;
  }
}
