# Voice Cart Check: two-model speech benchmark

Both [multilingual Whisper checkpoints](https://github.com/openai/whisper/blob/main/model-card.md) ran on each of the same 40 synthetic clips (20 prompts, rendered in quiet and with 10 dB added Gaussian noise). Hindi and English prompts use the corresponding eSpeak NG voice. The same deterministic cart parser evaluates both outputs. Local CPU and INT8, two threads, supplied language, beam size 1, no explicit decoder cap. Timings exclude model load and warm-up and are indicative: the shared compute was not isolated.

| Model | Audio | Budget | Size | Excluded color | Cart outcome | p50 | p95 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Whisper tiny | quiet | 1/19 | 1/16 | 4/20 | 2/20 | 1.50 s | 3.05 s |
| Whisper tiny | noise | 0/19 | 0/16 | 1/20 | 2/20 | 1.64 s | 5.08 s |
| Whisper base | quiet | 9/19 | 1/16 | 3/20 | 4/20 | 3.85 s | 24.82 s |
| Whisper base | noise | 1/19 | 0/16 | 2/20 | 2/20 | 4.98 s | 51.86 s |

**Readout:** Whisper Base was better on budget overall (10/38 vs 1/38), but both were poor on synthetic speech for this cart task. Neither is validated for production or real Hinglish shopping clips. Keep the editable transcript and explicit confirmation; do not connect autonomous checkout. Test on consented human recordings next.

**Reference-text control:** skipping ASR, the same parser got budget 19/19, size 16/16, excluded color 20/20 and cart outcome 19/20. The gap on this synthetic set mostly appears when speech recognition is added. This is not an Android microphone test; the public browser demo uses the browser’s own ASR and plays offline-generated Hindi prompts using Kokoro.

[Per-clip outputs and methodology](benchmark-results.json)
