// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useFavorites } from "@/hooks/useFavorites";
import { createMemoryStorage } from "./helpers/storage";

const STORAGE_KEY = "zonda-favorites";

const originalLocalStorageDescriptor = Object.getOwnPropertyDescriptor(
  window,
  "localStorage",
);

function makeCity(overrides: Partial<{
  name: string;
  country: string;
  lat: number;
  lon: number;
}> = {}) {
  return {
    name: "Santiago",
    country: "Chile",
    lat: -33.4489,
    lon: -70.6693,
    ...overrides,
  };
}

function storedFavorites(): unknown {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  return raw === null ? null : (JSON.parse(raw) as unknown);
}

beforeEach(() => {
  Object.defineProperty(window, "localStorage", {
    value: createMemoryStorage(),
    configurable: true,
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  if (originalLocalStorageDescriptor) {
    Object.defineProperty(
      window,
      "localStorage",
      originalLocalStorageDescriptor,
    );
  } else {
    Reflect.deleteProperty(window, "localStorage");
  }
  vi.restoreAllMocks();
});

describe("useFavorites", () => {
  it("adds, checks and removes favorites using the coordinate-based id", () => {
    const { result } = renderHook(() => useFavorites());

    expect(result.current.favorites).toEqual([]);

    act(() => {
      result.current.addFavorite(makeCity());
    });

    const expected = {
      id: "-33.4489,-70.6693",
      name: "Santiago",
      country: "Chile",
      lat: -33.4489,
      lon: -70.6693,
    };

    expect(result.current.favorites).toEqual([expected]);
    expect(result.current.isFavorite("-33.4489,-70.6693")).toBe(true);
    expect(result.current.isFavorite("unknown")).toBe(false);
    expect(storedFavorites()).toEqual([expected]);

    act(() => {
      result.current.removeFavorite("-33.4489,-70.6693");
    });

    expect(result.current.favorites).toEqual([]);
    expect(result.current.isFavorite("-33.4489,-70.6693")).toBe(false);
    expect(storedFavorites()).toEqual([]);
  });

  it("rounds ids to 4 decimals and replaces an existing favorite with the same id", () => {
    const { result } = renderHook(() => useFavorites());

    act(() => {
      result.current.addFavorite(
        makeCity({ name: "Santiago", lat: 1.234567, lon: -2.345678 }),
      );
      result.current.addFavorite(
        makeCity({
          name: "Santiago actualizado",
          country: "Chile",
          lat: 1.234567,
          lon: -2.345678,
        }),
      );
    });

    expect(result.current.favorites).toHaveLength(1);
    expect(result.current.favorites[0]).toEqual({
      id: "1.2346,-2.3457",
      name: "Santiago actualizado",
      country: "Chile",
      lat: 1.234567,
      lon: -2.345678,
    });
  });

  it("persists favorites across hook remounts", () => {
    const first = renderHook(() => useFavorites());

    act(() => {
      first.result.current.addFavorite(makeCity());
      first.result.current.addFavorite(
        makeCity({ name: "Lima", country: "PE", lat: -12.0464, lon: -77.0428 }),
      );
    });

    const persisted = [
      {
        id: "-33.4489,-70.6693",
        name: "Santiago",
        country: "Chile",
        lat: -33.4489,
        lon: -70.6693,
      },
      {
        id: "-12.0464,-77.0428",
        name: "Lima",
        country: "PE",
        lat: -12.0464,
        lon: -77.0428,
      },
    ];
    expect(storedFavorites()).toEqual(persisted);

    first.unmount();

    const second = renderHook(() => useFavorites());
    expect(second.result.current.favorites).toEqual(persisted);
    expect(second.result.current.isFavorite("-12.0464,-77.0428")).toBe(true);
  });

  it.each([
    "not-json",
    "null",
    "{}",
    JSON.stringify("nope"),
    JSON.stringify([null, 5, "bad"]),
    JSON.stringify([{ id: "a", name: "X", country: "Y", lat: "1", lon: 2 }]),
    JSON.stringify([{ id: "a", name: "X", country: "Y", lat: 1, lon: null }]),
    JSON.stringify([{ id: "a", name: "X", country: "Y", lat: 1 }]),
    JSON.stringify([{ id: 1, name: "X", country: "Y", lat: 1, lon: 2 }]),
  ])("falls back to an empty list for malformed storage %s", (raw) => {
    window.localStorage.setItem(STORAGE_KEY, raw);

    const { result } = renderHook(() => useFavorites());

    expect(result.current.favorites).toEqual([]);
    expect(result.current.isFavorite("a")).toBe(false);
  });

  it("merges an add into a newer stored list when the snapshot is stale", () => {
    const { result } = renderHook(() => useFavorites());

    const lima = {
      id: "-12.0464,-77.0428",
      name: "Lima",
      country: "PE",
      lat: -12.0464,
      lon: -77.0428,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([lima]));
    expect(result.current.favorites).toEqual([]);

    act(() => {
      result.current.addFavorite(makeCity());
    });

    expect(storedFavorites()).toEqual([
      lima,
      {
        id: "-33.4489,-70.6693",
        name: "Santiago",
        country: "Chile",
        lat: -33.4489,
        lon: -70.6693,
      },
    ]);
    expect(result.current.favorites).toHaveLength(2);
  });

  it("merges a remove into a newer stored list when the snapshot is stale", () => {
    const { result } = renderHook(() => useFavorites());

    const lima = {
      id: "-12.0464,-77.0428",
      name: "Lima",
      country: "PE",
      lat: -12.0464,
      lon: -77.0428,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([lima]));
    expect(result.current.favorites).toEqual([]);

    act(() => {
      result.current.removeFavorite("unknown");
    });

    expect(storedFavorites()).toEqual([lima]);
    expect(result.current.favorites).toEqual([lima]);
  });

  it("updates the snapshot when another tab changes storage", () => {
    const { result } = renderHook(() => useFavorites());
    expect(result.current.favorites).toEqual([]);

    const lima = {
      id: "-12.0464,-77.0428",
      name: "Lima",
      country: "PE",
      lat: -12.0464,
      lon: -77.0428,
    };
    const raw = JSON.stringify([lima]);

    act(() => {
      window.localStorage.setItem(STORAGE_KEY, raw);
      window.dispatchEvent(
        new StorageEvent("storage", { key: STORAGE_KEY, newValue: raw }),
      );
    });

    expect(result.current.favorites).toEqual([lima]);
  });

  it("loads a valid stored array and discards only malformed entries", () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        {
          id: "-33.4489,-70.6693",
          name: "Santiago",
          country: "Chile",
          lat: -33.4489,
          lon: -70.6693,
        },
        { id: "bad", name: "X", country: "Y", lat: 1 },
      ]),
    );

    const { result } = renderHook(() => useFavorites());

    expect(result.current.favorites).toEqual([
      {
        id: "-33.4489,-70.6693",
        name: "Santiago",
        country: "Chile",
        lat: -33.4489,
        lon: -70.6693,
      },
    ]);
  });

  it("keeps unsaved favorites when a previous write failed and another add follows", () => {
    const storage = createMemoryStorage();
    const originalSetItem = storage.setItem.bind(storage);
    let failWrites = true;
    storage.setItem = (key: string, value: string) => {
      if (failWrites) throw new Error("quota");
      originalSetItem(key, value);
    };
    Object.defineProperty(window, "localStorage", {
      value: storage,
      configurable: true,
    });

    const { result } = renderHook(() => useFavorites());
    act(() => {
      result.current.addFavorite(makeCity({ name: "A", lat: 1, lon: 1 }));
    });
    expect(result.current.favorites.map((f) => f.name)).toEqual(["A"]);

    failWrites = false;
    act(() => {
      result.current.addFavorite(makeCity({ name: "B", lat: 2, lon: 2 }));
    });
    expect(result.current.favorites.map((f) => f.name)).toEqual(["A", "B"]);
  });

  it("does not resurrect a favorite removed by another tab while a local write is pending", () => {
    const storage = createMemoryStorage();
    const originalSetItem = storage.setItem.bind(storage);
    let failWrites = true;
    storage.setItem = (key: string, value: string) => {
      if (failWrites) throw new Error("quota");
      originalSetItem(key, value);
    };
    originalSetItem(
      STORAGE_KEY,
      JSON.stringify([
        { id: "b,0", name: "B", country: "CL", lat: 0, lon: 0 },
        { id: "c,0", name: "C", country: "CL", lat: 0, lon: 0 },
      ]),
    );
    Object.defineProperty(window, "localStorage", {
      value: storage,
      configurable: true,
    });

    const { result } = renderHook(() => useFavorites());
    expect(result.current.favorites.map((f) => f.name)).toEqual(["B", "C"]);

    act(() => {
      result.current.addFavorite(makeCity({ name: "A", lat: 1, lon: 1 }));
    });

    // Otra pestaña borra B mientras nuestra escritura de A sigue pendiente.
    originalSetItem(
      STORAGE_KEY,
      JSON.stringify([{ id: "c,0", name: "C", country: "CL", lat: 0, lon: 0 }]),
    );

    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
    });

    expect(result.current.favorites.map((f) => f.name)).toEqual(["C", "A"]);

    failWrites = false;
    act(() => {
      result.current.addFavorite(makeCity({ name: "D", lat: 4, lon: 4 }));
    });
    expect(result.current.favorites.map((f) => f.name)).toEqual([
      "C",
      "A",
      "D",
    ]);
    expect(storedFavorites()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "A" }),
        expect.objectContaining({ name: "C" }),
        expect.objectContaining({ name: "D" }),
      ]),
    );
    expect(
      (storedFavorites() as Array<{ name: string }>).some((f) => f.name === "B"),
    ).toBe(false);
  });
});
