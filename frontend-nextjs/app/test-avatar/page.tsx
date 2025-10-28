"use client";

import React, { useRef, useState, useEffect } from 'react';
import { Live2DAvatarCanvas } from '../components/Realtime/components/Live2DAvatarCanvas';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAzureSpeechSDK } from '../components/Realtime/hooks/useAzureSpeechSDK';

export default function TestAvatarPage() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  
  const [isPlaying, setIsPlaying] = useState(false);
  const [testText, setTestText] = useState('');
  const [currentTest, setCurrentTest] = useState<string>('');
  
  // Azure Speech SDK configuration
  const [subscriptionKey, setSubscriptionKey] = useState('');
  const [region, setRegion] = useState('eastus');
  const [useAzure, setUseAzure] = useState(false);
  
  const azureConfig = useAzureSpeechSDK(
    subscriptionKey ? { subscriptionKey, region } : undefined
  );

  useEffect(() => {
    // Create audio element for testing
    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
  }, []);

  const playToneSequence = async (sentence: string, pattern: 'vowel' | 'consonant' | 'mixed') => {
    setTestText(sentence);
    setCurrentTest(pattern);
    setIsPlaying(true);

    // Use Azure Speech SDK if configured
    if (useAzure && azureConfig.isReady) {
      console.log('🎯 Using Azure Speech SDK with viseme events');
      await azureConfig.speak(sentence);
      setTimeout(() => {
        stopTest();
      }, 3000);
      return;
    }

    // Fallback: Use Web Speech API to actually speak the text
    if ('speechSynthesis' in window) {
      // Get system audio to capture speech
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false
          } 
        });
        
        if (audioRef.current) {
          audioRef.current.srcObject = stream;
          audioRef.current.volume = 1.0;
          await audioRef.current.play();
          console.log('✅ Microphone stream connected for speech capture');
        }
        
        // Small delay to ensure stream is ready
        setTimeout(() => {
          const utterance = new SpeechSynthesisUtterance(sentence);
          utterance.rate = 0.8; // Slower for better observation
          utterance.pitch = 1.0;
          utterance.volume = 1.0;
          utterance.lang = 'en-US';
          
          utterance.onstart = () => {
            console.log('🎤 Speaking:', sentence);
          };
          
          utterance.onend = () => {
            console.log('✅ Speech ended');
            setTimeout(() => {
              stopTest();
            }, 500);
          };
          
          utterance.onerror = (error) => {
            console.error('Speech error:', error);
            stopTest();
          };

          window.speechSynthesis.speak(utterance);
        }, 500);
        
      } catch (micError) {
        console.warn('Microphone access denied. Using system speech only.');
        
        // Fallback: Just use speech synthesis (may not capture audio for lip-sync)
        const utterance = new SpeechSynthesisUtterance(sentence);
        utterance.rate = 0.8;
        utterance.volume = 1.0;
        
        utterance.onend = () => {
          stopTest();
        };
        
        window.speechSynthesis.speak(utterance);
        
        console.warn('⚠️ Lip-sync may not work without microphone access (browser security)');
      }
    } else {
      console.error('Speech Synthesis not supported');
      stopTest();
    }
  };

  const stopTest = () => {
    // Stop Azure Speech SDK if using it
    if (useAzure) {
      azureConfig.stop();
    }
    
    // Stop speech synthesis
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    
    // Stop microphone stream
    if (audioRef.current?.srcObject) {
      const stream = audioRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      audioRef.current.srcObject = null;
    }
    
    setIsPlaying(false);
    setTestText('');
    setCurrentTest('');
    
    console.log('⏹️ Test stopped');
  };

  const testCases = [
    { text: "Oh wow, that's amazing!", pattern: 'mixed' as const, desc: 'Mixed vowels & consonants (~6 sec)' },
    { text: "Aaaah, Ooooh, Eeeee!", pattern: 'vowel' as const, desc: 'Pure vowels - mouth OPENS WIDE (~4 sec)' },
    { text: "Pop, Top, Kick, Fff", pattern: 'consonant' as const, desc: 'Consonants - mouth mostly closed (~3 sec)' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-50 p-8">
      <div className="max-w-6xl mx-auto">
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-2xl">🧪 Live2D Avatar Lip-Sync Test</CardTitle>
            <CardDescription>
              Test the viseme-based lip-sync system with Azure Speech SDK or Web Speech API
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                <Label className="text-sm font-semibold text-blue-900">Azure Speech SDK Configuration (Optional)</Label>
                <p className="text-xs text-blue-700 mt-1 mb-3">
                  For official Azure viseme events: Get your Azure Speech key from{' '}
                  <a href="https://portal.azure.com" target="_blank" rel="noopener noreferrer" className="underline">
                    Azure Portal
                  </a>
                </p>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="azure-key">Subscription Key</Label>
                    <Input
                      id="azure-key"
                      type="password"
                      placeholder="Enter your Azure Speech key"
                      value={subscriptionKey}
                      onChange={(e) => setSubscriptionKey(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="azure-region">Region</Label>
                    <Input
                      id="azure-region"
                      placeholder="eastus, westus, etc."
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                </div>
                
                {subscriptionKey && (
                  <div className="mt-3 p-2 bg-green-50 rounded">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useAzure}
                        onChange={(e) => setUseAzure(e.target.checked)}
                        className="rounded"
                      />
                      <span className="text-sm font-semibold text-green-900">
                        Use Azure Speech SDK (with viseme events)
                      </span>
                    </label>
                    {useAzure && azureConfig.isReady && (
                      <p className="text-xs text-green-700 mt-1">✅ Azure SDK ready!</p>
                    )}
                  </div>
                )}
                
                {!subscriptionKey && (
                  <div className="mt-3 p-2 bg-yellow-50 rounded">
                    <p className="text-xs text-yellow-700">
                      💡 <strong>No Azure key?</strong> System will use Web Speech API with frequency-based viseme detection as fallback.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Avatar Display */}
          <Card>
            <CardHeader>
              <CardTitle>Live2D Avatar</CardTitle>
              <CardDescription>Watch the mouth movement</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="bg-gradient-to-br from-purple-100 to-pink-100 rounded-lg">
                <Live2DAvatarCanvas
                  audioElement={audioRef.current}
                  isActive={true}
                  currentTranscript={testText}
                  className="w-full h-96"
                />
              </div>
              
              {currentTest && (
                <div className="mt-4 p-3 bg-blue-50 rounded">
                  <p className="text-sm font-semibold text-blue-900">Currently Testing:</p>
                  <p className="text-sm text-blue-700">{testText}</p>
                  <p className="text-xs text-blue-600 mt-1">Pattern: {currentTest}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Test Controls */}
          <Card>
            <CardHeader>
              <CardTitle>Test Controls</CardTitle>
              <CardDescription>Run different audio patterns</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {testCases.map((test, idx) => (
                  <div key={idx} className="border rounded-lg p-3">
                    <p className="font-semibold text-sm mb-1">{test.text}</p>
                    <p className="text-xs text-gray-600 mb-2">{test.desc}</p>
                    <Button
                      onClick={() => playToneSequence(test.text, test.pattern)}
                      disabled={isPlaying}
                      className="w-full"
                      size="sm"
                    >
                      {isPlaying && currentTest === test.pattern ? '▶️ Playing...' : '▶️ Play Test'}
                    </Button>
                  </div>
                ))}

                {isPlaying && (
                  <Button
                    onClick={stopTest}
                    variant="destructive"
                    className="w-full mt-4"
                  >
                    ⏹️ Stop Test
                  </Button>
                )}
              </div>

              {useAzure && azureConfig.isReady ? (
                <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded">
                  <p className="font-semibold text-sm text-green-900 mb-2">🎯 Azure Speech SDK Mode:</p>
                  <ul className="text-xs text-green-800 space-y-1">
                    <li>✅ Using official Azure viseme events</li>
                    <li>✅ Real-time lip-sync with 22 visemes</li>
                    <li>✅ Most accurate lip-sync possible</li>
                    <li>✅ Vowels → Mouth 100% | Consonants → Mouth 20%</li>
                  </ul>
                </div>
              ) : (
                <>
                  <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded">
                    <p className="font-semibold text-sm text-yellow-900 mb-2">🔍 What Will Happen (Fallback Mode):</p>
                    <ul className="text-xs text-yellow-800 space-y-1">
                      <li>1. Browser will request microphone permission</li>
                      <li>2. You'll HEAR the browser speak the sentence</li>
                      <li>3. Avatar mouth should move with the speech</li>
                      <li>4. Watch debug panel (top-right) for viseme changes</li>
                      <li>5. Vowels → Mouth 70-100% | Consonants → 0-30%</li>
                    </ul>
                  </div>

                  <div className="mt-4 p-3 bg-purple-50 rounded">
                    <p className="text-xs text-purple-700">
                      <strong>Note:</strong> Using Web Speech API with frequency-based viseme detection.
                      Microphone is needed to capture the speech for lip-sync analysis.
                      For best results, configure Azure Speech SDK above! 🚀
                    </p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Expected Results</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div className="p-3 bg-green-50 rounded">
                <p className="font-semibold text-green-900">✅ Vowel Test</p>
                <p className="text-xs text-green-700 mt-1">Visemes: ah, ow, iy, eh</p>
                <p className="text-xs text-green-700">Mouth: 70-100% open</p>
              </div>
              
              <div className="p-3 bg-blue-50 rounded">
                <p className="font-semibold text-blue-900">✅ Consonant Test</p>
                <p className="text-xs text-blue-700 mt-1">Visemes: b, p, t, k, f</p>
                <p className="text-xs text-blue-700">Mouth: 0-30% open</p>
              </div>
              
              <div className="p-3 bg-purple-50 rounded">
                <p className="font-semibold text-purple-900">✅ Mixed Test</p>
                <p className="text-xs text-purple-700 mt-1">Visemes: Alternating</p>
                <p className="text-xs text-purple-700">Mouth: Dynamic 0-100%</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

