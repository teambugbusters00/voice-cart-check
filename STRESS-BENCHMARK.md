# Voice Cart Check: faster-speech stress test

Neither tested Whisper checkpoint is ready to drive this cart without review. On faster clean synthetic speech, Base extracted the exact maximum budget more often than Tiny. With added noise, neither extracted a correct budget. The app requires explicit confirmation for speech-derived budgets rather than treating a transcription score as permission.

| Whisper model | Synthetic condition | Budget | Size | Exclusions | CPU p50 / p95 |
|---|---|---:|---:|---:|---:|
| Tiny | 1.22× speed | 1/19 | 1/16 | 3/20 | 1.48 / 2.28 s |
| Tiny | 1.22× + noise | 0/19 | 0/16 | 0/20 | 2.05 / 2.69 s |
| Base | 1.22× speed | 6/19 | 1/16 | 1/20 | 2.95 / 5.88 s |
| Base | 1.22× + noise | 0/19 | 0/16 | 0/20 | 2.93 / 6.60 s |

Twenty original Hindi or English synthetic prompts, transformed into 40 additional variants; these are **not** new speakers, real accents, or 40 independent utterances. Each model saw the same variants. The noisy variants were time-stretched from the source with 10 dB added Gaussian noise. The benchmark runs offline on CPU INT8 with two threads, known language, beam 1 and a common 40-token decoding cap. Latency excludes model loading, warm-up, mic capture, and network. No metered ASR API was called; hardware costs and hosted API costs were not measured. The browser uses a separate speech recognizer, so these numbers are not browser or Android accuracy.

## Can a model score replace confirmation?

No evidence here supports that. A prompt-level split kept each original utterance and both of its variants together. Threshold candidates used mean Whisper segment log-probability, **not a calibrated probability of a correct budget**. Tiny yielded no parseable budgets on the 20 calibration clips, and Base yielded only two. No extra cutoff was selected. On the 20-clip holdout, the parser extracted one budget for Tiny and four for Base; all five were correct, which shows low coverage, not reliable calibration. No cutoff was shipped. Next evaluation: consented human speech with distinct speakers held out, sparse and mixed-language amounts, and realistic background noise.

The browser keeps the cart blocked until the user confirms the displayed amount. Conflicting recognition alternatives require transcript correction. A second spoken amount must match one of the displayed candidates, and recognition alternatives for that second utterance must agree. A bare “yes” is not accepted; tap and text remain available. Product constraints still apply; no money moves.

```sh
# First generate benchmark-audio as described in BENCHMARK.md.
python extend-audio.py
python run-asr.py --audio benchmark-stress --tiny tiny --base base --out stress-raw.json
node score-stress.mjs stress-raw.json
```

[Raw model outputs](stress-raw.json) · [Aggregated results and cutoff check](stress-results.json) · [Original benchmark](BENCHMARK.md)
