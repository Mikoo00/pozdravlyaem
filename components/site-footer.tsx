import Link from 'next/link';
export default function SiteFooter() {
  return <footer className="site-legal-footer"><span>© {new Date().getFullYear()} WWishes</span><nav><Link href="/privacy">Персональные данные</Link><Link href="/cookies">Политика Cookie</Link></nav></footer>;
}
