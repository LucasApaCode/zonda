"use client";

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import SearchInput from '@/components/SearchInput';
import FavoritesMenu from '@/components/FavoritesMenu';
import ThemeToggle from '@/components/ThemeToggle';
import { Menu, Share2, X } from 'lucide-react';
import { useLocation } from '@/contexts/LocationContext';
import { useTemperatureUnit } from '@/contexts/TemperatureUnitContext';

type ShareStatus = 'idle' | 'copied' | 'error';

function ShareButton({ className = "" }: { className?: string }) {
  const [status, setStatus] = useState<ShareStatus>('idle');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { location, locationName } = useLocation();

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, []);

  const showStatus = (next: Exclude<ShareStatus, 'idle'>) => {
    setStatus(next);
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setStatus('idle');
      timerRef.current = null;
    }, 2500);
  };

  const copyWithFallback = (text: string): boolean => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    let succeeded = false;
    try {
      succeeded = document.execCommand('copy');
    } catch {
      succeeded = false;
    }
    document.body.removeChild(textarea);
    return succeeded;
  };

  const handleShare = async () => {
    // El enlace siempre lleva la ubicación actual, aunque la URL visible no
    // la haya sincronizado todavía (p. ej. tras navegar entre rutas).
    const params = new URLSearchParams(window.location.search);
    params.set("lat", String(location.lat));
    params.set("lon", String(location.lon));
    params.set("name", locationName);
    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}${window.location.hash}`;
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      try {
        await navigator.clipboard.writeText(url);
        showStatus('copied');
        return;
      } catch {
        // Fallback al método clásico si el portapapeles es rechazado.
      }
    }
    showStatus(copyWithFallback(url) ? 'copied' : 'error');
  };

  return (
    <div className={`relative flex items-center ${className}`}>
      <button
        type="button"
        onClick={handleShare}
        aria-label="Copiar enlace de la ubicación actual"
        title="Copiar enlace"
        className="p-2 rounded-lg bg-surface-low hover:bg-surface-high transition-all text-on-surface-variant"
      >
        <Share2 size={16} aria-hidden="true" />
      </button>
      {status !== 'idle' && (
        <span
          role="status"
          aria-live="polite"
          className={`absolute right-0 top-full mt-2 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold shadow-ambient ${
            status === 'copied'
              ? 'bg-secondary-container text-on-secondary-container'
              : 'bg-error-container text-on-error-container'
          }`}
        >
          {status === 'copied' ? 'Enlace copiado' : 'No se pudo copiar'}
        </span>
      )}
    </div>
  );
}

/**
 * Navbar compartido para toda la aplicación
 */
export default function Navbar() {
  const pathname = usePathname();
  const { selectCity } = useLocation();
  const { unit, toggleUnit } = useTemperatureUnit();
  const [menuOpen, setMenuOpen] = useState(false);

  const navLinks = [
    { id: 'dashboard', href: '/', label: 'Dashboard' },
    { id: 'pronostico', href: '/pronostico', label: 'Pronóstico' },
    { id: 'mapa', href: '/mapa', label: 'Mapa Interactivo' },
    { id: 'alertas', href: '/alertas', label: 'Alertas' },
  ];

  return (
    <nav className="fixed top-0 w-full z-50 bg-surface-lowest/80 backdrop-blur-3xl shadow-sm">
      <div className="relative flex justify-between items-center h-20 px-8 w-full max-w-[1440px] mx-auto">
        <div className="flex items-center gap-8">
          <Link href="/" className="text-2xl font-bold tracking-tighter text-on-surface font-[family-name:var(--font-manrope)]">
            Zonda
          </Link>
          <div className="hidden md:flex items-center gap-6 font-[family-name:var(--font-manrope)] text-sm font-medium tracking-tight">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.id}
                  href={link.href}
                  className={
                    isActive
                      ? "text-primary font-bold border-b-2 border-primary pb-1"
                      : "text-on-surface-variant hover:text-on-surface transition-colors"
                  }
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3 pr-10 md:pr-0">
          <SearchInput onSelectCity={selectCity} />

          <div className="hidden md:flex items-center gap-2">
            <FavoritesMenu />
            <ShareButton />
            <ThemeToggle />
          </div>

          {/* Toggle °C / °F — solo desktop */}
          <button
            onClick={toggleUnit}
            className="hidden md:flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-low hover:bg-surface-high transition-all text-sm font-bold text-on-surface-variant"
          >
            <span className={unit === 'C' ? 'text-primary' : 'text-on-surface-variant'}>°C</span>
            <span className="text-outline-variant">/</span>
            <span className={unit === 'F' ? 'text-primary' : 'text-on-surface-variant'}>°F</span>
          </button>
        </div>

        {/* Hamburger button — posición absoluta dentro del header (h-20) */}
        <button
          className="md:hidden absolute right-8 top-1/2 -translate-y-1/2 p-2 rounded-lg hover:bg-surface-low transition-all z-10"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
        >
          {menuOpen
            ? <X size={22} className="text-on-surface-variant" />
            : <Menu size={22} className="text-on-surface-variant" />
          }
        </button>
      </div>

      {/* Mobile dropdown menu */}
      {menuOpen && (
        <div className="md:hidden bg-surface-lowest/95 backdrop-blur-3xl border-t border-outline-variant/10 px-8 py-4 flex flex-col gap-4 animate-fade-in">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.id}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className={
                  isActive
                    ? "text-primary font-bold font-[family-name:var(--font-manrope)] text-sm"
                    : "text-on-surface-variant font-[family-name:var(--font-manrope)] text-sm hover:text-on-surface transition-colors"
                }
              >
                {link.label}
              </Link>
            );
          })}

          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-outline-variant/10">
            <FavoritesMenu panelAlign="left" />
            <div className="flex items-center gap-2 ml-auto">
              <ShareButton />
              <ThemeToggle />
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
