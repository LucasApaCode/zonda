import { describe, expect, it } from "vitest";
import { generateAlerts } from "@/lib/utils/alertsEngine";
import { getAQICategory } from "@/lib/constants/weather.constants";
import type { CurrentWeather } from "@/lib/types/weather.types";
import {
  makeAirQuality,
  makeCurrentWeather,
  makeUV,
} from "./helpers/fixtures";

function benignWeather(overrides: Partial<CurrentWeather> = {}) {
  return makeCurrentWeather({
    windSpeed: 0,
    visibility: 10,
    humidity: 50,
    ...overrides,
  });
}

describe("generateAlerts", () => {
  it("returns no alerts when current weather is null", () => {
    expect(generateAlerts(null, makeAirQuality(), makeUV())).toEqual([]);
  });

  it("triggers fog alert at 0.8 km and not at 0.9 km, printing 0.8 km", () => {
    const fog = generateAlerts(
      benignWeather({ visibility: 0.8 }),
      null,
      null,
    );
    const noFog = generateAlerts(
      benignWeather({ visibility: 0.9 }),
      null,
      null,
    );

    const fogAlert = fog.find((alert) => alert.id === "fog-alert");
    expect(fogAlert).toBeDefined();
    expect(fogAlert?.severity).toBe("medium");
    expect(fogAlert?.description).toContain("0.8 km");
    expect(
      fogAlert?.metrics.find((metric) => metric.label === "Visibilidad")?.value,
    ).toBe("0.8 km");

    expect(noFog.some((alert) => alert.id === "fog-alert")).toBe(false);
  });

  it("scores wind high at 65 km/h and medium at 64/40, none at 39", () => {
    const high = generateAlerts(benignWeather({ windSpeed: 65 }), null, null);
    const medium64 = generateAlerts(
      benignWeather({ windSpeed: 64 }),
      null,
      null,
    );
    const medium40 = generateAlerts(
      benignWeather({ windSpeed: 40 }),
      null,
      null,
    );
    const none = generateAlerts(benignWeather({ windSpeed: 39 }), null, null);

    expect(high).toEqual([
      expect.objectContaining({ id: "wind-advisory", severity: "high" }),
    ]);
    expect(medium64).toEqual([
      expect.objectContaining({ id: "wind-notice", severity: "medium" }),
    ]);
    expect(medium40).toEqual([
      expect.objectContaining({ id: "wind-notice", severity: "medium" }),
    ]);
    expect(none).toEqual([]);
  });

  it("applies AQI thresholds at 150 and 100", () => {
    const high = generateAlerts(
      benignWeather(),
      makeAirQuality({ value: 150 }),
      null,
    );
    const medium149 = generateAlerts(
      benignWeather(),
      makeAirQuality({ value: 149 }),
      null,
    );
    const medium100 = generateAlerts(
      benignWeather(),
      makeAirQuality({ value: 100 }),
      null,
    );
    const none = generateAlerts(
      benignWeather(),
      makeAirQuality({ value: 99 }),
      null,
    );

    expect(high).toEqual([
      expect.objectContaining({
        id: "air-quality-alert",
        severity: "high",
      }),
    ]);
    expect(medium149).toEqual([
      expect.objectContaining({
        id: "air-quality-notice",
        severity: "medium",
      }),
    ]);
    expect(medium100).toEqual([
      expect.objectContaining({
        id: "air-quality-notice",
        severity: "medium",
      }),
    ]);
    expect(none).toEqual([]);
  });

  it("applies UV thresholds at 8 and 6", () => {
    const high = generateAlerts(
      benignWeather(),
      null,
      makeUV({ value: 8 }),
    );
    const medium7 = generateAlerts(
      benignWeather(),
      null,
      makeUV({ value: 7.9 }),
    );
    const medium6 = generateAlerts(
      benignWeather(),
      null,
      makeUV({ value: 6 }),
    );
    const none = generateAlerts(
      benignWeather(),
      null,
      makeUV({ value: 5.9 }),
    );

    expect(high).toEqual([
      expect.objectContaining({ id: "uv-alert", severity: "high" }),
    ]);
    expect(medium7).toEqual([
      expect.objectContaining({ id: "uv-notice", severity: "medium" }),
    ]);
    expect(medium6).toEqual([
      expect.objectContaining({ id: "uv-notice", severity: "medium" }),
    ]);
    expect(none).toEqual([]);
  });

  it("triggers humidity alert at 80 and not below", () => {
    const at80 = generateAlerts(benignWeather({ humidity: 80 }), null, null);
    const at79 = generateAlerts(benignWeather({ humidity: 79 }), null, null);

    expect(at80).toEqual([
      expect.objectContaining({ id: "humidity-high", severity: "low" }),
    ]);
    expect(at79).toEqual([]);
  });

  it("orders alerts by severity high, medium, low", () => {
    const alerts = generateAlerts(
      benignWeather({ windSpeed: 70, humidity: 85 }),
      makeAirQuality({ value: 120 }),
      null,
    );

    expect(alerts.map((alert) => alert.id)).toEqual([
      "wind-advisory",
      "air-quality-notice",
      "humidity-high",
    ]);
    expect(alerts.map((alert) => alert.severity)).toEqual([
      "high",
      "medium",
      "low",
    ]);
  });

  it("produces unique alert ids", () => {
    const alerts = generateAlerts(
      makeCurrentWeather({
        windSpeed: 70,
        visibility: 0.5,
        humidity: 85,
      }),
      makeAirQuality({ value: 160 }),
      makeUV({ value: 9 }),
    );

    const ids = alerts.map((alert) => alert.id);
    expect(ids).toHaveLength(5);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("getAQICategory boundaries (S3)", () => {
  it.each([
    [0, "EXCELENTE"],
    [50, "EXCELENTE"],
    [50.1, "BUENA"],
    [100, "BUENA"],
    [100.1, "MODERADA"],
    [150, "MODERADA"],
    [150.1, "MALA"],
    [200, "MALA"],
    [200.1, "MUY MALA"],
    [300, "MUY MALA"],
    [300.1, "PELIGROSA"],
    [1000, "PELIGROSA"],
  ])("maps AQI %s to %s", (aqi, expectedLabel) => {
    expect(getAQICategory(aqi).label).toBe(expectedLabel);
  });
});
