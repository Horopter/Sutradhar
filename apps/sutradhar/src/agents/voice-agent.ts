/**
 * Voice Agent - LiveKit integration for TTS and STT
 * Handles real-time voice interactions with LiveKit
 */

import { IAgent, AgentTask, AgentResult, HealthStatus } from '../orchestrator/types';
import { log } from '../log';
import { env } from '../env';

class VoiceAgent implements IAgent {
  id = 'voice-agent';
  type = 'voice';
  version = '1.0.0';

  constructor() {
    log.info('VoiceAgent initialized');
  }

  capabilities(): string[] {
    return ['tts', 'stt', 'transcribe', 'synthesize'];
  }

  async execute(task: AgentTask): Promise<AgentResult> {
    const startTime = Date.now();

    try {
      switch (task.type) {
        case 'tts':
        case 'synthesize':
          return await this.synthesizeSpeech(task.payload, startTime);
        
        case 'stt':
        case 'transcribe':
          return await this.transcribeSpeech(task.payload, startTime);
        
        default:
          return {
            success: false,
            error: `Unknown task type: ${task.type}`,
            metadata: {
              latency: Date.now() - startTime,
              agentId: this.id,
            },
          };
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Voice agent execution failed',
        metadata: {
          latency: Date.now() - startTime,
          agentId: this.id,
        },
      };
    }
  }

  private async synthesizeSpeech(
    payload: any,
    startTime: number
  ): Promise<AgentResult> {
    try {
      const { text, voice, language, roomId, participantId } = payload;

      if (!text) {
        return {
          success: false,
          error: 'Text is required for TTS',
          metadata: {
            latency: Date.now() - startTime,
            agentId: this.id,
          },
        };
      }

      // Check if LiveKit is configured
      if (!env.LIVEKIT_URL || !env.LIVEKIT_API_KEY || !env.LIVEKIT_API_SECRET) {
        return {
          success: false,
          error: 'LiveKit not configured. Please set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET',
          metadata: {
            latency: Date.now() - startTime,
            agentId: this.id,
          },
        };
      }

      // For LiveKit TTS, we need to use the LiveKit SDK
      // This would typically involve:
      // 1. Connecting to a LiveKit room
      // 2. Using LiveKit's TTS service or integrating with OpenAI TTS
      // 3. Streaming audio to the room

      // For now, we'll use OpenAI TTS as a fallback and return instructions
      // In a full implementation, this would stream to LiveKit room
      
      const OPENAI_API_KEY = env.OPENAI_API_KEY;
      if (!OPENAI_API_KEY) {
        return {
          success: false,
          error: 'OpenAI API key not configured for TTS fallback',
          metadata: {
            latency: Date.now() - startTime,
            agentId: this.id,
          },
        };
      }

      // Use OpenAI TTS and return audio data
      // In production, this would be streamed to LiveKit room
      const nodeFetch = await import('node-fetch');
      const fetchFn = nodeFetch.default;

      const response = await fetchFn('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'tts-1',
          input: text.substring(0, 4096),
          voice: voice || 'alloy',
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        return {
          success: false,
          error: `TTS API error: ${errorText}`,
          metadata: {
            latency: Date.now() - startTime,
            agentId: this.id,
          },
        };
      }

      const audioBuffer = await response.arrayBuffer();
      const audioBase64 = Buffer.from(audioBuffer).toString('base64');
      const audioDataUri = `data:audio/mp3;base64,${audioBase64}`;

      return {
        success: true,
        data: {
          audioUrl: audioDataUri,
          format: 'mp3',
          text: text.substring(0, 4096),
          voice: voice || 'alloy',
          // LiveKit room info if provided
          roomId,
          participantId,
        },
        metadata: {
          latency: Date.now() - startTime,
          agentId: this.id,
          version: this.version,
        },
      };
    } catch (error: any) {
      log.error('TTS synthesis failed', error);
      return {
        success: false,
        error: error.message || 'Failed to synthesize speech',
        metadata: {
          latency: Date.now() - startTime,
          agentId: this.id,
        },
      };
    }
  }

  private async transcribeSpeech(
    payload: any,
    startTime: number
  ): Promise<AgentResult> {
    try {
      const { audioUrl, audioData, language, roomId, participantId } = payload;

      // For LiveKit STT, we would typically:
      // 1. Receive audio from LiveKit room
      // 2. Use LiveKit's transcription service or OpenAI Whisper
      // 3. Return transcribed text

      // Check if LiveKit is configured
      if (!env.LIVEKIT_URL || !env.LIVEKIT_API_KEY || !env.LIVEKIT_API_SECRET) {
        return {
          success: false,
          error: 'LiveKit not configured. Please set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET',
          metadata: {
            latency: Date.now() - startTime,
            agentId: this.id,
          },
        };
      }

      // For now, we'll use OpenAI Whisper as a fallback
      // In production, this would receive audio from LiveKit room
      
      const OPENAI_API_KEY = env.OPENAI_API_KEY;
      if (!OPENAI_API_KEY) {
        return {
          success: false,
          error: 'OpenAI API key not configured for STT fallback',
          metadata: {
            latency: Date.now() - startTime,
            agentId: this.id,
          },
        };
      }

      // If audioData is provided, use it directly
      // Otherwise, fetch from audioUrl
      let audioBuffer: ArrayBuffer;
      
      if (audioData) {
        // audioData is base64 encoded
        const buffer = Buffer.from(audioData, 'base64');
        audioBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
      } else if (audioUrl) {
        const nodeFetch = await import('node-fetch');
        const fetchFn = nodeFetch.default;
        const response = await fetchFn(audioUrl);
        if (!response.ok) {
          return {
            success: false,
            error: `Failed to fetch audio from URL: ${response.statusText}`,
            metadata: {
              latency: Date.now() - startTime,
              agentId: this.id,
            },
          };
        }
        audioBuffer = await response.arrayBuffer();
      } else {
        return {
          success: false,
          error: 'Either audioUrl or audioData is required for STT',
          metadata: {
            latency: Date.now() - startTime,
            agentId: this.id,
          },
        };
      }

      // Use OpenAI Whisper for transcription
      const { default: FormData } = await import('form-data');
      const formData = new FormData();
      formData.append('file', Buffer.from(audioBuffer), {
        filename: 'audio.webm',
        contentType: 'audio/webm',
      });
      formData.append('model', 'whisper-1');
      if (language) {
        formData.append('language', language);
      }

      const nodeFetch = await import('node-fetch');
      const fetchFn = nodeFetch.default;

      const response = await fetchFn('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
        },
        body: formData as any,
      });

      if (!response.ok) {
        const errorText = await response.text();
        return {
          success: false,
          error: `STT API error: ${errorText}`,
          metadata: {
            latency: Date.now() - startTime,
            agentId: this.id,
          },
        };
      }

      const result = await response.json() as { text?: string; language?: string };
      const transcript = result.text || '';

      return {
        success: true,
        data: {
          text: transcript,
          language: result.language || language || 'en',
          // LiveKit room info if provided
          roomId,
          participantId,
        },
        metadata: {
          latency: Date.now() - startTime,
          agentId: this.id,
          version: this.version,
        },
      };
    } catch (error: any) {
      log.error('STT transcription failed', error);
      return {
        success: false,
        error: error.message || 'Failed to transcribe speech',
        metadata: {
          latency: Date.now() - startTime,
          agentId: this.id,
        },
      };
    }
  }

  async health(): Promise<HealthStatus> {
    const livekitConfigured = !!(
      env.LIVEKIT_URL &&
      env.LIVEKIT_API_KEY &&
      env.LIVEKIT_API_SECRET
    );

    const openaiConfigured = !!env.OPENAI_API_KEY;

    return {
      status: livekitConfigured || openaiConfigured ? 'healthy' : 'unhealthy',
      lastCheck: Date.now(),
      latency: 0,
    };
  }
}

export default VoiceAgent;

