/**
 * Utilitário 100% cliente para extrair texto de arquivos PDF no navegador.
 * Utiliza o pdfjs-dist importado dinamicamente para não sobrecarregar o bundle inicial.
 */

export async function extractTextFromPdf(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();

  // Import dinâmico do pdfjs-dist
  const pdfjsLib = await import('pdfjs-dist');

  // Configurar worker inline ou cdn compatível
  if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version || '4.10.38'}/build/pdf.worker.min.mjs`;
  }

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    useSystemFonts: true,
  });

  const pdfDocument = await loadingTask.promise;
  const numPages = pdfDocument.numPages;
  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    const page = await pdfDocument.getPage(pageNum);
    const textContent = await page.getTextContent();
    
    // Concatenar os itens de texto com espaçamento natural
    const pageString = textContent.items
      .map((item) => {
        if ('str' in item) {
          return item.str;
        }
        return '';
      })
      .join(' ');

    if (pageString.trim().length > 0) {
      pageTexts.push(pageString.trim());
    }
  }

  return pageTexts.join('\n\n');
}
