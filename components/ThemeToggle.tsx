"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type Theme } from "@/contexts/ThemeContext";

const THEME_LABELS: Record<Theme, string> = {
  light: "Claro",
  dark: "Oscuro",
  system: "Sistema",
};

const NEXT_LABELS: Record<Theme, string> = {
  light: "oscuro",
  dark: "sistema",
  system: "claro",
};

interface ThemeToggleProps {
  className?: string;
}

export default function ThemeToggle({ className = "" }: ThemeToggleProps) {
  const { theme, cycleTheme } = useTheme();
  const Icon = theme === "light" ? Sun : theme === "dark" ? Moon : Monitor;

  return (
    <button
      type="button"
      onClick={cycleTheme}
      aria-label={"Tema actual: " + THEME_LABELS[theme] + ". Cambiar a " + NEXT_LABELS[theme]}
      title={"Tema: " + THEME_LABELS[theme]}
      className={"flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-low hover:bg-surface-high transition-all text-sm font-bold text-on-surface-variant " + className}
    >
      <Icon size={16} aria-hidden="true" />
      <span className="hidden lg:inline">{THEME_LABELS[theme]}</span>
    </button>
  );
}
