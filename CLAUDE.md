# Project Agent Guidelines

## Modern Web Guidance (`modern-web-guidance`)
- **Browser Support:** Target Baseline Widely Available features. Allow Newly Available features only when feature-detected with a lightweight native fallback (<= 20 lines, zero external polyfills or dependencies).
- **Scope:** Apply `modern-web-guidance` only to frontend files (`index.html`, `views/cv.html`, `assets/css/`, `assets/js/`). Do not trigger it for `cv.json`, `featured.json`, `services.json`, `schema/`, or `scripts/`.
- **Minimal Spending:** Run 1 focused `search` (2–5 words), then 1 batched `retrieve "<id1>,<id2>"`. Avoid `list` unless `search` + 1 rephrase returns nothing. Do not run `legacy-scan` for targeted edits.
