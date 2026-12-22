'use client';

import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  Volume2,
  VolumeX,
  Volume1,
  Moon,
  Clock,
  Headphones,
  Sliders,
  ListRestart,
  Check,
} from 'lucide-react';
import { LegalTrack } from '@/lib/legal-normalizer';
import { motion, AnimatePresence } from 'motion/react';

interface AudioPlayerBarProps {
  currentTrack: LegalTrack | null;
  currentIndex: number;
  tracks: LegalTrack[];
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackSpeed: number;
  loopCurrent: boolean;
  continuousPlay: boolean;
  activeVoiceName?: string;
  onPlayPause: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onSeek: (time: number) => void;
  onChangeSpeed: (speed: number) => void;
  onToggleLoop: () => void;
  onToggleContinuous: () => void;
  sleepTimerMinutes: number | null;
  onSetSleepTimer: (minutes: number | null) => void;
  currentChunkIndex?: number;
  totalChunks?: number;
  isHiddenOnMobile?: boolean;
}

export default function AudioPlayerBar({
  currentTrack,
  currentIndex,
  tracks,
  isPlaying,
  currentTime,
  duration,
  playbackSpeed,
  loopCurrent,
  continuousPlay,
  activeVoiceName,
  onPlayPause,
  onNext,
  onPrevious,
  onSeek,
  onChangeSpeed,
  onToggleLoop,
  onToggleContinuous,
  sleepTimerMinutes,
  onSetSleepTimer,
  currentChunkIndex = 0,
  totalChunks = 1,
  isHiddenOnMobile = false,
}: AudioPlayerBarProps) {
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showTimerMenu, setShowTimerMenu] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);

  const isSpeedMenuOpen = showSpeedMenu && !isHiddenOnMobile;
  const isTimerMenuOpen = showTimerMenu && !isHiddenOnMobile;

  if (!currentTrack || tracks.length === 0) return null;

  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) secs = 0;
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const speedOptions = [0.75, 1, 1.25, 1.5, 1.75, 2];
  const timerOptions = [
    { label: 'Desativado', value: null },
    { label: '15 min', value: 15 },
    { label: '30 min', value: 30 },
    { label: '45 min', value: 45 },
    { label: '60 min', value: 60 },
  ];

  const effectiveDuration = duration > 0 ? duration : (currentTrack.durationSec || 15);
  const progressPercent = Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100));

  return (
    <div
      className={`w-full z-40 bg-slate-900/98 backdrop-blur-md border-t border-slate-800 text-slate-100 px-3 sm:px-6 py-3 shadow-2xl transition-all duration-300 ease-in-out
        fixed bottom-0 left-0 right-0 sm:relative sm:shrink-0 sm:bottom-auto sm:left-auto sm:right-auto
        ${
          isHiddenOnMobile
            ? 'translate-y-full opacity-0 pointer-events-none sm:translate-y-0 sm:opacity-100 sm:pointer-events-auto'
            : 'translate-y-0 opacity-100 pointer-events-auto'
        }
      `}
    >
      <div className="max-w-6xl mx-auto flex flex-col gap-2">
        {/* Barra de Progresso com Seek Preciso e Suave */}
        <div className="w-full flex items-center gap-3 text-xs text-slate-400">
          <span className="w-11 text-right font-mono text-[11px] text-slate-300">
            {formatTime(currentTime)}
          </span>
          <div className="relative flex-1 group py-2 cursor-pointer flex items-center">
            {/* Linha de fundo */}
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden relative">
              {/* Barra preenchida */}
              <div
                className="h-full bg-amber-500 rounded-full transition-all duration-100"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            {/* Input range invisível para arrasto preciso */}
            <input
              type="range"
              min={0}
              max={effectiveDuration}
              step={0.2}
              value={currentTime}
              onChange={(e) => onSeek(parseFloat(e.target.value))}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              title="Arrastar para avançar ou retroceder a leitura"
            />
          </div>
          <span className="w-11 font-mono text-[11px] text-slate-400">
            {formatTime(effectiveDuration)}
          </span>
        </div>

        {/* Linha Principal de Controles */}
        <div className="flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
          {/* Informações da Faixa / Artigo Atual (Coluna Esquerda) */}
          <div className="flex items-center gap-3 min-w-0 flex-1 sm:basis-0 justify-start">
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0 text-amber-400">
              {isPlaying ? (
                <div className="flex items-end gap-0.5 h-4">
                  <span className="w-1 bg-amber-400 animate-pulse h-4" />
                  <span className="w-1 bg-amber-400 animate-pulse h-2 delay-75" />
                  <span className="w-1 bg-amber-400 animate-pulse h-3 delay-150" />
                </div>
              ) : (
                <Headphones className="w-5 h-5 text-amber-400" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-slate-100 truncate">
                  {currentTrack.title}
                </p>
                <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 shrink-0 border border-slate-700">
                  {currentIndex + 1} de {tracks.length}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400 truncate mt-0.5">
                <span className="truncate">
                  {activeVoiceName ? `Voz: ${activeVoiceName}` : 'Sintetizador pt-BR'}
                </span>
              </div>
            </div>
          </div>

          {/* Controles Centrais de Reprodução (Perfeitamente Centralizados no Meio da Tela) */}
          <div className="flex items-center justify-center gap-2 sm:gap-3 shrink-0 order-last sm:order-none w-full sm:w-auto">
            {/* Repetir Artigo */}
            <button
              onClick={onToggleLoop}
              title={loopCurrent ? 'Repetição de artigo ativada' : 'Repetir este artigo em loop'}
              className={`p-2 rounded-lg transition-colors ${
                loopCurrent
                  ? 'text-amber-400 bg-amber-500/15 border border-amber-500/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Repeat className="w-4 h-4" />
            </button>

            {/* Faixa Anterior */}
            <button
              onClick={onPrevious}
              disabled={currentIndex <= 0 && currentTime === 0 && currentChunkIndex === 0}
              title={currentIndex > 0 ? 'Artigo anterior (iniciar do começo)' : 'Reiniciar artigo do começo'}
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              <SkipBack className="w-5 h-5" />
            </button>

            {/* Play / Pause Principal */}
            <motion.button
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              onClick={onPlayPause}
              title={isPlaying ? 'Pausar (Espaço)' : 'Ouvir Artigo (Espaço)'}
              className="w-11 h-11 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center hover:bg-amber-400 transition-colors shadow-lg shadow-amber-500/25"
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </motion.button>

            {/* Próxima Faixa */}
            <button
              onClick={onNext}
              disabled={currentIndex >= tracks.length - 1}
              title="Próximo artigo"
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              <SkipForward className="w-5 h-5" />
            </button>

            {/* Avanço Automático para o Próximo Artigo */}
            <button
              onClick={onToggleContinuous}
              title={
                continuousPlay
                  ? 'Avanço Automático LIGADO: passa para o próximo artigo ao terminar'
                  : 'Avanço Automático DESLIGADO: pausa ao terminar o artigo atual'
              }
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all border ${
                continuousPlay
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30 font-semibold'
                  : 'bg-slate-800/80 text-slate-400 border-slate-700/80 hover:text-slate-200'
              }`}
            >
              <ListRestart className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Auto-Avançar</span>
            </button>
          </div>

          {/* Configurações Laterais: Velocidade e Timer de Sono (Coluna Direita) */}
          <div className="flex items-center justify-end gap-2 flex-1 sm:basis-0">
            {/* Seletor de Velocidade */}
            <div className="relative">
              <button
                onClick={() => {
                  setShowSpeedMenu(!showSpeedMenu);
                  setShowTimerMenu(false);
                }}
                title="Velocidade da leitura"
                className="px-2.5 py-1.5 text-xs font-mono font-medium rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors border border-slate-700 flex items-center gap-1"
              >
                <span>{playbackSpeed}x</span>
              </button>

              {isSpeedMenuOpen && (
                <div className="absolute bottom-full mb-2 right-0 bg-slate-800 border border-slate-700 rounded-lg p-1.5 shadow-2xl flex flex-col gap-1 min-w-[85px] z-50">
                  <span className="text-[10px] text-slate-400 px-2 py-0.5 font-semibold uppercase">
                    Velocidade
                  </span>
                  {speedOptions.map((speed) => (
                    <button
                      key={speed}
                      onClick={() => {
                        onChangeSpeed(speed);
                        setShowSpeedMenu(false);
                      }}
                      className={`px-2.5 py-1 text-xs rounded-md text-left flex items-center justify-between transition-colors ${
                        playbackSpeed === speed
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      <span>{speed}x</span>
                      {playbackSpeed === speed && <Check className="w-3 h-3" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Timer de Sono (Sleep Timer) */}
            <div className="relative">
              <button
                onClick={() => {
                  setShowTimerMenu(!isTimerMenuOpen);
                  setShowSpeedMenu(false);
                }}
                title={
                  sleepTimerMinutes
                    ? `Pausará em ${sleepTimerMinutes} minutos`
                    : 'Definir timer de desligamento automático'
                }
                className={`p-2 rounded-lg transition-colors border ${
                  sleepTimerMinutes
                    ? 'text-amber-400 bg-amber-500/15 border-amber-500/30'
                    : 'text-slate-400 hover:text-slate-200 bg-slate-800 border-slate-700'
                }`}
              >
                <Moon className="w-4 h-4" />
              </button>

              {isTimerMenuOpen && (
                <div className="absolute bottom-full mb-2 right-0 bg-slate-800 border border-slate-700 rounded-lg p-1.5 shadow-2xl flex flex-col gap-1 min-w-[130px] z-50">
                  <span className="text-[10px] text-slate-400 px-2 py-0.5 font-semibold uppercase">
                    Timer de Sono
                  </span>
                  {timerOptions.map((opt) => (
                    <button
                      key={String(opt.value)}
                      onClick={() => {
                        onSetSleepTimer(opt.value);
                        setShowTimerMenu(false);
                      }}
                      className={`px-2.5 py-1 text-xs rounded-md text-left flex items-center justify-between transition-colors ${
                        sleepTimerMinutes === opt.value
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {sleepTimerMinutes === opt.value && <Check className="w-3 h-3" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
