import { useEffect, useState } from 'react';

export interface ViewportMetrics {
  width: number;
  height: number;
  isMobile: boolean;
  isCompact: boolean;
}

function readViewport(): ViewportMetrics {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 800, isMobile: false, isCompact: false };
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  return {
    width,
    height,
    isMobile: width < 768,
    isCompact: width < 1024 || height < 700
  };
}

export function useViewport(): ViewportMetrics {
  const [metrics, setMetrics] = useState<ViewportMetrics>(readViewport);

  useEffect(() => {
    const handleResize = () => setMetrics(readViewport());
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  return metrics;
}
