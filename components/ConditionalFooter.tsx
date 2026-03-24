"use client";

import { usePathname } from 'next/navigation';

export default function ConditionalFooter() {
  const pathname = usePathname();
  if (pathname === '/mapa') return null;

  return (
    <footer className="w-full py-12 mt-20 bg-surface-low border-t border-outline-variant/20">
      <div className="flex flex-col md:flex-row justify-between items-center px-8 max-w-7xl mx-auto gap-4">
        <span className="font-[family-name:var(--font-manrope)] font-bold text-on-surface-variant">
          Zonda
        </span>
        <p className="font-[family-name:var(--font-body)] text-xs text-on-surface-variant">
          © 2026 Zonda. Datos meteorológicos de OpenWeatherMap.
        </p>
        <div className="flex gap-6 font-[family-name:var(--font-body)] text-xs text-on-surface-variant">
          <a className="hover:underline transition-all" href="#">Fuentes de Datos</a>
          <a className="hover:underline transition-all" href="#">Privacidad</a>
          <a className="hover:underline transition-all" href="#">Términos</a>
          <a className="hover:underline transition-all" href="#">Soporte</a>
        </div>
      </div>
    </footer>
  );
}
