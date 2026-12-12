import Link from 'next/link';

export default function OfflinePage() {
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#171a17', color: '#f5f1e8', textAlign: 'center' }}>
      <section style={{ maxWidth: 420 }}>
        <div style={{ fontSize: 54, color: '#c4a36a' }}>✳</div>
        <p style={{ letterSpacing: 3, color: '#c4a36a', fontSize: 11, fontWeight: 700 }}>WWISHES</p>
        <h1 style={{ fontFamily: 'Georgia, serif', fontSize: 34, margin: '12px 0' }}>Похоже, вы не в сети</h1>
        <p style={{ color: '#b7b9b2', lineHeight: 1.7 }}>Проверьте подключение к интернету. Когда связь восстановится, лента и публикации снова будут доступны.</p>
        <Link href="/explore" style={{ display: 'inline-block', marginTop: 16, padding: '12px 18px', borderRadius: 12, background: '#a8c1ad', color: '#172019', fontWeight: 700 }}>Попробовать снова</Link>
      </section>
    </main>
  );
}
