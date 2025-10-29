export interface Live2DExpression {
  name: string;
  file?: string;
  parameters?: {
    [key: string]: number;
  };
}

export interface Live2DModelConfig {
  modelPath: string;
  scale: number;
  position: { x: number; y: number };
  expressions: Live2DExpression[];
}

// Expression mapping based on conversation context
export const EXPRESSION_MAP: { [key: string]: string } = {
  // Positive emotions
  happy: 'happy',
  excited: 'happy',
  joyful: 'happy',
  cheerful: 'happy',
  pleased: 'happy',
  
  // Negative emotions
  sad: 'sad',
  upset: 'sad',
  disappointed: 'sad',
  unhappy: 'sad',
  
  // Surprise
  surprised: 'surprised',
  shocked: 'surprised',
  amazed: 'surprised',
  
  // Anger
  angry: 'angry',
  frustrated: 'angry',
  annoyed: 'angry',
  
  // Neutral/Thinking
  thinking: 'thinking',
  wondering: 'thinking',
  pondering: 'thinking',
  considering: 'thinking',
  
  // Default
  neutral: 'neutral',
  calm: 'neutral',
};

// Keywords that trigger specific expressions
export const EXPRESSION_KEYWORDS: { [expression: string]: string[] } = {
  happy: ['happy', 'great', 'wonderful', 'excellent', 'amazing', 'love', 'perfect', 'fantastic', 'good', 'nice', 'excited', 'joy'],
  sad: ['sad', 'sorry', 'unfortunate', 'bad', 'terrible', 'awful', 'disappointed', 'regret'],
  surprised: ['wow', 'really', 'seriously', 'amazing', 'incredible', 'unbelievable', 'surprised', 'shock'],
  angry: ['angry', 'frustrated', 'annoyed', 'upset', 'mad', 'irritated'],
  thinking: ['hmm', 'let me think', 'consider', 'perhaps', 'maybe', 'wondering', 'thinking'],
};

// Default Live2D model configuration
// Using Shizuku model from jsdelivr CDN (pixi-live2d-display test assets)
export const DEFAULT_MODEL_CONFIG: Live2DModelConfig = {
  modelPath: 'https://cdn.jsdelivr.net/gh/guansss/pixi-live2d-display/test/assets/shizuku/shizuku.model.json',
  scale: 0.25,  // Not used anymore, auto-scales to fit canvas
  position: { x: 0, y: 0 },  // Not used anymore, avatar is always centered
  expressions: [
    { name: 'neutral', file: 'f01' },     // Default expression
    { name: 'happy', file: 'f02' },       // Happy/smiling
    { name: 'sad', file: 'f03' },         // Sad/concerned
    { name: 'surprised', file: 'f04' },   // Surprised/amazed
    { name: 'angry', file: 'f01' },       // Using neutral for now
    { name: 'thinking', file: 'f01' },    // Using neutral for now
  ],
};

// Detect expression from text
export function detectExpression(text: string): string {
  const lowerText = text.toLowerCase();
  
  // Check for keywords
  for (const [expression, keywords] of Object.entries(EXPRESSION_KEYWORDS)) {
    for (const keyword of keywords) {
      if (lowerText.includes(keyword)) {
        return expression;
      }
    }
  }
  
  // Check for punctuation cues
  if (text.includes('!') && !text.includes('?')) {
    return 'excited';
  }
  if (text.includes('?')) {
    return 'thinking';
  }
  
  return 'neutral';
}

export const ANIMATION_CONFIG = {
  lipSyncSmoothing: 0.15,
  expressionTransitionDuration: 500,
  idleBreathingIntensity: 0.02,
  blinkInterval: { min: 2000, max: 6000 },
  headTrackingIntensity: 0.3,
};

