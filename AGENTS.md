# Development preferences

- Use GPT-6.3 Astra and Claude Opus 5.5 as development partners. Give Opus substantial implementation and test ownership alongside Astra when the work splits cleanly. Get independent perspectives from different providers before consequential decisions.
- Use GPT-6.2 Sol and Gemini 4 Hydrogen for additional work where useful. No other Gemini models. Use only existing subscription access, with no paid extras, API credits or Claude Fable.
- Set effort explicitly for each delegation and pass these constraints to agents that can delegate. Cap Astra, Claude and other models at high, except Sol may use max and Hydrogen may use xhigh. Never use ultra.
- Commit often. The repo is public at https://github.com/Hy-Spark/arithmetic-trainer, and GitHub Pages serves `main` at https://hy-spark.github.io/arithmetic-trainer/. After committing working changes, run `git push` so the live site updates. Push only `main` to `origin`, never force-push, and push only after the checks pass. Ask before publishing anywhere else.
