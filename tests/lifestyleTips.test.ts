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
});
