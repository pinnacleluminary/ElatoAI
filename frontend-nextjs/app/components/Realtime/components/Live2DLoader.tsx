"use client";

import { useEffect, useState } from 'react';
import Script from 'next/script';

interface Live2DLoaderProps {
  children: React.ReactNode;
}

export function Live2DLoader({ children }: Live2DLoaderProps) {
  const [isLive2DLoaded, setIsLive2DLoaded] = useState(false);

  useEffect(() => {
    // Check if Live2D is already loaded
    if (typeof window !== 'undefined' && (window as any).Live2D) {
      setIsLive2DLoaded(true);
    }
  }, []);

  const handleLive2DLoad = () => {
    console.log('Live2D Cubism runtime loaded successfully');
    setIsLive2DLoaded(true);
  };

  return (
    <>
      {/* Load Live2D Cubism 2 runtime from CDN */}
      <Script
        src="https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js"
        strategy="beforeInteractive"
        onLoad={handleLive2DLoad}
        onError={(e) => {
          console.error('Failed to load Live2D runtime:', e);
          // Try alternative CDN
          const script = document.createElement('script');
          script.src = 'https://cdn.jsdelivr.net/gh/dylanNew/live2d/webgl/Live2D/lib/live2d.min.js';
          script.onload = () => handleLive2DLoad();
          document.head.appendChild(script);
        }}
      />
      
      {/* Only render children when Live2D is loaded */}
      {isLive2DLoaded ? children : (
        <div className="flex items-center justify-center h-64 bg-gradient-to-br from-purple-100/50 to-pink-100/50 rounded-lg">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
            <p className="text-sm text-purple-900 font-medium">Loading Live2D Runtime...</p>
          </div>
        </div>
      )}
    </>
  );
}

