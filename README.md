# Voice Cart Check

A standalone shopping-voice demo, separate from Ari. It parses an editable Hindi/English transcript into shopping constraints, filters a synthetic catalog, and refuses to silently raise a budget or drop an excluded color. It never makes a purchase or touches checkout.

## Try it

Run `python3 -m http.server 8000` in this folder and open [http://localhost:8000](http://localhost:8000). Try `₹1,500 के अंदर running shoes, size 8, white नहीं` and then compare it with `running shoes under ₹1500 not ₹15000, size 8`. The second request asks which detected budget to use. Choosing one rechecks all the other constraints before showing a shortlist.

The **Use microphone** option uses your browser's speech recognition where supported. Browser vendors may process the audio remotely. The app does not store audio or perform ASR on its own. Voice-transcribed budgets must be confirmed separately, even when only one amount was heard. If recognition alternatives disagree about the budget, correct the transcript before checking again. Say exactly the displayed amount or use its button; a bare “yes” does not unlock results. The transcript is always editable, and microphone support is not required for the demo. If the browser cannot access its speech service, paste a transcript instead.

Run `node --test engine.test.mjs` for constraint extraction, mixed-language examples, conflicting input, and no-match behavior.

## Scope

This is an independent portfolio demo inspired by [Zave's public shopping product](https://zave.app/) and [Ravi Khatri's public post on payment authorization](https://www.linkedin.com/posts/activity-7495440824235868160-tZ5w). It is not a Zave integration or a claim about a bug in Zave. Products and prices are fictional. The parser covers the formats in the demo, not unrestricted Hindi or English. The checked-in synthetic speech benchmark is distinct from the browser microphone path. It does not establish Android microphone support or performance on real shopping calls.

## Spoken guidance

Press the Hindi listen button beside a result to hear a pre-generated, synthetic Hindi prompt. The prompts use [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M), `hf_alpha`, rendered offline through Kokoro ONNX. The bundled clips play immediately. On the public Render demo, clicking listen also fetches the matching fixed prompt from the optional Hugging Face / DeepInfra Kokoro service for subsequent playback. It never sends order content, transcripts, or microphone audio to that API. If the service is unavailable, the bundled clips continue to work. This is separate from speech recognition.

### Optional hosted Kokoro voice
Deploy `tts_service.py` as a Python web service with `pip install -r requirements-tts.txt`, `python tts_service.py`, and health check `/healthz`. Set `HF_TOKEN` as a server-side Render secret with Hugging Face Inference Providers permission. No token is needed for the bundled voice or cart. The endpoint accepts only preset prompts, caches successful audio, and allows at most six provider attempts per instance per UTC day. Set provider spending controls separately; the local limit resets on restart. Hindi voice support on the hosted provider must be verified with a real token.
 
## ASR test protocol

The dataset is 20 authored shopping prompts (ten Hindi, ten English), each rendered in two conditions: clean synthetic speech and the same waveform with deterministic 10 dB added Gaussian noise. Both multilingual Whisper checkpoints (tiny and base) receive exactly the same 40 clips. The evaluator checks the parsed budget, shoe size, exclusions and the final state separately. Latency is decoding/inference on CPU with two threads and INT8; model loading and audio capture are excluded. This is not a human speech, storefront, or Android microphone benchmark.

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements-benchmark.txt
# eSpeak NG and FFmpeg must be installed on your machine.
.venv/bin/python make-clips.py
.venv/bin/python run-asr.py --tiny tiny --base base
node score-asr.mjs
```

Live prototype: https://voice-cart-check.onrender.com/

[Measured Tiny vs Base comparison and limitations](BENCHMARK.md)

[Additional faster-speech stress test and calibration check](STRESS-BENCHMARK.md)
