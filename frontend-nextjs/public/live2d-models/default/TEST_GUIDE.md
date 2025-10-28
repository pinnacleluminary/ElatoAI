# Shizuku Live2D Avatar Test Guide

## ✅ Model Installed Successfully!

The Shizuku Live2D model is now set up and ready to test.

## 🎯 Quick Test

1. **Make sure the dev server is running:**
   ```bash
   npm run dev
   ```

2. **Open the app:**
   - Go to http://localhost:3000

3. **Start a conversation:**
   - Click on a character to chat
   - Click the conversation button
   - The avatar should appear at the top of the chat panel!

## 🎭 Testing Expressions

Try saying these phrases to trigger different expressions:

### Happy Expression
- "I'm so **happy** to help you!"
- "That's **wonderful** news!"
- "This is **great**!"

### Sad Expression
- "I'm **sorry** to hear that"
- "That's very **unfortunate**"
- "How **sad**..."

### Surprised Expression  
- "**Wow**, that's amazing!"
- "**Really**? I didn't know that!"
- "That's **unbelievable**!"

## 🎤 Testing Lip-Sync

The avatar's mouth should move automatically when:
- The AI is speaking (OpenAI/ElevenLabs audio)
- In sync with the audio volume
- Natural opening and closing

## ⚙️ Customization

### Adjust Avatar Size

Edit `app/components/Realtime/config/live2dConfig.ts`:

```typescript
scale: 0.2,  // Make bigger (default: 0.15)
scale: 0.1,  // Make smaller
```

### Adjust Position

```typescript
position: { x: 0, y: 0 },    // Center
position: { x: 0.2, y: -0.1 }, // Right and up
position: { x: -0.2, y: 0.2 }, // Left and down
```

### Change Canvas Height

In `App.tsx`, find the Live2DAvatarCanvas component:

```typescript
className="w-full h-64 md:h-80"  // Current
className="w-full h-48 md:h-64"  // Smaller
className="w-full h-80 md:h-96"  // Larger
```

## 🎨 Model Information

**Model:** Shizuku  
**Format:** Live2D Cubism 2.1  
**Source:** pixi-live2d-display test assets  
**License:** Free for testing/development

### Available Expressions:
- f01 (neutral) - Mapped to: neutral, angry, thinking
- f02 (happy) - Mapped to: happy
- f03 (sad) - Mapped to: sad
- f04 (surprised) - Mapped to: surprised

### Features:
- ✅ Multiple expressions
- ✅ Physics simulation
- ✅ Idle animations
- ✅ Pose data
- ✅ 6 high-quality textures (1024x1024)

## 🐛 Troubleshooting

### Avatar Not Showing
1. Check browser console (F12) for errors
2. Verify you're in a conversation (avatar only shows when connected)
3. Refresh the page

### No Lip-Sync
1. Make sure audio is playing
2. Check that audio permissions are granted
3. Try adjusting `lipSyncSmoothing` in config

### Expressions Not Changing
1. Check console for "Expression changed to:" messages
2. Try more explicit phrases like "I'm very happy!"
3. Expressions change based on the AI's responses, not user input

### Performance Issues
1. Close other browser tabs
2. Reduce avatar size (scale: 0.1)
3. Use Chrome/Edge for better WebGL performance

## 📊 Debug Mode

To see what's happening, open browser console (F12) and look for:
- `Live2D model loaded successfully` - Model loaded
- `Expression changed to: happy (f02)` - Expression changes
- Any errors or warnings

## 🎉 Next Steps

1. Try different conversation topics to see expression changes
2. Adjust the avatar size and position to your liking
3. Add more expression keywords in `live2dConfig.ts`
4. Try downloading other Live2D models

## 🌐 Get More Models

- **Official Live2D**: https://www.live2d.com/en/download/sample-data/
- **Live2D Viewer**: https://github.com/guansss/pixi-live2d-display
- **Community**: https://nizima.com/ (some free models)

## 📚 Documentation

- Full Guide: `/docs/Live2DAvatars.md`
- Quick Start: `/LIVE2D_QUICKSTART.md`
- Model Setup: `/public/live2d-models/README.md`

---

**Enjoy your AI avatar! 🎊**

