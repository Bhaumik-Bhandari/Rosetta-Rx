/** @file AuthenticatedVideoBackground.tsx - Provides the signed-in page backdrop. */
export function AuthenticatedVideoBackground() {
  return (
    <div
      className="authenticated-video-background"
      aria-hidden="true"
      style={{ background: 'radial-gradient(ellipse at 25% 20%, #30202c 0%, #171923 48%, #0b101a 100%)' }}
    />
  );
}
