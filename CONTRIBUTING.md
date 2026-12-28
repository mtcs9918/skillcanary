# Contributing

The most useful contribution is an adversarial or real-world Skill fixture that shows a false negative or false positive.

1. Open a **Missed check** issue with the expected finding and a minimal sanitized reproduction.
2. If proposing code, add a focused fixture under `examples/` or inline in `test/analyzer.test.js`.
3. Keep rules deterministic and dependency-free.
4. Make messages explain the risk, not merely match a keyword.
5. Always mask credential-like values in evidence.
6. Run `node --test` and `node bin/skillcanary.js check examples/clean-skill --min-score 85 --fail-on medium`.

Rules should favor explainable review signals over claims of malware detection. Never add network calls to the analyzer or CLI without a separate, explicit opt-in design.
