'use client';

import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Download,
  Sparkles,
  X,
  Play,
  Pause,
  FileAudio,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Settings2,
  ShieldCheck,
  Headphones,
  Volume2,
} from 'lucide-react';
import { LegalTrack } from '@/lib/legal-normalizer';

interface FullAudioDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentTitle: string;
  tracks: LegalTrack[];
  rawText?: string;
}

const GEMINI_VOICES = [
  { id: 'Kore', label: 'Kore', gender: 'Feminino', desc: 'Clara, formal e institucional' },
  { id: 'Fenrir', label: 'Fenrir', gender: 'Masculino', desc: 'Grave, solene e confiante' },
  { id: 'Puck', label: 'Puck', gender: 'Masculino', desc: 'Natural, ritmo constante' },
  { id: 'Zephyr', label: 'Zephyr', gender: 'Feminino', desc: 'Suave e articulada' },
  { id: 'Charon', label: 'Charon', gender: 'Masculino', desc: 'Profundo e formal' },
];

export default function FullAudioDownloadModal({
  isOpen,
  onClose,
  documentTitle,
  tracks,
  rawText = '',
}: FullAudioDownloadModalProps) {
  const [selectedVoice, setSelectedVoice] = useState('Kore');
  const [cleanWithGemini, setCleanWithGemini] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [progressStep, setProgressStep] = useState<
    'idle' | 'cleaning' | 'synthesizing' | 'encoding' | 'completed' | 'error'
  >('idle');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Áudio gerado pronto para download e reprodução
  const [audioBlobUrl, setAudioBlobUrl] = useState<string | null>(null);
  const [audioFileSize, setAudioFileSize] = useState<string | null>(null);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);

  // Estados para audição de prévia de cada voz no menu
  const [previewLoadingVoice, setPreviewLoadingVoice] = useState<string | null>(null);
  const [previewPlayingVoice, setPreviewPlayingVoice] = useState<string | null>(null);

  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const voiceSampleAudioRef = useRef<HTMLAudioElement | null>(null);
  const voiceBlobUrlCache = useRef<Map<string, string>>(new Map());

  React.useEffect(() => {
    return () => {
      if (voiceSampleAudioRef.current) {
        voiceSampleAudioRef.current.pause();
        voiceSampleAudioRef.current.src = '';
      }
    };
  }, []);

  const playSampleUrl = (url: string, voiceId: string) => {
    if (!voiceSampleAudioRef.current) {
      voiceSampleAudioRef.current = new Audio();
    }
    const audio = voiceSampleAudioRef.current;
    audio.src = url;
    audio.onended = () => {
      setPreviewPlayingVoice(null);
    };
    audio.onerror = () => {
      setPreviewPlayingVoice(null);
    };
    setPreviewPlayingVoice(voiceId);
    audio.play().catch((e) => {
      console.warn('Playback prevented or failed:', e);
      setPreviewPlayingVoice(null);
    });
  };

  const handlePreviewVoice = async (voiceId: string) => {
    // Se a mesma voz já estiver tocando, pausa
    if (previewPlayingVoice === voiceId) {
      if (voiceSampleAudioRef.current) {
        voiceSampleAudioRef.current.pause();
        voiceSampleAudioRef.current.currentTime = 0;
      }
      setPreviewPlayingVoice(null);
      return;
    }

    // Parar qualquer áudio tocando
    if (voiceSampleAudioRef.current) {
      voiceSampleAudioRef.current.pause();
      voiceSampleAudioRef.current.currentTime = 0;
    }
    if (previewAudioRef.current && isPlayingPreview) {
      previewAudioRef.current.pause();
      setIsPlayingPreview(false);
    }

    const cachedUrl = voiceBlobUrlCache.current.get(voiceId);
    if (cachedUrl) {
      playSampleUrl(cachedUrl, voiceId);
      return;
    }

    setPreviewLoadingVoice(voiceId);
    try {
      const res = await fetch(`/api/audio/preview-voice?voice=${voiceId}`);
      if (!res.ok) {
        throw new Error('Não foi possível obter a amostra da voz.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      voiceBlobUrlCache.current.set(voiceId, url);
      playSampleUrl(url, voiceId);
    } catch (err) {
      console.error('[Preview Voice error]:', err);
      // Fallback para SpeechSynthesis nativo caso haja erro de rede ou cota
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const demoTexts: Record<string, string> = {
            Kore: 'Olá! Sou a voz Kore. Apresento uma leitura clara e institucional.',
            Fenrir: 'Olá! Sou a voz Fenrir. Narração firme e confiante para normas e legislação.',
            Puck: 'Olá! Sou a voz Puck. Narração com dicção natural e ritmo constante.',
            Zephyr: 'Olá! Sou a voz Zephyr. Locução suave e articulada para leitura de artigos.',
            Charon: 'Olá! Sou a voz Charon. Tom profundo e formal para documentos oficiais.',
          };
          const utt = new SpeechSynthesisUtterance(demoTexts[voiceId] || 'Amostra de voz.');
          utt.lang = 'pt-BR';
          utt.onend = () => setPreviewPlayingVoice(null);
          utt.onerror = () => setPreviewPlayingVoice(null);
          setPreviewPlayingVoice(voiceId);
          window.speechSynthesis.speak(utt);
        } catch {
          setPreviewPlayingVoice(null);
        }
      }
    } finally {
      setPreviewLoadingVoice(null);
    }
  };

  if (!isOpen) return null;

  const totalArticles = tracks.length;

  const handleStartGeneration = async () => {
    setIsGenerating(true);
    setErrorMessage(null);
    setAudioBlobUrl(null);
    setAudioFileSize(null);
    setIsPlayingPreview(false);

    try {
      setProgressStep('cleaning');
      setStatusMessage('IA Gemini otimizando e preparando pontuação jurídica...');

      // Pequena pausa visual para o usuário acompanhar o fluxo
      await new Promise((r) => setTimeout(r, 600));

      setProgressStep('synthesizing');
      setStatusMessage(
        `Sintetizando locução institucional de ${totalArticles > 0 ? `${totalArticles} artigos` : 'documento'} com voz ${selectedVoice}...`
      );

      const payload = {
        title: documentTitle || 'Lei_Consolidada',
        tracks: tracks.map((t) => ({
          id: t.id,
          title: t.title,
          rawText: t.rawText,
          spokenText: t.spokenText,
        })),
        fullText: rawText,
        voiceName: selectedVoice,
        cleanWithGemini,
      };

      const res = await fetch('/api/audio/generate-full', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        let errDesc = 'Erro na síntese do áudio.';
        try {
          const data = await res.json();
          if (data.error) {
            // Se o erro vier como string JSON de ApiError, tentar parsear
            if (typeof data.error === 'string' && data.error.includes('{')) {
              try {
                const parsed = JSON.parse(data.error);
                if (parsed.error?.message) {
                  errDesc = parsed.error.message;
                } else {
                  errDesc = data.error;
                }
              } catch {
                errDesc = data.error;
              }
            } else {
              errDesc = data.error;
            }
          }
        } catch {
          // ignore
        }

        // Se contiver rate limit ou cota, traduzir para orientação clara
        if (
          errDesc.includes('429') ||
          errDesc.includes('RESOURCE_EXHAUSTED') ||
          errDesc.includes('quota') ||
          errDesc.includes('rate-limit')
        ) {
          const waitMatch = errDesc.match(/retry(?:Delay)?["':\s]+([0-9.]+)/i);
          const waitSeconds = waitMatch ? Math.ceil(parseFloat(waitMatch[1])) : 30;
          errDesc = `A cota momentânea da API Gemini foi atingida para geração de áudio. Por favor, aguarde cerca de ${waitSeconds} segundos e clique novamente para baixar o MP3 completo.`;
        }

        throw new Error(errDesc);
      }

      setProgressStep('encoding');
      setStatusMessage('Codificando áudio no formato MP3 consolidado...');

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setAudioBlobUrl(url);

      // Calcular tamanho legível
      const sizeMb = (blob.size / (1024 * 1024)).toFixed(2);
      const sizeStr = blob.size > 1024 * 1024 ? `${sizeMb} MB` : `${Math.round(blob.size / 1024)} KB`;
      setAudioFileSize(sizeStr);

      setProgressStep('completed');
      setStatusMessage('Áudio completo em MP3 gerado com sucesso!');
    } catch (err: unknown) {
      console.error(err);
      setProgressStep('error');
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Ocorreu um erro ao processar o áudio com a IA Gemini. Verifique a chave de API ou tente novamente.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadFile = () => {
    if (!audioBlobUrl) return;
    const a = document.createElement('a');
    a.href = audioBlobUrl;
    const safeTitle = (documentTitle || 'Lei_Consolidada')
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .slice(0, 60);
    a.download = `${safeTitle}.mp3`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const togglePreviewPlay = () => {
    if (!previewAudioRef.current) return;
    if (isPlayingPreview) {
      previewAudioRef.current.pause();
      setIsPlayingPreview(false);
    } else {
      previewAudioRef.current
        .play()
        .then(() => setIsPlayingPreview(true))
        .catch(() => setIsPlayingPreview(false));
    }
  };

  const handleClose = () => {
    if (isPlayingPreview && previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    if (voiceSampleAudioRef.current) {
      voiceSampleAudioRef.current.pause();
      voiceSampleAudioRef.current.currentTime = 0;
    }
    setPreviewPlayingVoice(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 12 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Cabeçalho do Modal */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                <span>Baixar Áudio Completo</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 uppercase">
                  MP3
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Geração em alta definição com IA Gemini e normas da LC nº 95/98
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corpo do Modal */}
        <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar">
          {/* Informações do Documento */}
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3.5 space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <FileAudio className="w-3.5 h-3.5 text-amber-400" />
              <span>Documento a sintetizar</span>
            </div>
            <p className="text-sm font-medium text-slate-200 line-clamp-1">{documentTitle}</p>
            <p className="text-xs text-slate-400 font-mono">
              {totalArticles > 0 ? `${totalArticles} artigos mapeados` : 'Texto integral'} ·
              Formato de saída: MP3 unificado
            </p>
          </div>

          {/* Opções de Configuração da Voz IA (quando não estiver em geração concluída) */}
          {progressStep !== 'completed' && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Headphones className="w-3.5 h-3.5 text-amber-400" />
                    <span>Escolha a Voz do Narrador IA (Gemini):</span>
                  </label>
                  <span className="text-[11px] text-slate-500 font-mono hidden sm:inline">
                    Toque no som para prévia
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {GEMINI_VOICES.map((v) => {
                    const isSelected = selectedVoice === v.id;
                    const isPlayingVoice = previewPlayingVoice === v.id;
                    const isLoadingVoice = previewLoadingVoice === v.id;

                    return (
                      <div
                        key={v.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          if (!isGenerating) setSelectedVoice(v.id);
                        }}
                        onKeyDown={(e) => {
                          if ((e.key === 'Enter' || e.key === ' ') && !isGenerating) {
                            setSelectedVoice(v.id);
                          }
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer relative select-none ${
                          isSelected
                            ? 'bg-amber-500/10 border-amber-500 text-amber-300 shadow-sm'
                            : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-300'
                        } ${isGenerating ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-semibold text-slate-200 truncate">
                              {v.label}
                            </span>
                            {/* Ícone de som ao lado do nome da voz para prévia */}
                            <button
                              type="button"
                              disabled={isGenerating}
                              onClick={(e) => {
                                e.stopPropagation();
                                handlePreviewVoice(v.id);
                              }}
                              className={`p-1 rounded-md transition-all shrink-0 ${
                                isPlayingVoice
                                  ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/30'
                                  : 'text-slate-400 hover:text-amber-300 hover:bg-slate-800'
                              }`}
                              title={
                                isPlayingVoice
                                  ? `Pausar amostra de voz de ${v.label}`
                                  : `Ouvir amostra da voz ${v.label} antes de aplicar`
                              }
                            >
                              {isLoadingVoice ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                              ) : isPlayingVoice ? (
                                <Volume2 className="w-3.5 h-3.5 animate-pulse" />
                              ) : (
                                <Volume2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono shrink-0">
                            {v.gender}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 block leading-tight">
                          {v.desc}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Opção de Limpeza com Gemini */}
              <div className="flex items-start gap-3 p-3 bg-slate-950/40 rounded-xl border border-slate-800/80">
                <input
                  type="checkbox"
                  id="cleanWithGeminiCheck"
                  checked={cleanWithGemini}
                  onChange={(e) => setCleanWithGemini(e.target.checked)}
                  disabled={isGenerating}
                  className="mt-0.5 rounded border-slate-700 text-amber-500 focus:ring-amber-500 focus:ring-offset-slate-900 bg-slate-900"
                />
                <label
                  htmlFor="cleanWithGeminiCheck"
                  className="text-xs text-slate-300 cursor-pointer select-none space-y-0.5"
                >
                  <span className="font-semibold block text-slate-200 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    Limpeza e otimização fonética jurídica com IA Gemini
                  </span>
                  <span className="text-[11px] text-slate-400 block leading-relaxed">
                    Remove notas espúrias de rodapé, números de página repetidos e otimiza a entonação
                    conforme as normas da LC nº 95/98 antes de gravar.
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* Feedback de Progresso e Geração */}
          <AnimatePresence>
            {isGenerating && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="bg-slate-950 border border-amber-500/30 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-center gap-3">
                  <Loader2 className="w-5 h-5 text-amber-400 animate-spin shrink-0" />
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-amber-300">
                      Processando áudio com a IA Gemini
                    </p>
                    <p className="text-xs text-slate-400 leading-tight mt-0.5">{statusMessage}</p>
                  </div>
                </div>

                {/* Linha de etapas visuais */}
                <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-mono text-center">
                  <div
                    className={`p-1.5 rounded border transition-colors ${
                      progressStep === 'cleaning'
                        ? 'border-amber-500 bg-amber-500/15 text-amber-300 font-semibold'
                        : 'border-slate-800 bg-slate-900/60 text-slate-500'
                    }`}
                  >
                    1. Otimizar Texto
                  </div>
                  <div
                    className={`p-1.5 rounded border transition-colors ${
                      progressStep === 'synthesizing'
                        ? 'border-amber-500 bg-amber-500/15 text-amber-300 font-semibold'
                        : 'border-slate-800 bg-slate-900/60 text-slate-500'
                    }`}
                  >
                    2. Síntese de Voz
                  </div>
                  <div
                    className={`p-1.5 rounded border transition-colors ${
                      progressStep === 'encoding'
                        ? 'border-amber-500 bg-amber-500/15 text-amber-300 font-semibold'
                        : 'border-slate-800 bg-slate-900/60 text-slate-500'
                    }`}
                  >
                    3. Gravar MP3
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Estado de Erro */}
          {errorMessage && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-start gap-3 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span className="font-semibold block text-red-200">Não foi possível gerar o áudio</span>
                <p className="leading-relaxed">{errorMessage}</p>
              </div>
            </div>
          )}

          {/* Estado Concluído com Player e Botão de Download */}
          {progressStep === 'completed' && audioBlobUrl && (
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 space-y-4"
            >
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <div>
                  <h4 className="text-xs font-semibold text-emerald-300">
                    Áudio MP3 Consolidado Gerado com Sucesso!
                  </h4>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">
                    Tamanho: {audioFileSize || 'Pronto'} · Voz: {selectedVoice} (Gemini HD)
                  </p>
                </div>
              </div>

              {/* Player de Pré-escuta */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 flex items-center justify-between gap-3">
                <audio
                  ref={previewAudioRef}
                  src={audioBlobUrl}
                  onEnded={() => setIsPlayingPreview(false)}
                  onPause={() => setIsPlayingPreview(false)}
                  onPlay={() => setIsPlayingPreview(true)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={togglePreviewPlay}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center gap-2 transition-colors"
                >
                  {isPlayingPreview ? (
                    <>
                      <Pause className="w-3.5 h-3.5 fill-current text-amber-400" />
                      <span>Pausar Prévia</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current text-amber-400" />
                      <span>Ouvir Prévia</span>
                    </>
                  )}
                </button>
                <span className="text-[11px] text-slate-400 font-mono">
                  {isPlayingPreview ? 'Reproduzindo pré-escuta...' : 'Conferir arquivo'}
                </span>
              </div>
            </motion.div>
          )}
        </div>

        {/* Rodapé de Ações */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            {progressStep === 'completed' ? 'Fechar' : 'Cancelar'}
          </button>

          {progressStep === 'completed' && audioBlobUrl ? (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={handleDownloadFile}
              className="px-5 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-2 transition-all shadow-lg shadow-amber-500/25"
            >
              <Download className="w-4 h-4" />
              <span>Salvar Arquivo MP3</span>
            </motion.button>
          ) : (
            <motion.button
              whileHover={{ scale: isGenerating ? 1 : 1.02 }}
              whileTap={{ scale: isGenerating ? 1 : 0.98 }}
              type="button"
              disabled={isGenerating}
              onClick={handleStartGeneration}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                isGenerating
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/25'
              }`}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Gerando Áudio Completo...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Gerar & Baixar MP3</span>
                </>
              )}
            </motion.button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
