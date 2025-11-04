"use client";

import React, { useRef, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';

export default function SimpleTestPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const appRef = useRef<any>(null);
  const modelRef = useRef<any>(null);
  const [PIXI, setPIXI] = useState<any>(null);
  const [Live2DModel, setLive2DModel] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Manual controls
  const [mouthOpen, setMouthOpen] = useState(0);
  const [headX, setHeadX] = useState(0);
  const [headY, setHeadY] = useState(0);
  const [eyeOpen, setEyeOpen] = useState(1);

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
    
    // Timeout after 10 seconds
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

  // Load Live2D library
  useEffect(() => {
    if (!PIXI) return; // Wait for PIXI first
    
    const loadLive2D = async () => {
      try {
        const { Live2DModel: LoadedModel } = await import('pixi-live2d-display');
        setLive2DModel(() => LoadedModel);
      } catch (err) {
        setError('Failed to load Live2D library');
        setIsLoading(false);
      }
    };

    if (typeof window !== 'undefined') {
      const checkRuntime = setInterval(() => {
        if ((window as any).Live2D || (window as any).LIVE2DCUBISMCORE) {
          clearInterval(checkRuntime);
          loadLive2D();
        }
      }, 100);

      setTimeout(() => clearInterval(checkRuntime), 10000);
      return () => clearInterval(checkRuntime);
    }
  }, [PIXI]);

  // Initialize PixiJS and Live2D
  useEffect(() => {
    if (!Live2DModel || !PIXI || !canvasRef.current) return;

    const initApp = async () => {
      try {
        const app = new PIXI.Application({
          view: canvasRef.current!,
          backgroundColor: 0xffffff,
          backgroundAlpha: 1,
          width: 600,
          height: 600,
          antialias: true,
        } as any);
        
        // Wait for renderer (v6)
        if (!app.renderer) {
          console.warn('Renderer not ready');
          return;
        }

        app.stage.interactive = false;
        appRef.current = app;

        const model = await Live2DModel.from('https://cdn.jsdelivr.net/gh/guansss/pixi-live2d-display/test/assets/shizuku/shizuku.model.json');
        model.scale.set(0.2);
        model.anchor.set(0.5, 0.5);
        model.position.set(app.screen.width / 2, app.screen.height / 2);
        model.interactive = false;

        app.stage.addChild(model as any);
        modelRef.current = model;

        try {
          model.expression(undefined);
          console.log('✅ Cleared expression to neutral');
          
          const coreModel = model.internalModel?.coreModel;
          if (coreModel && coreModel.getParamIndex) {
            const smileParams = ['PARAM_MOUTH_FORM', 'ParamMouthForm', 'PARAM_SMILE'];
            for (const paramName of smileParams) {
              const idx = coreModel.getParamIndex(paramName);
              if (idx >= 0) {
                coreModel.setParamFloat(idx, 0);
                console.log(`✅ Reset ${paramName} to 0 (neutral)`);
              }
            }
            
            const blushParams = ['PARAM_CHEEK', 'ParamCheek', 'PARAM_BLUSH'];
            for (const paramName of blushParams) {
              const idx = coreModel.getParamIndex(paramName);
              if (idx >= 0) {
                coreModel.setParamFloat(idx, 0);
                console.log(`✅ Reset ${paramName} to 0 (no blush)`);
              }
            }
          }
        } catch (e) {
          console.warn('Could not set neutral expression:', e);
        }

        setIsLoading(false);
        console.log('✅ Live2D model loaded for manual testing');
        
        // Debug: List ALL available parameters
        const coreModel = model.internalModel?.coreModel;
        if (coreModel && coreModel.getParamIndex) {
          console.log('🔍 Testing parameter names...');
          const testParams = [
            // Standard Cubism 2.1 names
            'PARAM_MOUTH_OPEN_Y',
            'PARAM_MOUTH_FORM',
            // Cubism 3+ style
            'ParamMouthOpenY', 
            'ParamMouthForm',
            // Japanese model names
            'D_MOUTH.OPEN',
            'D_MOUTH_OPEN',
            // Short names
            'mouth',
            'Mouth',
            'MOUTH_OPEN_Y',
            'mouth_open',
            'MouthOpen',
            // Shizuku specific (common model)
            'PARAM_MOUTH',
            'mouth_form'
          ];
          
          testParams.forEach(paramName => {
            const idx = coreModel.getParamIndex(paramName);
            console.log(`  ${paramName}: ${idx >= 0 ? `✅ Found (index ${idx})` : '❌ Not found'}`);
          });
          
          // List ALL parameters - COMPREHENSIVE
          console.log('📋 All model parameters:');
          try {
            // Try different methods to get parameters
            if (coreModel.getParamCount) {
              const paramCount = coreModel.getParamCount();
              console.log(`Total parameters: ${paramCount}`);
              
              for (let i = 0; i < Math.min(paramCount, 50); i++) {
                const id = coreModel.getParamID?.(i) || coreModel.getParamId?.(i);
                const value = coreModel.getParamFloat?.(i);
                if (id) {
                  console.log(`  [${i}] ${id} = ${value}`);
                  // Highlight mouth-related params
                  if (id.toLowerCase().includes('mouth')) {
                    console.log(`    ⭐ MOUTH PARAMETER FOUND: ${id}`);
                  }
                }
              }
            }
            
            // Also try to directly access parameter list
            if (coreModel.parameters) {
              console.log('📋 coreModel.parameters:', Object.keys(coreModel.parameters));
            }
          } catch (e) {
            console.warn('Could not list all params:', e);
          }
        }
      } catch (err) {
        console.error('Error:', err);
        setError('Failed to load model');
        setIsLoading(false);
      }
    };

    initApp();

    return () => {
      if (appRef.current) {
        appRef.current.destroy(true);
        appRef.current = null;
      }
    };
  }, [Live2DModel, PIXI]);

  // Apply manual parameter changes
  useEffect(() => {
    const model = modelRef.current;
    if (!model?.internalModel?.coreModel) return;

    const coreModel = model.internalModel.coreModel;
    
    try {
      const mouthIdx = coreModel.getParamIndex?.('PARAM_MOUTH_OPEN_Y');
      console.log(`🔍 Mouth parameter index: ${mouthIdx}, setting to: ${mouthOpen}`);
      
      if (mouthIdx !== undefined && mouthIdx >= 0) {
        coreModel.setParamFloat?.(mouthIdx, mouthOpen);
        const actualValue = coreModel.getParamFloat?.(mouthIdx);
        console.log(`✅ Mouth set! Requested: ${mouthOpen}, Actual: ${actualValue}`);
      } else {
        console.warn(`❌ MOUTH PARAMETER NOT FOUND! Index was: ${mouthIdx}`);
      }

      const headXIdx = coreModel.getParamIndex?.('PARAM_ANGLE_X');
      if (headXIdx >= 0) coreModel.setParamFloat?.(headXIdx, headX);

      const headYIdx = coreModel.getParamIndex?.('PARAM_ANGLE_Y');
      if (headYIdx >= 0) coreModel.setParamFloat?.(headYIdx, headY);

      const eyeLIdx = coreModel.getParamIndex?.('PARAM_EYE_L_OPEN');
      const eyeRIdx = coreModel.getParamIndex?.('PARAM_EYE_R_OPEN');
      if (eyeLIdx >= 0) coreModel.setParamFloat?.(eyeLIdx, eyeOpen);
      if (eyeRIdx >= 0) coreModel.setParamFloat?.(eyeRIdx, eyeOpen);

    } catch (error) {
      console.warn('Parameter error:', error);
    }
  }, [mouthOpen, headX, headY, eyeOpen]);

  const presets = [
    { name: 'Wide Open (ah)', mouth: 1.0, headX: 0, headY: 0 },
    { name: 'Medium (ow)', mouth: 0.7, headX: 5, headY: 0 },
    { name: 'Slight (ae)', mouth: 0.4, headX: -5, headY: 2 },
    { name: 'Closed (b/p/m)', mouth: 0.0, headX: 0, headY: -3 },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-50 p-8">
      <div className="max-w-4xl mx-auto">
        <Card className="p-6">
          <h1 className="text-3xl font-bold mb-4 text-purple-900">
            🧪 Live2D Manual Control Test
          </h1>
          <p className="text-gray-600 mb-6">
            Test if Live2D parameters respond correctly (move sliders to control avatar)
          </p>
          
          {/* Avatar Display */}
          <div className="bg-gradient-to-br from-purple-100 to-pink-100 rounded-lg p-4 mb-6">
            <canvas
              ref={canvasRef}
              className="w-full rounded-lg"
              style={{ maxHeight: '600px' }}
            />
            {isLoading && <div className="text-center p-8">Loading avatar model...</div>}
            {error && <div className="text-center p-8 text-red-600">{error}</div>}
          </div>

          {/* Manual Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Sliders */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-2">
                  👄 Mouth Opening: {(mouthOpen * 100).toFixed(0)}%
                </label>
                <Slider
                  value={[mouthOpen]}
                  onValueChange={(v) => setMouthOpen(v[0])}
                  min={0}
                  max={1}
                  step={0.01}
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  ↔️ Head Turn (X): {headX.toFixed(0)}°
                </label>
                <Slider
                  value={[headX]}
                  onValueChange={(v) => setHeadX(v[0])}
                  min={-30}
                  max={30}
                  step={1}
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  ↕️ Head Tilt (Y): {headY.toFixed(0)}°
                </label>
                <Slider
                  value={[headY]}
                  onValueChange={(v) => setHeadY(v[0])}
                  min={-30}
                  max={30}
                  step={1}
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  👁️ Eye Opening: {(eyeOpen * 100).toFixed(0)}%
                </label>
                <Slider
                  value={[eyeOpen]}
                  onValueChange={(v) => setEyeOpen(v[0])}
                  min={0}
                  max={1}
                  step={0.1}
                  className="w-full"
                />
              </div>
            </div>

            {/* Presets */}
            <div className="space-y-2">
              <p className="font-semibold mb-3">Quick Presets (Visemes):</p>
              {presets.map((preset, idx) => (
                <Button
                  key={idx}
                  onClick={() => {
                    setMouthOpen(preset.mouth);
                    setHeadX(preset.headX);
                    setHeadY(preset.headY);
                    setEyeOpen(1);
                  }}
                  variant="outline"
                  className="w-full justify-start"
                >
                  {preset.name}
                </Button>
              ))}

              <div className="mt-6 p-4 bg-green-50 rounded">
                <p className="font-semibold text-sm text-green-900 mb-2">✅ Test Checklist:</p>
                <ul className="text-xs text-green-700 space-y-1">
                  <li>1. Move "Mouth Opening" slider → Mouth should open/close</li>
                  <li>2. Click "Wide Open (ah)" → Mouth should be FULLY open</li>
                  <li>3. Move "Head Turn" → Head should turn left/right</li>
                  <li>4. Move "Eye Opening" → Eyes should close</li>
                </ul>
              </div>

              <div className="mt-4 p-3 bg-blue-50 rounded">
                <p className="text-xs text-blue-700">
                  <strong>💡 Result:</strong> If sliders work, rendering is OK.
                  If they don't work, there's an issue with Live2D parameter API.
                </p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

