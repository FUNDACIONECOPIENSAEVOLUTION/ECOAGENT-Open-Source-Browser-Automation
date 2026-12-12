import unittest
from unittest.mock import patch
import recovery_linux as r
class RecoveryTests(unittest.TestCase):
    def test_redaction(self):
        raw="secret sk-EXAMPLE token 401 invalid_api_key 429 tunnel_private"
        data=r.markers(raw)
        self.assertTrue(data["invalid_api_key"])
        self.assertTrue(data["http_401"])
        self.assertTrue(data["http_429"])
        self.assertNotIn("sk-EXAMPLE",str(data))
    def test_dynamic_ports(self):
        s='LISTEN 0 4096 127.0.0.1:57278 0.0.0.0:* users:(("tunnel-client",pid=123,fd=5))\nLISTEN 0 128 127.0.0.1:8080 0.0.0.0:* users:(("node",pid=1234,fd=6))\nLISTEN 0 128 0.0.0.0:3000 0.0.0.0:* users:(("tunnel-client",pid=123,fd=7))'
        self.assertEqual(r.ports_for([123],s),[(123,57278,False)])
    def test_no_credential_request(self):
        with patch.object(r.urllib.request,"build_opener") as op:
            self.assertIsNone(r.models_status(""))
            self.assertIsNone(r.models_status("invalid\nkey"))
            op.assert_not_called()
    def test_running_tunnel_refused(self):
        with patch.object(r,"tunnel_pids",return_value=[123]),patch.object(r.getpass,"getpass") as prompt:
            with self.assertRaises(SystemExit):r.connect()
            prompt.assert_not_called()
    def test_tunnel_id(self):
        self.assertIsNotNone(r.ID.fullmatch("tunnel_"+"a"*32))
        self.assertIsNone(r.ID.fullmatch("tunnel_bad"))
        self.assertIsNone(r.ID.fullmatch("https://example.com"))
    def test_no_redirect(self):
        self.assertIsNone(r.NoRedirect().redirect_request(None,None,None,None,None,None))
if __name__=="__main__":unittest.main()
