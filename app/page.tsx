'use client';

import React, { useState, useEffect, useRef, useCallback, useSyncExternalStore } from 'react';
import {
  Scale,
  Headphones,
  BookOpen,
  Volume2,
  CheckCircle2,
  HelpCircle,
  ShieldCheck,
  Zap,
  Sliders,
  FileText,
  ListRestart,
  Download,
  Sparkles,
} from 'lucide-react';
import DocumentInput from '@/components/DocumentInput';
import TrackList from '@/components/TrackList';
import ActiveTrackReader from '@/components/ActiveTrackReader';
import AudioPlayerBar from '@/components/AudioPlayerBar';
import FullAudioDownloadModal from '@/components/FullAudioDownloadModal';
import {
  LegalTrack,
  splitLegalTextIntoTracks,
  detectBrowserEngine,
  BrowserEngine,
} from '@/lib/legal-normalizer';
import { motion, AnimatePresence } from 'motion/react';

const emptySubscribe = () => () => {};

function useMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function useDetectedBrowserEngine(): BrowserEngine {
  return useSyncExternalStore(
    emptySubscribe,
    () => detectBrowserEngine(),
    () => 'chrome'
  );
}

export default function VozJuridicaPage() {
  const [documentTitle, setDocumentTitle] = useState('Nenhum documento carregado');
  const [tracks, setTracks] = useState<LegalTrack[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentChunkIndex, setCurrentChunkIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [continuousPlay, setContinuousPlay] = useState(true);
  const [loopCurrent, setLoopCurrent] = useState(false);
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [fullRawText, setFullRawText] = useState('');
  const mounted = useMounted();
  const browserEngine = useDetectedBrowserEngine();

  // Estados dedicados para o modal de download com IA Gemini (sem alterar o leitor principal)
  const [aiDownloadDocTitle, setAiDownloadDocTitle] = useState('');
  const [aiDownloadTracks, setAiDownloadTracks] = useState<LegalTrack[]>([]);
  const [aiDownloadRawText, setAiDownloadRawText] = useState('');

  // Vozes do navegador
  const [selectedBrowserVoiceURI, setSelectedBrowserVoiceURI] = useState<string>('');
  const [availableBrowserVoices, setAvailableBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [browserPitch, setBrowserPitch] = useState<number>(1);
  const [isTestingBrowserVoice, setIsTestingBrowserVoice] = useState<boolean>(false);

  // Progresso do áudio
  const [currentTime, setCurrentTime] = useState(0);
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number | null>(null);

  // Controle de ocultação automática do player no mobile ao rolar a tela para leitura imersiva
  const [isMobilePlayerHidden, setIsMobilePlayerHidden] = useState(false);
  const lastScrollTopRef = useRef(0);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    // Exclusivamente na versão mobile (< 640px - smartphones)
    // Tablets (>= 640px) e desktops mantêm o player sempre visível e fixo
    if (typeof window !== 'undefined' && window.innerWidth >= 640) {
      if (isMobilePlayerHidden) setIsMobilePlayerHidden(false);
      return;
    }

    const currentScrollTop = e.currentTarget.scrollTop;
    const delta = currentScrollTop - lastScrollTopRef.current;

    // Se estiver no topo da página (menos de 25px), sempre manter visível
    if (currentScrollTop < 25) {
      if (isMobilePlayerHidden) setIsMobilePlayerHidden(false);
      lastScrollTopRef.current = currentScrollTop;
      return;
    }

    // Rolando para baixo: oculta automaticamente para ajudar na leitura
    if (delta > 8 && !isMobilePlayerHidden) {
      setIsMobilePlayerHidden(true);
    }
    // Rolando para cima: reexibe imediatamente o player
    else if (delta < -6 && isMobilePlayerHidden) {
      setIsMobilePlayerHidden(false);
    }

    lastScrollTopRef.current = currentScrollTop;
  };

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 640 && isMobilePlayerHidden) {
        setIsMobilePlayerHidden(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isMobilePlayerHidden]);

  // Refs de controle de reprodução
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const isPlayingRef = useRef(false);
  const currentChunkIndexRef = useRef(0);
  const currentIndexRef = useRef(0);
  const tracksRef = useRef<LegalTrack[]>([]);
  const playbackSpeedRef = useRef(1);
  const browserPitchRef = useRef(1);
  const selectedVoiceURIRef = useRef('');
  const continuousPlayRef = useRef(true);
  const loopCurrentRef = useRef(false);
  const isManualPauseRef = useRef(false);
  const browserEngineRef = useRef<BrowserEngine>('chrome');

  // Function refs para chamadas cíclicas
  const speakChunkRef = useRef<(chunkIdx: number) => void>(() => {});
  const handleTrackEndRef = useRef<() => void>(() => {});
  const handleSelectTrackRef = useRef<(index: number, play?: boolean) => void>(() => {});

  // Timers e Sessão de Fala
  const chunkStartTimeRef = useRef<number>(0);
  const progressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const watchdogTimerRef = useRef<NodeJS.Timeout | null>(null);
  const nextChunkTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const keepAliveIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const sleepTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speechSessionTokenRef = useRef<number>(0);

  // Sincronizar refs com state
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    currentChunkIndexRef.current = currentChunkIndex;
  }, [currentChunkIndex]);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    tracksRef.current = tracks;
  }, [tracks]);

  useEffect(() => {
    playbackSpeedRef.current = playbackSpeed;
  }, [playbackSpeed]);

  useEffect(() => {
    browserPitchRef.current = browserPitch;
  }, [browserPitch]);

  useEffect(() => {
    selectedVoiceURIRef.current = selectedBrowserVoiceURI;
  }, [selectedBrowserVoiceURI]);

  useEffect(() => {
    continuousPlayRef.current = continuousPlay;
  }, [continuousPlay]);

  useEffect(() => {
    loopCurrentRef.current = loopCurrent;
  }, [loopCurrent]);

  // Sincronizar ref do motor do navegador
  useEffect(() => {
    browserEngineRef.current = browserEngine;
  }, [browserEngine]);

  // Carregar vozes disponíveis do navegador
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    synthRef.current = window.speechSynthesis;

    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        setAvailableBrowserVoices(voices);

        // Tentar restaurar voz salva no localStorage
        const savedVoice = localStorage.getItem('voz_juridica_selected_voice');
        if (savedVoice && voices.some((v) => v.voiceURI === savedVoice)) {
          setSelectedBrowserVoiceURI(savedVoice);
          return;
        }

        // Prioridade: vozes em pt-BR (Google Português, Microsoft Maria/Daniel, Francisca, Luciana)
        const ptBrVoice =
          voices.find((v) => v.lang === 'pt-BR' || v.lang === 'pt_BR') ||
          voices.find((v) => v.lang.startsWith('pt')) ||
          voices[0];

        if (ptBrVoice) {
          setSelectedBrowserVoiceURI(ptBrVoice.voiceURI);
        }
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Salvar voz selecionada
  const handleSelectBrowserVoiceURI = (uri: string) => {
    setSelectedBrowserVoiceURI(uri);
    selectedVoiceURIRef.current = uri;
    if (typeof window !== 'undefined') {
      localStorage.setItem('voz_juridica_selected_voice', uri);
    }
    // Se estiver tocando, reinicia chunk atual com a nova voz
    if (isPlayingRef.current) {
      speakChunkRef.current(currentChunkIndexRef.current);
    }
  };

  // Parar todos os timers de progresso, watchdog, avanço de chunk e keepalive
  const clearAllSpeechTimers = () => {
    if (progressTimerRef.current) {
      clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
    if (watchdogTimerRef.current) {
      clearTimeout(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }
    if (nextChunkTimeoutRef.current) {
      clearTimeout(nextChunkTimeoutRef.current);
      nextChunkTimeoutRef.current = null;
    }
    if (keepAliveIntervalRef.current) {
      clearInterval(keepAliveIntervalRef.current);
      keepAliveIntervalRef.current = null;
    }
  };

  // Interrompe imediatamente e de forma atômica qualquer fala em andamento,
  // invalidando tokens de sessão e limpando listeners para que cancel() não dispare callbacks obsoletos
  const stopCurrentSpeech = useCallback(() => {
    // Invalida sessões ativas com um novo token numérico
    speechSessionTokenRef.current += 1;

    // Limpa todos os timers associados
    clearAllSpeechTimers();

    // Desconecta handlers da utterance atual antes de cancelar para evitar que cancel() dispare onend/onerror
    if (activeUtteranceRef.current) {
      activeUtteranceRef.current.onstart = null;
      activeUtteranceRef.current.onend = null;
      activeUtteranceRef.current.onerror = null;
      activeUtteranceRef.current = null;
    }
    if (
      typeof window !== 'undefined' &&
      (window as unknown as { __activeUtterance?: SpeechSynthesisUtterance | null }).__activeUtterance
    ) {
      const winUtterance = (window as unknown as { __activeUtterance?: SpeechSynthesisUtterance | null })
        .__activeUtterance;
      if (winUtterance) {
        winUtterance.onstart = null;
        winUtterance.onend = null;
        winUtterance.onerror = null;
      }
      (window as unknown as { __activeUtterance?: SpeechSynthesisUtterance | null }).__activeUtterance = null;
    }

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }, []);

  // Calcular duração total da faixa atual
  const currentTrack = tracks[currentIndex] || null;
  const duration = currentTrack
    ? Math.max(
        4,
        (currentTrack.chunks || []).reduce(
          (acc, c) => acc + c.estimatedDurationSec,
          0
        ) / playbackSpeed
      )
    : 15;

  // Função central para sintetizar um trecho específico (chunk)
  const speakChunk = useCallback((chunkIdx: number) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;

    const currentTracks = tracksRef.current;
    const curIdx = currentIndexRef.current;
    const track = currentTracks[curIdx];

    if (!track || !track.chunks || track.chunks.length === 0) return;

    if (chunkIdx >= track.chunks.length) {
      // Fim do artigo alcançado
      clearAllSpeechTimers();
      handleTrackEndRef.current();
      return;
    }

    // Interrompe com segurança qualquer fala anterior e descarta eventos pendentes
    stopCurrentSpeech();

    // Sempre garante que o player fique visível ao sintetizar qualquer trecho e recalibra scroll
    setIsMobilePlayerHidden(false);
    if (scrollContainerRef.current) {
      lastScrollTopRef.current = scrollContainerRef.current.scrollTop;
    }

    // Gera um novo token único e registra a faixa de disparo
    const sessionToken = ++speechSessionTokenRef.current;
    const trackIndexAtStart = curIdx;

    const chunk = track.chunks[chunkIdx];
    currentChunkIndexRef.current = chunkIdx;
    setCurrentChunkIndex(chunkIdx);
    isManualPauseRef.current = false;

    const utterance = new SpeechSynthesisUtterance(chunk.text);
    utterance.lang = 'pt-BR';
    utterance.rate = playbackSpeedRef.current;
    utterance.pitch = browserPitchRef.current;

    // Encontrar voz selecionada
    const voices = window.speechSynthesis.getVoices();
    const voiceURI = selectedVoiceURIRef.current;
    let chosenVoice = voices.find((v) => v.voiceURI === voiceURI);
    if (!chosenVoice) {
      chosenVoice =
        voices.find((v) => v.lang === 'pt-BR' || v.lang === 'pt_BR') ||
        voices.find((v) => v.lang.startsWith('pt')) ||
        voices[0];
    }
    if (chosenVoice) {
      utterance.voice = chosenVoice;
    }

    // Salvar referência em ref e window para evitar Garbage Collection pelo navegador
    activeUtteranceRef.current = utterance;
    (window as unknown as { __activeUtterance: SpeechSynthesisUtterance }).__activeUtterance = utterance;

    // Início da fala do chunk
    utterance.onstart = () => {
      // Se a sessão expirou ou a faixa mudou enquanto o sintetizador iniciava, descarta
      if (
        sessionToken !== speechSessionTokenRef.current ||
        trackIndexAtStart !== currentIndexRef.current
      ) {
        return;
      }

      setIsPlaying(true);
      isPlayingRef.current = true;
      setIsMobilePlayerHidden(false);
      chunkStartTimeRef.current = Date.now();

      // Duração base até o início deste chunk
      const baseSec =
        track.chunks
          .slice(0, chunkIdx)
          .reduce((acc, c) => acc + c.estimatedDurationSec, 0) /
        playbackSpeedRef.current;

      const chunkDur = chunk.estimatedDurationSec / playbackSpeedRef.current;

      // Iniciar timer de progresso em tempo real (100ms)
      progressTimerRef.current = setInterval(() => {
        if (!isPlayingRef.current || sessionToken !== speechSessionTokenRef.current) return;
        const elapsed = (Date.now() - chunkStartTimeRef.current) / 1000;
        const estimatedCurrentTime = Math.min(
          track.durationSec || 100,
          baseSec + Math.min(chunkDur, elapsed)
        );
        setCurrentTime(estimatedCurrentTime);
      }, 100);

      // Keepalive preventivo apenas necessário para Chrome/Chromium:
      if (browserEngineRef.current === 'chrome') {
        keepAliveIntervalRef.current = setInterval(() => {
          if (
            typeof window !== 'undefined' &&
            window.speechSynthesis &&
            isPlayingRef.current &&
            sessionToken === speechSessionTokenRef.current
          ) {
            if (window.speechSynthesis.speaking) {
              window.speechSynthesis.pause();
              window.speechSynthesis.resume();
            }
          }
        }, 4500);
      }

      // Watchdog timer de segurança: se o chunk travar sem disparar onend
      const maxChunkWaitMs = Math.max(16000, chunkDur * 2500 + 8000);
      watchdogTimerRef.current = setTimeout(() => {
        if (
          isPlayingRef.current &&
          sessionToken === speechSessionTokenRef.current &&
          currentIndexRef.current === trackIndexAtStart &&
          currentChunkIndexRef.current === chunkIdx
        ) {
          if (typeof window !== 'undefined' && window.speechSynthesis) {
            stopCurrentSpeech();
          }
          speakChunkRef.current(chunkIdx + 1);
        }
      }, maxChunkWaitMs);
    };

    // Conclusão natural da fala do chunk
    utterance.onend = () => {
      clearAllSpeechTimers();

      // CRÍTICO: Se a sessão foi cancelada (por pular faixa, pausar ou iniciar outro áudio),
      // ou se a faixa mudou, IGNORA completamente! Isso impede o bug de pular todas as partes.
      if (
        sessionToken !== speechSessionTokenRef.current ||
        trackIndexAtStart !== currentIndexRef.current ||
        isManualPauseRef.current ||
        !isPlayingRef.current
      ) {
        return;
      }

      // Micro-pausa respeitosa de prosódia
      const endsWithSentenceTerminal = /[.!?:]$/.test(chunk.text.trim());
      const delayMs = endsWithSentenceTerminal ? (browserEngineRef.current === 'firefox' ? 80 : 110) : 0;

      if (delayMs === 0) {
        const nextChunkIdx = chunkIdx + 1;
        if (nextChunkIdx < track.chunks.length) {
          speakChunkRef.current(nextChunkIdx);
        } else {
          handleTrackEndRef.current();
        }
      } else {
        nextChunkTimeoutRef.current = setTimeout(() => {
          if (
            sessionToken !== speechSessionTokenRef.current ||
            trackIndexAtStart !== currentIndexRef.current ||
            !isPlayingRef.current ||
            isManualPauseRef.current
          ) {
            return;
          }
          const nextChunkIdx = chunkIdx + 1;
          if (nextChunkIdx < track.chunks.length) {
            speakChunkRef.current(nextChunkIdx);
          } else {
            handleTrackEndRef.current();
          }
        }, delayMs);
      }
    };

    // Tratamento de erros
    utterance.onerror = (event) => {
      clearAllSpeechTimers();

      // Se a sessão foi invalidada ou a faixa mudou, ignora totalmente
      if (
        sessionToken !== speechSessionTokenRef.current ||
        trackIndexAtStart !== currentIndexRef.current
      ) {
        return;
      }

      // Erro "canceled" ou "interrupted" acontece normalmente quando o usuário pausa ou pula
      if (
        event.error === 'canceled' ||
        event.error === 'interrupted' ||
        !isPlayingRef.current ||
        isManualPauseRef.current
      ) {
        return;
      }

      // Se ocorreu outro erro inesperado na fala ativa, tenta avançar suavemente
      const nextChunkIdx = chunkIdx + 1;
      if (nextChunkIdx < track.chunks.length) {
        speakChunkRef.current(nextChunkIdx);
      } else {
        handleTrackEndRef.current();
      }
    };

    window.speechSynthesis.speak(utterance);
  }, [stopCurrentSpeech]);

  // Fim do artigo
  const handleTrackEnd = useCallback(() => {
    clearAllSpeechTimers();

    if (loopCurrentRef.current) {
      // Repetir artigo atual em loop desde o começo
      setCurrentChunkIndex(0);
      currentChunkIndexRef.current = 0;
      setCurrentTime(0);
      speakChunkRef.current(0);
      return;
    }

    if (continuousPlayRef.current) {
      // Avançar para o próximo artigo com pausa respeitosa entre seções (250ms)
      const currentTracks = tracksRef.current;
      const nextIndex = currentIndexRef.current + 1;
      const sessionTokenAtEnd = speechSessionTokenRef.current;

      if (nextIndex < currentTracks.length) {
        nextChunkTimeoutRef.current = setTimeout(() => {
          if (
            !isPlayingRef.current ||
            isManualPauseRef.current ||
            sessionTokenAtEnd !== speechSessionTokenRef.current
          ) {
            return;
          }
          // Avança para o próximo áudio e sempre inicia do começo
          handleSelectTrackRef.current(nextIndex, true);
        }, 250);
      } else {
        // Fim de todos os artigos
        setIsPlaying(false);
        isPlayingRef.current = false;
        setCurrentTime(0);
        setCurrentChunkIndex(0);
        currentChunkIndexRef.current = 0;
      }
    } else {
      // Parar ao fim do artigo
      setIsPlaying(false);
      isPlayingRef.current = false;
      setCurrentTime(0);
      setCurrentChunkIndex(0);
      currentChunkIndexRef.current = 0;
    }
  }, []);

  // Alternar Play / Pause
  const handlePlayPause = useCallback(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;

    setIsMobilePlayerHidden(false);

    if (isPlayingRef.current) {
      // Pausar
      isManualPauseRef.current = true;
      setIsPlaying(false);
      isPlayingRef.current = false;
      stopCurrentSpeech();
    } else {
      // Reproduzir a partir do chunk atual
      isManualPauseRef.current = false;
      setIsPlaying(true);
      isPlayingRef.current = true;
      speakChunkRef.current(currentChunkIndexRef.current);
    }
  }, [stopCurrentSpeech]);

  // Selecionar um artigo específico da lista (iniciando SEMPRE do começo)
  const handleSelectTrack = useCallback(
    (index: number, play: boolean = true) => {
      const currentTracks = tracksRef.current;
      if (index < 0 || index >= currentTracks.length) return;

      setIsMobilePlayerHidden(false);

      // Interrompe imediatamente qualquer fala anterior
      stopCurrentSpeech();

      // Atualiza o índice do artigo
      setCurrentIndex(index);
      currentIndexRef.current = index;

      // CRÍTICO: Sempre zera o progresso e o chunk para iniciar do começo
      setCurrentChunkIndex(0);
      currentChunkIndexRef.current = 0;
      setCurrentTime(0);

      if (play) {
        isManualPauseRef.current = false;
        setIsPlaying(true);
        isPlayingRef.current = true;
        speakChunkRef.current(0);
      } else {
        isManualPauseRef.current = true;
        setIsPlaying(false);
        isPlayingRef.current = false;
      }
    },
    [stopCurrentSpeech]
  );

  // Atribuir referências para chamadas cíclicas
  useEffect(() => {
    speakChunkRef.current = speakChunk;
    handleTrackEndRef.current = handleTrackEnd;
    handleSelectTrackRef.current = handleSelectTrack;
  }, [speakChunk, handleTrackEnd, handleSelectTrack]);

  // Faixa Anterior: vai para o áudio anterior (ou reinicia o atual se for o primeiro) sempre do começo
  const handlePrevious = useCallback(() => {
    const curIdx = currentIndexRef.current;
    if (curIdx > 0) {
      handleSelectTrack(curIdx - 1, true);
    } else {
      handleSelectTrack(0, true);
    }
  }, [handleSelectTrack]);

  // Próxima Faixa: avança para o próximo áudio e SEMPRE inicia do começo
  const handleNext = useCallback(() => {
    const curIdx = currentIndexRef.current;
    if (curIdx < tracksRef.current.length - 1) {
      handleSelectTrack(curIdx + 1, true);
    }
  }, [handleSelectTrack]);

  // Seek / Navegação na Barra de Progresso
  const handleSeek = useCallback(
    (newTime: number) => {
      const track = tracksRef.current[currentIndexRef.current];
      if (!track || !track.chunks || track.chunks.length === 0) return;

      // Encontrar qual chunk corresponde a essa fração do tempo
      let accumulatedSec = 0;
      let targetChunkIdx = 0;

      for (let i = 0; i < track.chunks.length; i++) {
        const cDur = track.chunks[i].estimatedDurationSec / playbackSpeedRef.current;
        if (accumulatedSec + cDur >= newTime || i === track.chunks.length - 1) {
          targetChunkIdx = i;
          break;
        }
        accumulatedSec += cDur;
      }

      setCurrentTime(newTime);
      setCurrentChunkIndex(targetChunkIdx);
      currentChunkIndexRef.current = targetChunkIdx;

      // Se estiver tocando, reinicia a fala a partir do novo chunk
      if (isPlayingRef.current) {
        speakChunkRef.current(targetChunkIdx);
      }
    },
    []
  );

  // Alterar Velocidade de Leitura
  const handleChangeSpeed = useCallback(
    (speed: number) => {
      setPlaybackSpeed(speed);
      playbackSpeedRef.current = speed;

      // Se estiver tocando, reaplica a nova velocidade no chunk atual
      if (isPlayingRef.current) {
        speakChunkRef.current(currentChunkIndexRef.current);
      }
    },
    []
  );

  // Alterar Tom da Voz (Pitch)
  const handleChangePitch = (pitch: number) => {
    setBrowserPitch(pitch);
    browserPitchRef.current = pitch;
    if (isPlayingRef.current) {
      speakChunkRef.current(currentChunkIndexRef.current);
    }
  };

  // Testar voz configurada
  const handleTestBrowserVoice = () => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;

    if (isTestingBrowserVoice) {
      stopCurrentSpeech();
      setIsTestingBrowserVoice(false);
      return;
    }

    stopCurrentSpeech();
    setIsPlaying(false);

    const testUtterance = new SpeechSynthesisUtterance(
      'VozJurídica: leitura em português do Brasil conforme as regras da Lei Complementar número noventa e cinco de mil novecentos e noventa e oito. Artigo primeiro.'
    );
    testUtterance.lang = 'pt-BR';
    testUtterance.rate = playbackSpeedRef.current;
    testUtterance.pitch = browserPitchRef.current;

    const voices = window.speechSynthesis.getVoices();
    const chosen = voices.find((v) => v.voiceURI === selectedVoiceURIRef.current);
    if (chosen) {
      testUtterance.voice = chosen;
    }

    testUtterance.onstart = () => setIsTestingBrowserVoice(true);
    testUtterance.onend = () => setIsTestingBrowserVoice(false);
    testUtterance.onerror = () => setIsTestingBrowserVoice(false);

    window.speechSynthesis.speak(testUtterance);
  };

  // Timer de Sono (Sleep Timer)
  const handleSetSleepTimer = (minutes: number | null) => {
    if (sleepTimeoutRef.current) {
      clearTimeout(sleepTimeoutRef.current);
      sleepTimeoutRef.current = null;
    }

    setSleepTimerMinutes(minutes);

    if (minutes !== null) {
      sleepTimeoutRef.current = setTimeout(() => {
        stopCurrentSpeech();
        setIsPlaying(false);
        setSleepTimerMinutes(null);
      }, minutes * 60 * 1000);
    }
  };

  // Processar novo texto ou documento enviado pelo usuário
  const handleProcessText = (
    text: string,
    options: {
      skipRevoked: boolean;
      titleHint?: string;
    }
  ) => {
    stopCurrentSpeech();
    setIsPlaying(false);

    const engine = browserEngineRef.current;
    const parsedTracks = splitLegalTextIntoTracks(text, {
      skipRevoked: options.skipRevoked,
      browserEngine: engine,
    });

    if (parsedTracks.length === 0) return;

    setFullRawText(text);
    setTracks(parsedTracks);
    tracksRef.current = parsedTracks;

    const firstTitle =
      options.titleHint ||
      (parsedTracks[0] && parsedTracks[0].title !== 'Preâmbulo / Ementa'
        ? parsedTracks[0].title
        : 'Legislação Importada');

    setDocumentTitle(firstTitle);
    setCurrentIndex(0);
    currentIndexRef.current = 0;
    setCurrentChunkIndex(0);
    currentChunkIndexRef.current = 0;
    setCurrentTime(0);

    // CRÍTICO: Sempre força a exibição do player ao organizar artigos e recalibra scroll
    setIsMobilePlayerHidden(false);
    if (scrollContainerRef.current) {
      lastScrollTopRef.current = scrollContainerRef.current.scrollTop;
    }

    // Iniciar reprodução automaticamente
    setTimeout(() => {
      speakChunkRef.current(0);
    }, 150);
  };

  const handleOpenAiDownloadFromInput = (
    text: string,
    options: {
      skipRevoked: boolean;
      titleHint?: string;
    }
  ) => {
    if (!text.trim()) return;

    const engine = browserEngineRef.current;
    const parsedTracks = splitLegalTextIntoTracks(text, {
      skipRevoked: options.skipRevoked,
      browserEngine: engine,
    });

    const docTitle =
      options.titleHint ||
      (parsedTracks[0] && parsedTracks[0].title !== 'Preâmbulo / Ementa'
        ? parsedTracks[0].title
        : 'Legislação Importada');

    // Configura exclusivamente os dados para o modal de áudio com IA Gemini
    // NÃO altera as faixas do leitor nem aciona a leitura na tela
    setAiDownloadDocTitle(docTitle);
    setAiDownloadTracks(parsedTracks);
    setAiDownloadRawText(text);

    setIsDownloadModalOpen(true);
  };

  // Atalho de teclado: barra de espaço para Play/Pause
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement
        )
      ) {
        e.preventDefault();
        handlePlayPause();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlePlayPause]);

  // Integração com a API MediaSession (controle pelo fone, tela de bloqueio e smartwatch)
  useEffect(() => {
    if (typeof window === 'undefined' || !('mediaSession' in navigator)) return;

    if (currentTrack) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: documentTitle,
        album: 'VozJurídica · Legislação em Áudio',
      });

      navigator.mediaSession.setActionHandler('play', () => {
        handlePlayPause();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        handlePlayPause();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        handlePrevious();
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        handleNext();
      });
    }
  }, [currentTrack, documentTitle, handlePlayPause, handlePrevious, handleNext]);

  const activeVoiceObj = availableBrowserVoices.find(
    (v) => v.voiceURI === selectedBrowserVoiceURI
  );
  const activeVoiceDisplayName = activeVoiceObj
    ? `${activeVoiceObj.name} (${activeVoiceObj.lang})`
    : 'Voz do Sistema (pt-BR)';

  return (
    <div className="h-full h-screen h-[100dvh] bg-slate-950 text-slate-100 flex flex-col overflow-hidden selection:bg-amber-500/30 selection:text-amber-200">
      {/* Área Central Rolável (Ocupa do topo até a barra de reprodução) */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto custom-scrollbar w-full"
      >
        <main className="max-w-6xl mx-auto px-4 py-4 md:py-6 w-full flex flex-col gap-6 pb-28 sm:pb-10">
          {/* Barra de Título / Cabeçalho (Dentro do miolo rolável, alinhada com todos os widgets) */}
          <header className="bg-slate-900/85 border border-slate-800 rounded-2xl px-4 sm:px-6 py-3.5 sm:py-4 shadow-xl backdrop-blur-md flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
              <div className="w-10 sm:w-11 h-10 sm:h-11 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center text-slate-950 shadow-lg shadow-amber-500/20 font-bold shrink-0">
                <Scale className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="font-bold text-lg sm:text-xl text-slate-100 tracking-tight">
                  VozJurídica
                </h1>
                <p className="text-xs text-slate-400 truncate">
                  Leis, decretos e artigos em áudio falado em português do Brasil
                </p>
              </div>
            </div>
          </header>

          {/* Banner Informativo / Título do Documento Ativo */}
          <AnimatePresence>
          {tracks.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.3 }}
              className="bg-gradient-to-r from-slate-900 via-slate-900 to-slate-850 border border-slate-800 rounded-2xl p-5 md:p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono uppercase tracking-wider text-amber-400 font-semibold flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    Documento em Reprodução
                  </span>
                  <span className="text-xs text-slate-500">·</span>
                  <span className="text-xs text-slate-400 font-mono">
                    {tracks.length} artigo(s) prontos
                  </span>
                </div>
                <h2 className="text-xl md:text-2xl font-bold text-slate-100 tracking-tight">
                  {documentTitle}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => {
                    setAiDownloadDocTitle(documentTitle);
                    setAiDownloadTracks(tracks);
                    setAiDownloadRawText(fullRawText);
                    setIsDownloadModalOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-slate-800/90 hover:bg-slate-700/90 text-amber-300 border border-amber-500/30 hover:border-amber-500/60 flex items-center gap-2 transition-all shadow-md"
                  title="Gera e baixa um arquivo de áudio único .MP3 com a lei inteira usando IA Gemini"
                >
                  <Download className="w-4 h-4 text-amber-400" />
                  <span>Baixar Áudio MP3</span>
                  <span className="text-[10px] uppercase font-mono px-1 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    IA
                  </span>
                </motion.button>

                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={handlePlayPause}
                  className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-2 transition-all shadow-lg shadow-amber-500/25"
                >
                  {isPlaying ? (
                    <>
                      <span className="w-2 h-2 rounded-full bg-slate-950 animate-ping" />
                      <span>Pausar Áudio</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4 fill-current" />
                      <span>Ouvir Documento</span>
                    </>
                  )}
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Área de Entrada de Documento */}
        <section>
          <DocumentInput
            onProcessText={handleProcessText}
            onOpenAiDownload={handleOpenAiDownloadFromInput}
            availableBrowserVoices={availableBrowserVoices}
            selectedBrowserVoiceURI={selectedBrowserVoiceURI}
            onSelectBrowserVoiceURI={handleSelectBrowserVoiceURI}
            browserPitch={browserPitch}
            onChangeBrowserPitch={handleChangePitch}
            onTestBrowserVoice={handleTestBrowserVoice}
            isTestingBrowserVoice={isTestingBrowserVoice}
          />
        </section>

        {/* Grade de Reprodução: Leitor de Artigo Ativo e Lista de Faixas */}
        <AnimatePresence>
          {tracks.length > 0 && (
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.35, delay: 0.1 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              {/* Leitor Principal do Artigo Selecionado */}
              <div className="lg:col-span-7">
                <ActiveTrackReader
                  currentTrack={currentTrack}
                  currentIndex={currentIndex}
                  totalTracks={tracks.length}
                  isPlaying={isPlaying}
                  onPlayPause={handlePlayPause}
                  currentChunkIndex={currentChunkIndex}
                />
              </div>

              {/* Lista de Artigos e Navegação */}
              <div className="lg:col-span-5">
                <TrackList
                  tracks={tracks}
                  currentIndex={currentIndex}
                  isPlaying={isPlaying}
                  onSelectTrack={handleSelectTrack}
                  onPlayPause={handlePlayPause}
                  activeVoiceName={activeVoiceObj?.name}
                />
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Dicas de Pronúncia Legal e Concurso */}
        <section className="bg-slate-900/50 border border-slate-800/80 rounded-xl p-4 text-xs text-slate-400 space-y-2">
          <div className="flex items-center gap-2 font-semibold text-slate-200">
            <HelpCircle className="w-4 h-4 text-amber-400" />
            <span>Regras Fonéticas Automáticas da Legislação Brasileira (LC nº 95/1998):</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-[11px] text-slate-400 pt-1">
            <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-800">
              <span className="text-amber-300 font-medium block">Artigos 1º ao 9º</span>
              São lidos como ordinais: <em>&quot;Artigo primeiro&quot;</em> ao <em>&quot;Artigo nono&quot;</em>.
            </div>
            <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-800">
              <span className="text-amber-300 font-medium block">Artigos 10 em diante</span>
              São lidos como cardinais: <em>&quot;Artigo dez&quot;</em>, <em>&quot;Artigo cinquenta&quot;</em>.
            </div>
            <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-800">
              <span className="text-amber-300 font-medium block">Parágrafos & Incisos</span>
              § 1º ao § 9º ordinais. Incisos em algarismos romanos (I, IV, IX) pronunciados por extenso.
            </div>
          </div>
        </section>
      </main>
    </div>

    {/* Botão flutuante minimalista no Mobile para restaurar o player quando oculto */}
    <AnimatePresence>
      {isMobilePlayerHidden && tracks.length > 0 && currentTrack !== null && (
        <motion.button
          initial={{ opacity: 0, scale: 0.85, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.85, y: 15 }}
          transition={{ duration: 0.2 }}
          onClick={() => setIsMobilePlayerHidden(false)}
          className="sm:hidden fixed bottom-4 right-4 z-40 bg-amber-500 text-slate-950 font-medium px-3.5 py-2 rounded-full shadow-2xl flex items-center gap-2 text-xs border border-amber-400/50 hover:bg-amber-400 transition-colors"
          title="Tocar para exibir a barra do player"
        >
          {isPlaying ? (
            <span className="flex items-center gap-1.5 font-semibold">
              <span className="w-2 h-2 rounded-full bg-slate-950 animate-ping" />
              <span>Ouvindo</span>
            </span>
          ) : (
            <span className="font-semibold">Player</span>
          )}
          <Headphones className="w-3.5 h-3.5" />
        </motion.button>
      )}
    </AnimatePresence>

    {/* Barra de Reprodução Fixada no Rodapé */}
    <AudioPlayerBar
        currentTrack={currentTrack}
        currentIndex={currentIndex}
        tracks={tracks}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        playbackSpeed={playbackSpeed}
        loopCurrent={loopCurrent}
        continuousPlay={continuousPlay}
        activeVoiceName={activeVoiceDisplayName}
        onPlayPause={handlePlayPause}
        onNext={handleNext}
        onPrevious={handlePrevious}
        onSeek={handleSeek}
        onChangeSpeed={handleChangeSpeed}
        onToggleLoop={() => setLoopCurrent(!loopCurrent)}
        onToggleContinuous={() => setContinuousPlay(!continuousPlay)}
        sleepTimerMinutes={sleepTimerMinutes}
        onSetSleepTimer={handleSetSleepTimer}
        currentChunkIndex={currentChunkIndex}
        totalChunks={currentTrack?.chunks?.length || 1}
        isHiddenOnMobile={isMobilePlayerHidden}
      />

      {/* Modal de Download de Áudio Completo com IA Gemini */}
      <FullAudioDownloadModal
        isOpen={isDownloadModalOpen}
        onClose={() => setIsDownloadModalOpen(false)}
        documentTitle={aiDownloadDocTitle || documentTitle}
        tracks={aiDownloadTracks.length > 0 ? aiDownloadTracks : tracks}
        rawText={aiDownloadRawText || fullRawText}
      />
    </div>
  );
}
