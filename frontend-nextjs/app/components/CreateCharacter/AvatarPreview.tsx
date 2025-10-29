"use client";

import React, { useEffect, useRef, useState } from "react";

interface AvatarPreviewProps {
  modelPath: string;
  backgroundUrl?: string | null;
  backgroundType?: 'static' | 'video';
  width?: number;
  height?: number;
}

export default function AvatarPreview({ 
  modelPath, 
  backgroundUrl, 
  backgroundType = 'static',
  width = 200,
  height = 200
}: AvatarPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    // Wait for PIXI to load
    const initLive2D = async () => {
      try {
        // Check if PIXI is available (from CDN)
        if (!(window as any).PIXI) {
          console.warn('PIXI not available yet, waiting...');
          return;
        }

        const PIXI = (window as any).PIXI;
        
        // Wait for Live2DModel to be available
        let Live2DModel;
        try {
          const module = await import('pixi-live2d-display');
          Live2DModel = module.Live2DModel;
        } catch (e) {
          console.error('Failed to load Live2D:', e);
          setError('Live2D not available');
          setIsLoading(false);
          return;
        }

        // Create PIXI application
        const app = new PIXI.Application({
          view: canvasRef.current!,
          backgroundColor: 0x000000,
          backgroundAlpha: 0,
          width,
          height,
          antialias: true,
          autoDensity: true,
          resolution: window.devicePixelRatio || 1,
        });

        // Load the Live2D model
        const model = await Live2DModel.from(modelPath);
        
        model.interactive = false;
        model.interactiveChildren = false;
        if ((model as any).eventMode) {
          (model as any).eventMode = 'none';
        }

        // Center and scale the model
        const scale = Math.min(
          width / model.width,
          height / model.height
        ) * 0.9;
        model.scale.set(scale);
        model.position.set(width / 2, height / 2);
        model.anchor.set(0.5, 0.5);

        // Add background if provided
        if (backgroundUrl) {
          let background: any;
          if (backgroundType === 'video') {
            // For now, just use static image fallback
            background = PIXI.Sprite.from(backgroundUrl);
          } else {
            background = PIXI.Sprite.from(backgroundUrl);
          }
          background.width = width;
          background.height = height;
          app.stage.addChildAt(background, 0);
        }

        app.stage.addChild(model);
        
        // Update the model
        model.update(0);
        app.ticker.add(() => model.update(app.ticker.deltaTime / 16));

        setIsLoading(false);
      } catch (err: any) {
        console.error('Failed to load Live2D avatar:', err);
        setError(err.message || 'Failed to load avatar');
        setIsLoading(false);
      }
    };

    // Wait for PIXI to be available
    const checkPixi = setInterval(() => {
      if ((window as any).PIXI) {
        clearInterval(checkPixi);
        initLive2D();
      }
    }, 100);

    return () => clearInterval(checkPixi);
  }, [modelPath, backgroundUrl, backgroundType, width, height]);

  return (
    <div className="relative w-full" style={{ width, height }}>
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 rounded">
          <div className="animate-pulse text-gray-500 text-sm">Loading avatar...</div>
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 rounded">
          <div className="text-red-500 text-xs text-center p-2">{error}</div>
        </div>
      )}
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        className="w-full h-full"
        style={{ display: isLoading ? 'none' : 'block' }}
      />
    </div>
  );
}

