"""Bounded recovery of a locally approved foreground transport, never application jobs."""
import datetime
import email.utils
import re


def classify(text, now=None):
    def result(reason, wait=None):
        return dict(reason=reason, wait=wait)
    if re.search(r'invalid_api_key|\b401\b|\b403\b|unauthori[sz]ed|forbidden|permission denied', text, re.I):
        return result('authorization')
    if re.search(r'insufficient_quota|billing_hard_limit', text, re.I):
        return result('quota')
    if re.search(r'\b429\b|rate.limit', text, re.I):
        raw = re.findall(r'(?im)retry-after["\s:=]+([^\r\n]+)', text)
        wait = 15
        if raw:
            value = raw[-1].strip(' "\t')
            try:
                if re.fullmatch(r'\d+', value):
                    wait = int(value)
                else:
                    t = email.utils.parsedate_to_datetime(value)
                    wait = int((t - (now or datetime.datetime.now(datetime.timezone.utc))).total_seconds()) + 1
            except (TypeError, OverflowError, ValueError):
                return result('retry_after_unknown')
        return result('rate_limited', max(wait, 1) if wait <= 120 else None)
    if re.search(r'session (?:terminated|expired)|invalid session id', text, re.I):
        return result('session_terminated', 3)
    if re.search(r'ECONNRESET|ETIMEDOUT|DNS resolution failed|network_error|connection reset|\b50[234]\b', text, re.I):
        return result('transport', 5)
    return result('unclassified')


def retry_delay(diagnosis, retries):
    if retries >= 2 or diagnosis['wait'] is None:
        return None
    return max(diagnosis['wait'], 5 * 2 ** retries)
