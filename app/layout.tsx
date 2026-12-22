import type {Metadata} from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'VozJurídica - Leis e Documentos em Áudio',
  description: 'Converta leis, decretos e documentos jurídicos em áudio falado em português do Brasil com narração natural para escutar enquanto faz outras tarefas.',
  openGraph: {
    title: 'VozJurídica - Leis e Documentos em Áudio',
    description: 'Converta leis, decretos e documentos jurídicos em áudio falado em português do Brasil com narração natural para escutar enquanto faz outras tarefas.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'VozJurídica - Leis e Documentos em Áudio',
    description: 'Converta leis, decretos e documentos jurídicos em áudio falado em português do Brasil com narração natural para escutar enquanto faz outras tarefas.',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="pt-BR" className="h-full overflow-hidden">
      <body suppressHydrationWarning className="bg-slate-950 text-slate-100 h-full overflow-hidden antialiased selection:bg-amber-500/30 selection:text-amber-200">
        {children}
      </body>
    </html>
  );
}
