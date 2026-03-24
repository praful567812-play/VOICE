import { GoogleGenAI, Modality, GenerateContentResponse } from "@google/genai";

export type VoiceName = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';

export interface CustomPronunciation {
  word: string;
  phonetic: string;
}

export interface TTSOptions {
  voiceName: VoiceName;
  text: string;
  emotion?: string;
  useFillers?: boolean;
  styleIntensity?: number;
  mode?: string;
  customPronunciations?: CustomPronunciation[];
  clonedVoiceAudio?: string; // Base64 encoded audio sample
  // Pro Creator Controls
  naturalness?: number;
  stability?: number;
  expressiveness?: number;
  pauseDensity?: number;
  breathAmount?: number;
  hindiClarity?: number;
  energyCurve?: string;
}

/**
 * Wraps raw PCM data in a WAV header.
 * Gemini TTS returns raw 16-bit linear PCM at 24kHz.
 */
const encodeWAV = (base64Pcm: string): string => {
  const pcmData = Uint8Array.from(atob(base64Pcm), c => c.charCodeAt(0));
  const numChannels = 1;
  const sampleRate = 24000;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = pcmData.length;
  
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  
  const writeString = (offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };

  /* RIFF identifier */
  writeString(0, 'RIFF');
  /* file length */
  view.setUint32(4, 36 + dataSize, true);
  /* RIFF type */
  writeString(8, 'WAVE');
  /* format chunk identifier */
  writeString(12, 'fmt ');
  /* format chunk length */
  view.setUint32(16, 16, true);
  /* sample format (raw) */
  view.setUint16(20, 1, true);
  /* channel count */
  view.setUint16(22, numChannels, true);
  /* sample rate */
  view.setUint32(24, sampleRate, true);
  /* byte rate (sample rate * block align) */
  view.setUint32(28, byteRate, true);
  /* block align (channel count * bytes per sample) */
  view.setUint16(32, blockAlign, true);
  /* bits per sample */
  view.setUint16(34, bitsPerSample, true);
  /* data chunk identifier */
  writeString(36, 'data');
  /* data chunk length */
  view.setUint32(40, dataSize, true);

  // Write PCM data
  const uint8View = new Uint8Array(buffer, 44);
  uint8View.set(pcmData);

  // Convert to base64
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

export const generateStory = async (prompt: string, mode: string = 'story'): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
  
  const modeInstructions = {
    story: "Write a warm, cinematic narrative story with emotional depth. Use slow dramatic pacing with suspense and curiosity.",
    facts: "Write a clear, authoritative educational script. Be clear and friendly like a teacher explaining concepts.",
    mystery: "Write a suspenseful, dark mystery script. Use short, punchy sentences and build tension.",
    motivation: "Write a powerful, high-energy motivational speech. Start calm, build intensity, and end with strong motivation.",
    podcast: "Write a relaxed, natural conversational script like talking to a friend.",
    comedy: "Write a playful, humorous script with comedic timing and setup for punchlines.",
    creator: "Write an energetic, engaging YouTube script with a strong hook at the beginning.",
    documentary: "Write a deep, authoritative documentary script with professional pacing.",
    spiritual: "Write a calm, soulful spiritual script with deep emotional resonance.",
    news: "Write a professional, fast-paced news anchor script in Hindi/English."
  }[mode as keyof typeof modeInstructions] || "Write an engaging script.";

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: `${modeInstructions} Based on this prompt: ${prompt}. Keep it under 200 words. Format it for a professional voice recording. If the prompt is in Hindi, respond in Hindi.`,
  });
  return response.text || "Failed to generate story.";
};

export const generateSpeech = async (options: TTSOptions): Promise<string | undefined> => {
  const { 
    voiceName, text, emotion, useFillers, styleIntensity, mode, customPronunciations,
    clonedVoiceAudio,
    naturalness = 0.8, stability = 0.7, expressiveness = 0.8, 
    pauseDensity = 0.5, breathAmount = 0.3, hindiClarity = 0.9,
    energyCurve = 'balanced'
  } = options;
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
  
  try {
    // Advanced prosody and style instructions
    const fillerInstruction = useFillers ? "Include natural human fillers like 'uhm', 'well', or subtle breath sounds where appropriate for a more human feel." : "Do not include any filler words.";
    const intensityLabel = styleIntensity && styleIntensity > 0.8 ? "theatrical and exaggerated" : styleIntensity && styleIntensity < 0.4 ? "subtle and understated" : "natural and balanced";
    
    const pronunciationGuide = customPronunciations && customPronunciations.length > 0
      ? `\nPRONUNCIATION DICTIONARY:\n${customPronunciations.map(p => `- "${p.word}" -> "${p.phonetic}"`).join('\n')}`
      : "";

    const modeBehavior = {
      motivation: "Motivational Speaker: Powerful, inspiring, energetic. Seminar-style build-up. High energy curve.",
      facts: "Educator / Teacher: Calm, clear, friendly. Medium pace, instructional clarity.",
      creator: "YouTuber / Content Creator: Energetic, engaging, fast but natural delivery. Strong hooks.",
      story: "Storyteller / Narrator: Warm, cinematic, emotional depth. Suspenseful pacing.",
      podcast: "Podcast Host: Relaxed, conversational, natural friend-to-friend tone.",
      comedy: "Entertainer: Playful, humorous, perfect comedic timing for punchlines.",
      documentary: "Documentary Narrator: Deep, authoritative, professional broadcast pacing.",
      spiritual: "Spiritual Guide: Calm, soulful, deep emotional resonance, slow pacing.",
      news: "News Anchor: Professional, fast-paced, authoritative, clear articulation."
    }[mode as keyof typeof modeBehavior] || "Natural human rhythm.";

    const cloningInstruction = clonedVoiceAudio 
      ? `[VOICE CLONING ACTIVE]
         Analyze the provided audio sample. Clone the speaker's exact vocal identity. 
         Pay strict attention to their regional pronunciation, speaking pace, emotional tone, and natural breathing pauses. 
         Generate the output matching this exact speaking style, ensuring it sounds like a natural, continuous flow of the original speaker.`
      : "";

    const emotionalPrompt = `
      [ULTRA-PREMIUM STUDIO PIPELINE ACTIVATED]
      ${cloningInstruction}
      
      STAGE 1: TEXT PREPROCESSING
      - Normalize punctuation for thought-group phrasing.
      - Detect emphasis words for contextual stress.
      - Resolve mixed-language (Hinglish) flow for native-like transition.
      
      STAGE 2: PROSODY & EMOTION PLANNING
      - Mode: ${modeBehavior}
      - Emotion: ${emotion || 'Dynamic Contextual Intelligence'} (Intensity: ${intensityLabel})
      - Naturalness: ${naturalness * 100}% | Stability: ${stability * 100}% | Expressiveness: ${expressiveness * 100}%
      - Energy Curve: ${energyCurve}
      
      STAGE 3: HINDI/HINGLISH INTELLIGENCE
      - Hindi Clarity: ${hindiClarity * 100}%
      - Handle Devanagari and Roman Hindi with native-like stress.
      - Ensure technical English words in Hindi flow sound integrated, not foreign.
      ${pronunciationGuide}
      
      STAGE 4: REALISM LAYER
      - Breath Amount: ${breathAmount * 100}% (Subtle, professional studio breaths)
      - Pause Density: ${pauseDensity * 100}% (Cinematic, intentional pauses)
      - ${fillerInstruction}
      
      FINAL INSTRUCTIONS FOR VOICE ENGINE:
      1. Read in meaningful thought groups, not word-by-word.
      2. Use expressive pauses after commas and longer, intentional pauses after full stops.
      3. Avoid robotic markers: no equal timing, no monotone pitch, no abrupt cuts.
      4. Questions must sound like questions; emotional lines must have human sentence melody.
      5. Output must be broadcast-quality, warm, clear, and articulate.
      
      TEXT TO NARRATE:
      ${text}
    `;

    const contents: any[] = [];
    if (clonedVoiceAudio) {
      contents.push({
        inlineData: {
          mimeType: "audio/wav",
          data: clonedVoiceAudio
        }
      });
    }
    contents.push({ text: emotionalPrompt });

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: contents,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Pcm = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Pcm) return undefined;

    // Wrap raw PCM in WAV header for browser compatibility
    return encodeWAV(base64Pcm);
  } catch (error) {
    console.error("TTS API Error:", error);
    throw error;
  }
};
