"use client";

import { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    SpeechSDK: any;
  }
}

interface AzureSpeechLipSyncResult {
  mouthOpenness: number;
  currentViseme: number;
  isSpeaking: boolean;
}

// Azure Speech SDK viseme to mouth shape mapping (0-21 visemes)
// Official Azure viseme mapping: https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-speech-synthesis-viseme
const VISEME_TO_MOUTH: Record<number, number> = {
  0: 0.0,   // sil: silence (mouth closed)
  1: 0.5,   // ae, ax, ah (cat, about, hot)
  2: 1.0,   // aa (father) - WIDE OPEN
  3: 0.75,  // ao (dog)
  4: 0.6,   // ey (ate)
  5: 0.7,   // eh (bed)
  6: 0.3,   // uh (hood)
  7: 0.85,  // iy (eat)
  8: 0.5,   // ih (it)
  9: 0.0,   // b, p, m (closed lips)
  10: 0.35, // f, v
  11: 0.25, // th
  12: 0.35, // t, d
  13: 0.3,  // k, g
  14: 0.45, // ch, jh, sh
  15: 0.8,  // er (bird)
  16: 0.8,  // uw, uh (food, hood)
  17: 0.85, // ow (go) - ROUND OPEN
  18: 0.75, // aw (how)
  19: 0.7,  // oy (toy)
  20: 0.7,  // ay (my)
  21: 0.4,  // w
};

/**
 * Hook that uses Azure Speech SDK for lip-sync via text-to-speech with viseme callbacks.
 * This is the official Azure Speech SDK approach for accurate viseme detection.
 * 
 * When transcript text is available, it uses Azure TTS to synthesize and get viseme events.
 * Falls back to frequency analysis if Azure SDK is not configured.
 */
export function useAzureSpeechLipSync(
  audioElement: HTMLAudioElement | null,
  transcriptText: string,
  enabled: boolean = true
): AzureSpeechLipSyncResult {
  const [mouthOpenness, setMouthOpenness] = useState(0);
  const [currentViseme, setCurrentViseme] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  
  const synthesizerRef = useRef<any>(null);
  const speechConfigRef = useRef<any>(null);
  const audioConfigRef = useRef<any>(null);
  const isInitializedRef = useRef(false);
  const lastSynthesizedTextRef = useRef<string>('');
  const fallbackEnabledRef = useRef(false);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animationFrameRef = useRef<number>();
  
  // Get Azure config from environment variables
  const azureConfig = {
    subscriptionKey: typeof window !== 'undefined' ? process.env.NEXT_PUBLIC_AZURE_SPEECH_KEY : undefined,
    region: typeof window !== 'undefined' ? process.env.NEXT_PUBLIC_AZURE_SPEECH_REGION : undefined,
  };
  
  const hasAzureConfig = !!(azureConfig.subscriptionKey && azureConfig.region);

  // Initialize Azure Speech SDK
  useEffect(() => {
    if (!hasAzureConfig || !enabled) {
      console.log('⚠️ Azure Speech SDK not configured - using fallback volume amplitude-based lip-sync');
      console.log('💡 To enable Azure Speech SDK, set NEXT_PUBLIC_AZURE_SPEECH_KEY and NEXT_PUBLIC_AZURE_SPEECH_REGION in .env');
      fallbackEnabledRef.current = true;
      return;
    }

    const initAzure = async () => {
      try {
        if (!window.SpeechSDK) {
          console.log('📦 Loading Azure Speech SDK from CDN...');
          
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://aka.ms/csspeech/jsbrowserpackageraw';
            script.onload = () => resolve();
            script.onerror = reject;
            document.head.appendChild(script);
          });
        }

        if (!window.SpeechSDK) {
          throw new Error('Azure Speech SDK failed to load');
        }

        speechConfigRef.current = window.SpeechSDK.SpeechConfig.fromSubscription(
          azureConfig.subscriptionKey!,
          azureConfig.region!
        );
        
        audioConfigRef.current = window.SpeechSDK.AudioConfig.fromDefaultSpeakerOutput();

        synthesizerRef.current = new window.SpeechSDK.SpeechSynthesizer(
          speechConfigRef.current,
          audioConfigRef.current
        );

        // Set up viseme event handler (official Azure SDK event)
        synthesizerRef.current.visemeReceived = (event: any) => {
          const visemeId = event.visemeId ?? event.Animation ?? 0;
          const offset = event.audioOffset / 10000; // Convert to milliseconds
          const mouthOpen = VISEME_TO_MOUTH[visemeId] ?? 0;
          
          console.log(`🎬 Azure Viseme: ID=${visemeId}, mouth=${mouthOpen.toFixed(2)}, offset=${offset}ms`);
          
          setCurrentViseme(visemeId);
          setMouthOpenness(mouthOpen);
          setIsSpeaking(true);
        };

        synthesizerRef.current.synthesisStarted = () => {
          console.log('🎤 Azure TTS: Synthesis started');
          setIsSpeaking(true);
        };

        synthesizerRef.current.synthesisCompleted = () => {
          console.log('✅ Azure TTS: Synthesis completed');
          setTimeout(() => {
            setIsSpeaking(false);
            setMouthOpenness(0);
            setCurrentViseme(0);
          }, 200);
        };

        isInitializedRef.current = true;
        fallbackEnabledRef.current = false;
        console.log('✅ Azure Speech SDK initialized for lip-sync');

      } catch (error) {
        console.error('❌ Failed to initialize Azure Speech SDK:', error);
        fallbackEnabledRef.current = true;
        isInitializedRef.current = false;
      }
    };

    initAzure();

    return () => {
      if (synthesizerRef.current) {
        try {
          synthesizerRef.current.close();
        } catch (e) {
          console.warn('Error closing synthesizer:', e);
        }
        synthesizerRef.current = null;
      }
      if (audioConfigRef.current) {
        try {
          audioConfigRef.current.close();
        } catch (e) {
        }
        audioConfigRef.current = null;
      }
    };
  }, [hasAzureConfig, enabled]);

  useEffect(() => {
    if (!isInitializedRef.current || !transcriptText || !enabled || !hasAzureConfig) {
      return;
    }

    // Only synthesize new text (avoid re-synthesizing the same text)
    if (transcriptText === lastSynthesizedTextRef.current || transcriptText.length < 3) {
      return;
    }

    const synthesizeText = async () => {
      if (!synthesizerRef.current || !transcriptText) return;

      try {
        // Stop any ongoing synthesis
        try {
          synthesizerRef.current.stopSpeakingAsync();
        } catch (e) {
          // Ignore errors if not synthesizing
        }

        console.log(`📢 Azure TTS: Synthesizing text for visemes: "${transcriptText.substring(0, 50)}..."`);
        
        // Synthesize with SSML to ensure viseme events are triggered
        const ssml = `
          <speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US">
            <voice name="en-US-AriaNeural">
              ${transcriptText}
            </voice>
          </speak>
        `;

        const result = await synthesizerRef.current.speakSsmlAsync(ssml);
        
        if (result.reason === window.SpeechSDK.ResultReason.SynthesizingAudioCompleted) {
          console.log('✅ Azure TTS: Successfully synthesized for visemes');
          lastSynthesizedTextRef.current = transcriptText;
        } else {
          console.warn('⚠️ Azure TTS: Synthesis cancelled or failed', result.reason);
        }

      } catch (error) {
        console.error('❌ Azure TTS synthesis error:', error);
        // Fall back to frequency analysis on error
        fallbackEnabledRef.current = true;
      }
    };

    synthesizeText();
  }, [transcriptText, isInitializedRef.current, enabled, hasAzureConfig]);

  // Fallback: Volume amplitude-based lip-sync (if Azure SDK not configured or fails)
  useEffect(() => {
    console.log('Fallback: Volume amplitude-based lip-sync');
    if (!fallbackEnabledRef.current || !audioElement || !enabled || !audioElement.srcObject) {
      if (!fallbackEnabledRef.current) {
        setMouthOpenness(0);
        setCurrentViseme(0);
        setIsSpeaking(false);
      }
      return;
    }

    console.log('fallbackEnabledRef.current', fallbackEnabledRef.current);
    console.log('audioElement', audioElement);
    console.log('enabled', enabled);
    console.log('audioElement.srcObject', audioElement.srcObject);

    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const analyzer = audioContext.createAnalyser();
      analyzer.fftSize = 2048;
      analyzer.smoothingTimeConstant = 0.8;
      
      const source = audioContext.createMediaStreamSource(audioElement.srcObject as MediaStream);
      source.connect(analyzer);

      audioContextRef.current = audioContext;
      analyzerRef.current = analyzer;
      
      const bufferLength = analyzer.frequencyBinCount;
      const frequencyData = new Uint8Array(bufferLength);
      const mouthValueRef = { current: 0 };

      /**
       * Calculate RMS (Root Mean Square) volume from audio data
       * This gives us the amplitude/volume level of the audio
       */
      const getVolumeAmplitude = (): number => {
        if (!analyzerRef.current) return 0;

        analyzerRef.current.getByteFrequencyData(frequencyData);
        
        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          const normalized = frequencyData[i] / 255;
          sum += normalized * normalized;
        }
        const rms = Math.sqrt(sum / bufferLength);
        
        const amplifiedVolume = Math.min(rms * 3, 1.0);
        
        return amplifiedVolume;
      };

      const analyze = () => {
        if (!analyzerRef.current) return;

        const volume = getVolumeAmplitude();
        
        const speakingThreshold = 0.015;
        const speaking = volume > speakingThreshold;
        setIsSpeaking(speaking);

        if (Math.random() < 0.05) {
          console.log(`🔊 Volume: ${volume.toFixed(3)}, threshold: ${speakingThreshold}, speaking: ${speaking}, mouth: ${mouthValueRef.current.toFixed(3)}`);
        }

        if (speaking) {
          const normalizedVolume = (volume - speakingThreshold) / (1.0 - speakingThreshold);
          const targetMouth = Math.min(normalizedVolume * 1.2, 1.0);
          
          const smoothing = 0.25;
          mouthValueRef.current = 
            smoothing * targetMouth + (1 - smoothing) * mouthValueRef.current;
          
          setMouthOpenness(mouthValueRef.current);
          
          const visemeId = Math.floor(mouthValueRef.current * 18);
          setCurrentViseme(visemeId);
          
        } else {
          mouthValueRef.current *= 0.85;
          setMouthOpenness(mouthValueRef.current);
          
          if (mouthValueRef.current < 0.01) {
            setCurrentViseme(0);
            mouthValueRef.current = 0;
          }
        }

        animationFrameRef.current = requestAnimationFrame(analyze);
      };

      analyze();

      console.log('✅ Fallback: Volume amplitude-based lip-sync initialized');

      return () => {
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
        }
        if (audioContextRef.current?.state !== 'closed') {
          audioContextRef.current?.close();
        }
      };

    } catch (error) {
      console.error('Failed to initialize fallback lip-sync:', error);
    }
  }, [audioElement, audioElement?.srcObject, enabled, fallbackEnabledRef.current]);

  return { mouthOpenness, currentViseme, isSpeaking };
}
