"use client";

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import SearchInput from '@/components/SearchInput';
import { Menu, X } from 'lucide-react';
import { useLocation } from '@/contexts/LocationContext';
import { useTemperatureUnit } from '@/contexts/TemperatureUnitContext';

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
    <nav className="fixed top-0 w-full z-50 bg-white/80 backdrop-blur-3xl shadow-sm">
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

        <div className="flex items-center gap-4 pr-10 md:pr-0">
          <SearchInput onSelectCity={selectCity} />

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
        <div className="md:hidden bg-white/95 backdrop-blur-3xl border-t border-outline-variant/10 px-8 py-4 flex flex-col gap-4 animate-fade-in">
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
        </div>
      )}
    </nav>
  );
}
