import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { convertWavOrPcmToMp3 } from '@/lib/audio-encoder';

export const dynamic = 'force-dynamic';

// Cache em memória de buffers de áudio MP3 para respostas instantâneas
const previewMp3Cache = new Map<string, Buffer>();

const VOICE_DEMO_TEXTS: Record<string, string> = {
  Kore: 'Olá! Sou a voz Kore. Apresento uma locução clara, solene e institucional para o ordenamento jurídico.',
  Fenrir: 'Olá! Sou a voz Fenrir. Locução grave, firme e confiante para normas e legislação.',
  Puck: 'Olá! Sou a voz Puck. Narração com dicção natural e ritmo constante para textos legais.',
  Zephyr: 'Olá! Sou a voz Zephyr. Locução suave e articulada para leitura de artigos e decretos.',
  Charon: 'Olá! Sou a voz Charon. Tom profundo e formal para gravação de documentos oficiais.',
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const voice = searchParams.get('voice') || 'Kore';

    const validVoices = ['Kore', 'Fenrir', 'Puck', 'Zephyr', 'Charon'];
    const voiceName = validVoices.includes(voice) ? voice : 'Kore';

    // Se já estiver em cache na memória do servidor, retorna imediatamente
    const cached = previewMp3Cache.get(voiceName);
    if (cached) {
      return new NextResponse(new Uint8Array(cached), {
        status: 200,
        headers: {
          'Content-Type': 'audio/mpeg',
          'Content-Length': cached.length.toString(),
          'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
        },
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Chave GEMINI_API_KEY não configurada no servidor.' },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });
    const demoText =
      VOICE_DEMO_TEXTS[voiceName] ||
      `Demonstração da voz ${voiceName} para leitura de legislação.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: demoText,
              speechMetadata: {
                style: 'Voz institucional solene, formal, clara e pausada em português do Brasil.',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voiceName },
          },
        },
      },
    });

    const base64Audio =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64Audio) {
      return NextResponse.json(
        { error: 'Não foi possível gerar a prévia da voz solicitada.' },
        { status: 502 }
      );
    }

    const wavBuffer = Buffer.from(base64Audio, 'base64');
    const mp3Buffer = convertWavOrPcmToMp3(wavBuffer, 24000, 1, 128);

    // Salvar no cache em memória
    previewMp3Cache.set(voiceName, mp3Buffer);

    return new NextResponse(new Uint8Array(mp3Buffer), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': mp3Buffer.length.toString(),
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      },
    });
  } catch (err: unknown) {
    console.error('[Preview Voice Error]:', err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Erro ao gerar amostra de áudio da voz.',
      },
      { status: 500 }
    );
  }
}
