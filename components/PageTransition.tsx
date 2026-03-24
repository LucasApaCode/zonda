"use client";

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export default function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [key, setKey] = useState(0);
  const prevPathname = useRef(pathname);

  useEffect(() => {
    if (pathname !== prevPathname.current) {
      prevPathname.current = pathname;
      setKey((k) => k + 1);
    }
  }, [pathname]);

  return (
    <div key={key} className="animate-fade-in">
      {children}
    </div>
  );
}
