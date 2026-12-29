"use client";

import { usePathname } from 'next/navigation';

export default function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // La key derivada del pathname remonta el contenido en cada cambio de ruta
  return (
    <div key={pathname} className="animate-fade-in">
      {children}
    </div>
  );
}
