import unittest
from unittest.mock import Mock
from tts_service import MODEL, PROMPTS, Speech


class SpeechTest(unittest.TestCase):
    def test_missing_token_and_arbitrary_text(self):
        client = Mock()
        speech = Speech(make_client=client)
        self.assertEqual(speech.audio("verify")[0], 503)
        self.assertEqual(speech.audio("free input")[0], 404)
        client.assert_not_called()

    def test_provider_contract_and_cache(self):
        client = Mock()
        client.return_value.text_to_speech.return_value = b"ID3valid"
        app = Speech("test", make_client=client)
        self.assertEqual(app.audio("verify"), (200, "audio/mpeg", b"ID3valid"))
        self.assertEqual(app.audio("verify")[0], 200)
        client.assert_called_once_with(provider="deepinfra", api_key="test", timeout=8)
        client.return_value.text_to_speech.assert_called_once_with(
            PROMPTS["verify"], model=MODEL, extra_body={"voice": "hf_alpha", "response_format": "mp3"},
        )

    def test_failure_limit_and_day_reset(self):
        client = Mock()
        client.return_value.text_to_speech.side_effect = RuntimeError("private")
        date = [1]
        app = Speech("test", make_client=client, now=lambda: date[0])
        for i in range(6):
            self.assertEqual(app.audio("clarify"), (502, "", b""))
        self.assertEqual(app.audio("clarify")[0], 429)
        date[0] += 1
        self.assertEqual(app.audio("clarify")[0], 502)
