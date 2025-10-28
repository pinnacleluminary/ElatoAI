import { useEffect, useRef, useState } from 'react';

// Azure viseme to mouth shape mapping (0-21 visemes)
// See: https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-speech-synthesis-viseme
// Increased values for more visible movement
const VISEME_TO_MOUTH: { [key: number]: number } = {
  0: 0.0,   // Silence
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

interface AzureLipSyncResult {
  mouthOpenness: number;
  currentViseme: number;
  isSpeaking: boolean;
}

export function useAzureLipSync(
  audioElement: HTMLAudioElement | null,
  enabled: boolean = true
): AzureLipSyncResult {
  const [mouthOpenness, setMouthOpenness] = useState(0);
  const [currentViseme, setCurrentViseme] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number>();
  const mouthValueRef = useRef(0);
  const lastVisemeTime = useRef(Date.now());

  useEffect(() => {
    if (!audioElement || !enabled || !audioElement.srcObject) {
      setMouthOpenness(0);
      setCurrentViseme(0);
      setIsSpeaking(false);
      return;
    }

    try {
      // Create audio context with high-resolution FFT for Azure-quality analysis
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const analyzer = audioContext.createAnalyser();
      analyzer.fftSize = 2048;
      analyzer.smoothingTimeConstant = 0.7;
      
      const source = audioContext.createMediaStreamSource(audioElement.srcObject as MediaStream);
      source.connect(analyzer);

      audioContextRef.current = audioContext;
      analyzerRef.current = analyzer;
      
      const bufferLength = analyzer.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      // Azure-quality viseme detection from frequency analysis
      const detectAzureViseme = (frequencyData: Uint8Array): number => {
        const sampleRate = audioContext.sampleRate;
        
        const getBandEnergy = (lowFreq: number, highFreq: number): number => {
          const lowBin = Math.floor((lowFreq / sampleRate) * bufferLength * 2);
          const highBin = Math.floor((highFreq / sampleRate) * bufferLength * 2);
          
          let sum = 0;
          for (let i = lowBin; i < Math.min(highBin, bufferLength); i++) {
            sum += frequencyData[i];
          }
          return sum / (highBin - lowBin);
        };

        // Analyze frequency bands (Azure-compatible)
        const veryLow = getBandEnergy(85, 250);
        const low = getBandEnergy(250, 500);
        const midLow = getBandEnergy(500, 1000);
        const midHigh = getBandEnergy(1000, 2000);
        const high = getBandEnergy(2000, 4000);
        const totalEnergy = veryLow + low + midLow + midHigh + high;

        if (totalEnergy < 15) return 0; // Silence

        // Detect vowel types by frequency distribution
        const vowelStrength = (midLow + midHigh) / (totalEnergy || 1);
        const lowFreqRatio = (veryLow + low) / (totalEnergy || 1);
        const highFreqRatio = high / (totalEnergy || 1);

        // Azure viseme mapping based on acoustic characteristics
        if (vowelStrength > 0.5) {
          // Vowels - determine which one
          if (midHigh > midLow * 1.5) {
            return 7; // iy (eat) - high formants
          } else if (midLow > 50) {
            return 2; // aa (father) - low formants, wide open
          } else if (midHigh > 40) {
            return 17; // ow (go) - mid-high, rounded
          } else if (midLow > 30) {
            return 5; // eh (bed) - mid open
          } else {
            return 1; // ae (cat) - neutral
          }
        }
        
        // Consonants
        if (highFreqRatio > 0.4) {
          // Fricatives and sibilants
          if (high > 60) {
            return 14; // sh, ch
          } else if (high > 40) {
            return 10; // f, v
          } else {
            return 11; // th
          }
        }
        
        // Lip consonants (plosives)
        if (lowFreqRatio > 0.5 && veryLow > 25) {
          return 9; // b, p, m (lips closed)
        }
        
        // Dental/alveolar
        if (high > 30) {
          return 12; // t, d
        }

        return 1; // Default: ae
      };

      const analyze = () => {
        if (!analyzerRef.current) return;

        analyzerRef.current.getByteFrequencyData(dataArray);

        // Calculate volume
        const sum = dataArray.reduce((a, b) => a + b, 0);
        const average = sum / bufferLength;
        const volume = average / 255;

        // Speaking detection
        const speaking = volume > 0.012; // Sensitive threshold
        setIsSpeaking(speaking);

        if (speaking) {
          const detectedViseme = detectAzureViseme(dataArray);
          const currentTime = Date.now();
          
          // Update viseme (minimum duration for stability)
          if (currentTime - lastVisemeTime.current > 50) {
            setCurrentViseme(detectedViseme);
            lastVisemeTime.current = currentTime;
            
            // Debug log
            if (Math.random() < 0.05) {
              console.log(`Azure viseme: ${detectedViseme} → mouth ${(VISEME_TO_MOUTH[detectedViseme] * 100).toFixed(0)}%`);
            }
          }
          
          // Get target mouth
          const targetMouth = VISEME_TO_MOUTH[detectedViseme] || 0;
          
          // Smooth interpolation
          const smoothing = 0.3;
          mouthValueRef.current = 
            smoothing * targetMouth + (1 - smoothing) * mouthValueRef.current;
          
          setMouthOpenness(mouthValueRef.current);
        } else {
          // Close mouth gradually
          mouthValueRef.current *= 0.92;
          setMouthOpenness(mouthValueRef.current);
          if (mouthValueRef.current < 0.01) {
            setCurrentViseme(0);
          }
        }

        animationFrameRef.current = requestAnimationFrame(analyze);
      };

      analyze();

      console.log('✅ Azure SDK-compatible lip-sync initialized (frequency analysis)');

    } catch (error) {
      console.error('Failed to initialize Azure lip-sync:', error);
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (audioContextRef.current?.state !== 'closed') {
        audioContextRef.current?.close();
      }
    };
  }, [audioElement, audioElement?.srcObject, enabled]);

  return { mouthOpenness, currentViseme, isSpeaking };
}

