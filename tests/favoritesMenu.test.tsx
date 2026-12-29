// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { LocationProvider } from "@/contexts/LocationContext";
import { TemperatureUnitProvider } from "@/contexts/TemperatureUnitContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import FavoritesMenu from "@/components/FavoritesMenu";
import { createMemoryStorage } from "./helpers/storage";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: { children: ReactNode; href: string } & Record<string, unknown>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const originalLocalStorage = Object.getOwnPropertyDescriptor(window, "localStorage");

beforeEach(() => {
  Object.defineProperty(window, "localStorage", {
    value: createMemoryStorage(),
    configurable: true,
  });
  window.history.replaceState(null, "", "/?lat=-33.4489&lon=-70.6693&name=Santiago%2C%20CL");
});

afterEach(() => {
  cleanup();
  if (originalLocalStorage) {
    Object.defineProperty(window, "localStorage", originalLocalStorage);
  }
});

it("does not duplicate the country for favorites from a comma-qualified location", () => {
  const { container } = render(
    <LocationProvider>
      <FavoritesMenu />
    </LocationProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Añadir Santiago, CL a favoritos/ }));
  fireEvent.click(screen.getByRole("button", { name: /Lista de favoritos \(1\)/ }));
  const text = container.textContent ?? "";
  expect(text).toContain("Santiago");
  expect(text).not.toContain("Santiago, CL, CL");
});

it("keeps lat/lon fallback names without inventing a country", () => {
  window.history.replaceState(null, "", "/?lat=-33.4489&lon=-70.6693&name=-33.45%2C%20-70.67");
  const { container } = render(
    <LocationProvider>
      <FavoritesMenu />
    </LocationProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Añadir -33.45, -70.67 a favoritos/ }));
  fireEvent.click(screen.getByRole("button", { name: /Lista de favoritos \(1\)/ }));
  expect(container.textContent ?? "").not.toContain("-70.67, -70.67");
});

it("share button copies a URL carrying the current location", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  const { default: Navbar } = await import("@/components/Navbar");
  render(
    <LocationProvider>
      <TemperatureUnitProvider>
        <ThemeProvider>
          <Navbar />
        </ThemeProvider>
      </TemperatureUnitProvider>
    </LocationProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Copiar enlace de la ubicación actual/ }));
  await vi.waitFor(() => expect(writeText).toHaveBeenCalled());
  const copied = writeText.mock.calls[0][0] as string;
  expect(copied).toContain("lat=-33.4489");
  expect(copied).toContain("lon=-70.6693");
  expect(copied).toContain("name=Santiago%2C+CL");
});
