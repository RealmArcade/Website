# Realm Website

Static marketing site for Realm — plain HTML, CSS, and a little vanilla JS (no React, no Bootstrap).

## Pages

- `/` — `index.html` — concept, screenshots, downloads, Discord CTA, Code Jam CTA
- `/forum/` — read-only Discord archive via Answer Overflow embed + Realm-branded forum chrome
- `/jam/` — `jam/index.html` — Realm Code Jam sales page with one-field sign-up and skip link
- `/jam/start/` — `jam/start/index.html` — Code Jam onboarding: stepper, role picker, role helper, prep checklists, map idea, Discord step, saved progress in `localStorage`

## Config / links

- Site links (Discord, GitHub, downloads, Answer Overflow) are edited directly in the HTML files.
- Code Jam links, video URLs, Sender settings, and editable copy live in one file: `js/jam-config.js` (`window.REALM_JAM_CONFIG`).
  - Fill every `REPLACE_ME_*` value: role tutorial video URLs, the Sender Code Jam form ID, and the Sender list/tag name.
  - Until the tutorial URLs are filled, the tutorial links open the Realm YouTube channel.
  - `sender.formId` is the Sender form hash ID (not a URL). In Sender, create a form for Code Jam, connect it to the Code Jam group or list, and set `sender.listOrTag` to that group/tag name (it is sent as the `code_jam_tag` field).
  - Until `sender.formId` is filled, sign-up still goes to `/jam/start/` and shows a small note that the email could not be saved. If Sender fails at runtime, the same fallback note appears and the flow continues.
- Code Jam scripts: `js/jam-common.js` (shared tracking, UTM capture, progress storage, Sender call), `js/jam-landing.js` (`/jam/`), `js/jam-start.js` (`/jam/start/`).
- Code Jam images are in `assets/jam/` (cropped from `assets/Discord Captcha Instructions.png`).

## Local preview

Marketing site and Answer Overflow both default to port 3000 — don’t run them on the same port.

**Marketing site** (this folder):

```sh
npx --yes serve -l 5173
```

Then open http://localhost:5173, http://localhost:5173/forum/, http://localhost:5173/jam/ and http://localhost:5173/jam/start/

**Answer Overflow** lives in `AnswerOverflow/` in this same repo (not a submodule). Keep `bun dev` running there so the `/forum/` iframe can load http://localhost:3000

## Stack

- HTML
- CSS (`css/styles.css`, minified to `css/styles.min.css`)
- Vanilla JS (`js/lightbox.js`, `js/donate.js`, `js/subscribe.js` — home page; `js/jam-*.js` — Code Jam pages)
