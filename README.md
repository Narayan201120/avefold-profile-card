# AveFold profile card

A responsive personal profile card built for the AveFold Software Engineer practical assignment. The page is one self-contained `index.html` file: markup, styles, scripts, and fonts all live in that file, and it makes no network requests when opened.

| Desktop, light | Desktop, dark |
| --- | --- |
| ![Profile card in light mode](docs/preview-light.png) | ![Profile card in dark mode](docs/preview-dark.png) |

<p align="center">
  <img src="docs/preview-mobile.png" width="300" alt="Profile card on a 390px mobile viewport">
  <img src="docs/preview-contact.png" width="300" alt="Save my contact dialog on mobile">
</p>

## What it does

- Shows Narayan, Software Engineer, with availability, a short bio, location, and a GitHub link.
- Lists three technical skills: frontend engineering, backend and APIs, and test automation. Each has a short summary and tool tags.
- Switches between light and dark themes from the toggle in the identity panel or by pressing `T`. A first visit follows the OS color preference. A manual choice is saved in `localStorage`, and the switch updates `aria-checked` and the browser `theme-color`.
- Opens a "Save my contact" dialog with two actions: download a vCard (`.vcf`) generated in the browser, or copy the email address. Copy uses the Clipboard API over HTTP and falls back to a selection-based copy on `file://`. Focus moves into the dialog and returns to the trigger on close. Escape, the close button, and a backdrop click all dismiss it.
- Fits desktop, tablet, and small mobile screens. The two panels sit side by side above 860px and stack below it. Controls are at least 44px tall, and motion is reduced when the browser asks for it.
- Passes axe-core scans for WCAG 2.2 AA and best practices in light, dark, mobile, and open-dialog states.

## Open it

Double-click `index.html`, or drag it into any modern browser. There is no build step, server, or install needed to view the page. All runtime assets are embedded.

## Test it

The Playwright suite loads `index.html` through `file://`, which is the same path a reviewer uses when double-clicking the file. One test also serves the page over local HTTP to exercise the async Clipboard API.

```sh
npm install
npm test
```

The config launches your installed Google Chrome through Playwright's `chrome` channel. To use Playwright's bundled Chromium instead, run `npx playwright install chromium` and set `PW_CHANNEL=chromium` for the test command.

The nine tests cover:

- profile content, three skill groups, embedded fonts, and no HTTP requests on load
- theme toggle, `aria-checked`, `theme-color`, `localStorage` persistence, the `T` shortcut, OS preference on first load, live OS theme changes, and manual overrides
- dialog focus, Escape, backdrop click, the close button, and shortcut isolation while the dialog is open
- vCard filename and exact contents
- email copy from `file://` and over HTTP, reading the clipboard back in both cases
- layout at 1440, 1024, 768, 390, and 320px widths, including touch target sizes
- axe-core scans in light, dark, mobile, and dialog states

`npm run previews` regenerates the four images in `docs/` with the same browser setup.

## Make it yours

Everything is in `index.html`. Search for the text you want to replace.

- Name, role, bio, availability, location, GitHub URL, and skills are plain HTML in the two card panels.
- The email address lives in one place, `#contact-email`. The script reads it, sets the `mailto:` link, copies it, and writes it into the vCard.
- The vCard name, title, URL, and note are in `buildVCard()`. Update those when you change the profile details.
- Colors and fonts use CSS custom properties at the top of the `<style>` block.
- Current copy is placeholder content for Narayan. `hello@narayan.example` uses the reserved `.example` domain and cannot send mail.

## Project layout

```text
index.html                  the deliverable: markup, CSS, JS, and fonts
tests/profile.spec.js       Playwright end-to-end and accessibility tests
scripts/capture-previews.cjs
playwright.config.js
docs/                       generated preview images
licenses/                   SIL OFL 1.1 texts for the embedded fonts
```

Bricolage Grotesque and Instrument Sans are embedded as WOFF2 subsets and used under the SIL Open Font License 1.1. License texts are in `licenses/`.
