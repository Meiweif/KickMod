---
name: KickMod showcase
description: Bilingual editorial website for Kick viewers and moderators.
colors:
  bg: "#0B0E0F"
  emerald: "#0D261E"
  green: "#53FC18"
  text: "#F5F7F6"
  sub: "#A1ACB5"
  line: "rgba(255,255,255,0.1)"
typography:
  display:
    fontFamily: "Unbounded, Onest, sans-serif"
    fontSize: "calc((100cqw - var(--gap) - var(--intro)) / var(--measure))"
    fontWeight: 780
    lineHeight: 0.95
    letterSpacing: "-.04em"
  title:
    fontFamily: "Unbounded, Onest, sans-serif"
    fontSize: "clamp(32px,3.35vw,48px)"
    fontWeight: 450
    lineHeight: 1.15
    letterSpacing: "-.04em"
  body:
    fontFamily: "Onest, Arial, sans-serif"
    fontSize: "100%"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "JetBrains Mono, Consolas, monospace"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.5
spacing:
  edge: "40px"
  cap: "28px"
  content: "1280px"
---

# KickMod showcase

These conventions apply to the static website. The extension has its own interface.

## First viewport

Keep the navigation at the edges over the canvas. Use the original extension icon next to a monospace name and version. The language switch stays visible when the page links move into the mobile menu.

Set the title in two lines of Unbounded with a small pixel chat symbol and a green square full stop. Size it to fit the widest line in each language, including the symbol. Place the two-line description and installation links low on the right, with a single green installation button. Its menu lists Chrome and Firefox first, then the pending Edge and Opera listings. Each name has an 18px browser icon, dimmed for pending listings. Stack the composition at 896px and below and use the full width for the title.

The canvas draws soft emerald folds with the strongest highlights above the smaller text. Respect reduced motion, tab visibility and the bounds of the hero.

## Reading and interaction

- Use continuous full-width rows with fine horizontal rules. Reserve monospace for the brand, metadata, shortcuts and static examples.
- Hover previews a feature. Click, tap or keyboard activation keeps it open. The number turns green, the title moves right and the plus becomes a minus. Keep description and example together in the expanded row.
- The release list opens on the latest entry and spans up to 860px. Place the category beside each title and the description below, with 14px between items. Each release uses a dark surface, a 10px corner radius and a subtle neutral hover. Release and feature rows share the grid animation and keyboard controls.
- Align the privacy and API contents beside a reading column up to 68ch wide. Use a green square for the current section. On narrow screens the contents precede the text.
- Give controls a visible focus outline. Keep the name, version and technical tokens protected in both languages. See [website maintenance](docs/WEBSITE.md) for the build and Chrome checks.
