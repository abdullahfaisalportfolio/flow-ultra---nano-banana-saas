
import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { IngredientOptions } from "../types";

/**
 * Creates and returns a new instance of the GoogleGenAI client.
 * Using a factory function ensures we always use the latest API key from process.env.
 */
const getAIClient = () => {
  return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

/**
 * Generates or edits an image using gemini-2.5-flash-image (Nano Banana).
 * If base64Image is provided, it performs image editing.
 */
export const generateImage = async (prompt: string, base64Image?: string) => {
  const ai = getAIClient();
  // Using gemini-2.5-flash-image as the default for general image tasks.
  const model = 'gemini-2.5-flash-image';
  
  const contents: any = { parts: [] };
  if (base64Image) {
    // Add image context for editing if available.
    contents.parts.push({
      inlineData: {
        mimeType: 'image/png',
        data: base64Image.split(',')[1] || base64Image,
      },
    });
  }
  contents.parts.push({ text: prompt });

  const response = await ai.models.generateContent({
    model,
    contents,
    config: {
      imageConfig: {
        aspectRatio: "1:1"
        // imageSize is removed as it is only supported by Pro models.
      }
    }
  });

  // Extract the generated image data from the response parts.
  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  throw new Error("No image data returned from model");
};

/**
 * Uses gemini-3-flash-preview to parse a complex script into discrete visual scene prompts.
 * Returns a JSON array of strings.
 */
export const parseScriptToScenes = async (script: string): Promise<string[]> => {
  const ai = getAIClient();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Parse the following video script into a list of concise visual scene prompts (maximum 5). Each scene should be a direct description of what we see. Output only as a JSON array of strings. Script: ${script}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: { type: Type.STRING }
      }
    }
  });
  
  try {
    // Accessing .text directly as a property (not a method).
    const text = response.text || "[]";
    return JSON.parse(text);
  } catch (e) {
    return [script];
  }
};

/**
 * Expands a simple user prompt into a more descriptive cinematic prompt.
 */
export const expandPrompt = async (prompt: string): Promise<string> => {
  const ai = getAIClient();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `You are an expert cinematographer's assistant. Rewrite the following video generation prompt to be more descriptive, detailed, and cinematic. Focus on lighting, texture, and camera movement. Keep it under 60 words. Prompt: "${prompt}"`,
  });
  return response.text || prompt;
};

interface VideoConfig {
  aspectRatio?: string;
  model?: string;
}

/**
 * Generates a video using the Veo fast model based on a prompt and optional starting/ending frames.
 * Includes ingredients like style and mood in the prompt for cinematic results.
 */
export const generateVideo = async (
  prompt: string, 
  ingredients: IngredientOptions, 
  startingImage?: string, 
  endingImage?: string,
  config: VideoConfig = {}
) => {
  const ai = getAIClient();
  const fullPrompt = `${prompt}. Style: ${ingredients.style}. Motion: ${ingredients.motion}. Mood: ${ingredients.mood}.`;
  
  // Map UI model names to API model names
  // Default to Fast
  let modelName = 'veo-3.1-fast-generate-preview';
  
  if (config.model) {
    if (config.model.includes('Quality')) {
      modelName = 'veo-3.1-generate-preview';
    }
    // Note: Veo 2 options will fallback to Veo 3.1 models as they are the currently supported versions in this SDK context.
  }

  let options: any = {
    model: modelName,
    prompt: fullPrompt,
    config: {
      numberOfVideos: 1, // API limitation requires 1 for now, looping handled in UI
      resolution: '720p',
      aspectRatio: config.aspectRatio || '16:9'
    }
  };

  if (startingImage) {
    options.image = {
      imageBytes: startingImage.split(',')[1] || startingImage,
      mimeType: 'image/png'
    };
  }

  if (endingImage) {
    options.config.lastFrame = {
      imageBytes: endingImage.split(',')[1] || endingImage,
      mimeType: 'image/png'
    };
  }

  // Start the video generation long-running operation.
  let operation = await ai.models.generateVideos(options);

  // Poll for completion every 10 seconds.
  while (!operation.done) {
    await new Promise(resolve => setTimeout(resolve, 10000));
    operation = await ai.operations.getVideosOperation({ operation: operation });
  }

  // Retrieve the MP4 video using the signed URI and the API key.
  const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
  const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
  const blob = await response.blob();
  return URL.createObjectURL(blob);
};
