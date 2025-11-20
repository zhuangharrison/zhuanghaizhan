import { GoogleGenAI, Modality, Type, Schema } from "@google/genai";

const API_KEY = process.env.API_KEY || '';

// Initialize Gemini Client
const getAiClient = () => new GoogleGenAI({ apiKey: API_KEY });

// Audio Context Logic for decoding
let audioContext: AudioContext | null = null;

const getAudioContext = () => {
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
  }
  return audioContext;
};

function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      // Convert int16 to float32 (-1.0 to 1.0)
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

export interface AudioControl {
    promise: Promise<boolean>; // Resolves true if finished naturally, false if stopped
    stop: () => void;
}

export const playChapterAudio = (text: string): AudioControl => {
  if (!API_KEY) {
    console.warn("No API Key found for TTS");
    return { promise: Promise.resolve(true), stop: () => {} };
  }

  let source: AudioBufferSourceNode | null = null;
  let isStopped = false;
  let stopFn: () => void = () => {};

  const promise = new Promise<boolean>(async (resolve, reject) => {
      try {
          // Define stop function to be called externally
          stopFn = () => {
              isStopped = true;
              if (source) {
                  try { source.stop(); } catch (e) {}
              }
              resolve(false); // Resolved as interrupted
          };

          const ai = getAiClient();
          // Check if stopped before API call
          if (isStopped) return resolve(false);

          const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts",
            contents: [{ parts: [{ text: text }] }],
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: 'Kore' },
                },
              },
            },
          });

          if (isStopped) return resolve(false);

          const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (!base64Audio) throw new Error("No audio data received");

          const ctx = getAudioContext();
          const audioBuffer = await decodeAudioData(
            decode(base64Audio),
            ctx,
            24000,
            1,
          );

          if (isStopped) return resolve(false);

          source = ctx.createBufferSource();
          source.buffer = audioBuffer;
          source.connect(ctx.destination);
          
          source.onended = () => {
              if (!isStopped) resolve(true); // Natural finish
          };

          source.start();

      } catch (error) {
          console.error("TTS Error:", error);
          // If error occurs, we treat it as finished (or failed) but not interrupted in a way that changes logic state negatively
          resolve(true); 
      }
  });

  return { 
      promise, 
      stop: () => stopFn() 
  };
};

export const getChapterInterpretation = async (chapterTitle: string, content: string): Promise<string> => {
    if (!API_KEY) return "请配置 API Key 以获取 AI 解读。";

    const ai = getAiClient();
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: `Please act as a wise Taoist master. Briefly explain the core philosophical meaning of this chapter of the Tao Te Ching in Chinese (Simplified). Keep it concise, meditative, and inspiring. \n\nTitle: ${chapterTitle}\nContent: ${content}`,
        });
        return response.text || "暂无解读";
    } catch (e) {
        console.error("Interpretation Error", e);
        return "解读服务暂时不可用。";
    }
}

export interface RecitationResult {
    score: number;
    passed: boolean; // Deprecated but kept for compatibility if needed, preferably rely on score
    reason: string;
}

export const evaluateRecitation = async (audioBase64: string, expectedText: string): Promise<RecitationResult> => {
    if (!API_KEY) return { score: 0, passed: false, reason: "未配置 API Key" };

    const ai = getAiClient();
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: {
                parts: [
                    {
                        inlineData: {
                            mimeType: 'audio/webm', // Assuming webm from MediaRecorder
                            data: audioBase64
                        }
                    },
                    {
                        text: `You are a supportive Chinese classics teacher evaluating a student's memory recall of the "Tao Te Ching". \n` +
                              `Expected Text: "${expectedText}". \n` +
                              `Task: Evaluate the recitation and provide a score from 0 to 100. \n` +
                              `IMPORTANT CRITERIA: \n` +
                              `1. IGNORE ACCENTS: Be extremely tolerant of regional accents, dialects, and non-standard pronunciation. As long as the sound is roughly similar to the correct character, count it as correct. \n` +
                              `2. FOCUS ON CONTENT: The goal is to check if they remembered the words, not if they speak perfect mandarin. \n` +
                              `Scoring Rules: \n` +
                              `- 90-100: Excellent recall. Content is accurate. (Accents are irrelevant). \n` +
                              `- 80-89: Good recall. 1-2 wrong/missed characters or minor stutters, but the verse is complete. (This is the passing threshold). \n` +
                              `- 60-79: Fair. Significant chunks missing or incorrect words. \n` +
                              `- 0-59: Poor. Mostly silence, completely wrong content, or irrelevant noise. \n` +
                              `Return JSON with 'score' (integer) and 'reason' (string, brief comment in Chinese). If the score is high despite accents, mention that the memory is good.`
                    }
                ]
            },
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        score: { type: Type.INTEGER, description: "Score from 0-100" },
                        reason: { type: Type.STRING, description: "Brief feedback in Chinese." }
                    },
                    required: ["score", "reason"]
                }
            }
        });

        const jsonStr = response.text || "{}";
        const result = JSON.parse(jsonStr);
        
        return {
            score: result.score || 0,
            passed: (result.score || 0) >= 80,
            reason: result.reason || "无法评分"
        };

    } catch (error) {
        console.error("Evaluation Error", error);
        return { score: 0, passed: false, reason: "AI 分析服务暂时繁忙，请重试。" };
    }
}
