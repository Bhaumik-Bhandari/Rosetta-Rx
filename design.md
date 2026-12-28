# Rosetta Rx design system

## Direction
Quiet, readable healthcare product with a subtle dimensional backdrop. Keep the patient action and login form clear. Use motion only as decoration and respect reduced-motion preferences.

## Colors
- Deep teal `#134e4a` for primary actions and brand.
- Pale aqua `#ecf8f6` for page surfaces and soft illustration fields.
- Warm white `#fbfdfc` for cards.
- Ink `#18312e` for primary text.
- Muted slate `#475569` for supporting text.
- Amber `#fef3c7` for demo notices.
- Teal line `#b7d9d4` for borders and illustration rings.

## Typography
- Use the existing system sans-serif stack for dependable offline rendering.
- Headings use clear weight and moderate size. Body copy stays at least 1rem.

## Spacing and shape
- Base spacing 8px, with 16px card padding and 24px section gaps.
- Buttons and inputs have at least 44px height.
- Cards use 12px corner radius and a light border.
- Shadows stay soft and low contrast.

## Motion and imagery
- The login uses the complete supplied Bloodstream 3D scene edge-to-edge, with its hero cell in the middle-left and a dark glass sign-in card on the right.
- Keep the form and card controls accessible over the 3D scene. The decorative scene can show calculated coordinates and motion counters, but no patient measurements or clinical results.
- Respect reduced-motion preferences by lowering scene speed and disabling pointer parallax.
- Maintain high text contrast and a visible keyboard focus ring.

## Login screen
- Preserve the original Rosetta Rx form behavior, labels, language picker, sync state, and demo notice.
- Show the supplied Three.js and Rapier Blood Lab scene across the full viewport, with its hero red cell clearly visible middle-left.
- Place the compact login card and demo notice on the right at desktop sizes; use a dark glass surface with blur, translucent layers, and a fine light border.
- Keep text and form controls high contrast, keyboard accessible, and compatible with password managers.
- On narrow screens, center the card and keep the demo notice above it while the full scene remains visible.
- Keep the calculated coordinate callouts, scan line, cell rotation, frame counter, and marker count with neutral labels; remove tracking-status and specimen copy.
## Patient page accents
- Use Mossline's soft green mood as a subtle Today page surface. Keep doses and actions on solid cards.
- Use Solvane's warm scientific mood only as a heading-area wash on My medicines. Avoid numerical or research claims from the reference.
- The login uses the full zoomed-out Bloodstream 3D scene with the hero cell in the middle-left and a translucent glass form on the right.
- Page-specific details live in `design-system/rosetta-rx/pages/` and follow this master file.




## Authenticated pages
- Use the supplied video with the still-image fallback on every protected route through the shared layout.
- Match the scene with dark glass navigation and translucent panels, clear teal actions, and high-contrast clinical details.
- Include pause/resume, stop playback while the tab is hidden, and honor reduced-motion preferences.
