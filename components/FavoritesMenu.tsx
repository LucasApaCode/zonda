"use client";

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, MapPin, Star, X } from 'lucide-react';
import { useFavorites, type FavoriteCity } from '@/hooks/useFavorites';
import { useLocation } from '@/contexts/LocationContext';

interface FavoritesMenuProps {
  className?: string;
  panelAlign?: 'left' | 'right';
}

function splitLocationName(locationName: string): {
  baseName: string;
  country: string;
} {
  const parts = locationName.split(', ');
  const last = parts[parts.length - 1];
  if (parts.length > 1 && /^[A-Z]{2}$/.test(last)) {
    return { baseName: parts.slice(0, -1).join(', '), country: last };
  }
  return { baseName: locationName, country: '' };
}

export default function FavoritesMenu({
  className = '',
  panelAlign = 'right',
}: FavoritesMenuProps) {
  const { location, locationName, selectCity } = useLocation();
  const { favorites, addFavorite, removeFavorite, isFavorite } = useFavorites();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentId = `${location.lat.toFixed(4)},${location.lon.toFixed(4)}`;
  const currentIsFavorite = isFavorite(currentId);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleToggleCurrent = () => {
    if (currentIsFavorite) {
      removeFavorite(currentId);
      return;
    }
    const { baseName, country } = splitLocationName(locationName);
    const favorite: FavoriteCity = {
      id: currentId,
      name: baseName,
      country,
      lat: location.lat,
      lon: location.lon,
    };
    addFavorite(favorite);
  };

  const handleSelectFavorite = (favorite: FavoriteCity) => {
    selectCity({
      name: favorite.name,
      country: favorite.country,
      lat: favorite.lat,
      lon: favorite.lon,
      displayName: favorite.country ? `${favorite.name}, ${favorite.country}` : favorite.name,
    });
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={`relative flex items-center gap-1 ${className}`}>
      <button
        type="button"
        onClick={handleToggleCurrent}
        aria-pressed={currentIsFavorite}
        aria-label={
          currentIsFavorite
            ? `Quitar ${locationName} de favoritos`
            : `Añadir ${locationName} a favoritos`
        }
        title={currentIsFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
        className={`p-2 rounded-lg transition-all ${
          currentIsFavorite
            ? 'bg-tertiary-container text-tertiary'
            : 'bg-surface-low hover:bg-surface-high text-on-surface-variant'
        }`}
      >
        <Star
          size={16}
          fill={currentIsFavorite ? 'currentColor' : 'none'}
          aria-hidden="true"
        />
      </button>

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={`Lista de favoritos (${favorites.length})`}
        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-low hover:bg-surface-high transition-all text-sm font-bold text-on-surface-variant"
      >
        <span>Favoritos</span>
        {favorites.length > 0 && (
          <span className="text-primary">{favorites.length}</span>
        )}
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={open ? "rotate-180 transition-transform" : "transition-transform"}
        />
      </button>

      {open && (
        <div
          className={`absolute top-full mt-2 w-64 bg-surface-lowest rounded-xl shadow-ambient border border-outline-variant/10 overflow-hidden z-50 ${
            panelAlign === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {favorites.length === 0 ? (
            <p className="px-4 py-4 text-sm text-on-surface-variant">
              No hay ciudades favoritas.
            </p>
          ) : (
            <ul className="py-1 max-h-64 overflow-y-auto">
              {favorites.map((favorite) => (
                <li key={favorite.id} className="flex items-center gap-1 pr-2">
                  <button
                    type="button"
                    onClick={() => handleSelectFavorite(favorite)}
                    className="flex-1 flex items-center gap-2 px-3 py-2 text-left text-sm hover:bg-surface-low transition-colors"
                  >
                    <MapPin size={14} className="text-primary shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {favorite.name}
                      {favorite.country && (
                        <span className="text-on-surface-variant">, {favorite.country}</span>
                      )}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFavorite(favorite.id)}
                    aria-label={`Quitar ${favorite.name} de favoritos`}
                    className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-surface-low transition-colors"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
