export const metadata = { title: 'TSSub' };

export default function RootLayout({ children }) {
  return (
    <html lang="ru">
      <body style={{
        margin: 0,
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        background: '#0b0b0f',
        color: 'white'
      }}>
        <div style={{ maxWidth: 520, margin: '0 auto', padding: 16 }}>
          {children}
        </div>
      </body>
    </html>
  );
}
