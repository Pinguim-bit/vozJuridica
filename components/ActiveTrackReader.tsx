'use client';

import React, { useState } from 'react';
import {
  Copy,
  Check,
  Type,
  BookOpen,
  Volume2,
} from 'lucide-react';
import { LegalTrack } from '@/lib/legal-normalizer';
import { motion, AnimatePresence } from 'motion/react';

interface ActiveTrackReaderProps {
  currentTrack: LegalTrack | null;
  currentIndex: number;
  totalTracks: number;
  isPlaying: boolean;
  onPlayPause: () => void;
  currentChunkIndex?: number;
}

export default function ActiveTrackReader({
  currentTrack,
  currentIndex,
  totalTracks,
  isPlaying,
  onPlayPause,
  currentChunkIndex = 0,
}: ActiveTrackReaderProps) {
  const [viewMode, setViewMode] = useState<'original' | 'phonetic'>('original');
  const [fontSize, setFontSize] = useState<'md' | 'lg' | 'xl'>('lg');
  const [copied, setCopied] = useState(false);

  if (!currentTrack) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500 flex flex-col items-center justify-center min-h-[300px]">
        <BookOpen className="w-10 h-10 text-slate-700 mb-3" />
        <p className="text-sm font-medium text-slate-400">Nenhum artigo selecionado</p>
        <p className="text-xs text-slate-500 mt-1 max-w-sm">
          Selecione ou cole um texto legal para ouvir e acompanhar a leitura.
        </p>
      </div>
    );
  }

  const handleCopy = () => {
    const textToCopy = viewMode === 'original' ? currentTrack.rawText : currentTrack.spokenText;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getFontSizeClass = () => {
    switch (fontSize) {
      case 'xl':
        return 'text-xl leading-loose font-serif';
      case 'lg':
        return 'text-lg leading-relaxed font-serif';
      default:
        return 'text-base leading-relaxed font-serif';
    }
  };

  const currentChunk = currentTrack.chunks?.[currentChunkIndex];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl flex flex-col">
      {/* Barra de Ferramentas do Leitor */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-900/60 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 font-medium">
            Artigo {currentIndex + 1} de {totalTracks}
          </span>
          <span className="text-xs text-slate-300 truncate max-w-[220px] sm:max-w-xs font-semibold">
            {currentTrack.title}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Alternar Modo de Exibição */}
          <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
            <button
              onClick={() => setViewMode('original')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                viewMode === 'original'
                  ? 'bg-slate-800 text-slate-100 font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Texto Legal
            </button>
            <button
              onClick={() => setViewMode('phonetic')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                viewMode === 'phonetic'
                  ? 'bg-amber-500/20 text-amber-300 font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Texto com números por extenso e adaptações fonéticas da LC 95/98"
            >
              Fonético (Falado)
            </button>
          </div>

          {/* Tamanho da Fonte */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs text-slate-400">
            <Type className="w-3.5 h-3.5 text-slate-500 ml-1" />
            <button
              onClick={() => setFontSize('md')}
              className={`px-1.5 py-0.5 rounded ${fontSize === 'md' ? 'text-amber-400 font-bold' : 'hover:text-white'}`}
              title="Fonte Média"
            >
              A
            </button>
            <button
              onClick={() => setFontSize('lg')}
              className={`px-1.5 py-0.5 rounded text-sm ${fontSize === 'lg' ? 'text-amber-400 font-bold' : 'hover:text-white'}`}
              title="Fonte Grande"
            >
              A+
            </button>
            <button
              onClick={() => setFontSize('xl')}
              className={`px-1.5 py-0.5 rounded text-base ${fontSize === 'xl' ? 'text-amber-400 font-bold' : 'hover:text-white'}`}
              title="Fonte Extra Grande"
            >
              A++
            </button>
          </div>

          {/* Copiar */}
          <button
            onClick={handleCopy}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors border border-slate-700"
            title="Copiar texto do artigo"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Área de Leitura Principal */}
      <div className="p-6 md:p-8 flex-1 overflow-y-auto max-h-[500px] bg-slate-950/40 text-slate-200">
        <h2 className="text-xl md:text-2xl font-bold text-amber-400 mb-6 pb-3 border-b border-slate-800/80 font-serif">
          {currentTrack.title}
        </h2>

        {/* Trecho Falado no Momento */}
        <AnimatePresence mode="wait">
          {isPlaying && currentChunk && (
            <motion.div
              key={currentChunk.text}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="mb-6 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3 shadow-inner shadow-amber-500/5"
            >
              <Volume2 className="w-5 h-5 text-amber-400 shrink-0 mt-0.5 animate-pulse" />
              <div>
                <span className="text-[10px] uppercase font-mono tracking-wider font-semibold text-amber-400/90 block mb-1">
                  Lendo agora:
                </span>
                <p className="text-sm font-medium text-amber-200 leading-relaxed font-sans">
                  &ldquo;{currentChunk.text}&rdquo;
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className={`space-y-5 text-slate-200 ${getFontSizeClass()}`}>
          {(viewMode === 'original' ? currentTrack.rawText : currentTrack.spokenText)
            .split(/\n\s*\n/)
            .map((paragraph, idx) => {
              const trimmed = paragraph.trim();
              if (!trimmed) return null;

              // Destaque visual sutil para incisos e parágrafos
              const isInciso = /^[IVXLCDM]{1,7}\s*[-–—]/i.test(trimmed) || /^Inciso\s+/i.test(trimmed);
              const isParagrafo = /^§\s*\d+/i.test(trimmed) || /^Parágrafo/i.test(trimmed);
              const isAlinea = /^[a-z]\)/i.test(trimmed) || /^Alínea/i.test(trimmed);

              let indentClass = '';
              if (isInciso) indentClass = 'pl-4 border-l-2 border-amber-500/30 bg-slate-900/30 py-1.5 pr-2 rounded-r';
              else if (isParagrafo) indentClass = 'pl-3 border-l-2 border-sky-500/30 bg-slate-900/20 py-1 rounded-r';
              else if (isAlinea) indentClass = 'pl-6 text-slate-300';

              return (
                <p key={idx} className={`whitespace-pre-line leading-relaxed ${indentClass}`}>
                  {trimmed}
                </p>
              );
            })}
        </div>
      </div>
    </div>
  );
}
