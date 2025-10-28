# Live2D Avatar Setup Guide

This directory contains Live2D Cubism models for the AI avatar feature.

## Quick Start

### 1. Download a Free Live2D Model

You can get free Live2D models from:

- **Official Live2D Sample Data**: https://www.live2d.com/en/download/sample-data/
- **GitHub Repository**: https://github.com/guansss/pixi-live2d-display/tree/master/test/assets
- **Live2D Community**: https://nizima.com/ (some free models available)

### 2. Model Structure

Your model directory should look like this:

```
public/
└── live2d-models/
    └── default/           # Your model name
        ├── model.json     # Main model file
        ├── *.moc3         # Model data
        ├── *.model3.json  # Model settings
        ├── textures/      # Texture files
        │   └── *.png
        ├── motions/       # Motion files (optional)
        │   └── *.motion3.json
        └── expressions/   # Expression files (optional)
            └── *.exp3.json
```

### 3. Supported Formats

- **Live2D Cubism 3.0+** (.model3.json)
- **Live2D Cubism 2.1** (.model.json)

### 4. Configuration

Update the model path in `/app/components/Realtime/config/live2dConfig.ts`:

```typescript
export const DEFAULT_MODEL_CONFIG: Live2DModelConfig = {
  modelPath: '/live2d-models/your-model-name/model.json',
  scale: 0.15,  // Adjust size
  position: { x: 0, y: 0.1 },  // Adjust position
  // ...
};
```

## Recommended Free Models

### 1. Hiyori (Official Sample)

Download from: https://www.live2d.com/en/download/sample-data/

- Simple and well-documented
- Good for testing
- Includes expressions and motions

### 2. Shizuku (Official Sample)

Download from: https://www.live2d.com/en/download/sample-data/

- More complex model
- Multiple expressions
- Professional quality

### 3. Custom Models

You can create your own Live2D models using:
- **Live2D Cubism Editor**: https://www.live2d.com/en/download/cubism/
- Follow the official tutorials: https://docs.live2d.com/

## Model Parameters

The avatar system uses these standard parameters for animation:

| Parameter | Description | Used For |
|-----------|-------------|----------|
| `ParamMouthOpenY` | Mouth vertical opening | Lip-sync |
| `ParamEyeLOpen` | Left eye opening | Blinking |
| `ParamEyeROpen` | Right eye opening | Blinking |
| `ParamBreath` | Breathing motion | Idle animation |
| `ParamAngleX` | Head rotation X | Head tracking |
| `ParamAngleY` | Head rotation Y | Head tracking |
| `ParamAngleZ` | Head rotation Z | Head tracking |

## Expression Files

Create custom expressions in your model's `expressions/` folder:

**Example: happy.exp3.json**
```json
{
  "Type": "Live2D Expression",
  "FadeInTime": 0.5,
  "FadeOutTime": 0.5,
  "Parameters": [
    {
      "Id": "ParamMouthForm",
      "Value": 1,
      "Blend": "Add"
    },
    {
      "Id": "ParamEyeSmile",
      "Value": 1,
      "Blend": "Multiply"
    }
  ]
}
```

## Troubleshooting

### Model Not Loading

1. Check browser console for errors
2. Verify file paths are correct
3. Ensure model.json is valid JSON
4. Check that all texture files exist

### Performance Issues

1. Reduce model resolution
2. Simplify mesh (less polygons)
3. Reduce texture size
4. Disable complex physics

### Lip-sync Not Working

1. Ensure model has `ParamMouthOpenY` parameter
2. Check audio is playing
3. Verify microphone permissions

## Language Support

The avatar system includes sentiment detection for:
- **English** - Full keyword detection
- **German** - Add German keywords to `EXPRESSION_KEYWORDS` in config

To add German support:

```typescript
export const EXPRESSION_KEYWORDS: { [expression: string]: string[] } = {
  happy: ['happy', 'great', 'glücklich', 'toll', 'wunderbar', ...],
  sad: ['sad', 'sorry', 'traurig', 'schade', ...],
  // ...
};
```

## License Notes

- Ensure you have rights to use any Live2D model
- Official sample models are for testing/development
- Commercial use may require different licenses
- Check each model's LICENSE file

## Resources

- **Live2D Docs**: https://docs.live2d.com/
- **pixi-live2d-display**: https://github.com/guansss/pixi-live2d-display
- **Community Forum**: https://community.live2d.com/

## Support

For issues with Live2D integration, check:
1. Browser console errors
2. Network tab for failed resource loads
3. Live2D model compatibility

