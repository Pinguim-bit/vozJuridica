/**
 * Normalizador e Estruturador Algorítmico de Textos Jurídicos Brasileiros
 * Conforme regras da Lei Complementar nº 95/1998 (Elaboração, Redação e Alteração de Leis).
 * 100% Offline e determinístico: não depende de servidores externos ou IA.
 */

export interface SpeechChunk {
  text: string;
  charStart: number;
  charEnd: number;
  wordCount: number;
  estimatedDurationSec: number;
}

export interface LegalTrack {
  id: string;
  title: string;
  rawText: string;
  spokenText: string;
  chunks: SpeechChunk[];
  totalWords: number;
  durationSec: number;
}

export const ORDINALS_1_TO_9: Record<string, string> = {
  '1': 'primeiro',
  '2': 'segundo',
  '3': 'terceiro',
  '4': 'quarto',
  '5': 'quinto',
  '6': 'sexto',
  '7': 'sétimo',
  '8': 'oitavo',
  '9': 'nono',
};

/**
 * Converte numeral romano (até 3999) para valor inteiro decimal.
 */
export function romanToNumber(roman: string): number | null {
  if (!roman || typeof roman !== 'string') return null;
  const clean = roman.trim().toUpperCase();
  if (!/^[IVXLCDM]+$/.test(clean)) return null;

  const romanValues: Record<string, number> = {
    M: 1000,
    D: 500,
    C: 100,
    L: 50,
    X: 10,
    V: 5,
    I: 1,
  };

  let total = 0;
  let prevValue = 0;
  for (let i = clean.length - 1; i >= 0; i--) {
    const val = romanValues[clean[i]];
    if (!val) return null;
    if (val < prevValue) {
      total -= val;
    } else {
      total += val;
      prevValue = val;
    }
  }
  return total > 0 ? total : null;
}

/**
 * Converte um número inteiro (1 a 999) em numeral ordinal por extenso em português.
 * Suporta formas masculinas ("primeiro", "centésimo setuagésimo terceiro")
 * e femininas ("primeira", "centésima sexagésima quinta").
 */
export function numberToOrdinalsPT(n: number, feminine = false): string {
  if (n <= 0 || n > 999 || isNaN(n)) return '';

  const unitsM = [
    '',
    'primeiro',
    'segundo',
    'terceiro',
    'quarto',
    'quinto',
    'sexto',
    'sétimo',
    'oitavo',
    'nono',
  ];
  const unitsF = [
    '',
    'primeira',
    'segunda',
    'terceira',
    'quarta',
    'quinta',
    'sexta',
    'sétima',
    'oitava',
    'nona',
  ];

  const tensM = [
    '',
    'décimo',
    'vigésimo',
    'trigésimo',
    'quadragésimo',
    'quinquagésimo',
    'sexagésimo',
    'septuagésimo',
    'octogésimo',
    'nonagésimo',
  ];
  const tensF = [
    '',
    'décima',
    'vigésima',
    'trigésima',
    'quadragésima',
    'quinquagésima',
    'sexagésima',
    'septuagésima',
    'octogésima',
    'nonagésima',
  ];

  const hundredsM = [
    '',
    'centésimo',
    'ducentésimo',
    'trecentésimo',
    'quadringentésimo',
    'quingentésimo',
    'seiscentésimo',
    'septingentésimo',
    'octingentésimo',
    'nongentésimo',
  ];
  const hundredsF = [
    '',
    'centésima',
    'ducentésima',
    'trecentésima',
    'quadringentésima',
    'quingentésima',
    'seiscentésima',
    'septingentésima',
    'octingentésima',
    'nongentésima',
  ];

  const units = feminine ? unitsF : unitsM;
  const tens = feminine ? tensF : tensM;
  const hundreds = feminine ? hundredsF : hundredsM;

  const parts: string[] = [];

  if (n >= 100) {
    const h = Math.floor(n / 100);
    if (h <= 9 && hundreds[h]) {
      parts.push(hundreds[h]);
    }
    n = n % 100;
  }

  if (n >= 10) {
    const t = Math.floor(n / 10);
    if (t <= 9 && tens[t]) {
      parts.push(tens[t]);
    }
    n = n % 10;
  }

  if (n > 0) {
    if (units[n]) {
      parts.push(units[n]);
    }
  }

  return parts.join(' ');
}

/**
 * Converte qualquer número inteiro (de 0 a 999.999) em palavras cardinais por extenso em português.
 * Garante que a síntese de voz leia cardinais perfeitos (ex: 8112 -> "oito mil cento e doze", 116 -> "cento e dezesseis").
 */
export function numberToWordsPT(n: number): string {
  if (isNaN(n)) return '';
  if (n === 0) return 'zero';
  if (n < 0) return 'menos ' + numberToWordsPT(-n);

  const units = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
  const teens = [
    'dez',
    'onze',
    'doze',
    'treze',
    'quatorze',
    'quinze',
    'dezesseis',
    'dezessete',
    'dezoito',
    'dezenove',
  ];
  const tens = [
    '',
    '',
    'vinte',
    'trinta',
    'quarenta',
    'cinquenta',
    'sessenta',
    'setenta',
    'oitenta',
    'noventa',
  ];
  const hundreds = [
    '',
    'cento',
    'duzentos',
    'trezentos',
    'quatrocentos',
    'quinhentos',
    'seiscentos',
    'setecentos',
    'oitocentos',
    'novecentos',
  ];

  if (n === 100) return 'cem';
  if (n < 10) return units[n];
  if (n >= 10 && n < 20) return teens[n - 10];
  if (n < 100) {
    const ten = Math.floor(n / 10);
    const unit = n % 10;
    return unit > 0 ? `${tens[ten]} e ${units[unit]}` : tens[ten];
  }
  if (n < 1000) {
    const hundred = Math.floor(n / 100);
    const remainder = n % 100;
    if (remainder === 0) return hundreds[hundred];
    return `${hundreds[hundred]} e ${numberToWordsPT(remainder)}`;
  }
  if (n < 1000000) {
    const thousand = Math.floor(n / 1000);
    const remainder = n % 1000;
    const thousandStr = thousand === 1 ? 'mil' : `${numberToWordsPT(thousand)} mil`;
    if (remainder === 0) return thousandStr;
    if (remainder < 100 || remainder % 100 === 0) {
      return `${thousandStr} e ${numberToWordsPT(remainder)}`;
    }
    return `${thousandStr} ${numberToWordsPT(remainder)}`;
  }
  return n.toString();
}

/**
 * Remove impurezas típicas de cópias, PDFs e sites legislativos (Planalto, STF, DOU).
 * Limpa links, números de página, notas de rodapé eletrônicas, metadados de autenticação e separadores.
 * Preserva o conteúdo normativo e estrutura de artigos intactos.
 */
export function cleanDocumentArtifacts(rawText: string): string {
  if (!rawText) return '';
  let text = rawText;

  // 1. URLs, links web e emails
  text = text.replace(/https?:\/\/[^\s<>"')]+(?:\b|\/)/gi, '');
  text = text.replace(/www\.[a-z0-9\-]+(?:\.[a-z0-9\-]+)+(?:\/[^\s<>"')]*)?/gi, '');
  text = text.replace(/[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+/gi, '');

  // 2. Fragmentos e rodapés de acesso à internet: "Disponível em:", "Acesso em 12 de maio..."
  text = text.replace(/(?:Disponível|Acessado)\s+em\s*:[^\n.]*(?:\.|$)/gi, '');
  text = text.replace(/Acesso\s+em\s*:?\s*\d{1,2}\s+(?:de\s+)?[a-zçãé]+\.?\s+(?:de\s+)?\d{2,4}\.?/gi, '');

  // 3. Cabeçalhos e rodapés de Diário Oficial e portais
  text = text.replace(/Di[áa]rio\s+Oficial\s+da\s+Uni[ãa]o\s*[-–—]?\s*(?:Se[çc][ãa]o\s*\d+)?(?:\s*,\s*p[áa]g(?:ina)?\.?\s*\d+)?/gi, '');
  text = text.replace(/DOU\s+de\s+\d{1,2}\/\d{1,2}\/\d{2,4}(?:,\s*Se[çc][ãa]o\s*\d+)?/gi, '');
  text = text.replace(/Portal\s+da\s+Legisla[çc][ãa]o\s*[-–—]?\s*(?:Planalto)?/gi, '');
  text = text.replace(/Presid[êe]ncia\s+da\s+Rep[úu]blica\s+Casa\s+Civil/gi, '');

  // 4. Numeração de páginas isoladas em cabeçalhos ou rodapés:
  // "Página 12 de 85", "Pág. 4", "Fls. 12", "Página 1"
  text = text.replace(/(?:^|\n)\s*(?:P[áa]gina|P[áa]g\.|Fls?\.)\s*\d+(?:\s*(?:de|\/)\s*\d+)?\s*(?:\n|$)/gi, '\n');
  text = text.replace(/(?:^|\n)\s*-\s*\d+\s*-\s*(?:\n|$)/g, '\n');
  text = text.replace(/(?:^|\n)\s*\[\s*\d+\s*\]\s*(?:\n|$)/g, '\n');

  // 5. Metadados de assinatura digital, código de validação e hashes:
  text = text.replace(/Documento\s+assinado\s+digitalmente[^\n]*/gi, '');
  text = text.replace(/C[óo]digo\s+de\s+(?:autentica[çc][ãa]o|valida[çc][ãa]o)\s*:[^\n]*/gi, '');
  text = text.replace(/Chave\s+de\s+acesso\s*:[^\n]*/gi, '');
  text = text.replace(/Hash\s*:[^\n]*/gi, '');
  text = text.replace(/Para\s+verificar\s+a\s+autenticidade[^\n]*/gi, '');

  // 6. Linhas de separadores visuais gráficos artificiais
  text = text.replace(/^[_\-=*~#]{3,}\s*$/gm, '');

  // 7. Hifenização quebrada em fim de linha (muito comum em PDFs)
  // Ex: "inconsti-\ntucional" -> "inconstitucional"
  text = text.replace(/([a-zA-ZáéíóúâêîôûãõçÁÉÍÓÚÂÊÎÔÛÃÕÇ])-\s*\n\s*([a-zA-ZáéíóúâêîôûãõçÁÉÍÓÚÂÊÎÔÛÃÕÇ])/g, '$1$2');

  return text;
}

/**
 * Organiza parágrafos, incisos e alíneas de forma espaçada, legível e isolada,
 * criando um ritmo limpo tanto para visualização em tela quanto para o leitor de voz.
 */
export function formatDocumentParagraphs(text: string): string {
  if (!text) return '';

  let cleaned = cleanDocumentArtifacts(text);

  // Normalizar quebras de linha para \n
  cleaned = cleaned.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // Separar artigos em blocos isolados com quebra dupla
  cleaned = cleaned.replace(/(?:^|\n)\s*(Art(?:\.|igo)\s*\d+[A-Za-z]?(?:º|o|\.)?)/gi, '\n\n$1');

  // Separar parágrafos (§ ou Parágrafo único) com quebra dupla
  cleaned = cleaned.replace(/(?:^|\n)\s*(§\s*\d+|Parágrafo\s+[úu]nico)/gi, '\n\n$1');

  // Isolar incisos que estejam colados na mesma linha ou com quebra simples
  cleaned = cleaned.replace(/(?:^|\n)\s*([IVXLCDM]{1,7}\s*[-–—])/g, '\n\n$1');

  // Isolar alíneas: a), b), c)
  cleaned = cleaned.replace(/(?:^|\n)\s*([a-z]\))\s*/g, '\n\n$1 ');

  // Isolar itens numéricos: 1., 2.
  cleaned = cleaned.replace(/(?:^|\n)\s*(\d+\.)\s+/g, '\n\n$1 ');

  // Isolar Títulos, Capítulos e Seções
  cleaned = cleaned.replace(/(?:^|\n)\s*(CAP[ÍI]TULO|T[ÍI]TULO|SE[ÇC][ÃA]O|LIVRO)\s+([IVXLCDM\d]+)/gi, '\n\n$1 $2\n');

  // Reduzir excesso de quebras (> 2 consecutivas) para exatamente 2 quebras
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n');

  // Normalizar espaços horizontais múltiplos
  cleaned = cleaned.replace(/[ \t]+/g, ' ');

  return cleaned.trim();
}

/**
 * Normaliza termos jurídicos para pronúncia fluente em português brasileiro.
 * Regras estritas da Lei Complementar nº 95/1998 e correção fonética para sintetizadores.
 */
export function normalizeLegalTextForSpeech(
  text: string,
  options: { skipRevoked?: boolean } = { skipRevoked: true }
): string {
  if (!text) return '';

  // 0. Pré-limpeza de links e sujeiras do PDF/documento
  let result = cleanDocumentArtifacts(text);

  // 1. Tratamento de dispositivos revogados / vetados
  if (options.skipRevoked) {
    result = result.replace(
      /\((?:Revogado|VETADO|Vide Lei[^)]*|Redação dada por[^)]*|Incluído pela Lei[^)]*)\)/gi,
      ''
    );
    result = result.replace(/\[(?:Revogado|VETADO)\]/gi, '');
  } else {
    result = result.replace(/\((Revogado|VETADO)\)/gi, '($1 no texto original)');
  }

  // 2. Normalização estrita de abreviações de "número"
  // ATENÇÃO CRÍTICA: Exige obrigatoriamente símbolo ordinal/grau [º°ª] ou ponto seguido de dígitos.
  // JAMAIS substitui a letra "N" isolada, no meio de palavras (ex: "inconstitucional", "CNPJ", "plano")
  // ou no início de palavras comuns (ex: "Não", "Norma", "Nacional", "Nenhum", "Novo", "Nota", "No", "Na").
  // Casos válidos: "nº", "n°", "Nº", "N°", "n.º", "n.°", "N.º", "N.°", "n º", "n °", "n. 8.112", "N. 123"
  result = result.replace(/\b[Nn]\s*\.?\s*[º°ª]\s*/g, 'número ');
  result = result.replace(/\b[Nn]\.\s*(?=\d)/g, 'número ');
  result = result.replace(/\b[Nn]úmero\s*[º°\.]+\s*/gi, 'número ');

  // 3. Fecho e data presidencial/formal: "173° da Independência e 106° da República"
  // Lê-se como ordinais: "centésimo setuagésimo terceiro da Independência e centésimo sexto da República"
  result = result.replace(
    /(\d+)\s*[º°o]\s+(?:ano\s+)?da\s+Independência/gi,
    (_, numStr) => {
      const n = parseInt(numStr, 10);
      return `${numberToOrdinalsPT(n, false)} da Independência`;
    }
  );

  result = result.replace(
    /(\d+)\s*[º°o]\s+(?:ano\s+)?da\s+República/gi,
    (_, numStr) => {
      const n = parseInt(numStr, 10);
      return `${numberToOrdinalsPT(n, false)} da República`;
    }
  );

  // 4. Parágrafos:
  // "§ 1º" a "§ 9º" -> "Parágrafo primeiro."
  result = result.replace(/§\s*([1-9])(?:º|o|\.)/g, (_, num) => {
    return `Parágrafo ${ORDINALS_1_TO_9[num] || num}. `;
  });

  // "§ 10" em diante -> "Parágrafo dez.", "Parágrafo vinte.", etc. por extenso
  result = result.replace(/§\s*(\d+)(?:º|o|\.)?/g, (_, num) => {
    const numInt = parseInt(num, 10);
    return `Parágrafo ${numberToWordsPT(numInt)}. `;
  });

  // "Parágrafo único" / "Parágrafo Único"
  result = result.replace(/Par[áa]grafo\s+[úu]nico[.:]?\s*/gi, 'Parágrafo único: ');

  // 5. Artigos múltiplos: "arts. 10, 11 e 12", "arts. 1º, 2º e 3º", "arts. 14 a 18"
  // Converte "arts." para "Artigos" e vocaliza cada numeral com a regra correta (1 a 9 ordinal, 10+ cardinal)
  result = result.replace(
    /\barts\.?\s+((?:\d+(?:-[A-Za-z])?(?:[ºo°])?(?:[,\s]+|e|a|\s+ao?\s+))+)/gi,
    (_, group) => {
      const convertedGroup = group.replace(
        /(\d+)(?:-([A-Za-z]))?(?:[ºo°])?/g,
        (sub: string, numStr: string, letter?: string) => {
          const n = parseInt(numStr, 10);
          const hasOrdinal = /[ºo°]/.test(sub) || (n >= 1 && n <= 9);
          const word = hasOrdinal && n >= 1 && n <= 9
            ? ORDINALS_1_TO_9[numStr] || numberToWordsPT(n)
            : numberToWordsPT(n);
          return letter ? `${word} hífen ${letter.toUpperCase()}` : word;
        }
      );
      return `Artigos ${convertedGroup}`;
    }
  );

  // Menção genérica residual a "arts."
  result = result.replace(/\barts\.\s*/gi, 'artigos ');

  // 6. Artigos no Singular: "Art. 1º" a "Art. 9º" -> "Artigo primeiro", etc.
  result = result.replace(
    /\b(?:Art\.|Artigo)\s*([1-9])(?:º|o|\.)?(?:-([A-Za-z]))?/gi,
    (_, num, letter) => {
      const suffix = letter ? ` hífen ${letter.toUpperCase()}` : '';
      return `Artigo ${ORDINALS_1_TO_9[num] || num}${suffix}`;
    }
  );

  // "Art. 10" em diante -> "Artigo dez", "Artigo cento e dezesseis", etc.
  result = result.replace(
    /\b(?:Art\.|Artigo)\s*(\d+)(?:º|o|\.)?(?:-([A-Za-z]))?/gi,
    (_, num, letter) => {
      const numInt = parseInt(num, 10);
      const suffix = letter ? ` hífen ${letter.toUpperCase()}` : '';
      return `Artigo ${numberToWordsPT(numInt)}${suffix}`;
    }
  );

  // 7. Numerais Romanos
  // 7.1 Referência explícita a incisos no plural:
  // Ex: "incisos IV e VI" -> "incisos quatro e seis"
  // Ex: "incisos I, II e III" -> "incisos um, dois e três"
  // Ex: "incisos IV a X" -> "incisos quatro a dez"
  result = result.replace(
    /\bincisos\s+((?:[IVXLCDM]+(?:[,\s]+|e|a|\s+ao?\s+))+)/gi,
    (_, group) => {
      const convertedGroup = group.replace(
        /\b([IVXLCDM]+)\b/g,
        (orig: string, roman: string) => {
          const num = romanToNumber(roman);
          return num !== null ? numberToWordsPT(num) : orig;
        }
      );
      return `incisos ${convertedGroup}`;
    }
  );

  // 7.2 Referência explícita a inciso no singular:
  // Ex: "inciso IV" -> "inciso quatro"
  result = result.replace(
    /\binciso\s+([IVXLCDM]+)\b/gi,
    (_, roman) => {
      const num = romanToNumber(roman);
      return num !== null ? `inciso ${numberToWordsPT(num)}` : `inciso ${roman}`;
    }
  );

  // 7.3 Incisos no início de linha com hífen ou travessão:
  // Ex: "IV - exercer suas atribuições" -> "\nInciso quatro: exercer suas atribuições"
  result = result.replace(
    /(?:^|\n)\s*([IVXLCDM]{1,7})\s*[-–—]\s*/g,
    (_, roman) => {
      const num = romanToNumber(roman);
      return num !== null ? `\nInciso ${numberToWordsPT(num)}: ` : `\nInciso ${roman}: `;
    }
  );

  // 7.4 Títulos, Capítulos, Seções com numerais romanos
  // Ex: "Capítulo IV" -> "Capítulo quatro", "Título II" -> "Título dois"
  result = result.replace(
    /\b(Cap[íi]tulo|T[íi]tulo|Se[çc][ãa]o|Subse[çc][ãa]o|Livro|Parte|Anexo)\s+([IVXLCDM]+)\b/gi,
    (_, division, roman) => {
      const num = romanToNumber(roman);
      return num !== null ? `${division} ${numberToWordsPT(num)}` : `${division} ${roman}`;
    }
  );

  // 7.5 Séculos com numerais romanos: "Século XXI" -> "Século vinte e um"
  result = result.replace(
    /\bs[ée]culo\s+([IVXLCDM]+)\b/gi,
    (_, roman) => {
      const num = romanToNumber(roman);
      return num !== null ? `século ${numberToWordsPT(num)}` : `século ${roman}`;
    }
  );

  // 7.6 Intervalos e sequências de numerais romanos
  // Ex: "IV e VI" -> "quatro e seis"
  result = result.replace(
    /\b([IVXLCDM]{1,6})\s+e\s+([IVXLCDM]{1,6})\b/g,
    (orig: string, r1: string, r2: string) => {
      const n1 = romanToNumber(r1);
      const n2 = romanToNumber(r2);
      if (n1 !== null && n2 !== null) {
        return `${numberToWordsPT(n1)} e ${numberToWordsPT(n2)}`;
      }
      return orig;
    }
  );

  // Numerais romanos entre parênteses: "(IV)", "(VI)", "(I)", "(IX)"
  result = result.replace(
    /\(([IVXLCDM]{1,7})\)/g,
    (orig: string, roman: string) => {
      const num = romanToNumber(roman);
      return num !== null ? `(${numberToWordsPT(num)})` : orig;
    }
  );

  // Numerais romanos destacados em maiúsculas que NUNCA são palavras em português:
  // (exclui palavras comuns como "vi" que é verbo; trata apenas numerais inequívocos)
  result = result.replace(
    /\b(II|III|IV|VII|VIII|IX|XI|XII|XIII|XIV|XV|XVI|XVII|XVIII|XIX|XX|XXI|XXII|XXIII|XXIV|XXV|XXX|XL|LX|LXX|LXXX|XC)\b/g,
    (roman) => {
      const num = romanToNumber(roman);
      return num !== null ? numberToWordsPT(num) : roman;
    }
  );

  // Numeral "VI" isolado em maiúsculo quando em contexto jurídico (não precedido de pronomes como "eu", "já", "não")
  result = result.replace(
    /(?<!\b(?:eu|já|não|se|quando)\s+)\bVI\b/g,
    'seis'
  );

  // 8. Alíneas: "a)", "b)", "c)"
  result = result.replace(/(?:^|\n)\s*([a-z])\)\s*/g, '\nAlínea $1: ');

  // 9. Itens numéricos dentro de incisos ou alíneas: "1.", "2."
  result = result.replace(/(?:^|\n)\s*(\d+)\.\s+/g, '\nItem $1: ');

  // 10. Leis e Decretos:
  // Converte o número de lei com pontos para extenso perfeito, eliminando o erro de falar "grau"
  // Ex: "Lei número 8.112" -> "Lei número oito mil cento e doze"
  // Ex: "Lei número 8.112/1990" -> "Lei número oito mil cento e doze de mil novecentos e noventa"
  result = result.replace(
    /(Lei(?:\s+Complementar)?|Decreto(?:-Lei)?|Portaria|Resolução|Medida\s+Provisória|Instrução\s+Normativa|Emenda\s+Constitucional)\s+(?:número\s+)?(\d{1,3}(?:\.\d{3})+|\d{2,6})(?:\/(\d{2,4}))?/gi,
    (_, act, rawNum, year) => {
      const cleanNum = parseInt(rawNum.replace(/\./g, ''), 10);
      const wordsNum = numberToWordsPT(cleanNum);
      const yearStr =
        year
          ? ` de ${year.length === 4 ? numberToWordsPT(parseInt(year, 10)) : year}`
          : '';
      return `${act} número ${wordsNum}${yearStr}`;
    }
  );

  // Menção a "número 8.112" isolada
  result = result.replace(
    /\bnúmero\s+(\d{1,3}(?:\.\d{3})+)/gi,
    (_, rawNum) => {
      const cleanNum = parseInt(rawNum.replace(/\./g, ''), 10);
      return `número ${numberToWordsPT(cleanNum)}`;
    }
  );

  // Milhares com ponto em geral (ex: 8.112, 10.406) para evitar leitura de números individuais
  result = result.replace(
    /\b(\d{1,3})\.(\d{3})\b/g,
    (_, thousands, hundreds) => {
      const cleanNum = parseInt(`${thousands}${hundreds}`, 10);
      return numberToWordsPT(cleanNum);
    }
  );

  // 11. Numerais ordinais gerais com símbolo de grau ou ordinal fora do contexto de lei:
  // Femininos: "1ª", "2ª", "10ª", "100ª", "1ª Vara", "2ª Turma"
  result = result.replace(/\b(\d+)\s*[ªa]\b/g, (_, numStr) => {
    const n = parseInt(numStr, 10);
    return numberToOrdinalsPT(n, true);
  });

  // Masculinos: "173°", "106°", "1º", "2º", "10º", "25°", "202°"
  result = result.replace(/\b(\d+)\s*[º°o]\b/g, (_, numStr) => {
    const n = parseInt(numStr, 10);
    return numberToOrdinalsPT(n, false);
  });

  // 12. Eliminação total de qualquer caractere de grau '°' ou 'º' residual
  // Isso blinda a fala contra o sintetizador ler a palavra "grau"
  result = result.replace(/[º°]/g, '');

  // 13. Siglas e convenções jurídicas recorrentes
  result = result.replace(/\bCF\/88\b/g, 'Constituição Federal de 1988');
  result = result.replace(/\bCRFB\/88\b/g, 'Constituição da República de 1988');
  result = result.replace(/\bCLT\b/g, 'C L T');
  result = result.replace(/\bCPC\b/g, 'Código de Processo Civil');
  result = result.replace(/\bCPP\b/g, 'Código de Processo Penal');
  result = result.replace(/\bCC\b/g, 'Código Civil');
  result = result.replace(/\bCTN\b/g, 'Código Tributário Nacional');
  result = result.replace(/\bCDC\b/g, 'Código de Defesa do Consumidor');
  result = result.replace(/\bSTF\b/g, 'Supremo Tribunal Federal');
  result = result.replace(/\bSTJ\b/g, 'Superior Tribunal de Justiça');
  result = result.replace(/\bTRF\b/g, 'Tribunal Regional Federal');
  result = result.replace(/\bTRT\b/g, 'Tribunal Regional do Trabalho');
  result = result.replace(/\bTJ\b/g, 'Tribunal de Justiça');
  result = result.replace(/\bDOU\b/g, 'Diário Oficial da União');
  result = result.replace(/\bMP\b/g, 'Medida Provisória');
  result = result.replace(/\bLC\b/g, 'Lei Complementar');
  result = result.replace(/\bADPF\b/g, 'Arguição de Descumprimento de Preceito Fundamental');
  result = result.replace(/\bADI\b/g, 'Ação Direta de Inconstitucionalidade');
  result = result.replace(/\bADC\b/g, 'Ação Declaratória de Constitucionalidade');

  // 14. Limpeza de espaçamentos múltiplos
  result = result.replace(/[ \t]+/g, ' ');
  result = result.replace(/\n{3,}/g, '\n\n');

  return result.trim();
}

/**
 * Tipo para o motor de navegador detectado
 */
export type BrowserEngine = 'firefox' | 'chrome' | 'other';

/**
 * Detecta o motor do navegador para calibrar o tamanho seguro do buffer do sintetizador.
 * - Firefox (incluindo Firefox Android): Suporta buffers grandes com orações completas sem travar o áudio.
 * - Chrome / Chromium / Edge / Samsung Internet / Android WebView: Sofre do bug de cancelamento aos 6-10s no SpeechSynthesis, necessitando buffer menor.
 */
export function detectBrowserEngine(): BrowserEngine {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'chrome'; // Fallback conservador seguro
  }

  const ua = (navigator.userAgent || '').toLowerCase();

  // Firefox no desktop ou Android ("firefox", "fxios")
  if (ua.includes('firefox') || ua.includes('fxios')) {
    return 'firefox';
  }

  // Chrome, Chromium, Edge, Opera, Samsung Internet, WebViews
  if (
    ua.includes('chrome') ||
    ua.includes('crios') ||
    ua.includes('edge') ||
    ua.includes('edg/') ||
    ua.includes('safari')
  ) {
    return 'chrome';
  }

  return 'other';
}

/**
 * Garante que a primeira letra de uma sentença seja maiúscula para a prosódia correta do sintetizador.
 */
function capitalizeSentence(str: string): string {
  const trimmed = str.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Opções de chunking adaptativo
 */
export interface ChunkingOptions {
  browserEngine?: BrowserEngine;
  maxSentenceLen?: number;
  maxClauseLen?: number;
}

/**
 * Divide o texto falado em frases e segmentos com limites prosódicos perfeitos e buffer calibrado por navegador:
 *
 * - Firefox / Firefox Android: Buffer expandido (~350-400 caracteres por frase, cláusula de até ~300).
 *   O leitor do Firefox não buga e lê períodos e orações inteiras com fluidez e prosódia contínua natural.
 * - Chrome / Chromium: Buffer compacto protetivo (~110-120 caracteres por sentença, cláusula ~90).
 *   Previne o temido travamento de 6 segundos do SpeechSynthesis no motor Chromium.
 */
export function splitTextIntoSpeechChunks(
  spokenText: string,
  options?: ChunkingOptions
): SpeechChunk[] {
  if (!spokenText || !spokenText.trim()) return [];

  const engine = options?.browserEngine || detectBrowserEngine();
  const isFirefox = engine === 'firefox';

  // Calibração do buffer por motor
  // Firefox: orações completas sem corte artificial
  // Chrome: buffers compactos para evitar bug de congelamento de áudio do Chromium
  const maxSentenceLen = options?.maxSentenceLen || (isFirefox ? 380 : 115);
  const maxClauseLen = options?.maxClauseLen || (isFirefox ? 280 : 85);

  const chunks: SpeechChunk[] = [];

  // 1. Dividir primeiro em orações e sentenças principais (quebras de linha, ponto final, ponto seguido, ponto e vírgula, dois pontos)
  const sentenceDelimRegex = /([.!?]+(?:\s+|\n+|$)|[;:]\s+|\n+)/g;
  const rawSentences: string[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = sentenceDelimRegex.exec(spokenText)) !== null) {
    const end = match.index + match[0].length;
    const sentencePart = spokenText.substring(lastIndex, end).trim();
    if (sentencePart) {
      rawSentences.push(sentencePart);
    }
    lastIndex = end;
  }

  const remainder = spokenText.substring(lastIndex).trim();
  if (remainder) {
    rawSentences.push(remainder);
  }

  const pushChunk = (cleanText: string, start: number) => {
    const trimmed = cleanText.trim();
    if (!trimmed) return;
    const words = trimmed.split(/\s+/).filter(Boolean).length;
    chunks.push({
      text: trimmed,
      charStart: start,
      charEnd: start + trimmed.length,
      wordCount: words,
      estimatedDurationSec: Math.max(1.0, (words / 140) * 60),
    });
  };

  let globalCharPos = 0;

  for (const sentence of rawSentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;

    // Se a sentença couber no limite do buffer (Firefox: amplo ~380 / Chrome: seguro ~115), mantém inteira!
    if (trimmed.length <= maxSentenceLen) {
      let formatted = capitalizeSentence(trimmed);
      if (!/[.!?:;]$/.test(formatted)) {
        formatted += '.';
      }
      pushChunk(formatted, globalCharPos);
      globalCharPos += trimmed.length + 1;
      continue;
    }

    // Se exceder o limite, particiona por vírgulas ou conectivos fortes
    const terminalPunct = trimmed.match(/[.!?:;]+$/)?.[0] || '.';
    const sentenceBody = trimmed.replace(/[.!?:;]+$/, '').trim();

    const clauses = sentenceBody.split(/([,–—]|\s+(?:e|ou|mas|conforme|porque|mediante|quando)\s+)/i);
    let currentClauseBuf = '';

    for (let c = 0; c < clauses.length; c++) {
      const part = clauses[c];
      if (!part) continue;

      if ((currentClauseBuf + part).length > maxClauseLen && currentClauseBuf.trim().length > 0) {
        // Encerra segmento intermediário com vírgula para manter respiração natural
        let intermediate = capitalizeSentence(currentClauseBuf.trim());
        if (!/[,;:]$/.test(intermediate)) {
          intermediate += ',';
        }
        pushChunk(intermediate, globalCharPos);
        globalCharPos += intermediate.length + 1;
        currentClauseBuf = part;
      } else {
        currentClauseBuf += part;
      }
    }

    if (currentClauseBuf.trim().length > 0) {
      // O último segmento fecha a sentença: recebe a pontuação conclusiva final
      let finalChunk = capitalizeSentence(currentClauseBuf.trim());
      if (!/[.!?:;]$/.test(finalChunk)) {
        finalChunk += terminalPunct;
      }
      pushChunk(finalChunk, globalCharPos);
      globalCharPos += finalChunk.length + 1;
    }
  }

  // Fallback se não gerou chunks
  if (chunks.length === 0 && spokenText.trim().length > 0) {
    let fallbackText = capitalizeSentence(spokenText.trim());
    if (!/[.!?:;]$/.test(fallbackText)) {
      fallbackText += '.';
    }
    const words = fallbackText.split(/\s+/).filter(Boolean).length;
    chunks.push({
      text: fallbackText,
      charStart: 0,
      charEnd: fallbackText.length,
      wordCount: words,
      estimatedDurationSec: Math.max(1.5, (words / 140) * 60),
    });
  }

  return chunks;
}

/**
 * Divide um documento legal completo em faixas/capítulos/artigos.
 * Reconhece automaticamente Artigos, Capítulos, Títulos, Parágrafos únicos ou seções.
 * Realiza a formatação e isolamento de parágrafos no texto original para leitura confortável.
 */
export function splitLegalTextIntoTracks(
  rawText: string,
  options: {
    skipRevoked?: boolean;
    browserEngine?: BrowserEngine;
  } = { skipRevoked: true }
): LegalTrack[] {
  if (!rawText || !rawText.trim()) return [];

  // Pré-formatar e isolar parágrafos, incisos e alíneas
  const formattedDoc = formatDocumentParagraphs(rawText);
  const lines = formattedDoc.split(/\r?\n/);
  const tracks: LegalTrack[] = [];

  let currentTitle = 'Preâmbulo / Ementa';
  let currentRawLines: string[] = [];

  const flushTrack = () => {
    if (currentRawLines.length > 0) {
      const text = currentRawLines.join('\n').trim();
      if (text.length > 0) {
        const spoken = normalizeLegalTextForSpeech(text, {
          skipRevoked: options.skipRevoked !== false,
        });
        const chunks = splitTextIntoSpeechChunks(spoken, {
          browserEngine: options.browserEngine,
        });
        const totalWords = chunks.reduce((acc, c) => acc + c.wordCount, 0);
        // ~130 palavras por minuto em pt-BR
        const durationSec = Math.max(
          4,
          chunks.reduce((acc, c) => acc + c.estimatedDurationSec, 0)
        );

        tracks.push({
          id: `art-${tracks.length + 1}-${Math.random().toString(36).substring(2, 7)}`,
          title: currentTitle,
          rawText: text,
          spokenText: spoken,
          chunks,
          totalWords,
          durationSec: Math.round(durationSec),
        });
      }
      currentRawLines = [];
    }
  };

  const articleRegex = /^(?:Art\.|Artigo)\s*(\d+[A-Za-z]?(?:º|o|\.)?)/i;
  const chapterRegex = /^(?:CAPÍTULO|TÍTULO|SEÇÃO|LIVRO)\s+([IVXLCDM\d]+)/i;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      currentRawLines.push('');
      continue;
    }

    const artMatch = trimmed.match(articleRegex);
    const chapMatch = trimmed.match(chapterRegex);

    if (artMatch || chapMatch) {
      flushTrack();
      if (artMatch) {
        currentTitle = trimmed.length > 55 ? trimmed.substring(0, 55) + '...' : trimmed;
      } else if (chapMatch) {
        currentTitle = trimmed.length > 60 ? trimmed.substring(0, 60) + '...' : trimmed;
      }
      currentRawLines.push(line);
    } else {
      currentRawLines.push(line);
    }
  }

  flushTrack();

  // Se não encontrou artigos formais (texto corrido único), divide por blocos de ~350 palavras
  if (tracks.length === 1 && tracks[0].rawText.length > 1200) {
    const longText = tracks[0].rawText;
    const paragraphs = longText.split(/\n\s*\n/);
    const subTracks: LegalTrack[] = [];
    let chunkLines: string[] = [];
    let chunkIndex = 1;

    for (const p of paragraphs) {
      chunkLines.push(p);
      const combined = chunkLines.join('\n\n');
      if (combined.length > 800) {
        const spoken = normalizeLegalTextForSpeech(combined, {
          skipRevoked: options.skipRevoked !== false,
        });
        const chunks = splitTextIntoSpeechChunks(spoken, {
          browserEngine: options.browserEngine,
        });
        const totalWords = chunks.reduce((acc, c) => acc + c.wordCount, 0);
        const durationSec = Math.max(
          4,
          chunks.reduce((acc, c) => acc + c.estimatedDurationSec, 0)
        );

        subTracks.push({
          id: `parte-${chunkIndex}-${Math.random().toString(36).substring(2, 7)}`,
          title: `Parte ${chunkIndex}`,
          rawText: combined,
          spokenText: spoken,
          chunks,
          totalWords,
          durationSec: Math.round(durationSec),
        });
        chunkLines = [];
        chunkIndex++;
      }
    }

    if (chunkLines.length > 0) {
      const combined = chunkLines.join('\n\n');
      const spoken = normalizeLegalTextForSpeech(combined, {
        skipRevoked: options.skipRevoked !== false,
      });
      const chunks = splitTextIntoSpeechChunks(spoken, {
        browserEngine: options.browserEngine,
      });
      const totalWords = chunks.reduce((acc, c) => acc + c.wordCount, 0);
      const durationSec = Math.max(
        4,
        chunks.reduce((acc, c) => acc + c.estimatedDurationSec, 0)
      );

      subTracks.push({
        id: `parte-${chunkIndex}-${Math.random().toString(36).substring(2, 7)}`,
        title: `Parte ${chunkIndex}`,
        rawText: combined,
        spokenText: spoken,
        chunks,
        totalWords,
        durationSec: Math.round(durationSec),
      });
    }

    return subTracks;
  }

  if (tracks.length > 0) return tracks;

  // Documento mínimo
  const spoken = normalizeLegalTextForSpeech(formattedDoc, {
    skipRevoked: options.skipRevoked !== false,
  });
  const chunks = splitTextIntoSpeechChunks(spoken, {
    browserEngine: options.browserEngine,
  });
  const totalWords = chunks.reduce((acc, c) => acc + c.wordCount, 0);
  const durationSec = Math.max(
    4,
    chunks.reduce((acc, c) => acc + c.estimatedDurationSec, 0)
  );

  return [
    {
      id: `art-1`,
      title: 'Documento Legal',
      rawText: formattedDoc,
      spokenText: spoken,
      chunks,
      totalWords,
      durationSec: Math.round(durationSec),
    },
  ];
}
