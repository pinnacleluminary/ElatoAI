import { useEffect, useRef, useState } from 'react';

interface AudioAnalyzerResult {
  volume: number;
  isSpeaking: boolean;
  mouthOpenness: number; // 0 to 1 for lip-sync
}

export function useAudioAnalyzer(
  audioElement: HTMLAudioElement | null,
  enabled: boolean = true
): AudioAnalyzerResult {
  const [volume, setVolume] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [mouthOpenness, setMouthOpenness] = useState(0);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number>();
  const smoothedVolumeRef = useRef(0);

  useEffect(() => {
    if (!audioElement || !enabled) {
      setVolume(0);
      setIsSpeaking(false);
      setMouthOpenness(0);
      return;
    }

    // Wait for srcObject to be available
    if (!audioElement.srcObject) {
      console.log('Waiting for audio stream...');
      return;
    }

    let audioContext: AudioContext;
    let analyzer: AnalyserNode;
    
    try {
      // Create audio context and analyzer
      audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      analyzer = audioContext.createAnalyser();
      analyzer.fftSize = 256;
      analyzer.smoothingTimeConstant = 0.8;
      
      // Create source from the audio element's stream
      const source = audioContext.createMediaStreamSource(
        audioElement.srcObject as MediaStream
      );
      source.connect(analyzer);

      audioContextRef.current = audioContext;
      analyzerRef.current = analyzer;
      
      console.log('Audio analyzer initialized for lip-sync');
    } catch (error) {
      console.error('Failed to initialize audio analyzer:', error);
      return;
    }

    const bufferLength = analyzer.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const analyze = () => {
      if (!analyzerRef.current) return;

      analyzerRef.current.getByteFrequencyData(dataArray);

      // Focus on speech frequency range (85Hz - 3000Hz for human voice)
      // Most energy in vowels is 300-3000Hz
      const lowBin = Math.floor((85 / 24000) * bufferLength);    // 85Hz
      const highBin = Math.floor((3000 / 24000) * bufferLength); // 3000Hz
      
      // Calculate weighted average for speech frequencies
      let speechSum = 0;
      let speechBins = 0;
      
      for (let i = lowBin; i < Math.min(highBin, bufferLength); i++) {
        // Weight mid-range frequencies more (where vowels are)
        const weight = i >= lowBin + 10 ? 1.5 : 1.0;
        speechSum += dataArray[i] * weight;
        speechBins += weight;
      }
      
      const speechAverage = speechBins > 0 ? speechSum / speechBins : 0;
      const normalizedVolume = speechAverage / 255;

      // Less aggressive smoothing for better lip-sync accuracy
      const smoothingFactor = 0.15; // Reduced from 0.3 for more responsiveness
      smoothedVolumeRef.current =
        smoothingFactor * normalizedVolume +
        (1 - smoothingFactor) * smoothedVolumeRef.current;

      setVolume(smoothedVolumeRef.current);

      // Determine if speaking (lower threshold for better detection)
      const speakingThreshold = 0.015;
      const speaking = smoothedVolumeRef.current > speakingThreshold;
      setIsSpeaking(speaking);

      // Calculate mouth openness with more dynamic range for speech
      // Using different curve for more expressive lip-sync
      let mouthOpen = 0;
      if (speaking) {
        // More responsive curve for active speech
        const intensity = smoothedVolumeRef.current * 8; // Increased multiplier
        mouthOpen = Math.min(1, Math.pow(intensity, 0.6)); // Faster response curve
      } else {
        // Gentle close when not speaking
        mouthOpen = Math.max(0, smoothedVolumeRef.current * 1.5);
      }
      
      setMouthOpenness(mouthOpen);

      animationFrameRef.current = requestAnimationFrame(analyze);
    };

    analyze();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (audioContextRef.current?.state !== 'closed') {
        audioContextRef.current?.close();
      }
    };
  }, [audioElement, audioElement?.srcObject, enabled]); // Re-run when srcObject changes

  return { volume, isSpeaking, mouthOpenness };
}

