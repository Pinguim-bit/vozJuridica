# VozJurídica — Leis e Documentos em Áudio

<div align="center">

![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)
![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Gemini API](https://img.shields.io/badge/Gemini_API-@google/genai-4285F4?style=for-the-badge&logo=google&logoColor=white)

**Converta leis, decretos e documentos jurídicos brasileiros em áudio falado — no navegador ou em arquivo `.MP3` consolidado gerado com IA.**

</div>

---

## Sobre o Projeto

Estudar legislação brasileira por longos períodos cansa a vista e costuma ficar inviável em deslocamentos ou tarefas do dia a dia. Além disso, leitores de tela comuns pronunciam símbolos jurídicos de forma confusa (*"artigo 1 grau"*, *"parágrafo 2"*, *"inciso i-v"*).

O **VozJurídica** resolve esse problema oferecendo duas frentes integradas em uma única interface:

1. **Leitor interativo imediato no navegador (gratuito e sem chave de API):** importa documentos `.PDF`, `.TXT` ou `.MD`, separa automaticamente os artigos e lê tudo com regras fonéticas da legislação brasileira (**LC nº 95/1998**) usando a Web Speech API.
2. **Exportação de audiolivro `.MP3` com IA (Gemini API):** otimiza o texto jurídico para locução fluida, sintetiza o áudio com vozes neurais e entrega um único arquivo `.MP3` pronto para ouvir offline.

---

## Capturas de Tela

### Tela Inicial (Upload e Configuração)
![Tela inicial do VozJurídica](docs/screenshots/home-desktop.png)

### Leitor de Artigos e Player Integrado
![Leitor de artigos organizados com player de áudio inferior](docs/screenshots/reader-desktop.png)

### Exportação de Áudio `.MP3` com IA Gemini
![Modal de geração de áudio MP3 com seleção e prévia das vozes Gemini](docs/screenshots/ai-modal-desktop.png)

### Experiência Mobile (Auto-ocultação do Player)
<div align="center">
  <img src="docs/screenshots/mobile-view.png" alt="Versão mobile do VozJurídica exibindo o botão flutuante do player ao rolar a página" width="320" />
</div>

---

## Principais Funcionalidades

- **Upload inteligente (`.PDF`, `.TXT`, `.MD`):**
  - Extração de texto de PDF **100% no cliente** via `pdfjs-dist` (carregado sob demanda para manter o bundle inicial leve).
  - Validação contra arquivos inválidos, binários disfarçados ou PDFs escaneados sem camada de texto.
  - Opção para omitir automaticamente trechos marcados como `(Revogado)` ou `(VETADO)`.

- **Normalização fonética jurídica (LC nº 95/1998):**
  - Artigos `1º` ao `9º` lidos como ordinais (*"Artigo primeiro"* ... *"Artigo nono"*).
  - Artigos `10` em diante lidos como cardinais (*"Artigo dez"*, *"Artigo cinquenta"*...).
  - Parágrafos (`§ 1º` ao `§ 9º`, *parágrafo único*) e incisos em algarismos romanos pronunciados por extenso.
  - Alternância no leitor entre **texto original** e **texto adaptado para fala**.

- **Player de áudio completo:**
  - Controles de reproduzir/pausar (também via tecla `Espaço`), avançar/voltar artigo, barra de progresso interativa, velocidade (`0.75x` a `2x`), modo repetição, avanço automático e *sleep timer*.
  - Integração com a **MediaSession API** (controles pela tela de bloqueio e fones de ouvido).
  - Adaptação de estabilidade para diferentes motores de navegador (Chrome e Firefox).

- **Geração de áudio `.MP3` com IA Gemini (Backend dedicado):**
  - Limpeza e preparação opcional do texto com `gemini-2.5-flash` (remove ruídos de digitalização e ajusta a dicção normativa).
  - Síntese de voz neural com `gemini-3.8-flash-lite-tts` com **5 vozes disponíveis** (`Kore`, `Fenrir`, `Puck`, `Zephyr`, `Charon`).
  - **Prévia sonora de cada voz** antes de gerar o arquivo completo, com cache em memória no servidor para respostas instantâneas.
  - Conversão e concatenação de WAV/PCM para um único **MP3 (24 kHz, mono, 128 kbps)** usando `@breezystack/lamejs`.
  - Tratamento automático de *rate limit* (`429 / RESOURCE_EXHAUSTED`) com *retry* inteligente e entrega parcial segura caso a cota se esgote após blocos já sintetizados.

- **Experiência responsiva cuidadosa:**
  - Área central rolável independente com barra de rolagem personalizada e fundo transparente.
  - No **mobile (`< 640px`)**, o player se recolhe suavemente ao rolar para baixo para liberar espaço de leitura e exibe um botão flutuante discreto para restaurar (voltando automaticamente ao rolar para cima ou iniciar nova leitura).
  - Em **tablet e desktop (`>= 640px`)**, o player permanece fixo no rodapé para acesso contínuo.
  - Cabeçalho integrado ao fluxo de rolagem e indicador animado das extensões suportadas (`.PDF` → `.TXT` → `.MD`).

---

## Arquitetura e Boas Práticas com IA

Este projeto foi construído com foco em **engenharia prática aplicada a ferramentas de IA**, priorizando segurança, resiliência e boa experiência de uso:

```text
Navegador (Client)
├── Extração de PDF local (pdfjs-dist)
├── Organização de artigos e normalização fonética (legal-normalizer.ts)
├── Reprodução instantânea via Web Speech API + MediaSession
└── Modal de exportação IA (isolado do estado do leitor local)
         │
         ▼  (HTTP /api/audio/*)
Next.js Route Handlers (Server)
├── GET  /api/audio/preview-voice  → Gemini TTS → MP3 + cache em memória
└── POST /api/audio/generate-full  → Limpeza Gemini Flash → Gemini TTS (com retry/backoff)
                                   → Concatenação WAV/PCM → MP3 (@breezystack/lamejs)
```

Decisões técnicas de destaque:

- **Chave de API 100% no servidor:** `GEMINI_API_KEY` nunca é exposta no frontend (não há variáveis `NEXT_PUBLIC_`). Toda comunicação com o SDK `@google/genai` ocorre exclusivamente nas rotas de backend.
- **Resiliência a limites de cota (`429`):** a rota de síntese identifica atrasos sugeridos pela própria API (`retryDelay`), aplica *backoff* progressivo e traduz erros técnicos em mensagens claras para o usuário.
- **Separação de responsabilidades:** o fluxo de geração de áudio por IA possui estado próprio e não interfere na reprodução local em andamento.
- **Degradação graciosa:** mesmo sem chave de API configurada, toda a parte de upload, organização de artigos e leitura por voz sintética do navegador continua operando normalmente.

---

## Tecnologias Utilizadas

| Camada | Tecnologia |
| :--- | :--- |
| Framework & Roteamento | Next.js 15 (App Router) |
| Interface & Animações | React 19, Tailwind CSS 4, Motion (`motion/react`), Lucide React |
| Linguagem | TypeScript 5 |
| Inteligência Artificial | `@google/genai` (`gemini-2.5-flash` e `gemini-3.8-flash-lite-tts`) |
| Processamento de Documentos | `pdfjs-dist` (leitura de PDF no cliente) |
| Codificação de Áudio | `@breezystack/lamejs` (WAV/PCM para MP3 no servidor) |
| Áudio Local | Web Speech API e MediaSession API |

---

## Estrutura de Pastas

```text
├── app/
│   ├── api/audio/
│   │   ├── generate-full/route.ts   # Limpeza textual, síntese Gemini TTS e geração do MP3
│   │   └── preview-voice/route.ts   # Amostra rápida das vozes de IA com cache em memória
│   ├── globals.css                  # Tailwind v4 e estilização das barras de rolagem
│   ├── layout.tsx                   # Metadados e container base sem scroll global
│   └── page.tsx                     # Orquestração do leitor, player e modal de IA
├── components/
│   ├── ActiveTrackReader.tsx        # Exibição do artigo atual (original / fonético)
│   ├── AudioPlayerBar.tsx           # Barra de reprodução responsiva e controles
│   ├── BrowserVoiceConfig.tsx       # Seleção e teste de vozes do navegador
│   ├── DocumentInput.tsx            # Upload drag-and-drop e ações principais
│   ├── FullAudioDownloadModal.tsx   # Configuração, prévia de voz e download MP3 com IA
│   └── TrackList.tsx                # Lista pesquisável de artigos organizados
├── docs/
│   └── screenshots/                 # Capturas de tela utilizadas no README
├── lib/
│   ├── audio-encoder.ts             # Conversão e concatenação WAV/PCM → MP3
│   ├── legal-normalizer.ts          # Divisão de artigos e regras fonéticas (LC 95/1998)
│   ├── pdf-parser.ts                # Extração de texto de PDF no navegador
│   ├── speech-player.ts             # Utilitários de suporte à leitura por voz
│   └── utils.ts                     # Funções auxiliares de interface
├── .env.example                     # Modelo de variáveis de ambiente (sem segredos)
└── .gitignore                       # Protege arquivos .env*, node_modules e .next
```

---

## Como Executar Localmente

### Pré-requisitos
- Node.js 18+ (ou Bun)
- Chave de API do Gemini *(opcional — necessária apenas para prévia de vozes de IA e download do MP3 consolidado)*

### Variáveis de Ambiente

 **Configure as variáveis de ambiente:**
   Copie o arquivo de exemplo e crie um `.env.local` na raiz do projeto:
   ```bash
   cp .env.example .env.local
   ```
   Edite `.env.local` adicionando sua chave:
   ```env
   GEMINI_API_KEY="sua_chave_aqui"
   ```
   > **Segurança:** o `.gitignore` já ignora arquivos `.env*` (exceto `.env.example`), evitando o envio acidental da chave para o GitHub.

   - Sem a chave configurada, o leitor local de arquivos (`.pdf`, `.txt`, `.md`) com voz sintética do navegador continua funcionando normalmente.


