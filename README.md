# CAPTCHA Counter

A Chrome and Firefox MV3 extension. The popup shows activity by provider and the five most active sites. Filter by day, week, month or all time. Open Export for a CSV or reset the history from either screen.

## What counts

| Provider                                         | Signals                                                                          |
| ------------------------------------------------ | -------------------------------------------------------------------------------- |
| Cloudflare Turnstile, Google reCAPTCHA, hCaptcha | Widget visibility, focus and response fields                                     |
| Cloudflare Challenge                             | Responses marked `cf-mitigated: challenge`, including full-page challenges       |
| Fastly                                           | Embedded `fastly-challenge` visibility, focus and explicit complete/error states |
| Akamai                                           | Visibility and focus of same-origin `/_sec/cp_challenge/*.htm` or `.html` frames |
| Kasada                                           | HTTP 429 responses carrying `x-kpsdk-r`                                          |
| HTTP challenge                                   | Challenge Required notices and matching Problem-Resolved responses               |

**Seen** means at least 10% of a widget entered the viewport or a challenge response arrived. **Clicked** uses first focus as a proxy, so keyboard navigation counts too. Each column counts a separate signal. One encounter can appear in several columns or under both a challenge response and an embedded widget provider.

**Solved** includes responses generated automatically. A widget counts once when its response field becomes nonempty. Clearing it allows another solve. Rotation, expiry and reset add no failures. **Failed** requires an explicit error. Older history retains the original failure counts.

Detection is best effort. Only top-level pages are scanned for widgets. Custom or disabled response fields, short-lived responses and inaccessible widgets can be missed. Akamai and Kasada detection uses heuristics. Neither reports outcomes. Cloudflare challenge pages count as seen even without a visible widget. Their headers do not indicate a solve.

## HTTP challenges

The extension reads response headers on navigations, frames and fetch/XHR through `webRequest`. It implements passive counting for [draft-authors-httpbis-challenge-problem-detail-00](https://www.ietf.org/archive/id/draft-authors-httpbis-challenge-problem-detail-00.html) using its placeholder type `https://todo.example/challenge-required`. It also reads top-level `application/problem+json` documents when the browser exposes plain JSON up to 65,536 characters.

A notice without an instance counts as seen. For up to 256 pending instances, the same tab and origin can report a solve within ten minutes. The extension never replays requests.

## Privacy and performance

Events contain an ID, hostname, provider, event type and time. Each gets its own local storage key so simultaneous writes cannot overwrite each other. Existing `captcha_events` history remains readable. Pending HTTP identifiers stay in session storage. Reset clears both histories and keeps the selected time range.

One DOM observer tracks widget changes. A single 300 ms timer runs only while response fields are present. No CAPTCHA tokens are stored or transmitted. The extension makes no network requests.

## Development

Use Node.js 24 and npm.

```sh
npm ci
npm run check
```

This checks formatting, lint, types, tests and both builds. Load `dist/chrome` as an unpacked extension or `dist/firefox/manifest.json` as a temporary add-on. Use `npm run dev:chrome` or `npm run dev:firefox` to watch files and `npm run fmt` to format them.

Tests cover missed and duplicate widget events, HTTP instance matching and expiry, simultaneous writes alongside legacy history, and CSV escaping. They use local fixtures so provider changes still need browser checks.

## License

MIT. Contributions are licensed under MIT unless explicitly stated otherwise.
