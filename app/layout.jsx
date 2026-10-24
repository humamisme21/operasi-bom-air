import './globals.css';

export const metadata = {
  title: 'Operasi Bom Air',
  description: 'Simulasi kebakaran hutan kartun: jatuhkan bom air dan selamatkan hektar hutan sebanyak mungkin.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0d2218',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;700;800&family=Lilita+One&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
