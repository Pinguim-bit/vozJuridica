/**
 * Gerenciador robusto e 100% offline da Web Speech API para leitura contínua de legislação.
 * 
 * Resolve os 3 problemas clássicos do SpeechSynthesis em navegadores:
 * 1. O travamento aos 15 segundos no Chrome/Edge/Android (resolvido por fatiamento em frases curtas).
 * 2. Descarte por Garbage Collection da utterance ativa (resolvido mantendo referência ativa).
 * 3. Falta de barra de progresso (resolvido calculando tempo decorrido e avanço por frases/palavras).
 */

export interface SpeechPlayerOptions {
  voiceURI?: string;
  rate?: number;
  pitch?: number;
  onSentenceChange?: (sentenceIndex: number, totalSentences: number) => void;
  onProgress?: (currentTimeSec: number, durationSec: number) => void;
  onEnd?: () => void;
  onError?: (err: any) => void;
}

export class RobustSpeechPlayer {
  private synth: SpeechSynthesis | null = null;
  private sentences: string[] = [];
  private currentSentenceIdx = 0;
  private isPaused = false;
  private isSpeaking = false;
  private voice: SpeechSynthesisVoice | null = null;
  private rate = 1;
  private pitch = 1;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private progressInterval: NodeJS.Timeout | null = null;
  private watchdogInterval: NodeJS.Timeout | null = null;
  private startTime = 0;
  private elapsedBeforePause = 0;
  private estimatedDuration = 0;
  private options: SpeechPlayerOptions = {};

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.synth = window.speechSynthesis;
    }
  }

  public getAvailableVoices(): SpeechSynthesisVoice[] {
    if (!this.synth) return [];
    const all = this.synth.getVoices();
    const pt = all.filter(
      (v) => v.lang.startsWith('pt') || v.lang === 'pt-BR' || v.lang === 'pt_BR'
    );
    return pt.length > 0 ? pt : all;
  }

  public setVoiceByURI(uri: string) {
    if (!this.synth) return;
    const voices = this.getAvailableVoices();
    this.voice = voices.find((v) => v.voiceURI === uri) || voices[0] || null;
  }

  public setRate(rate: number) {
    this.rate = Math.max(0.5, Math.min(2.5, rate));
  }

  public setPitch(pitch: number) {
    this.pitch = Math.max(0.7, Math.min(1.3, pitch));
  }

  /**
   * Fatia o texto jurídico em sentenças/cláusulas naturais (~80-160 caracteres).
   * Isso garante que cada utterance dure de 2 a 6 segundos, evitando a trava de 15s do Chrome.
   */
  public prepareText(text: string): string[] {
    if (!text || !text.trim()) return [];

    // Normaliza quebras de linha
    const clean = text.replace(/\r\n/g, '\n').trim();

    // Divide em parágrafos e pontuações fortes
    const rawChunks = clean.split(/(?<=[.!?;:\n])\s+/);
    const result: string[] = [];

    for (const chunk of rawChunks) {
      const trimmed = chunk.trim();
      if (!trimmed) continue;

      // Se a sentença ainda for muito longa (>220 caracteres), divide por vírgula ou travessão
      if (trimmed.length > 220) {
        const subParts = trimmed.split(/(?<=[,–—])\s+/);
        let temp = '';
        for (const sub of subParts) {
          if ((temp + ' ' + sub).trim().length > 180 && temp.length > 0) {
            result.push(temp.trim());
            temp = sub;
          } else {
            temp = temp ? `${temp} ${sub}` : sub;
          }
        }
        if (temp.trim()) result.push(temp.trim());
      } else {
        result.push(trimmed);
      }
    }

    return result.length > 0 ? result : [text];
  }

  public play(text: string, options: SpeechPlayerOptions = {}) {
    if (!this.synth) return;
    this.stop();

    this.options = options;
    if (options.rate !== undefined) this.rate = options.rate;
    if (options.pitch !== undefined) this.pitch = options.pitch;
    if (options.voiceURI) this.setVoiceByURI(options.voiceURI);

    this.sentences = this.prepareText(text);
    this.currentSentenceIdx = 0;
    this.isPaused = false;
    this.isSpeaking = true;
    this.elapsedBeforePause = 0;

    // Estimativa de duração: ~130 palavras/minuto dividido pela velocidade
    const totalWords = text.split(/\s+/).filter(Boolean).length;
    this.estimatedDuration = Math.max(4, Math.round((totalWords / (130 * this.rate)) * 60));

    this.startWatchdog();
    this.startProgressTracker();
    this.speakCurrentSentence();
  }

  private speakCurrentSentence() {
    if (!this.synth || !this.isSpeaking) return;

    if (this.currentSentenceIdx >= this.sentences.length) {
      this.finishPlayback();
      return;
    }

    const currentText = this.sentences[this.currentSentenceIdx];
    const utterance = new SpeechSynthesisUtterance(currentText);
    utterance.lang = 'pt-BR';
    utterance.rate = this.rate;
    utterance.pitch = this.pitch;

    // Seleciona melhor voz pt-BR se não definida
    if (!this.voice) {
      const voices = this.getAvailableVoices();
      this.voice =
        voices.find((v) => v.lang === 'pt-BR' || v.lang === 'pt_BR') ||
        voices.find((v) => v.lang.startsWith('pt')) ||
        voices[0] ||
        null;
    }

    if (this.voice) {
      utterance.voice = this.voice;
    }

    // Salva referência para evitar coleta de lixo pelo navegador
    this.activeUtterance = utterance;

    utterance.onstart = () => {
      if (this.options.onSentenceChange) {
        this.options.onSentenceChange(this.currentSentenceIdx, this.sentences.length);
      }
    };

    utterance.onend = () => {
      if (!this.isSpeaking || this.isPaused) return;
      this.currentSentenceIdx++;
      // Pequeno timeout assíncrono para liberar buffer do sintetizador
      setTimeout(() => {
        this.speakCurrentSentence();
      }, 30);
    };

    utterance.onerror = (e) => {
      // Se cancelado intencionalmente, ignora
      if (e.error === 'canceled' || e.error === 'interrupted') return;
      console.warn('Evento no sintetizador local:', e.error);
      this.currentSentenceIdx++;
      setTimeout(() => {
        this.speakCurrentSentence();
      }, 50);
    };

    this.synth.speak(utterance);
  }

  public pause() {
    if (!this.synth || !this.isSpeaking) return;
    this.isPaused = true;
    this.elapsedBeforePause += (Date.now() - this.startTime) / 1000;
    this.stopProgressTracker();
    this.synth.cancel();
  }

  public resume() {
    if (!this.synth || !this.isSpeaking || !this.isPaused) return;
    this.isPaused = false;
    this.startProgressTracker();
    this.speakCurrentSentence();
  }

  public seek(targetSec: number) {
    if (this.sentences.length === 0) return;

    const fraction = Math.max(0, Math.min(1, targetSec / (this.estimatedDuration || 1)));
    const targetIdx = Math.min(
      this.sentences.length - 1,
      Math.floor(fraction * this.sentences.length)
    );

    this.currentSentenceIdx = targetIdx;
    this.elapsedBeforePause = targetSec;
    this.startTime = Date.now();

    if (this.synth) {
      this.synth.cancel();
    }

    if (!this.isPaused && this.isSpeaking) {
      this.speakCurrentSentence();
    }
  }

  public stop() {
    this.isSpeaking = false;
    this.isPaused = false;
    this.currentSentenceIdx = 0;
    this.elapsedBeforePause = 0;
    this.activeUtterance = null;
    this.stopProgressTracker();
    this.stopWatchdog();
    if (this.synth) {
      this.synth.cancel();
    }
  }

  private finishPlayback() {
    this.stop();
    if (this.options.onProgress) {
      this.options.onProgress(this.estimatedDuration, this.estimatedDuration);
    }
    if (this.options.onEnd) {
      this.options.onEnd();
    }
  }

  private startProgressTracker() {
    this.stopProgressTracker();
    this.startTime = Date.now();

    this.progressInterval = setInterval(() => {
      if (!this.isSpeaking || this.isPaused) return;

      const currentElapsed = this.elapsedBeforePause + (Date.now() - this.startTime) / 1000;
      const safeTime = Math.min(this.estimatedDuration, Math.round(currentElapsed * 10) / 10);

      if (this.options.onProgress) {
        this.options.onProgress(safeTime, this.estimatedDuration);
      }
    }, 250);
  }

  private stopProgressTracker() {
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
      this.progressInterval = null;
    }
  }

  /**
   * Watchdog contra o congelamento do sintetizador em navegadores Chromium.
   */
  private startWatchdog() {
    this.stopWatchdog();
    this.watchdogInterval = setInterval(() => {
      if (!this.synth || !this.isSpeaking || this.isPaused) return;
      if (this.synth.speaking && !this.synth.paused) {
        this.synth.pause();
        this.synth.resume();
      }
    }, 9000);
  }

  private stopWatchdog() {
    if (this.watchdogInterval) {
      clearInterval(this.watchdogInterval);
      this.watchdogInterval = null;
    }
  }
}

export const speechPlayer = new RobustSpeechPlayer();
