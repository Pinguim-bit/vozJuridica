'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  FileUp,
  Scale,
  Volume2,
  FileText,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
  FileCode,
  Sparkles,
} from 'lucide-react';
import { extractTextFromPdf } from '@/lib/pdf-parser';
import BrowserVoiceConfig from '@/components/BrowserVoiceConfig';
import { motion, AnimatePresence } from 'motion/react';

const SUPPORTED_EXTS = ['.PDF', '.TXT', '.MD'];

interface DocumentInputProps {
  onProcessText: (
    text: string,
    options: {
      skipRevoked: boolean;
      titleHint?: string;
    }
  ) => void;
  onOpenAiDownload?: (
    text: string,
    options: {
      skipRevoked: boolean;
      titleHint?: string;
    }
  ) => void;
  availableBrowserVoices: SpeechSynthesisVoice[];
  selectedBrowserVoiceURI: string;
  onSelectBrowserVoiceURI: (uri: string) => void;
  browserPitch: number;
  onChangeBrowserPitch: (pitch: number) => void;
  onTestBrowserVoice: () => void;
  isTestingBrowserVoice: boolean;
}

export default function DocumentInput({
  onProcessText,
  onOpenAiDownload,
  availableBrowserVoices,
  selectedBrowserVoiceURI,
  onSelectBrowserVoiceURI,
  browserPitch,
  onChangeBrowserPitch,
  onTestBrowserVoice,
  isTestingBrowserVoice,
}: DocumentInputProps) {
  const [fileLoadedName, setFileLoadedName] = useState<string | null>(null);
  const [rawText, setRawText] = useState('');
  const [titleHint, setTitleHint] = useState('');
  const [skipRevoked, setSkipRevoked] = useState(true);
  const [isParsing, setIsParsing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showVoiceConfig, setShowVoiceConfig] = useState(false);
  const [currentExtIndex, setCurrentExtIndex] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Animação cíclica fluida das extensões suportadas (.PDF -> .TXT -> .MD)
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentExtIndex((prev) => (prev + 1) % SUPPORTED_EXTS.length);
    }, 2400);
    return () => clearInterval(timer);
  }, []);

  const handleProcessFile = async (file: File) => {
    setUploadError(null);

    const fileName = file.name;
    const lowerName = fileName.toLowerCase();
    const isPdf = lowerName.endsWith('.pdf');
    const isTxt = lowerName.endsWith('.txt');
    const isMd = lowerName.endsWith('.md');

    // Bloqueio explícito de imagens e mídias
    if (
      file.type &&
      (file.type.startsWith('image/') ||
        file.type.startsWith('video/') ||
        file.type.startsWith('audio/'))
    ) {
      setUploadError(
        'Arquivos de imagem e mídia não são permitidos. Por favor, envie exclusivamente documentos nos formatos .txt, .md ou .pdf.'
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    // Bloqueio rigoroso de qualquer extensão que não seja txt, md ou pdf
    if (!isPdf && !isTxt && !isMd) {
      const ext = fileName.includes('.') ? fileName.split('.').pop() : 'desconhecido';
      setUploadError(
        `Formato ".${ext}" não permitido. O leitor aceita exclusivamente arquivos nos formatos .txt, .md e .pdf.`
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setIsParsing(true);

    try {
      const detectedTitle = fileName.replace(/\.[^/.]+$/, '');
      let extracted = '';

      if (isPdf) {
        // Extração de texto de PDF 100% offline no cliente
        extracted = await extractTextFromPdf(file);
      } else {
        // Arquivos .txt ou .md
        extracted = await file.text();

        // Verificação contra arquivos binários ou imagens renomeadas para .txt/.md
        if (/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(extracted.slice(0, 2000))) {
          throw new Error(
            'O arquivo contém caracteres binários incompatíveis (possível imagem ou binário renomeado). Envie apenas texto legível.'
          );
        }
      }

      const trimmed = extracted.trim();
      if (!trimmed || trimmed.length < 10) {
        throw new Error(
          isPdf
            ? 'O PDF não possui camada de texto legível (documento escaneado como imagem pura sem OCR). Envie um PDF com texto ou arquivo .txt / .md.'
            : 'O arquivo não contém texto suficiente para leitura.'
        );
      }

      setRawText(trimmed);
      setFileLoadedName(fileName);
      setTitleHint(detectedTitle);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível ler o arquivo. Certifique-se de que é um documento válido (.txt, .md ou .pdf).';
      setUploadError(msg);
      setFileLoadedName(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } finally {
      setIsParsing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleProcessFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleProcessFile(file);
    }
  };

  const handleClearFile = () => {
    setFileLoadedName(null);
    setRawText('');
    setTitleHint('');
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = () => {
    if (!rawText.trim()) return;
    onProcessText(rawText, {
      skipRevoked,
      titleHint: titleHint.trim() || undefined,
    });
  };

  const handleAiDownloadClick = () => {
    if (!rawText.trim() || isParsing) return;
    if (onOpenAiDownload) {
      onOpenAiDownload(rawText, {
        skipRevoked,
        titleHint: titleHint.trim() || (fileLoadedName ? fileLoadedName.replace(/\.[^/.]+$/, '') : undefined),
      });
    }
  };

  const wordCount = rawText.trim() ? rawText.trim().split(/\s+/).length : 0;
  const charCount = rawText.length;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
      {/* Barra de Ações do Card */}
      <div className="border-b border-slate-800 flex items-center justify-between bg-slate-900/80 px-3.5 sm:px-4 py-2.5 sm:py-3 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <FileUp className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold text-slate-200 truncate">
            Carregar Lei, Decreto ou Norma
          </span>
          {/* Label com animação de slide fluida exibindo uma extensão por vez */}
          <div
            className="inline-flex items-center h-5 px-2 rounded-full bg-slate-850 border border-slate-750 shrink-0 shadow-inner"
            title="Formatos suportados: .PDF, .TXT e .MD"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mr-1.5 shrink-0 animate-pulse" />
            <div className="relative w-7 sm:w-8 h-4 overflow-hidden flex items-center justify-center">
              <AnimatePresence mode="wait">
                <motion.span
                  key={SUPPORTED_EXTS[currentExtIndex]}
                  initial={{ y: 8, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -8, opacity: 0 }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                  className="text-[10px] font-mono font-semibold text-amber-300 absolute tracking-tight"
                >
                  {SUPPORTED_EXTS[currentExtIndex]}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>
        </div>

        <button
          onClick={() => setShowVoiceConfig(!showVoiceConfig)}
          className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all shrink-0 ${
            showVoiceConfig
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <Volume2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="hidden sm:inline">{showVoiceConfig ? 'Ocultar Voz' : 'Ajustar Voz'}</span>
          <span className="sm:hidden">{showVoiceConfig ? 'Fechar' : 'Voz'}</span>
        </button>
      </div>

      <div className="p-4 sm:p-6 space-y-4">
        {/* Painel Expansível de Voz do Navegador */}
        <AnimatePresence>
          {showVoiceConfig && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl mb-2 overflow-hidden"
            >
              <BrowserVoiceConfig
                availableVoices={availableBrowserVoices}
                selectedVoiceURI={selectedBrowserVoiceURI}
                onSelectVoiceURI={onSelectBrowserVoiceURI}
                pitch={browserPitch}
                onChangePitch={onChangeBrowserPitch}
                onTestVoice={onTestBrowserVoice}
                isTestingVoice={isTestingBrowserVoice}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Zona Principal de Envio de Arquivo */}
        {!fileLoadedName ? (
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 sm:p-10 text-center cursor-pointer transition-all ${
              isDragging
                ? 'border-amber-400 bg-amber-500/10 scale-[1.005]'
                : 'border-slate-700 hover:border-amber-500/60 bg-slate-950/50 hover:bg-slate-950/80'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.md,text/plain,text/markdown,application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />

            {isParsing ? (
              <div className="flex flex-col items-center justify-center py-4">
                <Loader2 className="w-10 h-10 text-amber-400 animate-spin mb-3" />
                <p className="text-sm font-semibold text-slate-200">
                  Extraindo artigos e normas do arquivo...
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Processamento 100% no seu navegador (sem upload externo).
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                  <FileUp className="w-7 h-7 text-amber-400" />
                </div>
                <h3 className="text-base font-semibold text-slate-100">
                  Selecione ou arraste seu arquivo aqui
                </h3>
                <p className="text-xs text-slate-400 mt-1.5 max-w-sm">
                  Formatos aceitos exclusivamente:{' '}
                  <strong className="text-slate-200 font-semibold">.PDF</strong>,{' '}
                  <strong className="text-slate-200 font-semibold">.TXT</strong> e{' '}
                  <strong className="text-slate-200 font-semibold">.MD</strong>
                </p>
                <div className="mt-4 px-3 py-1.5 rounded-lg bg-slate-850 border border-slate-800 text-[11px] text-slate-400">
                  Apenas documentos .txt, .md e .pdf
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Arquivo Carregado com Sucesso */
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-slate-950 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                  {fileLoadedName.toLowerCase().endsWith('.pdf') ? (
                    <FileText className="w-5 h-5 text-amber-400" />
                  ) : (
                    <FileCode className="w-5 h-5 text-amber-400" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-semibold text-slate-100 truncate max-w-[280px] sm:max-w-md">
                      {fileLoadedName}
                    </h4>
                    <span className="flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Extraído
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 font-mono">
                    {wordCount.toLocaleString('pt-BR')} palavras · {charCount.toLocaleString('pt-BR')} caracteres
                  </p>
                </div>
              </div>

              <button
                onClick={handleClearFile}
                className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors"
                title="Trocar arquivo"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Ajuste de Nome ou Título da Norma */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Identificação da Norma (Lei, Decreto, Resolução)
              </label>
              <input
                type="text"
                value={titleHint}
                onChange={(e) => setTitleHint(e.target.value)}
                placeholder="Ex: Lei nº 14.133/2021 ou Decreto nº 10.046"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors"
              />
            </div>
          </motion.div>
        )}

        {/* Mensagem de Erro */}
        {uploadError && (
          <div className="p-3 bg-red-950/40 border border-red-800/60 rounded-lg text-xs text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{uploadError}</span>
          </div>
        )}

        {/* Controles de Normalização e Envio */}
        <div className="pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-slate-300">
            <input
              type="checkbox"
              checked={skipRevoked}
              onChange={(e) => setSkipRevoked(e.target.checked)}
              className="w-4 h-4 rounded bg-slate-800 border-slate-700 text-amber-500 accent-amber-500 focus:ring-0 cursor-pointer"
            />
            <span>Omitir trechos marcados como &quot;(Revogado)&quot; ou &quot;(VETADO)&quot;</span>
          </label>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
            {onOpenAiDownload && (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={handleAiDownloadClick}
                disabled={!rawText.trim() || isParsing}
                className="w-full sm:w-auto px-5 py-2.5 rounded-lg text-sm font-semibold bg-gradient-to-r from-amber-500/20 via-amber-500/15 to-amber-600/25 hover:from-amber-500/30 hover:to-amber-600/35 border border-amber-500/40 text-amber-300 flex items-center justify-center gap-2 transition-all shadow-md shadow-amber-950/40 disabled:opacity-40 disabled:pointer-events-none"
                title="Gerar áudio MP3 unificado da lei inteira com IA Gemini sem passos intermediários"
              >
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>Baixar Áudio Completo (IA)</span>
              </motion.button>
            )}

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={handleSubmit}
              disabled={!rawText.trim() || isParsing}
              className="w-full sm:w-auto px-6 py-2.5 rounded-lg text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center gap-2 transition-all shadow-lg shadow-amber-500/20 disabled:opacity-40 disabled:pointer-events-none"
            >
              <Scale className="w-4 h-4 text-slate-950" />
              <span>Organizar Artigos e Iniciar Leitura</span>
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
}
