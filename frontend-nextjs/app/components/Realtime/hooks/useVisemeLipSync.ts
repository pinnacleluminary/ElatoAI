import { useEffect, useRef, useState } from 'react';

// Viseme mapping based on frequency patterns
// Maps audio characteristics to mouth shapes (visemes)
interface VisemeData {
  id: number;
  name: string;
  mouthOpenness: number;
  description: string;
}

// Standard viseme set (similar to Azure/SAPI)
const VISEMES: VisemeData[] = [
  { id: 0, name: 'sil', mouthOpenness: 0.0, description: 'Silence' },
  { id: 1, name: 'ae', mouthOpenness: 0.6, description: 'cat, bat' },
  { id: 2, name: 'ah', mouthOpenness: 1.0, description: 'father, hot' },
  { id: 3, name: 'ao', mouthOpenness: 0.75, description: 'ought, dog' },
  { id: 4, name: 'aw', mouthOpenness: 0.85, description: 'cow, how' },
  { id: 5, name: 'ay', mouthOpenness: 0.7, description: 'hide, my' },
  { id: 6, name: 'b', mouthOpenness: 0.0, description: 'bed (lips closed)' },
  { id: 7, name: 'ch', mouthOpenness: 0.4, description: 'chin' },
  { id: 8, name: 'd', mouthOpenness: 0.3, description: 'dad' },
  { id: 9, name: 'dh', mouthOpenness: 0.3, description: 'this' },
  { id: 10, name: 'eh', mouthOpenness: 0.55, description: 'bed' },
  { id: 11, name: 'er', mouthOpenness: 0.65, description: 'bird' },
  { id: 12, name: 'ey', mouthOpenness: 0.5, description: 'ate' },
  { id: 13, name: 'f', mouthOpenness: 0.25, description: 'fork' },
  { id: 14, name: 'g', mouthOpenness: 0.3, description: 'gap' },
  { id: 15, name: 'ih', mouthOpenness: 0.4, description: 'fill' },
  { id: 16, name: 'iy', mouthOpenness: 0.5, description: 'feel' },
  { id: 17, name: 'k', mouthOpenness: 0.25, description: 'card' },
  { id: 18, name: 'l', mouthOpenness: 0.4, description: 'lid' },
  { id: 19, name: 'm', mouthOpenness: 0.0, description: 'mat (lips closed)' },
  { id: 20, name: 'n', mouthOpenness: 0.15, description: 'no' },
  { id: 21, name: 'ow', mouthOpenness: 0.85, description: 'oat' },
];

interface VisemeLipSyncResult {
  mouthOpenness: number;
  currentViseme: number;
  isSpeaking: boolean;
  visemeName: string;
}

export function useVisemeLipSync(
  audioElement: HTMLAudioElement | null,
  enabled: boolean = true
): VisemeLipSyncResult {
  const [mouthOpenness, setMouthOpenness] = useState(0);
  const [currentViseme, setCurrentViseme] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [visemeName, setVisemeName] = useState('sil');
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number>();
  const smoothedMouthRef = useRef(0);
  const lastVisemeTime = useRef(Date.now());
  const recognizerRef = useRef<any>(null); // For future Azure SDK integration

  useEffect(() => {
    if (!audioElement || !enabled || !audioElement.srcObject) {
      setMouthOpenness(0);
      setCurrentViseme(0);
      setIsSpeaking(false);
      setVisemeName('sil');
      return;
    }

    try {
      // Create audio context and analyzer with higher resolution
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const analyzer = audioContext.createAnalyser();
      analyzer.fftSize = 2048; // Higher resolution for better frequency analysis
      analyzer.smoothingTimeConstant = 0.6;
      
      const source = audioContext.createMediaStreamSource(audioElement.srcObject as MediaStream);
      source.connect(analyzer);

      audioContextRef.current = audioContext;
      analyzerRef.current = analyzer;
      
      const bufferLength = analyzer.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const detectViseme = (frequencyData: Uint8Array): number => {
        const sampleRate = audioContext.sampleRate;
        
        // Analyze different frequency bands
        const getBandEnergy = (lowFreq: number, highFreq: number): number => {
          const lowBin = Math.floor((lowFreq / sampleRate) * bufferLength * 2);
          const highBin = Math.floor((highFreq / sampleRate) * bufferLength * 2);
          
          let sum = 0;
          for (let i = lowBin; i < Math.min(highBin, bufferLength); i++) {
            sum += frequencyData[i];
          }
          return sum / (highBin - lowBin);
        };

        // Get energy in different bands
        const lowEnergy = getBandEnergy(85, 500);     // Low frequencies
        const midEnergy = getBandEnergy(500, 2000);   // Mid frequencies (vowels)
        const highEnergy = getBandEnergy(2000, 4000); // High frequencies (consonants)
        const totalEnergy = lowEnergy + midEnergy + highEnergy;

        // Silence detection
        if (totalEnergy < 20) {
          return 0; // Silence viseme
        }

        // Detect vowel vs consonant
        const vowelRatio = midEnergy / (totalEnergy || 1);
        const consonantRatio = highEnergy / (totalEnergy || 1);

        // High mid-energy = vowels (open mouth) - LOWERED THRESHOLDS
        if (vowelRatio > 0.4) { // More sensitive (was 0.5)
          // Determine which vowel based on frequency distribution
          if (midEnergy > 40) { // Much lower (was 80)
            return 2; // ah - wide open (father)
          } else if (midEnergy > 30) { // Lower (was 60)
            return 21; // ow - rounded open (oat)
          } else if (midEnergy > 20) { // Lower (was 40)
            return 16; // iy - slightly open (feel)
          } else {
            return 10; // eh - medium open (bed)
          }
        }
        
        // High consonant energy
        if (consonantRatio > 0.4) {
          // Fricatives (f, s, sh, th)
          if (highEnergy > 60) {
            return 14; // sh, ch (chin)
          } else if (highEnergy > 40) {
            return 13; // f, v (fork)
          } else {
            return 8; // d, t (dad)
          }
        }
        
        // Lip closures (b, p, m)
        if (lowEnergy > midEnergy && lowEnergy > 30) {
          return 6; // b, p, m (closed)
        }

        // Default to slight opening
        return 1; // ae (neutral slight open)
      };

      const analyze = () => {
        if (!analyzerRef.current) return;

        analyzerRef.current.getByteFrequencyData(dataArray);

        // Calculate overall volume
        const sum = dataArray.reduce((a, b) => a + b, 0);
        const average = sum / bufferLength;
        const volume = average / 255;

        // Speaking detection
        const speaking = volume > 0.015;
        setIsSpeaking(speaking);
        
        // Debug: Log volume occasionally
        if (Math.random() < 0.05) {
          console.log(`Volume: ${(volume * 100).toFixed(1)}%, Speaking: ${speaking}`);
        }

        if (speaking) {
          // Detect current viseme based on frequency analysis
          const detectedViseme = detectViseme(dataArray);
          const currentTime = Date.now();
          
          // Update viseme (with minimum duration to avoid jitter)
          if (currentTime - lastVisemeTime.current > 50) { // Min 50ms per viseme (faster changes)
            setCurrentViseme(detectedViseme);
            setVisemeName(VISEMES[detectedViseme]?.name || 'sil');
            lastVisemeTime.current = currentTime;
            
            // Debug: Log viseme changes
            if (Math.random() < 0.1) { // 10% of the time
              console.log(`Viseme changed: ${VISEMES[detectedViseme]?.name} (${detectedViseme}) → ${(VISEMES[detectedViseme]?.mouthOpenness * 100).toFixed(0)}% mouth`);
            }
          }
          
          // Get target mouth opening for this viseme
          const targetMouth = VISEMES[detectedViseme]?.mouthOpenness || 0;
          
          // Smooth transition (faster for better speech matching)
          const smoothing = 0.35; // Increased for faster response (was 0.25)
          smoothedMouthRef.current = 
            smoothing * targetMouth + (1 - smoothing) * smoothedMouthRef.current;
          
          setMouthOpenness(smoothedMouthRef.current);
        } else {
          // Gradually close mouth when not speaking
          smoothedMouthRef.current *= 0.9;
          setMouthOpenness(smoothedMouthRef.current);
          
          if (smoothedMouthRef.current < 0.01) {
            setCurrentViseme(0);
            setVisemeName('sil');
          }
        }

        animationFrameRef.current = requestAnimationFrame(analyze);
      };

      analyze();

      console.log('✅ Viseme-based lip-sync initialized (frequency analysis)');
      console.log('Audio stream details:', {
        hasStream: !!audioElement.srcObject,
        streamId: (audioElement.srcObject as MediaStream)?.id,
        audioTracks: (audioElement.srcObject as MediaStream)?.getAudioTracks().length,
        analyzerFFTSize: analyzer.fftSize,
        bufferLength: bufferLength
      });

    } catch (error) {
      console.error('Failed to initialize viseme lip-sync:', error);
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (recognizerRef.current) {
        recognizerRef.current.close();
        recognizerRef.current = null;
      }
      if (audioContextRef.current?.state !== 'closed') {
        audioContextRef.current?.close();
      }
    };
  }, [audioElement, audioElement?.srcObject, enabled]);

  return { mouthOpenness, currentViseme, isSpeaking, visemeName };
}

