"use client";

import React, { useRef, useState, useEffect } from 'react';
import { Live2DAvatarCanvas } from './Live2DAvatarCanvas';
import { Button } from '@/components/ui/button';

export function Live2DTest() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [testText, setTestText] = useState('');

  useEffect(() => {
    // Create audio element for testing
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.crossOrigin = 'anonymous';
    }
  }, []);

  const speakTestSentence = async (text: string) => {
    setTestText(text);
    
    // Use Web Speech API for testing
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      
      utterance.onstart = () => {
        setIsPlaying(true);
        console.log('🎤 Test speech started:', text);
      };
      
      utterance.onend = () => {
        setIsPlaying(false);
        console.log('✅ Test speech ended');
      };

      window.speechSynthesis.speak(utterance);
      
      // Create audio stream from speech synthesis
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (audioRef.current) {
          audioRef.current.srcObject = stream;
          await audioRef.current.play();
        }
      } catch (e) {
        console.warn('Microphone not available for test:', e);
      }
    }
  };

  const testSentences = [
    "Oh wow, that's amazing!",
    "Hello there, how are you today?",
    "I love talking with you!",
    "Amazing vowels: Ah, Oh, Oo, Ee, Ay",
    "Consonants test: Pop, Top, Kick, Big, Mom"
  ];

  return (
    <div className="fixed bottom-20 right-4 z-50 bg-white rounded-lg shadow-2xl border-2 border-purple-500 p-4 max-w-md">
      <h3 className="font-bold text-lg mb-3 text-purple-900">🧪 Live2D Lip-Sync Test</h3>
      
      {/* Avatar Preview */}
      <div className="mb-4 bg-gradient-to-br from-purple-50 to-pink-50 rounded-lg overflow-hidden">
        <Live2DAvatarCanvas
          audioElement={audioRef.current}
          isActive={true}
          currentTranscript={testText}
          className="w-full h-64"
        />
      </div>

      {/* Test Buttons */}
      <div className="space-y-2">
        <p className="text-sm text-gray-600 mb-2">Click to test lip-sync:</p>
        {testSentences.map((sentence, idx) => (
          <Button
            key={idx}
            onClick={() => speakTestSentence(sentence)}
            variant="outline"
            size="sm"
            className="w-full text-left justify-start text-xs"
            disabled={isPlaying}
          >
            {idx + 1}. {sentence.substring(0, 35)}...
          </Button>
        ))}
        
        <Button
          onClick={() => window.speechSynthesis.cancel()}
          variant="destructive"
          size="sm"
          className="w-full mt-3"
        >
          Stop Speech
        </Button>
      </div>

      <div className="mt-3 p-2 bg-blue-50 rounded text-xs">
        <p className="font-semibold text-blue-900">💡 Tip:</p>
        <p className="text-blue-700">
          Watch the debug panel (top-right) for viseme changes and mouth percentage.
          Vowels should show 70-100% mouth opening!
        </p>
      </div>
    </div>
  );
}

