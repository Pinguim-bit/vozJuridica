import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { concatenateWavsToMp3, convertWavOrPcmToMp3 } from '@/lib/audio-encoder';

// Configuração de execução do servidor Next.js
export const maxDuration = 120; // 2 minutos para síntese de documentos maiores
export const dynamic = 'force-dynamic';

interface TrackInput {
  id?: string;
  title?: string;
  rawText?: string;
  spokenText?: string;
}

interface GenerateFullAudioRequest {
  title?: string;
  fullText?: string;
  tracks?: TrackInput[];
  voiceName?: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  cleanWithGemini?: boolean;
}

/**
 * Normaliza e otimiza um bloco textual de lei para locução fluida via Gemini Flash.
 * Remove cabeçalhos de diário oficial espúrios, numerações repetidas de página e
 * garante expansão elegante de normas da LC nº 95/1998.
 */
async function cleanLegalTextWithGemini(
  ai: GoogleGenAI,
  rawText: string,
  title: string
): Promise<string> {
  const prompt = `Você é um consultor jurídico e especialista em redação legislativa da Presidência da República do Brasil (Lei Complementar nº 95/1998).
Otimize o texto a seguir para ser lido em voz alta por um narrador de audiolivro jurídico em português do Brasil:
Documento: "${title}"

Instruções estritas:
1. Preserve integralmente a essência normativa de cada artigo, parágrafo, inciso e alínea.
2. Elimine qualquer ruído visual ou de digitalização (como cabeçalhos de Diário Oficial, rodapés com números de página isolados, marcas d'água, carimbos).
3. Escreva numerais ordinais por extenso quando aplicável para garantir leitura impecável:
   - Artigos 1º ao 9º: "Artigo primeiro" até "Artigo nono".
   - Artigos 10 em diante: "Artigo dez", "Artigo onze"...
   - Parágrafos 1º ao 9º: "Parágrafo primeiro" até "Parágrafo nono".
   - "Parágrafo único" pronunciado claramente.
   - Incisos romanos: "inciso primeiro", "inciso dois", "inciso quatro"...
4. Não inclua comentários introdutórios, introduções como "Aqui está o texto limpo" ou notas finais. Devolva estritamente o texto pronto para ser pronunciado.

Texto a ser preparado:
"""
${rawText}
"""`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    const cleaned = response.text?.trim();
    return cleaned && cleaned.length > 20 ? cleaned : rawText;
  } catch (err) {
    console.warn('[Gemini TTS] Aviso na limpeza textual com Gemini, usando texto original:', err);
    return rawText;
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Sintetiza uma seção textual em WAV via Gemini Flash Lite TTS com retry automático
 * para lidar suavemente com limites de taxa/cota (429 RESOURCE_EXHAUSTED).
 */
async function synthesizeTextToWav(
  ai: GoogleGenAI,
  text: string,
  voiceName: string,
  maxRetries = 3
): Promise<Buffer> {
  // Truncar o texto caso exceda o limite seguro de entrada por chamada de TTS (~1500 caracteres)
  const trimmedText = text.trim().slice(0, 1600);

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: trimmedText,
                speechMetadata: {
                  style: 'Voz institucional solene, formal, clara e pausada em português do Brasil para locução de leis e decretos oficiais.',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voiceName || 'Kore' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new Error('Nenhum dado de áudio retornado pelo modelo de voz da Gemini.');
      }

      return Buffer.from(base64Audio, 'base64');
    } catch (err: unknown) {
      const errStr = String(err);
      const isQuotaExceeded =
        errStr.includes('429') ||
        errStr.includes('RESOURCE_EXHAUSTED') ||
        errStr.includes('Quota exceeded') ||
        errStr.includes('rate-limit');

      if (isQuotaExceeded && attempt < maxRetries) {
        // Extrair tempo de espera recomendado se disponível na mensagem da API
        const retryMatch = errStr.match(/retry(?:Delay)?["':\s]+([0-9.]+)/i);
        const suggestedWaitSec = retryMatch ? parseFloat(retryMatch[1]) : null;
        // Espera inteligente: se sugerido, espera o tempo ou faz backoff progressivo (ex: 4s, 8s, 12s)
        const delayMs = suggestedWaitSec && suggestedWaitSec > 0 && suggestedWaitSec <= 20
          ? Math.ceil(suggestedWaitSec * 1000) + 1000
          : (attempt + 1) * 3500;

        console.warn(
          `[Gemini TTS 429] Limite de cota atingido na tentativa ${attempt + 1}/${maxRetries}. Aguardando ${delayMs}ms antes de tentar novamente...`
        );
        await wait(delayMs);
        continue;
      }

      throw err;
    }
  }

  throw new Error('Número máximo de tentativas de síntese excedido.');
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            'A chave GEMINI_API_KEY não está configurada no ambiente do servidor. Não foi possível gerar a síntese de voz.',
        },
        { status: 500 }
      );
    }

    const body: GenerateFullAudioRequest = await req.json();
    const {
      title = 'Lei_Consolidada',
      fullText,
      tracks = [],
      voiceName = 'Kore',
      cleanWithGemini = true,
    } = body;

    const ai = new GoogleGenAI({ apiKey });

    // 1. Determinar blocos de texto a serem sintetizados
    let sectionsToSynthesize: string[] = [];

    if (tracks && tracks.length > 0) {
      // Usar os textos dos artigos já estruturados
      sectionsToSynthesize = tracks.map((t) => {
        const header = t.title ? `${t.title}. ` : '';
        const bodyText = t.spokenText || t.rawText || '';
        return `${header}${bodyText}`.trim();
      }).filter((t) => t.length > 0);
    } else if (fullText && fullText.trim().length > 0) {
      // Dividir fullText em fatias razoáveis de ~1200 caracteres para evitar exceder limite de síntese de áudio por chamada
      const rawText = fullText.trim();
      const chunks: string[] = [];
      const paragraphs = rawText.split(/\n\s*\n/);
      let currentChunk = '';

      for (const p of paragraphs) {
        if ((currentChunk + '\n' + p).length < 1500) {
          currentChunk = currentChunk ? `${currentChunk}\n${p}` : p;
        } else {
          if (currentChunk) chunks.push(currentChunk);
          currentChunk = p;
        }
      }
      if (currentChunk) chunks.push(currentChunk);
      sectionsToSynthesize = chunks.length > 0 ? chunks : [rawText.slice(0, 3000)];
    } else {
      return NextResponse.json(
        { error: 'Nenhum texto ou lista de artigos fornecidos para geração do áudio.' },
        { status: 400 }
      );
    }

    // Se o usuário solicitou limpeza com IA Gemini e o texto geral é curto (< 10.000 chars),
    // aplicamos a normalização refinada
    const totalChars = sectionsToSynthesize.reduce((acc, s) => acc + s.length, 0);
    if (cleanWithGemini && totalChars < 12000) {
      // Otimizar blocos com Gemini Flash
      const joinedSample = sectionsToSynthesize.join('\n\n');
      const cleaned = await cleanLegalTextWithGemini(ai, joinedSample, title);
      // Re-dividir em blocos se necessário
      if (cleaned !== joinedSample) {
        sectionsToSynthesize = cleaned.split(/\n\s*\n/).filter((b) => b.trim().length > 0);
      }
    }

    // Limitar para proteção do tempo limite de requisição e cota
    const maxSections = 18;
    const processingSections = sectionsToSynthesize.slice(0, maxSections);

    // 2. Sintetizar cada seção com Gemini TTS sequencialmente com intervalo de alívio
    const wavBuffers: Buffer[] = [];
    let lastError: Error | null = null;

    for (let i = 0; i < processingSections.length; i++) {
      const sectionText = processingSections[i];
      try {
        const wav = await synthesizeTextToWav(ai, sectionText, voiceName);
        wavBuffers.push(wav);
      } catch (err: unknown) {
        console.warn(`[Gemini TTS] Erro ao sintetizar seção ${i + 1}/${processingSections.length}:`, err);
        lastError = err instanceof Error ? err : new Error(String(err));
        // Se já tivermos áudio sintetizado e der limite de cota, podemos entregar o que já foi gerado
        if (wavBuffers.length > 0) {
          console.warn('[Gemini TTS] Entregando áudio compilado das seções já geradas com sucesso.');
          break;
        } else {
          // Se falhou logo na primeira seção, lança o erro para o usuário
          throw err;
        }
      }

      // Pequeno intervalo de 400ms entre seções para não sobrecarregar a cota por minuto
      if (i < processingSections.length - 1) {
        await wait(400);
      }
    }

    if (wavBuffers.length === 0) {
      const errMsg = lastError?.message || 'Falha ao sintetizar os blocos de áudio. Nenhum áudio gerado.';
      return NextResponse.json({ error: errMsg }, { status: 500 });
    }

    // 3. Empacotar em um único arquivo MP3
    let mp3Buffer: Buffer;
    if (wavBuffers.length === 1) {
      mp3Buffer = convertWavOrPcmToMp3(wavBuffers[0], 24000, 1, 128);
    } else {
      mp3Buffer = concatenateWavsToMp3(wavBuffers, 24000, 1, 0.4, 128);
    }

    const sanitizedFilename = (title || 'Lei_Consolidada')
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .slice(0, 60);

    // Retorna o arquivo MP3 binário pronto para download direto
    const uint8Array = new Uint8Array(mp3Buffer);

    return new NextResponse(uint8Array, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Disposition': `attachment; filename="${sanitizedFilename}.mp3"`,
        'Content-Length': mp3Buffer.length.toString(),
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    });
  } catch (error: unknown) {
    console.error('[Generate Full Audio Error]:', error);
    const rawMsg = error instanceof Error ? error.message : String(error);

    // Mensagem amigável e legível caso seja cota excedida
    let userMessage = rawMsg;
    if (
      rawMsg.includes('429') ||
      rawMsg.includes('RESOURCE_EXHAUSTED') ||
      rawMsg.includes('quota') ||
      rawMsg.includes('rate-limit')
    ) {
      const waitMatch = rawMsg.match(/retry(?:Delay)?["':\s]+([0-9.]+)/i);
      const waitSeconds = waitMatch ? Math.ceil(parseFloat(waitMatch[1])) : 30;
      userMessage = `A cota momentânea da API Gemini foi atingida para geração de áudio contínuo. Por favor, aguarde cerca de ${waitSeconds} segundos e clique novamente para baixar o MP3 completo.`;
    }

    return NextResponse.json({ error: userMessage }, { status: 429 });
  }
}
