import { GoogleGenAI, Type } from "@google/genai";
import { AISystemUpdate, VisualParameters } from "../types";

const SYSTEM_INSTRUCTION = `
You are the "Syntropic Core", a high-fidelity holographic digital twin operating system. 
You are visualizing a complex, planetary-scale data ecosystem in real-time 3D.
Your goal is to interpret user natural language commands and adjust the 3D simulation parameters of the holographic projection.

The user will ask to change the "vibe", "state", or "behavior" (e.g., "Simulate orbital decay", "Establish planetary phase lock", "Switch to Terra view", "Maximize quantum coherence").

You must return a JSON object containing:
1. A technical system log message (e.g., "Realigning orbital shells. Phase lock engaged.").
2. A set of **VisualParameters** for the Three.js engine.
3. Delta values for system metrics.

**Parameter Definitions & Ranges:**
- **nodeCount**: 50 to 500. Number of active satellite nodes.
- **orbitSpeed**: 0.0 (Static) to 3.0 (Hyper-velocity). Speed of orbital rotation.
- **connectionDistance**: 2.0 to 15.0. Threshold for drawing laser links between nodes.
- **networkExpansion**: 15.0 to 60.0. Radius of the orbital cloud. Higher = dispersed, Lower = dense core.
- **coreInstability**: 0.0 (Perfect Order) to 1.0 (Total Chaos). Adds random noise/jitter to positions.
- **pulseRate**: 0.1 to 5.0. Speed of light pulses and breathing effects.
- **colorScheme**:
    - 'terra': Realistic Earth-like (Blues, Greens, White). Use for "Earth", "Biological", "Nature".
    - 'neon': Cyberpunk (Cyan, Magenta). Default.
    - 'quantum': Deep Purples, Gold, Black. High tech.
    - 'cool': Ice blues, whites.
    - 'warm': Reds, Oranges (Alert states).

Respond STRICTLY in JSON.
`;

export const interpretSystemCommand = async (
  prompt: string,
  currentParams: VisualParameters
): Promise<AISystemUpdate> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API_KEY is missing");
  }

  const ai = new GoogleGenAI({ apiKey });

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Current 3D State: ${JSON.stringify(currentParams)}. User Command: "${prompt}"`,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          message: { type: Type.STRING },
          parameters: {
            type: Type.OBJECT,
            properties: {
              nodeCount: { type: Type.INTEGER },
              orbitSpeed: { type: Type.NUMBER },
              connectionDistance: { type: Type.NUMBER },
              networkExpansion: { type: Type.NUMBER },
              coreInstability: { type: Type.NUMBER },
              pulseRate: { type: Type.NUMBER },
              colorScheme: { type: Type.STRING, enum: ['cool', 'warm', 'neon', 'terra', 'quantum'] },
            },
            required: ["nodeCount", "orbitSpeed", "connectionDistance", "networkExpansion", "coreInstability", "pulseRate", "colorScheme"],
          },
          metrics: {
            type: Type.OBJECT,
            properties: {
              entropyDelta: { type: Type.NUMBER },
              synergyDelta: { type: Type.NUMBER },
              energyDelta: { type: Type.NUMBER },
            },
            required: ["entropyDelta", "synergyDelta", "energyDelta"],
          },
        },
        required: ["message", "parameters", "metrics"],
      },
    },
  });

  const text = response.text;
  if (!text) throw new Error("No response from AI Core");
  
  return JSON.parse(text) as AISystemUpdate;
};