"use client";

import React, { useEffect, useRef, useState } from 'react';
import { useAzureLipSync } from '../hooks/useAzureLipSync';
import { 
  DEFAULT_MODEL_CONFIG, 
  detectExpression, 
  ANIMATION_CONFIG,
  type Live2DModelConfig 
} from '../config/live2dConfig';

// Extend window for Live2D
declare global {
  interface Window {
    PIXI: any;
  }
}

interface Live2DAvatarCanvasProps {
  audioElement: HTMLAudioElement | null;
  isActive: boolean;
  currentTranscript?: string;
  modelConfig?: Partial<Live2DModelConfig>;
  className?: string;
}

export function Live2DAvatarCanvas({
  audioElement,
  isActive,
  currentTranscript = '',
  modelConfig,
  className = '',
}: Live2DAvatarCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const appRef = useRef<any>(null);
  const modelRef = useRef<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const currentExpressionRef = useRef<string>('neutral');
  const [Live2DModel, setLive2DModel] = useState<any>(null);
  const [PIXI, setPIXI] = useState<any>(null);

  // Azure Speech SDK lip-sync with real phoneme detection
  const { mouthOpenness, isSpeaking, currentViseme } = useAzureLipSync(audioElement, isActive);
  const visemeName = currentViseme.toString(); // Convert viseme ID to string for display

  // Debug audio connection
  useEffect(() => {
    if (audioElement && audioElement.srcObject) {
      console.log('✅ Live2D Avatar: Audio stream connected!', {
        hasStream: !!audioElement.srcObject,
        streamActive: (audioElement.srcObject as MediaStream)?.active,
        isPaused: audioElement.paused,
        currentTime: audioElement.currentTime,
        volume: audioElement.volume
      });
      
      // Try to play audio if not playing
      if (audioElement.paused) {
        audioElement.play().catch(e => console.warn('Audio play failed:', e));
      }
    } else {
      console.log('⏳ Live2D Avatar: Waiting for audio stream...');
    }
  }, [audioElement?.srcObject]);
  
  // Monitor speaking state
  useEffect(() => {
    if (isSpeaking) {
      console.log(`🎤 Avatar is speaking! Viseme: ${visemeName} (${currentViseme}), Mouth: ${(mouthOpenness * 100).toFixed(1)}%`);
    }
  }, [isSpeaking]);

  // Merge provided config with defaults
  const config: Live2DModelConfig = {
    ...DEFAULT_MODEL_CONFIG,
    ...modelConfig,
  };

  // Wait for PixiJS to be loaded from CDN
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const checkPixi = setInterval(() => {
      if ((window as any).PIXI) {
        console.log('✅ PixiJS loaded from CDN');
        setPIXI((window as any).PIXI);
        clearInterval(checkPixi);
      }
    }, 100);
    
    setTimeout(() => {
      clearInterval(checkPixi);
      if (!(window as any).PIXI) {
        console.error('PixiJS failed to load from CDN');
        setError('Failed to load PixiJS');
        setIsLoading(false);
      }
    }, 10000);
    
    return () => clearInterval(checkPixi);
  }, []);

  // Load Live2D library after runtime is available
  useEffect(() => {
    if (!PIXI) return;
    
    const loadLive2D = async () => {
      try {
        const { Live2DModel: LoadedModel } = await import('pixi-live2d-display');
        setLive2DModel(() => LoadedModel);
      } catch (err) {
        console.error('Failed to load pixi-live2d-display:', err);
        setError('Failed to load Live2D library');
        setIsLoading(false);
      }
    };

    if (typeof window !== 'undefined') {
      const checkRuntime = setInterval(() => {
        const hasV2 = (window as any).Live2D;
        const hasV4 = (window as any).LIVE2DCUBISMCORE || (window as any).Live2DCubismCore;
        
        if (hasV2 || hasV4) {
          console.log('Live2D runtime detected:', hasV2 ? 'Cubism 2' : 'Cubism 4');
          clearInterval(checkRuntime);
          loadLive2D();
        }
      }, 100);

      setTimeout(() => {
        clearInterval(checkRuntime);
        if (!Live2DModel) {
          loadLive2D();
        }
      }, 10000);

      return () => clearInterval(checkRuntime);
    }
  }, [PIXI]);

  // Initialize PixiJS and Live2D
  useEffect(() => {
    if (!Live2DModel || !PIXI) return;
    if (!canvasRef.current) return;

    const originalWarn = console.warn;
    console.warn = (...args) => {
      if (args[0]?.includes?.('PixiJS Deprecation Warning')) return;
      originalWarn(...args);
    };

    const initApp = async () => {
      try {
        const app = new PIXI.Application({
          view: canvasRef.current!,
          backgroundColor: 0x000000,
          backgroundAlpha: 0,
          width: 320,
          height: 320,
          antialias: true,
          autoDensity: true,
          resolution: window.devicePixelRatio || 1,
        } as any);
        
        if (!app.renderer) {
          console.warn('Renderer not ready');
          return;
        }

        app.stage.interactive = false;
        app.stage.interactiveChildren = false;

        appRef.current = app;

        // Load Live2D model
        try {
          const model = await Live2DModel.from(config.modelPath, {
            autoInteract: false,
          });

          // Set up model
          model.scale.set(config.scale);
          model.anchor.set(0.5, 0.5);
          model.position.set(
            app.screen.width / 2 + config.position.x * app.screen.width,
            app.screen.height / 2 + config.position.y * app.screen.height
          );

          // Disable interactivity (v6 compatible)
          model.interactive = false;
          model.interactiveChildren = false;

          // Add to stage
          app.stage.addChild(model as any);
          modelRef.current = model;

          // Using Azure Speech SDK for lip-sync
          console.log('✅ Using Azure Speech SDK for lip-sync (real phoneme detection)');

          setIsLoading(false);
          console.log('Live2D model loaded successfully');
          console.log('Model ready for Azure viseme lip-sync');
        } catch (modelError) {
          console.error('Error loading Live2D model:', modelError);
          setError('Failed to load Live2D model. Please ensure model files are available.');
          setIsLoading(false);
        }
      } catch (appError) {
        console.error('Error initializing PIXI app:', appError);
        setError('Failed to initialize avatar canvas');
        setIsLoading(false);
      }
    };

    initApp();

    return () => {
      if (modelRef.current) {
        try {
          if (typeof modelRef.current.destroy === 'function') {
            modelRef.current.destroy();
          }
        } catch (e) {
          console.warn('Error destroying model:', e);
        }
        modelRef.current = null;
      }
      if (appRef.current) {
        try {
          appRef.current.destroy(true);
        } catch (e) {
          console.warn('Error destroying app:', e);
        }
        appRef.current = null;
      }
    };
  }, [Live2DModel, PIXI]);

  // Azure Speech SDK-inspired viseme lip-sync
  useEffect(() => {
    const model = modelRef.current;
    const app = appRef.current;
    if (!model || !app || !isActive) return;

    console.log('🔧 Setting up lip-sync ticker...', { 
      hasModel: !!model, 
      hasApp: !!app, 
      isActive,
      currentMouth: mouthOpenness
    });

    let frameCount = 0;
    const updateLipSync = (deltaTime: number) => {
      frameCount++;
      
      try {
        const coreModel = model.internalModel?.coreModel;
        if (!coreModel) {
          if (frameCount % 60 === 0) console.warn('No coreModel available');
          return;
        }

        const lipSyncIndex = coreModel.getParamIndex?.('PARAM_MOUTH_OPEN_Y');
        
        if (frameCount === 1) {
          console.log(`🎯 Lip-sync setup: index=${lipSyncIndex}, initial mouth=${mouthOpenness}`);
        }
        
        if (lipSyncIndex !== undefined && lipSyncIndex >= 0) {
          // Use mouthOpenness directly from hook
          const targetMouth = mouthOpenness;
          const currentMouth = coreModel.getParamFloat?.(lipSyncIndex) || 0;
          
          // Smooth interpolation
          const smoothing = 0.15; // Fast response
          const smoothedMouth = 
            smoothing * targetMouth +
            (1 - smoothing) * currentMouth;
          
          // Set the parameter by index
          coreModel.setParamFloat?.(lipSyncIndex, smoothedMouth);
          
          // Debug log every second
          if (frameCount % 60 === 0) {
            console.log(`💬 Lip-sync: mouth=${smoothedMouth.toFixed(2)}, input=${mouthOpenness.toFixed(2)}, speaking=${isSpeaking}, viseme=${visemeName}`);
          }
        } else {
          if (frameCount === 1) {
            console.error(`❌ Mouth parameter not found! Index: ${lipSyncIndex}`);
          }
        }
      } catch (error) {
        console.warn('Lip sync error:', error);
      }
    };

    // Add to PixiJS ticker for proper rendering loop
    app.ticker.add(updateLipSync);
    console.log('✅ Lip-sync ticker added to PixiJS render loop');

    return () => {
      if (app?.ticker) {
        app.ticker.remove(updateLipSync);
        console.log('🛑 Lip-sync ticker removed');
      }
    };
  }, [isActive, mouthOpenness, isSpeaking, visemeName]); // Re-run when mouth changes

  // Handle expression changes based on conversation
  useEffect(() => {
    const model = modelRef.current;
    if (!model || !currentTranscript) return;

    const newExpression = detectExpression(currentTranscript);
    
    if (newExpression !== currentExpressionRef.current) {
      currentExpressionRef.current = newExpression;
      
      try {
        // Find expression configuration
        const expressionConfig = config.expressions.find(
          e => e.name === newExpression
        );
        
        if (expressionConfig) {
          // For Live2D 2.1 models (like Shizuku), use expression name/file
          if (expressionConfig.file) {
            model.expression(expressionConfig.file);
            console.log(`Expression changed to: ${newExpression} (${expressionConfig.file})`);
          } else {
            // For Live2D 3.0+ models, use index
            const expressionIndex = config.expressions.indexOf(expressionConfig);
            if (expressionIndex >= 0) {
              model.expression(expressionIndex);
              console.log(`Expression changed to: ${newExpression} (index ${expressionIndex})`);
            }
          }
        }
      } catch (error) {
        console.warn('Expression change failed:', error);
      }
    }
  }, [currentTranscript]);

  // Add head and body movements when speaking - on PixiJS ticker
  useEffect(() => {
    const model = modelRef.current;
    const app = appRef.current;
    if (!model || !app || !isActive) return;

    const coreModel = model.internalModel?.coreModel;
    if (!coreModel || !coreModel.getParamIndex) return;

    let headMovementTime = 0;

    const updateHeadMovement = (deltaTime: number) => {
      headMovementTime += 0.05;

      try {
        // Calculate movement based on speaking intensity (use mouth openness)
        const movementIntensity = isSpeaking ? mouthOpenness * 25 : 1;
        
        // Get parameter indices once
        const angleXIdx = coreModel.getParamIndex('PARAM_ANGLE_X');
        const angleYIdx = coreModel.getParamIndex('PARAM_ANGLE_Y');
        const angleZIdx = coreModel.getParamIndex('PARAM_ANGLE_Z');
        const bodyXIdx = coreModel.getParamIndex('PARAM_BODY_ANGLE_X');
        
        // Head turn left/right
        if (angleXIdx >= 0) {
          const headX = Math.sin(headMovementTime * 0.8) * movementIntensity;
          coreModel.setParamFloat(angleXIdx, headX);
        }
        
        // Head tilt up/down
        if (angleYIdx >= 0) {
          const headY = Math.cos(headMovementTime * 0.6) * (movementIntensity * 0.8);
          coreModel.setParamFloat(angleYIdx, headY);
        }
        
        // Head tilt side
        if (angleZIdx >= 0) {
          const headZ = Math.sin(headMovementTime * 0.5) * (movementIntensity * 0.5);
          coreModel.setParamFloat(angleZIdx, headZ);
        }
        
        // Body sway when speaking
        if (bodyXIdx >= 0 && isSpeaking) {
          const bodyX = Math.sin(headMovementTime * 0.4) * (mouthOpenness * 10);
          coreModel.setParamFloat(bodyXIdx, bodyX);
        }
      } catch (error) {
        // Silently handle errors
      }
    };

    app.ticker.add(updateHeadMovement);

    return () => {
      if (app?.ticker) {
        app.ticker.remove(updateHeadMovement);
      }
    };
  }, [isActive, isSpeaking, mouthOpenness]);

  // Add idle animations (breathing, blinking)
  useEffect(() => {
    const model = modelRef.current;
    if (!model || !isActive) return;

    let breathTime = 0;
    let lastBlinkTime = Date.now();
    let nextBlinkDelay = Math.random() * 
      (ANIMATION_CONFIG.blinkInterval.max - ANIMATION_CONFIG.blinkInterval.min) + 
      ANIMATION_CONFIG.blinkInterval.min;

    const updateIdle = () => {
      breathTime += 0.02;
      const currentTime = Date.now();
      const coreModel = model.internalModel?.coreModel;
      if (!coreModel || !coreModel.getParamIndex) return;

      try {
        // Breathing animation
        const breathIdx = coreModel.getParamIndex('PARAM_BREATH');
        if (breathIdx >= 0) {
          const breathValue = Math.sin(breathTime) * ANIMATION_CONFIG.idleBreathingIntensity;
          coreModel.setParamFloat(breathIdx, breathValue);
        }

        // Random blinking
        if (currentTime - lastBlinkTime > nextBlinkDelay) {
          const eyeLIdx = coreModel.getParamIndex('PARAM_EYE_L_OPEN');
          const eyeRIdx = coreModel.getParamIndex('PARAM_EYE_R_OPEN');
          
          if (eyeLIdx >= 0) coreModel.setParamFloat(eyeLIdx, 0);
          if (eyeRIdx >= 0) coreModel.setParamFloat(eyeRIdx, 0);
          
          setTimeout(() => {
            const cm = model.internalModel?.coreModel;
            if (cm && cm.getParamIndex && cm.setParamFloat) {
              const eLIdx = cm.getParamIndex('PARAM_EYE_L_OPEN');
              const eRIdx = cm.getParamIndex('PARAM_EYE_R_OPEN');
              if (eLIdx >= 0) cm.setParamFloat(eLIdx, 1);
              if (eRIdx >= 0) cm.setParamFloat(eRIdx, 1);
            }
          }, 150);
          
          lastBlinkTime = currentTime;
          nextBlinkDelay = Math.random() * 
            (ANIMATION_CONFIG.blinkInterval.max - ANIMATION_CONFIG.blinkInterval.min) + 
            ANIMATION_CONFIG.blinkInterval.min;
        }
      } catch (error) {
      }
    };

    const idleInterval = setInterval(updateIdle, 50);

    return () => clearInterval(idleInterval);
  }, [isActive]);

  return (
    <div className={`relative ${className}`}>
      <canvas
        ref={canvasRef}
        className="w-full h-full"
        style={{ 
          imageRendering: 'crisp-edges',
          pointerEvents: 'none',
        }}
      />
      
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-purple-100/50 to-pink-100/50 backdrop-blur-sm rounded-lg">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
            <p className="text-sm text-purple-900 font-medium">Loading Avatar...</p>
          </div>
        </div>
      )}
      
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-red-50/80 backdrop-blur-sm rounded-lg">
          <div className="text-center max-w-md p-6">
            <div className="text-red-600 text-4xl mb-4">⚠️</div>
            <p className="text-sm text-red-900 font-medium mb-2">Avatar Loading Failed</p>
            <p className="text-xs text-red-700">{error}</p>
            <p className="text-xs text-gray-600 mt-4">
              To use Live2D avatars, place your model files in <code>/public/live2d-models/</code>
            </p>
          </div>
        </div>
      )}
      
      {!isLoading && !error && isSpeaking && (
        <div className="absolute bottom-4 left-4 bg-purple-600/80 backdrop-blur-sm text-white px-3 py-1 rounded-full text-xs font-medium animate-pulse">
          🎤 AI Speaking... Viseme: {visemeName}
        </div>
      )}
      
      {!isLoading && !error && !isSpeaking && audioElement?.srcObject && (
        <div className="absolute bottom-4 left-4 bg-gray-600/60 backdrop-blur-sm text-white px-3 py-1 rounded-full text-xs">
          🎧 Listening
        </div>
      )}
      
      {/* Debug Panel - Remove after testing */}
      {!isLoading && !error && (
        <div className="absolute top-2 right-2 bg-black/70 backdrop-blur-sm text-white p-2 rounded text-xs font-mono">
          <div>Stream: {audioElement?.srcObject ? '✅' : '❌'}</div>
          <div>Viseme: {visemeName} ({currentViseme})</div>
          <div>Mouth: {(mouthOpenness * 100).toFixed(0)}%</div>
          <div>Talk: {isSpeaking ? '🎤' : '💤'}</div>
        </div>
      )}
    </div>
  );
}

