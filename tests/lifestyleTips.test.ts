import { describe, expect, it } from "vitest";
import { generateLifestyleTips } from "@/lib/utils/lifestyleTips";
import { makeCurrentWeather } from "./helpers/fixtures";

function moderateWeather(visibility: number) {
  return makeCurrentWeather({
    temperature: 20,
    windSpeed: 5,
    conditionCode: 800,
    humidity: 50,
    visibility,
  });
}

describe("generateLifestyleTips", () => {
  it("shows the visibility tip at 0.8 km with the km value in the text", () => {
    const tips = generateLifestyleTips(moderateWeather(0.8), null, null);

    const tip = tips.find((item) => item.id === "visibility-low");
    expect(tip).toBeDefined();
    expect(tip?.description).toContain("0.8 km");
  });

  it("does not show the visibility tip at 0.9 km", () => {
    const tips = generateLifestyleTips(moderateWeather(0.9), null, null);

    expect(tips.some((item) => item.id === "visibility-low")).toBe(false);
  });

  it("keeps Celsius rounded output when no formatter is provided", () => {
    const tips = generateLifestyleTips(
      makeCurrentWeather({
        temperature: 20.4,
        windSpeed: 5,
        conditionCode: 800,
        humidity: 50,
        visibility: 10,
      }),
      null,
      null,
    );

    const tip = tips.find((item) => item.id === "outdoor-running");
    expect(tip).toBeDefined();
    expect(tip?.description).toContain("20°C");
  });

  it("renders Fahrenheit temperatures in tip descriptions with the F unit", () => {
    const toFahrenheit = (celsius: number) => Math.round((celsius * 9) / 5 + 32);
    const tips = generateLifestyleTips(
      makeCurrentWeather({
        temperature: 25,
        windSpeed: 5,
        conditionCode: 800,
        humidity: 80,
        visibility: 10,
      }),
      null,
      null,
      toFahrenheit,
      "F",
    );

    const outdoorTip = tips.find((item) => item.id === "outdoor-running");
    const comfortTip = tips.find((item) => item.id === "comfort-humid");
    expect(outdoorTip?.description).toContain("77°F");
    expect(comfortTip?.description).toContain("77°F");
    expect(tips.every((tip) => !tip.description.includes("°C"))).toBe(true);
  });
});
