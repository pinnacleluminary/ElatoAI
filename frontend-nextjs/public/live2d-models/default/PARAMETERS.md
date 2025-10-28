# Shizuku Model Parameters (Live2D Cubism 2.1)

## ✅ Confirmed Working Parameters

These parameters are used by the avatar system for the Shizuku model:

### Lip-Sync
- `PARAM_MOUTH_OPEN_Y` - Mouth vertical opening (0-1)

### Head Movement
- `PARAM_ANGLE_X` - Head turn left/right (-30 to 30)
- `PARAM_ANGLE_Y` - Head tilt up/down (-30 to 30)
- `PARAM_ANGLE_Z` - Head tilt side-to-side (-30 to 30)

### Body Movement
- `PARAM_BODY_ANGLE_X` - Body sway left/right (-10 to 10)

### Eyes
- `PARAM_EYE_L_OPEN` - Left eye openness (0-1)
- `PARAM_EYE_R_OPEN` - Right eye openness (0-1)

### Breathing
- `PARAM_BREATH` - Breathing motion (-1 to 1)

## API Usage (Cubism 2.1)

```javascript
// Set parameter value
model.internalModel.setParamFloat('PARAM_MOUTH_OPEN_Y', 0.8);

// Get parameter value
const value = model.internalModel.getParamFloat('PARAM_MOUTH_OPEN_Y');
```

## Parameter Naming Convention

| Cubism 2.1 | Cubism 4+ | Description |
|------------|-----------|-------------|
| `PARAM_MOUTH_OPEN_Y` | `ParamMouthOpenY` | Mouth opening |
| `PARAM_ANGLE_X` | `ParamAngleX` | Head X rotation |
| `PARAM_ANGLE_Y` | `ParamAngleY` | Head Y rotation |
| `PARAM_EYE_L_OPEN` | `ParamEyeLOpen` | Left eye |
| `PARAM_BREATH` | `ParamBreath` | Breathing |

**Note:** Cubism 2.1 uses UPPERCASE with underscores, Cubism 4+ uses PascalCase.

## Current Implementation

The avatar now uses the correct **Cubism 2.1 API** (`setParamFloat`) for:
- ✅ Lip-sync with AI speech
- ✅ Head movements (dynamic based on volume)
- ✅ Body sway when speaking
- ✅ Eye blinking
- ✅ Breathing animation
- ✅ Expression changes

All parameters work with OpenAI, Azure OpenAI, and ElevenLabs!

