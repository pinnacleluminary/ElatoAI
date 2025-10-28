"use client";

import { useState, useEffect, useRef, useCallback } from 'react';

declare global {
  interface Window {
    SpeechSDK: any;
  }
}

interface AzureConfig {
  subscriptionKey: string;
  region: string;
}

export interface VisemeEvent {
  visemeId: number;
  offset: number;
  animation?: string;
}

interface UseAzureSpeechSDKReturn {
  isSpeaking: boolean;
  currentViseme: number;
  mouthOpenness: number;
  isReady: boolean;
  speak: (text: string) => Promise<void>;
  stop: () => void;
}

// Azure Speech SDK viseme mapping (22 visemes)
const VISEME_TO_MOUTH: Record<number, number> = {
  0: 0,    // sil: silence (mouth closed)
  1: 0.2,  // j, ch: jaw close (barely open)
  2: 1.0,  // s, z: lower teeth (wide open)
  3: 0.8,  // TH: tongue between teeth (wide open)
  4: 0.9,  // f, v: lower lip (wide open)
  5: 0.1,  // t, S, d, n, th: lips apart (barely open)
  6: 0.7,  // k, g, ng, ey, ih, ix: tongue (moderately open)
  7: 0.9,  // y, uw, ow: round lips (wide open)
  8: 1.0,  // oq: round lips wide (fully open)
  9: 0.3,  // w: round lips close (slightly open)
  10: 0.2, // r: lips rounded (barely open)
  11: 0.6, // l: tongue raised (moderately open)
  12: 0.8, // th: tongue between teeth (wide open)
  13: 0.8, // er: tongue curved (wide open)
  14: 0.9, // oy: round lips wide (wide open)
  15: 0.5, // ay: jaw wide (half open)
  16: 0.6, // h: mouth open (moderately open)
  17: 0.8, // iv: lips part (wide open)
  18: 1.0, // iy: jaw wide open (fully open)
  19: 0.7, // aa: jaw wide (moderately open)
  20: 0.8, // eh: jaw mid (wide open)
  21: 0.9, // aw: jaw wide open (wide open)
};

export function useAzureSpeechSDK(config?: AzureConfig): UseAzureSpeechSDKReturn {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [currentViseme, setCurrentViseme] = useState(0);
  const [mouthOpenness, setMouthOpenness] = useState(0);
  const [isReady, setIsReady] = useState(false);
  
  const audioConfigRef = useRef<any>(null);
  const synthesizerRef = useRef<any>(null);
  const isInitializedRef = useRef(false);

  // Initialize Azure Speech SDK
  useEffect(() => {
    const initAzure = async () => {
      try {
        // Load Speech SDK from CDN
        if (!window.SpeechSDK) {
          console.log('📦 Loading Azure Speech SDK from CDN...');
          
          await new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://aka.ms/csspeech/jsbrowserpackageraw';
            script.onload = () => resolve(undefined);
            script.onerror = reject;
            document.head.appendChild(script);
          });
        }

        console.log('✅ Azure Speech SDK loaded');
        setIsReady(true);
      } catch (error) {
        console.error('❌ Failed to load Azure Speech SDK:', error);
        setIsReady(false);
      }
    };

    initAzure();
  }, []);

  const speak = useCallback(async (text: string) => {
    if (!window.SpeechSDK || !config) {
      console.warn('⚠️ Azure Speech SDK not ready or config missing');
      console.log('💡 Using fallback: Frequency-based viseme detection');
      return;
    }

    try {
      const speechConfig = window.SpeechSDK.SpeechConfig.fromSubscription(
        config.subscriptionKey,
        config.region
      );

      // Create audio config for output
      audioConfigRef.current = window.SpeechSDK.AudioConfig.fromDefaultSpeakerOutput();

      // Create synthesizer with viseme callback
      synthesizerRef.current = speechConfig.speechSynthesisWithAudioOutputStream?.(
        audioConfigRef.current
      ) || window.SpeechSDK.SpeechSynthesizer(speechConfig, audioConfigRef.current);

      // Set up viseme event handler
      synthesizerRef.current.visemeReceived = (event: any) => {
        const visemeId = event.animation || event.visemeId || 0;
        const mouthOpen = VISEME_TO_MOUTH[visemeId] || 0;
        
        console.log(`🎬 Viseme received: ID=${visemeId}, mouth=${mouthOpen.toFixed(2)}`);
        
        setCurrentViseme(visemeId);
        setMouthOpenness(mouthOpen);
        setIsSpeaking(true);
      };

      // Set up speaking started event
      synthesizerRef.current.synthesisStarted = () => {
        console.log('🎤 Azure: Speaking started');
        setIsSpeaking(true);
      };

      // Set up speaking completed event
      synthesizerRef.current.synthesisCompleted = () => {
        console.log('✅ Azure: Speaking completed');
        setIsSpeaking(false);
        setMouthOpenness(0);
      };

      // Start speaking
      const result = await synthesizerRef.current.speakTextAsync(text);
      
      if (result?.reason === window.SpeechSDK.ResultReason.SynthesizingAudioCompleted) {
        console.log('✅ Azure: Speech synthesis completed');
      } else {
        console.warn('⚠️ Azure: Speech synthesis cancelled or failed', result?.reason);
      }

    } catch (error) {
      console.error('❌ Azure Speech SDK error:', error);
      setIsSpeaking(false);
    }
  }, [config]);

  const stop = useCallback(() => {
    if (synthesizerRef.current) {
      synthesizerRef.current.stopSpeakingAsync();
      setIsSpeaking(false);
      setMouthOpenness(0);
      setCurrentViseme(0);
    }
  }, []);

  return {
    isSpeaking,
    currentViseme,
    mouthOpenness,
    isReady: isReady && !!config,
    speak,
    stop,
  };
}

