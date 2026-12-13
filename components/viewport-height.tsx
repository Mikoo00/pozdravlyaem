'use client';

import { useEffect } from 'react';

/**
 * Safari on iOS keeps fixed elements tied to the layout viewport while the
 * browser chrome and software keyboard change the visual viewport. Keep a
 * CSS variable in sync so dialogs and composers stay inside the visible area.
 */
export default function ViewportHeight() {
  useEffect(() => {
    const visualViewport = window.visualViewport;

    const update = () => {
      const height = visualViewport?.height ?? window.innerHeight;
      document.documentElement.style.setProperty('--ww-visual-viewport-height', `${Math.round(height)}px`);
    };

    update();
    visualViewport?.addEventListener('resize', update);
    visualViewport?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);

    return () => {
      visualViewport?.removeEventListener('resize', update);
      visualViewport?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      document.documentElement.style.removeProperty('--ww-visual-viewport-height');
    };
  }, []);

  return null;
}
