'use client';
import { usePathname, useRouter } from 'next/navigation';

export default function PageBackButton() {
  const pathname = usePathname();
  const router = useRouter();
  if (pathname === '/' || pathname === '/explore' || pathname === '/messages' || pathname === '/profile' || pathname === '/profile/edit') return null;
  const fallback = pathname.startsWith('/admin') ? '/profile' : pathname.startsWith('/settings') || pathname.startsWith('/notifications') ? '/explore' : '/explore';
  return <div className="page-backbar">
    <button type="button" className="page-back-button" onClick={() => {
      if (window.history.length > 1) router.back();
      else router.push(fallback);
    }} aria-label="Назад">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
      <span>Назад</span>
    </button>
  </div>;
}
