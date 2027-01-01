# Rosetta Rx — Design System

Scope: Every authenticated page inside `client/` **except** `client/src/auth/LoginPage.jsx`.
Isolation rule: All new styles are scoped under `.rx-shell` (in `client/src/styles/rx-shell.css`, imported only by `Layout.jsx`) or page-specific `.rx-*` classes. Shared selectors in `client/src/styles/index.css` used by `LoginPage.jsx` (`.demo-banner`, `.login-card`, `.sync-chip`, `.online`, `.offline`, `.error`, `.button`, `.form-stack`, `:root`, `body`, `input`, `a`, `h1`, `:focus-visible`) are never modified.

## Product Direction

Calm, clinical, phone-first prescription helper for patients, caregivers, and community health workers. High legibility in daylight, clear thumb-zone ergonomics on phones, full reading comfort on desktop, offline-ready with zero remote fonts or images.

Two-pass review notes:
- Avoided generic rounded SaaS-card kits with soft shadows on every paragraph. Instead: one focal surface per screen, whitespace and hairline dividers for secondary sections, left-aligned prose under 72ch.
- Avoided all-caps micro-eyebrow labels, decorative pulsing dots, thick left accent stripes, and scattered hover/entrance animations.
- Preserved login’s exact teal/ink palette and system font stack so moving from login into the app feels seamless.

## Colours (Matched to Login Palette)

| Token | Hex | Role | Contrast Notes |
| --- | --- | --- | --- |
| `--rx-brand` | `#134e4a` | Primary buttons, active markers, wordmark | ~9.7:1 on `#ffffff` |
| `--rx-brand-hover` | `#0f3f3c` | Primary button hover/active | ~11.6:1 on `#ffffff` |
| `--rx-accent` | `#0f766e` | Focus outlines, active indicators | ~5.5:1 on `#ffffff` |
| `--rx-link` | `#115e59` | Text links | ~7.6:1 on `#ffffff` |
| `--rx-ink` | `#18312e` | Primary body text, headings | ~14.5:1 on `#f7faf9` |
| `--rx-ink-muted` | `#3f5854` | Secondary helper/meta text | ~7.3:1 on `#ffffff` |
| `--rx-canvas` | `#f7faf9` | Page background | — |
| `--rx-surface` | `#ffffff` | Focal panels, header, bottom nav | — |
| `--rx-surface-soft` | `#edf3f1` | Hover, active nav fill, subtle bands | — |
| `--rx-border` | `#cbd5d1` | Structural borders (matches login) | — |
| `--rx-divider` | `#dce5e2` | Hairline section/row dividers | — |
| `--rx-banner-bg` | `#fef3c7` | Demo limitation banner ground | — |
| `--rx-banner-ink` | `#713f12` | Demo limitation banner text | ~8.0:1 on `#fef3c7` |
| `--rx-banner-border` | `#e7c873` | Demo limitation banner hairline | — |
| `--rx-urgent-bg` | `#fef2f2` | Urgent warning (`ASK SOON`, errors) | — |
| `--rx-urgent-ink` | `#991b1b` | Urgent text/icon | ~6.8:1 on `#fef2f2` |
| `--rx-urgent-border` | `#fca5a5` | Urgent hairline border | — |
| `--rx-warn-bg` | `#fffbeb` | Attention (`SPACE`, `ASK A PHARMACIST`) | — |
| `--rx-warn-ink` | `#92400e` | Attention text/icon | ~6.8:1 on `#fffbeb` |
| `--rx-warn-border` | `#fcd34d` | Attention hairline border | — |
| `--rx-ok-bg` | `#dcfce7` | Online / recorded status | — |
| `--rx-ok-ink` | `#166534` | Online / recorded text/icon | ~6.5:1 on `#dcfce7` |
| `--rx-ok-border` | `#86efac` | Online / recorded hairline border | — |

Rules:
- Never use colour alone for status or warnings: always pair icon (`aria-hidden="true"`) + clear text label.
- Never display the word `"safe"`.
- Keep all medical disclaimers, demo labels, and confirmation checkboxes visible.

## Typography

- **Font family:** `system-ui, sans-serif` (offline-first, exact match with login). Zero remote fonts.
- **Scale:**
  - Page `h1`: `clamp(1.625rem, 1.35rem + 1vw, 2.125rem)`, weight `700`, line-height `1.2`, `text-wrap: balance`.
  - Section `h2`: `1.25rem` (`20px`), weight `700`, line-height `1.3`, `text-wrap: balance`.
  - Item `h3`: `1.0625rem` (`17px`), weight `700`, line-height `1.35`.
  - Body text: `1rem` (`16px`), line-height `1.55`, max measure `68ch`.
  - Helper / metadata: `0.9rem` (`14.4px`), line-height `1.45` (stays readable on phones and older eyes).
  - Numerals (times, doses, counts, dates): `font-variant-numeric: tabular-nums`.
- **Simple mode** (`html[data-simple-mode="true"]`): keeps `125%` root scale, stronger `#25453b` borders, `min-height: 3.5rem` (`56px`) controls, and `4px` `#111111` focus outlines.

## Spacing, Sizing & Layout

- **Base spacing unit:** `0.25rem` (`4px`). Scale: `4`, `8`, `12`, `16`, `20`, `24`, `32`, `40`, `48px`.
- **Container:** Phone-first single column (`padding: 1rem 1rem calc(5.5rem + env(safe-area-inset-bottom))`), expanding cleanly up to `72rem` (`1152px`) centered on desktop (`>= 768px`) with comfortable side padding (`1.5rem`–`2rem`).
- **Touch targets:** Minimum `48px × 48px` (`3rem`) for buttons, nav links, tab triggers, and checkbox rows. `touch-action: manipulation` on interactive controls.
- **Radius hierarchy:**
  - Primary focal panel / modal sheet: `14px` (`0.875rem`)
  - Secondary surface / callout / form group: `10px` (`0.625rem`)
  - Buttons / inputs / selects: `8px` (`0.5rem`)
- **Borders vs. shadows:** Crisp `1px solid` borders and whitespace/hairline dividers; zero heavy drop shadows on stacked content. Single light overlay shadow only for the mobile `More` sheet.
- **Sticky chrome budget:** Top header scrolls naturally on phones (not sticky, so it never covers focused inputs). Mobile patient bottom navigation is fixed at `64px + env(safe-area-inset-bottom)` (~8% of an 812px phone screen, well below the 15% cap).
- **Focus & safe areas:** `:focus-visible` ring is `3px solid #0f766e` with `3px` offset (`4px solid #111` in simple mode); `scroll-margin-top: 1rem`; `env(safe-area-inset-*)` respected on bottom nav and horizontal gutters; `overflow-x: clip` prevents unwanted horizontal scroll.

## Motion

- Only user-triggered feedback transitions (`background-color`, `border-color`, `color`, `transform`, `opacity` — never `transition: all`).
- Settling duration: `160ms cubic-bezier(0.16, 1, 0.3, 1)`.
- `@media (prefers-reduced-motion: reduce)` disables all transitions and transforms.
- `MedicineIllustration` continues to render static `CapsuleFallback` when reduced motion is preferred.

## Print

- Hide `.rx-topbar`, `.rx-bottom-nav`, `.rx-more-backdrop`, `.rx-more-sheet`, `.rx-skip-link`, `.demo-banner`, and `.no-print` in `@media print`.
- Reset `.rx-main` padding and max-width for clean paper printing.

## Redesign Checklist

- [x] `design.md` + scoped shell (`Layout.jsx`, `rx-shell.css`, `rx-pages.css`, inline placeholders in `routes.jsx`, fallback in `AppBoundary.jsx`)
- [x] `TodayPage.jsx` (+ `DoseActions.jsx`)
- [x] `MedicinesPage.jsx` (+ `MedicineReport.jsx`)
- [x] `SafetyPage.jsx`
- [x] `SchedulePage.jsx` (+ `print.css`)
- [x] `CapturePage.jsx`
- [x] `ManualPrescriptionPage.jsx`
- [x] `ReviewPage.jsx`
- [x] `RecordsPage.jsx`
- [x] `ConflictsPage.jsx`
- [x] `FamilyPage.jsx`
- [x] `SettingsPage.jsx`
- [x] `QrCardPage.jsx` (+ `qr-card.css`)
- [x] `DoseHistoryPage.jsx`
- [x] `PatientsPage.jsx` (+ `PatientForm.jsx`)
- [x] `PatientDetail.jsx`
- [x] `PatientEditPage.jsx`
- [x] `SyncStatusPage.jsx`
- [x] `NotFoundPage.jsx`

## Dark Glassmorphic Shell (`.rx-shell.rx-has-video`)

- **Backdrop:** Local offline-ready atmospheric dark slate/emerald-teal/warm-amber image at `/images/glass-backdrop.jpg` (precached by Workbox), with subtle GPU-composited drift (`rx-ambient-drift`), pause/resume toggle, automatic pause when hidden, and static display under `prefers-reduced-motion: reduce`.
- **Glass surfaces:** Smoked slate glass (`rgba(12, 23, 32, 0.56)`–`0.68`) with `backdrop-filter: blur(22px) saturate(145%)`, luminous `1px` hairline rims (`rgba(255, 255, 255, 0.16)`), and subtle top inset specular highlight.
- **High-contrast pairings:** Primary text `#f1f5f9`, muted `#cbd5e1`, links `#99f6e4`, focus ring `#2dd4bf`, primary button `#0f766e`→`#0c5d57` with `#ffffff` text and teal rim, semantic callouts (`urgent`, `warn`, `ok`) tinted translucent with bright accessible ink (`#fecaca`, `#fde68a`, `#bbf7d0`). Form inputs, scan previews, and QR code images stay on crisp light/white grounds for legibility and camera scanning.
- **Print & Simple Mode:** Print resets to pure white paper with hidden backdrop and motion toggle; Simple Mode raises glass opacity to `0.92`, border width to `2px solid #99f6e4`, and focus outline to `4px solid #fde047`.