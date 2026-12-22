'use client';

import React from 'react';
import { Volume2, Sliders, Play, Square, Check, Info } from 'lucide-react';

interface BrowserVoiceConfigProps {
  availableVoices: SpeechSynthesisVoice[];
  selectedVoiceURI: string;
  onSelectVoiceURI: (uri: string) => void;
  pitch: number;
  onChangePitch: (pitch: number) => void;
  onTestVoice: () => void;
  isTestingVoice: boolean;
}

export default function BrowserVoiceConfig({
  availableVoices,
  selectedVoiceURI,
  onSelectVoiceURI,
  pitch,
  onChangePitch,
  onTestVoice,
  isTestingVoice,
}: BrowserVoiceConfigProps) {
  // Filtrar vozes prioritárias em pt-BR e pt-PT
  const ptVoices = availableVoices.filter(
    (v) => v.lang.startsWith('pt') || v.lang === 'pt-BR' || v.lang === 'pt_BR'
  );
  const displayVoices = ptVoices.length > 0 ? ptVoices : availableVoices;

  const currentVoiceObj = displayVoices.find((v) => v.voiceURI === selectedVoiceURI) || displayVoices[0];

  return (
    <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-3.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
            <Volume2 className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-slate-100 flex items-center gap-2">
              <span>Voz do Navegador / Dispositivo (pt-BR)</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Ilimitada · Zero Espera
              </span>
            </h4>
            <p className="text-[11px] text-slate-400">
              Usa os sintetizadores de alta qualidade instalados no seu computador ou celular.
            </p>
          </div>
        </div>

        {/* Botão de Testar Voz */}
        <button
          type="button"
          onClick={onTestVoice}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all border ${
            isTestingVoice
              ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold animate-pulse'
              : 'bg-slate-800 hover:bg-slate-750 text-slate-200 border-slate-700 hover:text-white'
          }`}
        >
          {isTestingVoice ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Ouvindo teste...</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Testar Voz 🔊</span>
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1">
        {/* Seletor de Voz */}
        <div className="md:col-span-8">
          <label className="block text-[11px] font-medium text-slate-300 mb-1">
            Selecione a Voz Instalada ({displayVoices.length} encontrada{displayVoices.length === 1 ? '' : 's'})
          </label>
          <select
            value={selectedVoiceURI}
            onChange={(e) => onSelectVoiceURI(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 hover:border-slate-600 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500 transition-colors"
          >
            {displayVoices.map((v) => {
              const isBrazil = v.lang.includes('BR') || v.lang.includes('br');
              return (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({isBrazil ? 'pt-BR 🇧🇷' : v.lang}) {v.localService ? '· Local' : '· Natural'}
                </option>
              );
            })}
          </select>
          {currentVoiceObj && (
            <p className="text-[10px] text-slate-500 mt-1 truncate">
              Voz ativa: <span className="text-slate-300 font-medium">{currentVoiceObj.name}</span> ({currentVoiceObj.lang})
            </p>
          )}
        </div>

        {/* Tom de Voz (Pitch) */}
        <div className="md:col-span-4">
          <div className="flex items-center justify-between mb-1">
            <label className="block text-[11px] font-medium text-slate-300 flex items-center gap-1">
              <Sliders className="w-3 h-3 text-emerald-400" />
              <span>Tom (Grave / Agudo)</span>
            </label>
            <span className="text-[10px] font-mono text-slate-400">
              {pitch === 1 ? 'Natural' : pitch < 1 ? 'Mais Grave' : 'Mais Agudo'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-slate-500">Grave</span>
            <input
              type="range"
              min={0.8}
              max={1.2}
              step={0.05}
              value={pitch}
              onChange={(e) => onChangePitch(parseFloat(e.target.value))}
              className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none"
            />
            <span className="text-[10px] text-slate-500">Agudo</span>
          </div>
        </div>
      </div>
    </div>
  );
}
