-- Update existing "Teacher Sarah" avatar to use Haru model from CDN
UPDATE public.live2d_avatars
SET model_path = 'https://cdn.jsdelivr.net/gh/guansss/pixi-live2d-display/test/assets/haru/haru_greeter_t03.model3.json'
WHERE name = 'Teacher Sarah';

-- Insert "Teacher Sarah" avatar if it doesn't exist
INSERT INTO public.live2d_avatars (
  name,
  description,
  model_path,
  welcome_text,
  voice_provider,
  voice_name,
  voice_description,
  is_active
)
VALUES (
  'Teacher Sarah',
  'Your friendly AI teacher who can help with learning and conversation',
  'https://cdn.jsdelivr.net/gh/guansss/pixi-live2d-display/test/assets/haru/haru_greeter_t03.model3.json',
  'Hello! I''m Teacher Sarah, ready to help you learn and explore new ideas. What would you like to know today?',
  'openai',
  'alloy',
  'A clear, friendly, and professional voice perfect for teaching',
  true
)
ON CONFLICT DO NOTHING;

-- Insert "Shizuku" avatar
INSERT INTO public.live2d_avatars (
  name,
  description,
  model_path,
  welcome_text,
  voice_provider,
  voice_name,
  voice_description,
  is_active
)
VALUES (
  'Shizuku',
  'A cute and energetic AI companion ready to chat and have fun',
  'https://cdn.jsdelivr.net/gh/guansss/pixi-live2d-display/test/assets/shizuku/shizuku.model.json',
  'Hey there! I''m Shizuku! Nice to meet you. What do you want to talk about today?',
  'openai',
  'nova',
  'C cheerful and energetic voice that brings joy to every conversation',
  true
)
ON CONFLICT DO NOTHING;

