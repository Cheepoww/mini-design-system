/*
  Arayüz dili: Türkçe (varsayılan) veya İngilizce.
  - Seçim tarayıcıda saklanır ("mds-lang"); ?lang=en / ?lang=tr adresi de geçerlidir.
  - Dil sayfa açılırken bir kez okunur. Değiştirince sayfa yeniden yüklenir: böylece modül düzeyindeki
    sabitler (kontrol listeleri, varsayılan değerler) de yeni dille kurulur; ayrı bir context gerekmez.
  - Metinler kullanıldığı yerde iki dilde yazılır: t("Kaydet", "Save"). Ayrı sözlük dosyası yok,
    çeviri eksik kalamaz.
*/

export type Lang = "tr" | "en";

const STORAGE_KEY = "mds-lang";

function readLang(): Lang {
  if (typeof window === "undefined") return "tr";
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("lang");
    if (fromUrl === "en" || fromUrl === "tr") return fromUrl;
    return window.localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "tr";
  } catch {
    return "tr";
  }
}

/** Sayfanın şu anki dili */
export const lang: Lang = readLang();

if (typeof document !== "undefined") document.documentElement.lang = lang;

/** Şu anki dile göre metni seçer */
export function t<T>(tr: T, en: T): T {
  return lang === "en" ? en : tr;
}

/** Dili değiştirir ve sayfayı yeni dille yeniden açar (adresteki ?lang= de güncellenir) */
export function setLang(next: Lang) {
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // saklanamazsa adres yine dili taşır
  }
  const url = new URL(window.location.href);
  if (url.searchParams.has("lang")) url.searchParams.set("lang", next);
  window.history.replaceState(null, "", url);
  // Yalnızca #hash farkı olan adrese gitmek sayfayı yenilemez; bu yüzden açıkça yeniden yüklenir
  window.location.reload();
}

/** Yüzde: Türkçede işaret önde (%40), İngilizcede sonda (40%) */
export function formatPercent(n: number): string {
  return lang === "en" ? `${n}%` : `%${n}`;
}
