# Voice Cart Check

A standalone shopping-voice demo, separate from Ari. It parses an editable Hindi/English transcript into shopping constraints, filters a synthetic catalog, and refuses to silently raise a budget or drop an excluded color. It never makes a purchase or touches checkout.

## Try it

Run `python3 -m http.server 8000` in this folder and open [http://localhost:8000](http://localhost:8000). Try `₹1,500 के अंदर running shoes, size 8, white नहीं` and then compare it with `running shoes under ₹1500 not ₹15000, size 8`. The second request asks for clarification.

The **Use microphone** option uses your browser's speech recognition where supported. Browser vendors may process the audio remotely. The app does not store audio or perform ASR on its own. The transcript is always editable, and microphone support is not required for the demo. If the browser cannot access its speech service, paste a transcript instead.

Run `node --test engine.test.mjs` for constraint extraction, mixed-language examples, conflicting input, and no-match behavior.

## Scope

This is an independent portfolio demo inspired by [Zave's public shopping product](https://zave.app/) and [Ravi Khatri's public post on payment authorization](https://www.linkedin.com/posts/activity-7495440824235868160-tZ5w). It is not a Zave integration or a claim about a bug in Zave. Products and prices are fictional. The parser covers the formats in the demo, not unrestricted Hindi or English. No model comparison or speech-accuracy benchmark has been run. A proper follow-up would compare ASR models on separately collected, consented speech clips and report budget, size, and negation errors separately.
