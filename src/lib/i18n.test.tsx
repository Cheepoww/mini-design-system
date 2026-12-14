import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Dil modül yüklenirken bir kez okunur; her testte modülleri baştan yüklüyoruz
afterEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.resetModules();
});

describe("i18n", () => {
  it("varsayılan dil Türkçe", async () => {
    const { lang, t, formatPercent } = await import("./i18n");
    expect(lang).toBe("tr");
    expect(t("Kaydet", "Save")).toBe("Kaydet");
    expect(formatPercent(40)).toBe("%40");
  });

  it("kayıtlı seçim ya da ?lang=en İngilizceye geçirir", async () => {
    window.localStorage.setItem("mds-lang", "en");
    const first = await import("./i18n");
    expect(first.t("Kaydet", "Save")).toBe("Save");
    expect(first.formatPercent(40)).toBe("40%");
    expect(document.documentElement.lang).toBe("en");

    vi.resetModules();
    window.localStorage.clear();
    window.history.replaceState(null, "", "/?lang=en");
    expect((await import("./i18n")).lang).toBe("en");
  });

  it("İngilizcede sayfa ve bileşen metinleri İngilizce görünür", async () => {
    window.localStorage.setItem("mds-lang", "en");
    const { App } = await import("../App");
    const { ToastProvider } = await import("../components");
    render(
      <ToastProvider>
        <App />
      </ToastProvider>,
    );
    expect(screen.getByRole("navigation", { name: "Components" })).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "English" })).toHaveAttribute("aria-checked", "true");
    const toast = screen.getByRole("region", { name: "Toast" });
    expect(within(toast).getByRole("button", { name: "Show toast" })).toBeInTheDocument();
    const loading = screen.getByRole("region", { name: "Loading State" });
    expect(within(loading).getAllByText("Loading…").length).toBeGreaterThan(0);
    expect(screen.queryByText("Kaydet")).not.toBeInTheDocument();
  });
});
