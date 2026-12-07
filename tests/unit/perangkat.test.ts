import { describe, expect, it } from "vitest";
import { deteksiPerangkat } from "@/components/pwa/ajakan-pasang";

describe("deteksiPerangkat", () => {
  it("mengenali iPhone, iPad mode desktop, Android, dan komputer", () => {
    expect(deteksiPerangkat("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", "iPhone", 5)).toBe("ios");
    expect(deteksiPerangkat("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 5)).toBe("ios");
    expect(deteksiPerangkat("Mozilla/5.0 (Linux; Android 14; Pixel 8)", "Linux armv8l", 5)).toBe("android");
    expect(deteksiPerangkat("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Win32", 0)).toBe("desktop");
    expect(deteksiPerangkat("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 0)).toBe("desktop");
  });
});
