import unittest
from datetime import datetime, timezone
from runtime_policy_linux import classify, retry_delay
from unittest.mock import patch
import recovery_linux as r


class Runtime(unittest.TestCase):
    def test_auth_and_quota_stop(self):
        for body in ('401', '403 429','invalid_api_key','429 insufficient_quota','unknown'):
            self.assertIsNone(retry_delay(classify(body), 0))

    def test_retry_after(self):
        self.assertEqual(retry_delay(classify('HTTP 429 Retry-After: 34'), 1),34)
        now=datetime(2026,1,1,tzinfo=timezone.utc)
        self.assertEqual(classify('429 Retry-After: Thu, 01 Jan 2026 00:00:24 GMT',now)['wait'],25)
        for value in ('321', 'tomorrow'):
            self.assertIsNone(retry_delay(classify('429 Retry-After: '+value),0))

    def test_session_bound(self):
        d=classify('32600 Session terminated')
        self.assertEqual(d['reason'],'session_terminated')
        self.assertEqual([retry_delay(d,i) for i in range(3)],[5,10,None])
        self.assertEqual(classify('502')['reason'],'transport')

    def test_process_restart_budget(self):
        with patch.object(r,'tunnel_pids',return_value=[]),patch.object(r,'run_once',return_value=(1,classify('429'))) as run,patch.object(r.time,'sleep') as wait:
            self.assertEqual(r.supervise(None,None,{}),1)
            self.assertEqual(run.call_count,3)
            self.assertEqual(wait.call_count,2)

    def test_no_restart_after_success(self):
        with patch.object(r,'tunnel_pids',return_value=[]),patch.object(r,'run_once',return_value=(0,classify('429'))) as run:
            self.assertEqual(r.supervise(None,None,{}),0)
            self.assertEqual(run.call_count,1)
