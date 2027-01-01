# Authenticated page direction

- Keep the signed-in app shell, every patient/doctor/supervisor route, and all detail/form pages over the offline atmospheric teal/amber glass backdrop (`/images/glass-backdrop.jpg`).
- Use translucent dark smoked-glass navigation and card surfaces (`backdrop-filter: blur(22px) saturate(145%)`) with luminous hairline rims so the backdrop stays visible without reducing text or control contrast.
- Keep primary actions, semantic warnings (icon + text), and safety details high-contrast on dark glass; keep form inputs, scan previews, and QR codes on crisp light grounds for legibility and camera scanning.
- Provide a visible pause/resume control for the subtle ambient backdrop motion, pause it when the tab is hidden, and disable it completely when reduced motion is requested.
- Keep the mobile bottom navigation clear of the motion toggle and preserve full desktop horizontal navigation.
- Do not place clinical result claims or patient data in the background overlay.
