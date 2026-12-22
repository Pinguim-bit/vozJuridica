import { Mp3Encoder } from '@breezystack/lamejs';

/**
 * Converte um buffer de áudio WAV (RIFF standard com PCM 16-bit) ou bytes PCM puros em um Buffer de MP3.
 * O modelo `gemini-3.8-flash-lite-tts` retorna unário de áudio em WAV:
 * 24000 Hz, mono (1 canal), 16 bits little-endian por amostra.
 */
export function convertWavOrPcmToMp3(
  buffer: Buffer,
  sampleRate = 24000,
  channels = 1,
  kbps = 128
): Buffer {
  let pcmBuffer: Buffer;
  let actualChannels = channels;
  let actualSampleRate = sampleRate;

  // Verifica se tem cabeçalho RIFF WAV ('RIFF' nos primeiros 4 bytes)
  if (
    buffer.length >= 44 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WAVE'
  ) {
    // Parser de WAV
    actualChannels = buffer.readUInt16LE(22);
    actualSampleRate = buffer.readUInt32LE(24);
    const bitsPerSample = buffer.readUInt16LE(34);

    // Encontrar o bloco 'data'
    let offset = 12;
    let dataOffset = 44;
    let dataSize = buffer.length - 44;

    while (offset + 8 <= buffer.length) {
      const chunkId = buffer.toString('ascii', offset, offset + 4);
      const chunkSize = buffer.readUInt32LE(offset + 4);
      if (chunkId === 'data') {
        dataOffset = offset + 8;
        dataSize = Math.min(chunkSize, buffer.length - dataOffset);
        break;
      }
      offset += 8 + chunkSize;
    }

    if (bitsPerSample !== 16) {
      // Se não for 16-bit, corta cabeçalho
      pcmBuffer = buffer.subarray(dataOffset, dataOffset + dataSize);
    } else {
      pcmBuffer = buffer.subarray(dataOffset, dataOffset + dataSize);
    }
  } else {
    // Já é PCM puro
    pcmBuffer = buffer;
  }

  // Converter PCM 16-bit (LE) para Int16Array
  const numSamples = Math.floor(pcmBuffer.length / 2);
  const samples = new Int16Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    samples[i] = pcmBuffer.readInt16LE(i * 2);
  }

  const encoder = new Mp3Encoder(actualChannels, actualSampleRate, kbps);
  const mp3Data: Buffer[] = [];
  const sampleBlockSize = 1152; // tamanho de bloco padrão MP3

  if (actualChannels === 1) {
    for (let i = 0; i < samples.length; i += sampleBlockSize) {
      const chunk = samples.subarray(i, i + sampleBlockSize);
      const mp3buf = encoder.encodeBuffer(chunk);
      if (mp3buf.length > 0) {
        mp3Data.push(Buffer.from(mp3buf));
      }
    }
  } else {
    // Canais estéreo intercalados
    const samplesPerChannel = Math.floor(samples.length / 2);
    const left = new Int16Array(samplesPerChannel);
    const right = new Int16Array(samplesPerChannel);
    for (let i = 0; i < samplesPerChannel; i++) {
      left[i] = samples[i * 2];
      right[i] = samples[i * 2 + 1];
    }
    for (let i = 0; i < samplesPerChannel; i += sampleBlockSize) {
      const leftChunk = left.subarray(i, i + sampleBlockSize);
      const rightChunk = right.subarray(i, i + sampleBlockSize);
      const mp3buf = encoder.encodeBuffer(leftChunk, rightChunk);
      if (mp3buf.length > 0) {
        mp3Data.push(Buffer.from(mp3buf));
      }
    }
  }

  const flushBuf = encoder.flush();
  if (flushBuf.length > 0) {
    mp3Data.push(Buffer.from(flushBuf));
  }

  return Buffer.concat(mp3Data);
}

/**
 * Concatena múltiplos arquivos/buffers WAV do mesmo formato (24kHz, 16bit, mono)
 * extraindo o áudio PCM de cada um e codificando em um único arquivo MP3 unificado com micropausas.
 */
export function concatenateWavsToMp3(
  wavBuffers: Buffer[],
  sampleRate = 24000,
  channels = 1,
  silenceBetweenSec = 0.5,
  kbps = 128
): Buffer {
  const encoder = new Mp3Encoder(channels, sampleRate, kbps);
  const mp3Data: Buffer[] = [];
  const sampleBlockSize = 1152;

  // Gerar amostras de silêncio para transição suave entre artigos
  const silenceSamplesCount = Math.floor(sampleRate * silenceBetweenSec);
  const silenceSamples = new Int16Array(silenceSamplesCount); // todos 0

  wavBuffers.forEach((wavBuffer, idx) => {
    // Extrair PCM do buffer
    let pcmSub: Buffer = wavBuffer;

    if (
      wavBuffer.length >= 44 &&
      wavBuffer.toString('ascii', 0, 4) === 'RIFF' &&
      wavBuffer.toString('ascii', 8, 12) === 'WAVE'
    ) {
      let offset = 12;
      let dataOffset = 44;
      let dataSize = wavBuffer.length - 44;

      while (offset + 8 <= wavBuffer.length) {
        const chunkId = wavBuffer.toString('ascii', offset, offset + 4);
        const chunkSize = wavBuffer.readUInt32LE(offset + 4);
        if (chunkId === 'data') {
          dataOffset = offset + 8;
          dataSize = Math.min(chunkSize, wavBuffer.length - dataOffset);
          break;
        }
        offset += 8 + chunkSize;
      }
      pcmSub = wavBuffer.subarray(dataOffset, dataOffset + dataSize);
    }

    const numSamples = Math.floor(pcmSub.length / 2);
    const samples = new Int16Array(numSamples);
    for (let i = 0; i < numSamples; i++) {
      samples[i] = pcmSub.readInt16LE(i * 2);
    }

    // Codificar samples deste trecho
    for (let i = 0; i < samples.length; i += sampleBlockSize) {
      const chunk = samples.subarray(i, i + sampleBlockSize);
      const mp3buf = encoder.encodeBuffer(chunk);
      if (mp3buf.length > 0) {
        mp3Data.push(Buffer.from(mp3buf));
      }
    }

    // Adicionar silêncio se não for o último trecho
    if (idx < wavBuffers.length - 1 && silenceSamplesCount > 0) {
      for (let i = 0; i < silenceSamples.length; i += sampleBlockSize) {
        const chunk = silenceSamples.subarray(i, i + sampleBlockSize);
        const mp3buf = encoder.encodeBuffer(chunk);
        if (mp3buf.length > 0) {
          mp3Data.push(Buffer.from(mp3buf));
        }
      }
    }
  });

  const flushBuf = encoder.flush();
  if (flushBuf.length > 0) {
    mp3Data.push(Buffer.from(flushBuf));
  }

  return Buffer.concat(mp3Data);
}
