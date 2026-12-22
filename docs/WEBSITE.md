# KickMod showcase

## Build and preview

Run these commands from the project root. With the included social image, the standard build uses only Node built-ins. The site was generated with Node 24.

```powershell
node scripts/build-website.mjs
python -m http.server 8080 --bind 127.0.0.1 --directory website
```

Open [the local site](http://127.0.0.1:8080/). The pages use root-relative URLs. Serve the contents of `website/` at the origin root, including `privacy/`, `changelog/`, `badges/`, `api/` and `fonts/`. Serve `404.html` with HTTP status 404 for missing routes. Enable server compression for HTML, CSS, JS and SVG where available. No server-side JavaScript, presence server or external font service is required.

## Social previews and search

Run `node scripts/build-website.mjs --preview` after changing the logo, fonts, homepage ribbon or card layout. This renders `website/og-preview.png` at 1200 × 630 using Playwright and installed Chrome. The build also renders it if the file is absent. Edit the card in `scripts/showcase/preview.mjs`.

The generator writes the canonical URLs, Open Graph and X tags, plus SoftwareApplication JSON-LD on the homepage and WebPage JSON-LD on the four public subpages. The sitemap uses the modification dates of the generated HTML files. Unchanged pages retain their dates on rebuild. The 404 page stays out of the sitemap and has a `noindex` directive.

## Editing

- Edit the shared shell and page generation in `scripts/build-website.mjs`, the overview in `scripts/showcase/overview.mjs`, and the helpers in `scripts/showcase/components.mjs`. Rebuild after editing templates. The six HTML documents in `website/` are generated.
- Edit English and Russian pairs in `scripts/showcase/copy.mjs` and `scripts/showcase/policy.mjs`. The latter preserves existing section links such as `/privacy/#ru-server`. Review the policy against `PRIVACY_POLICY.md`, the manifest, storage calls, network requests and presence server when behavior changes.
- The build reads the first five entries of `pages/options/options-updates.js` and verifies the expected versions against the release list and `manifest.json`. The install menu links to the Chrome and Firefox stores. Edge and Opera are disabled until their listings are available. Update store URLs in `scripts/showcase/components.mjs`.
- The bilingual API reference in `scripts/showcase/api.mjs` uses static JSON examples. Check the public read schemas and shared request limit against `scripts/badge-server.js` when the service changes. Page visits make no presence requests.
- Serve the site over HTTPS or loopback for clipboard support. Email controls assemble the address when clicked. The confirmation appears only after a successful write. Blocked writes get a separate localized message.
- The styles and runtime scripts live directly in `website/`. The four feature rows show static examples. Hover to preview, click to keep a row open or press Enter or Space on its button. There is no chat connection. Only the chosen language is saved in site storage. Translatable copy has persistent language spans and the build wraps protected tokens separately.
- The homepage ribbon uses a single WebGL 2 draw per frame in `website/silk.js`. The build enforces a raw script size under 3,000 bytes. It targets 60 fps, caps the canvas pixel ratio at 1.25, and stops when the hero leaves view or the document is hidden. Reduced motion renders a still frame. A CSS background remains available without WebGL 2.
- The guide in `scripts/showcase/badges.mjs` uses tiers from `lib/look.js` and local artwork in `website/badges/`. The build copies both the 48px and 128px logos from the extension manifest. The chat symbol is inline vector artwork. Fonts and OFL licenses are in `website/fonts/`. Unbounded, Onest and JetBrains Mono support both languages.

## Verification

Run the following command with Google Chrome and the Playwright Node package installed. This workspace has Playwright 1.65.2. The test starts a temporary server on the loopback interface and closes it on completion.

```powershell
node scripts/test-website.mjs
```

The Chrome suite checks static metadata with JavaScript disabled, parses the JSON-LD and sitemap, and verifies the social image, brand icons and local asset paths. It checks both languages, badge thresholds, protected text handling after text nodes are wrapped, navigation, the install dropdown, email feedback, API examples, feature and release disclosures, anchor tracking and reduced motion. It checks all six routes at 20 widths from 320 to 1920 CSS pixels and fails on unexpected network requests or browser errors. The frame rate reported by the test counts WebGL draw calls in Chrome. Display refresh rates and GPU speed vary by device.

The release review also used axe-core 4.10.3 on the pages and dropdown, visual inspection of Chrome screenshots and touch emulation. The translation stress test simulates replacement of text nodes. It does not send site content to a translation service. The suite intercepts clipboard writes to avoid changing the system clipboard. It checks store URLs and uses local pages for new-tab tests. Phone checks use Chrome emulation. Browser-store installation and live moderation are outside the website tests.
