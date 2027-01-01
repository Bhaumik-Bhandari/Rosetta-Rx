import { useEffect, useRef } from 'react';

export function BloodstreamBackground() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    let cancelled = false;
    let scene: import('./bloodstream/BloodstreamScene').BloodstreamScene | null = null;

    void (async () => {
      try {
        const [{ BloodstreamScene }, { initPhysicsEngine }, { cloneSceneSettings }] = await Promise.all([
          import('./bloodstream/BloodstreamScene'),
          import('./bloodstream/physics'),
          import('./bloodstream/settings'),
        ]);
        await initPhysicsEngine();
        if (cancelled) return;

        const settings = cloneSceneSettings();
        settings.vision.enabled = true;
        settings.vision.labels = true;
        settings.vision.scan = true;
        settings.vision.opacity = 0.78;
        settings.vision.links = 0.32;
        settings.vision.backgroundOpacity = 0.08;
        settings.flow.count = 34;
        settings.flow.heroScale = 1.6;
        settings.camera.framingX = window.innerWidth >= 1200 ? 2.1 : window.innerWidth >= 768 ? 4.7 : 0;
        settings.camera.zoom = 0.67;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          settings.flow.speed = 0.15;
          settings.particles.speed = 0.2;
          settings.particles.smallSpeed = 0.2;
          settings.camera.parallax = 0;
        }
        settings.particles.count = 650;
        settings.particles.smallCount = 56;
        settings.effects.quality = 1.25;
        settings.camera.dof = false;
        scene = new BloodstreamScene(container, settings, (message) => {
          console.error('Bloodstream background graphics error:', message);
        });
        scene.start();
      } catch (error) {
        if (!cancelled) console.error('Bloodstream background could not start:', error);
      }
    })();

    return () => {
      cancelled = true;
      scene?.dispose();
      scene = null;
    };
  }, []);

  return <div ref={mountRef} className="bloodstream-background" aria-hidden="true" />;
}
