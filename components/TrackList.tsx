'use client';

import React, { useState } from 'react';
import {
  Play,
  Pause,
  Layers,
  Search,
  Clock,
  BookOpen,
  Volume2,
} from 'lucide-react';
import { LegalTrack } from '@/lib/legal-normalizer';

interface TrackListProps {
  tracks: LegalTrack[];
  currentIndex: number;
  isPlaying: boolean;
  onSelectTrack: (index: number) => void;
  onPlayPause: () => void;
  activeVoiceName?: string;
}

export default function TrackList({
  tracks,
  currentIndex,
  isPlaying,
  onSelectTrack,
  onPlayPause,
  activeVoiceName,
}: TrackListProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showSpokenPreview, setShowSpokenPreview] = useState(false);

  const filteredTracks = tracks
    .map((track, originalIndex) => ({
      track,
      originalIndex,
    }))
    .filter(({ track }) => {
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return (
        track.title.toLowerCase().includes(q) ||
        track.rawText.toLowerCase().includes(q) ||
        track.spokenText.toLowerCase().includes(q)
      );
    });

  const formatDuration = (secs?: number) => {
    if (!secs) return '0:15';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const totalDurationSec = tracks.reduce((acc, t) => acc + (t.durationSec || 0), 0);
  const totalWords = tracks.reduce((acc, t) => acc + (t.totalWords || 0), 0);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col shadow-xl">
      {/* Cabeçalho da Lista de Artigos */}
      <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/60">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-amber-400" />
            <h3 className="font-semibold text-slate-100 text-base">
              Artigos & Dispositivos
            </h3>
            <span className="text-xs font-mono text-slate-400 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
              {tracks.length} {tracks.length === 1 ? 'artigo' : 'artigos'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Total estimado: ~{formatDuration(totalDurationSec)} de áudio ({totalWords.toLocaleString('pt-BR')} palavras)
          </p>
        </div>

        {/* Alternador de Modo de Texto */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowSpokenPreview(!showSpokenPreview)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
              showSpokenPreview
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
            }`}
            title="Alternar entre o texto escrito original e a forma fonética falada"
          >
            {showSpokenPreview ? 'Texto Fonético (LC 95/98)' : 'Texto da Lei'}
          </button>
        </div>
      </div>

      {/* Barra de Busca de Artigo */}
      <div className="px-4 py-2 border-b border-slate-800 bg-slate-950/40 flex items-center gap-2">
        <Search className="w-4 h-4 text-slate-500 shrink-0" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filtrar por número do artigo ou termo (ex: Art. 5º, servidor, prazo, penalidade)..."
          className="w-full bg-transparent text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="text-xs text-slate-500 hover:text-slate-300 px-1.5 py-0.5 rounded bg-slate-800"
          >
            Limpar
          </button>
        )}
      </div>

      {/* Lista de Faixas */}
      <div className="divide-y divide-slate-800/60 max-h-[500px] overflow-y-auto">
        {filteredTracks.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">
            Nenhum dispositivo encontrado com o termo informado.
          </div>
        ) : (
          filteredTracks.map(({ track, originalIndex }) => {
            const isCurrent = currentIndex === originalIndex;

            return (
              <div
                key={track.id}
                onClick={() => {
                  if (isCurrent) {
                    onPlayPause();
                  } else {
                    onSelectTrack(originalIndex);
                  }
                }}
                className={`p-3.5 sm:p-4 transition-all flex items-start gap-3 cursor-pointer group ${
                  isCurrent
                    ? 'bg-amber-500/10 border-l-4 border-amber-500'
                    : 'hover:bg-slate-800/40'
                }`}
              >
                {/* Botão Play / Pause Direto */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isCurrent) {
                      onPlayPause();
                    } else {
                      onSelectTrack(originalIndex);
                    }
                  }}
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-all ${
                    isCurrent
                      ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                      : 'bg-slate-800 text-slate-300 group-hover:bg-slate-700 group-hover:text-white'
                  }`}
                  title={isCurrent && isPlaying ? 'Pausar' : 'Ouvir este artigo'}
                >
                  {isCurrent && isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>

                {/* Conteúdo do Artigo */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4
                      className={`text-sm font-semibold truncate ${
                        isCurrent ? 'text-amber-300' : 'text-slate-200'
                      }`}
                    >
                      {track.title}
                    </h4>

                    {isCurrent && isPlaying && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-full border border-amber-500/30">
                        <Volume2 className="w-3 h-3 animate-pulse" />
                        Reproduzindo
                      </span>
                    )}

                    <span className="text-[11px] font-mono text-slate-500 ml-auto flex items-center gap-1 shrink-0">
                      <Clock className="w-3 h-3" />
                      ~{formatDuration(track.durationSec)}
                    </span>
                  </div>

                  {/* Prévia do Texto */}
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                    {showSpokenPreview ? track.spokenText : track.rawText}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Rodapé Informativo */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/60 text-xs text-slate-400 flex items-center justify-between">
        <span className="truncate">
          {activeVoiceName ? `Voz: ${activeVoiceName}` : 'Sintetizador pt-BR'}
        </span>
        <span className="text-[11px] text-slate-500">
          LC 95/98: 1º ao 9º ordinais · 10 em diante cardinais
        </span>
      </div>
    </div>
  );
}
