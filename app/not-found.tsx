import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-8 text-center">
      <div className="animate-fade-in">
        <span className="text-8xl mb-8 block">🌪️</span>
        <span className="text-primary font-bold tracking-widest uppercase text-xs mb-4 block">
          Error 404
        </span>
        <h1 className="font-[family-name:var(--font-manrope)] text-5xl font-extrabold text-on-surface tracking-tighter mb-4">
          Página no encontrada
        </h1>
        <p className="text-on-surface-variant text-lg mb-10 max-w-md mx-auto">
          La página que buscas no existe o fue movida a otra ubicación.
        </p>
        <Link
          href="/"
          className="px-6 py-3 bg-primary text-on-primary font-bold rounded-lg hover:opacity-90 active:scale-95 transition-all"
        >
          Volver al inicio
        </Link>
      </div>
    </main>
  );
}
