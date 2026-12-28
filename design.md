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
- The login may use a restrained Blood Lab inspired red-cell motif in a pale teal orbital field. Keep it abstract and small so it does not imply a test result or distract from signing in.
- Use CSS-built forms instead of remote video or stock imagery. Avoid red accents on clinical alerts, where color already carries meaning.
- Keep animation slow, decorative, and optional. Disable it for reduced-motion preferences.
- Maintain high text contrast and a visible keyboard focus ring.

## Login screen
- Keep the existing login behavior, language picker, sync state, demo notice, and form labels.
- Use a two-column desktop layout with a brief patient-first message and decorative illustration beside the form.
- Collapse to one column on narrow screens. Keep the form first and remove unnecessary animation.

## Patient page accents
- Use Mossline's soft green mood as a subtle Today page surface. Keep doses and actions on solid cards.
- Use Solvane's warm scientific mood only as a heading-area wash on My medicines. Avoid numerical or research claims from the reference.
- The login uses a Blood Lab inspired abstract red-cell current, without remote video or sample blood values.
- Page-specific details live in `design-system/rosetta-rx/pages/` and follow this master file.
