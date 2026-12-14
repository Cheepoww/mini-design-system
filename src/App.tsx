import { useEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import {
  Badge,
  Button,
  ButtonGroup,
  ConfirmButton,
  EmptyState,
  IconButton,
  Input,
  LoadingState,
  Modal,
  Select,
  Skeleton,
  ToggleButton,
  TOAST_CLOSE_REASON_LABELS,
  ToastHistory,
  ToastHistoryButton,
  ToastProvider,
  useToast,
} from "./components";
import type {
  BadgeSize,
  BadgeTone,
  BadgeVariant,
  ButtonSize,
  ButtonVariant,
  EmptyStateSize,
  EmptyStateTone,
  InputSize,
  LoadingStateSize,
  LoadingStateVariant,
  ModalSize,
  SelectSize,
  ToastId,
  ToastPosition,
  ToastTone,
} from "./components";
import { cn } from "./lib/cn";
import { lang, setLang, t } from "./lib/i18n";
import { formatShortcut, isTypingTarget, parseShortcut } from "./lib/shortcut";

/*
  Tüm bileşenler için playground sayfası:
  her bileşenin canlı önizlemesi, prop'larını değiştiren kontroller, üretilen kod,
  örnekler ve prop tablosu.
*/

/* ---------- Ortak parçalar ---------- */

type Control =
  | { name: string; type: "select"; options: string[]; hint: string }
  | { name: string; type: "boolean"; hint: string }
  | { name: string; type: "text"; hint: string };

type Values = Record<string, string | boolean>;

// scope = bölüm id'si; yalnız prop adı kullanılsaydı iki bölümdeki "size" kontrolü aynı id'yi alırdı
function ControlField({ scope, control, value, onChange }: { scope: string; control: Control; value: string | boolean; onChange: (v: string | boolean) => void }) {
  const id = `${scope}-ctl-${control.name}`;
  const hintId = `${id}-hint`;
  const fieldClass = "w-full rounded-control border border-border-strong bg-surface px-2 py-1.5 text-sm";
  const hint = (
    <span id={hintId} className="text-xs leading-snug text-fg-muted">
      {control.hint}
    </span>
  );
  if (control.type === "boolean") {
    return (
      <div className="flex flex-col gap-0.5">
        <label htmlFor={id} className="flex items-center justify-between gap-3 text-sm">
          <span className="font-mono text-fg">{control.name}</span>
          <input id={id} type="checkbox" className="size-4 accent-primary" checked={value as boolean} aria-describedby={hintId} onChange={(e) => onChange(e.target.checked)} />
        </label>
        {hint}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor={id} className="font-mono text-fg">
        {control.name}
      </label>
      {control.type === "select" ? (
        <select id={id} className={fieldClass} value={value as string} aria-describedby={hintId} onChange={(e) => onChange(e.target.value)}>
          {control.options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : (
        <input id={id} className={fieldClass} value={value as string} aria-describedby={hintId} onChange={(e) => onChange(e.target.value)} />
      )}
      {hint}
    </div>
  );
}

interface PropRow {
  name: string;
  type: string;
  default?: string;
  description: string;
}

function PropTable({ rows }: { rows: PropRow[] }) {
  return (
    <>
      {/* Telefonda: her prop bir kart (dört sütunlu tablo yana taşıyordu) */}
      <dl className="glass flex flex-col divide-y divide-border rounded-card sm:hidden">
        {rows.map((p) => (
          <div key={p.name} className="flex flex-col gap-1 p-4 text-sm">
            <dt className="font-mono font-medium break-words text-primary">{p.name}</dt>
            <dd className="font-mono text-xs break-words text-fg-muted">
              {p.type}
              {p.default !== undefined && <span className="text-fg"> · {t("varsayılan", "default")}: {p.default}</span>}
            </dd>
            <dd className="text-fg">{p.description}</dd>
          </div>
        ))}
      </dl>
      <PropTableWide rows={rows} />
    </>
  );
}

function PropTableWide({ rows }: { rows: PropRow[] }) {
  return (
    <div className="glass hidden overflow-x-auto rounded-card sm:block">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className="bg-surface-muted text-fg-muted">
          <tr>
            <th className="px-4 py-2 font-medium">Prop</th>
            <th className="px-4 py-2 font-medium">{t("Tip", "Type")}</th>
            <th className="px-4 py-2 font-medium">{t("Varsayılan", "Default")}</th>
            <th className="px-4 py-2 font-medium">{t("Açıklama", "Description")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.name} className="border-t border-border align-top">
              <td className="px-4 py-2 font-mono text-primary">{p.name}</td>
              <td className="px-4 py-2 font-mono text-xs">{p.type}</td>
              <td className="px-4 py-2 font-mono text-xs">{p.default ?? t("yok", "none")}</td>
              <td className="px-4 py-2">{p.description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const { toast } = useToast();
  return (
    <button
      // Telefonda kodun üstünde sağda, genişte kodun yanında durur
      className="shrink-0 self-end rounded-control border border-border px-2 py-1 text-xs text-fg-muted hover:border-border-strong hover:text-fg sm:self-start"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          toast({ tone: "success", title: t("Kod kopyalandı", "Code copied"), duration: 2000 });
        } catch {
          toast({ tone: "warning", title: t("Kopyalanamadı", "Couldn't copy"), description: t("Tarayıcı panoya erişime izin vermedi.", "The browser didn't allow clipboard access.") });
        }
      }}
    >
      {t("Kopyala", "Copy")}
    </button>
  );
}

/*
  Paylaşılabilir link: prop ayarları adrese yazılır, link açılınca aynı ayarlarla gelir.
  Biçim: ?button.variant=danger&button.loading=true&toast.tone=warning
  - Yalnızca VARSAYILANDAN FARKLI değerler yazılır (linkler kısa kalır).
  - Adres "replaceState" ile güncellenir: her tıklama geri tuşuna yeni kayıt eklemez.
  - #button / #toast bağlantıları (hash) bundan etkilenmez.
*/
function readUrlValues(prefix: string, controls: Control[], defaults: Values): Values {
  const params = new URLSearchParams(window.location.search);
  const values: Values = { ...defaults };
  for (const c of controls) {
    const raw = params.get(`${prefix}.${c.name}`);
    if (raw === null) continue;
    if (c.type === "boolean") values[c.name] = raw === "true";
    else if (c.type === "select") values[c.name] = c.options.includes(raw) ? raw : defaults[c.name]; // geçersiz değer yok sayılır
    else values[c.name] = raw;
  }
  return values;
}

function writeUrlValues(prefix: string, values: Values, defaults: Values) {
  const params = new URLSearchParams(window.location.search);
  for (const key of [...params.keys()]) if (key.startsWith(`${prefix}.`)) params.delete(key);
  for (const [k, v] of Object.entries(values)) if (v !== defaults[k]) params.set(`${prefix}.${k}`, String(v));
  const q = params.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${q ? `?${q}` : ""}${window.location.hash}`);
}

/** Bir bölümün prop değerleri: adresten başlar, değişince adrese yazılır */
function useUrlValues(prefix: string, controls: Control[], defaults: Values) {
  const [values, setValues] = useState<Values>(() => readUrlValues(prefix, controls, defaults));
  useEffect(() => writeUrlValues(prefix, values, defaults), [prefix, values, defaults]);
  return [values, setValues] as const;
}

/** Bölüm başlığındaki "Linki kopyala": yalnızca bu bölümün ayarlarını taşıyan link */
function ShareLinkButton({ id }: { id: string }) {
  const { toast } = useToast();
  return (
    <Button
      size="sm"
      variant="secondary"
      onClick={async () => {
        // Diğer bölümün ayarları linke karışmasın
        const params = new URLSearchParams(window.location.search);
        for (const key of [...params.keys()]) if (!key.startsWith(`${id}.`)) params.delete(key);
        const q = params.toString();
        const url = `${window.location.origin}${window.location.pathname}${q ? `?${q}` : ""}#${id}`;
        try {
          await navigator.clipboard.writeText(url);
          toast({ tone: "success", title: t("Link kopyalandı", "Link copied"), description: t("Açan kişi bu ayarlarla görür.", "Whoever opens it sees these settings."), duration: 2500 });
        } catch {
          toast({ tone: "warning", title: t("Kopyalanamadı", "Couldn't copy"), description: t("Adres çubuğundaki linki elle kopyalayabilirsin.", "You can copy the link from the address bar manually.") });
        }
      }}
    >
      {t("Linki kopyala", "Copy link")}
    </Button>
  );
}

interface Guidance {
  use: string[];
  avoid: string[];
}

/** "Ne zaman kullanılır?": benzer bileşenler arasında doğru seçimi anlatır */
function GuidanceBlock({ id, guidance }: { id: string; guidance: Guidance }) {
  return (
    <div className="flex flex-col gap-4">
      <h3 id={`${id}-guidance`} className="text-lg font-semibold">
        {t("Ne zaman kullanılır?", "When to use")}
      </h3>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
        <div className="glass rounded-card p-4">
          <h4 className="text-sm font-semibold text-success">{t("Kullan", "Do")}</h4>
          <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-sm marker:text-fg-muted">
            {guidance.use.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
        <div className="glass rounded-card p-4">
          <h4 className="text-sm font-semibold text-danger">{t("Kullanma", "Don't")}</h4>
          <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-sm marker:text-fg-muted">
            {guidance.avoid.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

interface Example {
  title: string;
  content: ReactNode;
  /** "Kodu göster" altında açılan, kopyalanabilir örnek kod */
  code?: string;
}

/** Örneğin altındaki açılır kod: kapalıyken yer kaplamaz, açınca kopyalanabilir */
function ExampleCode({ code }: { code: string }) {
  return (
    <details className="group mt-3 border-t border-border pt-2">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1 rounded-control py-1 text-xs font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
        <svg className="size-3.5 transition-transform group-open:rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M9 6l6 6-6 6" />
        </svg>
        <span className="group-open:hidden">{t("Kodu göster", "Show code")}</span>
        <span className="hidden group-open:inline">{t("Kodu gizle", "Hide code")}</span>
      </summary>
      <div className="mt-2 flex flex-col-reverse gap-2 rounded-control bg-surface-muted/60 p-3 sm:flex-row sm:items-start sm:justify-between">
        <pre className="min-w-0 flex-1 overflow-x-auto text-xs leading-relaxed text-fg">
          <code>{code}</code>
        </pre>
        <CopyButton text={code} />
      </div>
    </details>
  );
}

/** Bir bileşenin sayfası: başlık, canlı önizleme + kontroller + kod, rehber, örnekler, prop tablosu */
function ComponentSection({
  id,
  title,
  description,
  controls,
  values,
  defaults,
  onValuesChange,
  preview,
  code,
  guidance,
  examples,
  props,
}: {
  id: string;
  title: string;
  description: string;
  controls: Control[];
  values: Values;
  defaults: Values;
  onValuesChange: (v: Values) => void;
  preview: ReactNode;
  code: string;
  guidance: Guidance;
  examples: Example[];
  props: PropRow[];
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-4 flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          {/*
            İnce, geniş harfli başlık; renk metinden vurgu rengine yumuşak geçer.
            Büyük yazı olduğu için 3:1 kontrast yeterli; vurgu ucu en yoğun zeminde bile bunu aşar.
          */}
          <h2
            id={`${id}-title`}
            className="w-fit bg-linear-to-r from-fg from-30% to-primary bg-clip-text pb-1 font-display text-4xl font-light tracking-tight text-transparent sm:text-5xl"
          >
            {title}
          </h2>
          <p className="mt-2 max-w-2xl text-fg-muted">{description}</p>
        </div>
        <ShareLinkButton id={id} />
      </header>

      {/*
        Telefonda kontroller önizlemenin ALTINDA kalıyor; ayar değiştirirken önizleme ekrandan çıkmasın diye
        önizleme kaydırırken üstte yapışık durur (yalnızca bu bölüm boyunca). Yapışkanlık overflow-hidden ile
        çalışmadığı için köşe kırpma yalnızca geniş ekranda; telefonda köşeler parçalara ayrı verilir.
      */}
      <div className="glass grid grid-cols-[minmax(0,1fr)] rounded-card lg:grid-cols-[minmax(0,1fr)_260px] lg:overflow-hidden">
        <div
          data-testid={`${id}-preview`}
          className="flex min-h-56 items-center justify-center bg-surface-muted/30 p-6 sm:p-10 max-lg:sticky max-lg:top-0 max-lg:z-20 max-lg:min-h-36 max-lg:rounded-t-card max-lg:border-b max-lg:border-border max-lg:bg-surface max-lg:p-5"
        >
          {preview}
        </div>
        {/*
          Geniş ekranda kontrol sütunu en fazla 34rem uzar, fazlası kendi içinde kayar: yoksa önizleme kutusu
          kontrollerin boyuna (16 kontrolde ~1500 px) uzuyor ve buton ekranın çok altında kalıyordu.
        */}
        <div className="flex flex-col gap-4 border-t border-border bg-surface/20 p-4 lg:max-h-[34rem] lg:overflow-y-auto lg:overscroll-contain lg:border-t-0 lg:border-l">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Props</h3>
            <button
              type="button"
              // -m/p: görünüm aynı, dokunma alanı en az 24 px (telefonda parmakla basılabilsin)
              className="-mx-2 -my-1.5 rounded-control px-2 py-1.5 text-xs text-primary hover:underline disabled:cursor-not-allowed disabled:text-fg-muted disabled:no-underline"
              disabled={controls.every((c) => values[c.name] === defaults[c.name])}
              onClick={() => onValuesChange(defaults)}
            >
              {t("Sıfırla", "Reset")}
            </button>
          </div>
          <p className="-mt-2 text-xs text-fg-muted">{t("Değiştir, önizleme ve aşağıdaki kod anında güncellenir.", "Change them; the preview and the code below update instantly.")}</p>
          {controls.map((c) => (
            <ControlField key={c.name} scope={id} control={c} value={values[c.name]} onChange={(v) => onValuesChange({ ...values, [c.name]: v })} />
          ))}
        </div>
        {/* Telefonda Kopyala kodun üstüne geçer: kod tüm genişliği kullanır */}
        <div className="flex flex-col-reverse gap-2 border-t border-border bg-surface-muted/40 p-4 max-lg:rounded-b-card sm:flex-row sm:items-start sm:justify-between lg:col-span-2">
          <pre className="min-w-0 flex-1 overflow-x-auto text-sm text-fg">
            <code>{code}</code>
          </pre>
          <CopyButton text={code} />
        </div>
      </div>

      <GuidanceBlock id={id} guidance={guidance} />

      <div className="flex flex-col gap-4">
        <h3 className="text-lg font-semibold">{t("Örnekler", "Examples")}</h3>
        {examples.map((ex) => (
          <div key={ex.title} className="glass rounded-card p-4">
            <h4 className="mb-3 text-sm font-medium text-fg-muted">{ex.title}</h4>
            <div className="flex flex-wrap items-center gap-3">{ex.content}</div>
            {ex.code && <ExampleCode code={ex.code} />}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="text-lg font-semibold">{t("Prop dokümantasyonu", "Prop documentation")}</h3>
        <PropTable rows={props} />
      </div>
    </section>
  );
}

/* ---------- Button ---------- */

const PlusIcon = () => (
  <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M12 5v14M5 12h14" strokeLinecap="round" />
  </svg>
);
const ArrowIcon = () => (
  <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

const TrashIcon = () => (
  <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3" />
  </svg>
);
const EditIcon = () => (
  <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 20h4L19 9l-4-4L4 16v4z" />
  </svg>
);
const UploadIcon = () => (
  <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 15V4M7 9l5-5 5 5M5 20h14" />
  </svg>
);
const CopyIcon = () => (
  <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 9h10v10H9zM5 15V5h10" />
  </svg>
);
const RefreshIcon = () => (
  <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
  </svg>
);

const buttonControls: Control[] = [
  { name: "variant", type: "select", options: ["primary", "secondary", "ghost", "danger"], hint: t("Görsel stil: ana eylem, ikincil, sade, tehlikeli", "Visual style: main action, secondary, plain, dangerous") },
  { name: "size", type: "select", options: ["sm", "md", "lg"], hint: t("Yükseklik ve yazı boyutu", "Height and font size") },
  { name: "children", type: "text", hint: t("Butonun yazısı", "Button text") },
  { name: "loading", type: "boolean", hint: t("Spinner gösterir, tıklamayı engeller; genişlik sabit kalır", "Shows a spinner, blocks clicks; width stays fixed") },
  { name: "loadingText", type: "text", hint: t("Yüklenirken metnin yerine geçer (loading açıkken görünür)", "Replaces the text while loading (visible when loading is on)") },
  { name: "success", type: "boolean", hint: t("✓ ikonu gösterir: işlem bitti geri bildirimi; genişlik sabit kalır", "Shows a ✓ icon: done feedback; width stays fixed") },
  { name: "successText", type: "text", hint: t("success açıkken metnin yerine geçer (ör. Kaydedildi)", "Replaces the text when success is on (e.g. Saved)") },
  { name: "error", type: "boolean", hint: t("✕ ikonu, kırmızı renk ve kısa sallanma: işlem başarısız", "✕ icon, red color and a short shake: the action failed") },
  { name: "errorText", type: "text", hint: t("error açıkken metnin yerine geçer (ör. Kaydedilemedi)", "Replaces the text when error is on (e.g. Couldn't save)") },
  { name: "progress", type: "select", options: [t("yok", "none"), "0.3", "0.7"], hint: t("İlerleme: buton soldan sağa dolar ve yüzdeyi gösterir", "Progress: the button fills left to right and shows the percentage") },
  { name: "shortcut", type: "text", hint: t("Klavye kısayolu, ör. Mod+K (Mod = Mac'te ⌘, diğerlerinde Ctrl)", "Keyboard shortcut, e.g. Mod+K (Mod = ⌘ on Mac, Ctrl elsewhere)") },
  { name: "disabled", type: "boolean", hint: t("Butonu pasif yapar", "Disables the button") },
  { name: "disabledReason", type: "text", hint: t("Pasifliğin nedeni: buton odaklanabilir kalır, neden üzerine gelince görünür", "Why it's disabled: the button stays focusable, the reason shows on hover") },
  { name: "href", type: "text", hint: t("Verilirse <a> (bağlantı) olarak çizilir; görünüm aynı kalır", "If set, renders as an <a> (link); looks the same") },
  { name: "fullWidth", type: "boolean", hint: t("Bulunduğu alanın tamamını kaplar", "Fills the full width of its container") },
  { name: "leftIcon", type: "boolean", hint: t("Metnin soluna ikon ekler", "Adds an icon to the left of the text") },
];
const buttonDefaults: Values = {
  variant: "primary",
  size: "md",
  children: t("Kaydet", "Save"),
  loading: false,
  loadingText: "",
  success: false,
  successText: "",
  error: false,
  errorText: "",
  progress: t("yok", "none"),
  shortcut: "",
  disabled: false,
  disabledReason: "",
  href: "",
  fullWidth: false,
  leftIcon: false,
};

function buttonCode(v: Values) {
  const a: string[] = [];
  if (v.href) a.push(`href="${v.href}"`);
  if (v.variant !== "primary") a.push(`variant="${v.variant}"`);
  if (v.size !== "md") a.push(`size="${v.size}"`);
  if (v.loading) a.push("loading");
  if (v.loadingText) a.push(`loadingText="${v.loadingText}"`);
  if (v.success) a.push("success");
  if (v.successText) a.push(`successText="${v.successText}"`);
  if (v.error) a.push("error");
  if (v.errorText) a.push(`errorText="${v.errorText}"`);
  if (v.progress !== t("yok", "none")) a.push(`progress={${v.progress}}`);
  if (v.shortcut) a.push(`shortcut="${v.shortcut}"`);
  if (v.disabled) a.push("disabled");
  if (v.disabledReason) a.push(`disabledReason="${v.disabledReason}"`);
  if (v.fullWidth) a.push("fullWidth");
  if (v.leftIcon) a.push("leftIcon={<PlusIcon />}");
  return `${a.length ? `<Button ${a.join(" ")}>` : "<Button>"}${v.children}</Button>`;
}

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

/**
 * Kendi kendini yöneten buton: onClick bir Promise döndürünce (async) buton yükleniyor → ✓ / ✕ durumlarını
 * kendisi gösterir. Hiçbir state tutmaya gerek yok.
 */
function SaveDemo() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button loadingText={t("Kaydediliyor…", "Saving…")} successText={t("Kaydedildi", "Saved")} onClick={async () => wait(1200)}>
        {t("Değişiklikleri kaydet", "Save changes")}
      </Button>
      <Button
        variant="secondary"
        loadingText={t("Gönderiliyor…", "Sending…")}
        errorText={t("Gönderilemedi", "Couldn't send")}
        onClick={async () => {
          await wait(1200);
          throw new Error(t("Sunucuya ulaşılamadı", "Couldn't reach the server"));
        }}
      >
        {t("Hatalı işlem dene", "Try a failing action")}
      </Button>
      <span className="w-full text-sm text-fg-muted">{t("Sonuç butonun üstünde görünür; buton genişliği ve yanındaki yazı yerinde kalır.", "The result shows on the button; its width and the text beside it stay put.")}</span>
    </div>
  );
}

/** Klavye kısayolu: Ctrl+S (Mac'te ⌘S) butona basılmış gibi çalışır; tarayıcının "sayfayı kaydet"i açılmaz */
function ShortcutDemo() {
  const { toast } = useToast();
  return (
    <>
      <Button
        shortcut="Mod+S"
        loadingText={t("Kaydediliyor…", "Saving…")}
        successText={t("Kaydedildi", "Saved")}
        onClick={async () => {
          await wait(800);
          toast({ tone: "success", title: t("Kısayolla kaydedildi", "Saved with the shortcut"), duration: 2000 });
        }}
      >
        {t("Kaydet", "Save")}
      </Button>
      <span className="text-sm text-fg-muted">{t("Sayfanın herhangi bir yerinde, bir yazı alanındayken bile çalışır. Dokunmatik ekranda tuş etiketi gizlenir.", "Works anywhere on the page, even inside a text field. The key label is hidden on touch screens.")}</span>
    </>
  );
}

const BoldIcon = () => (
  <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" />
  </svg>
);
const ItalicIcon = () => (
  <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M10 5h8M6 19h8M14 5l-4 14" />
  </svg>
);

/** Aç/kapa butonları: yazı değişmez, durum "basılı" olarak söylenir */
function ToggleDemo() {
  const [bold, setBold] = useState(true);
  const [italic, setItalic] = useState(false);
  const [muted, setMuted] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <ButtonGroup label={t("Metin biçimi", "Text formatting")}>
        <ToggleButton size="sm" pressed={bold} onPressedChange={setBold} aria-label={t("Kalın", "Bold")} title={t("Kalın", "Bold")} className="px-2!">
          <BoldIcon />
        </ToggleButton>
        <ToggleButton size="sm" pressed={italic} onPressedChange={setItalic} aria-label={t("İtalik", "Italic")} title={t("İtalik", "Italic")} className="px-2!">
          <ItalicIcon />
        </ToggleButton>
      </ButtonGroup>
      <ToggleButton size="sm" pressed={muted} onPressedChange={setMuted}>
        {t("Sessize al", "Mute")}
      </ToggleButton>
      <p className={cn("text-sm", bold && "font-bold", italic && "italic")}>{t("Örnek metin", "Sample text")} {muted ? t("(sessizde)", "(muted)") : ""}</p>
    </div>
  );
}

/** İlerleme gösteren buton: yükleme sürerken dolar, bitince ✓ */
function ProgressDemo() {
  const [progress, setProgress] = useState<number | undefined>(undefined);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (progress === undefined) return;
    if (progress >= 1) {
      const t = window.setTimeout(() => {
        setProgress(undefined);
        setDone(true);
      }, 250);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => setProgress((p) => Math.min(1, (p ?? 0) + 0.08 + Math.random() * 0.08)), 180);
    return () => window.clearTimeout(t);
  }, [progress]);
  useEffect(() => {
    if (!done) return;
    const t = window.setTimeout(() => setDone(false), 1800);
    return () => window.clearTimeout(t);
  }, [done]);
  return (
    <>
      <Button
        progress={progress}
        loadingText={t("Yükleniyor", "Uploading")}
        success={done}
        successText={t("Yüklendi", "Uploaded")}
        leftIcon={<UploadIcon />}
        onClick={() => setProgress(0)}
      >
        {t("Dosyayı yükle", "Upload file")}
      </Button>
      <span className="text-sm text-fg-muted">{t("Buton soldan sağa dolar; yüzde yazının yanında görünür.", "The button fills left to right; the percentage shows next to the text.")}</span>
    </>
  );
}

/** Küçük, sık işlemlerde (kopyala) bildirim yerine butonun kendisi geri bildirim verir */
function CopyDemo() {
  // writeText bir Promise döndürür: buton ✓ "Kopyalandı" ya da ✕ "Kopyalanamadı" gösterir, state gerekmez
  const copy = (text: string) => navigator.clipboard.writeText(text);
  return (
    <>
      <Button variant="secondary" successText={t("Kopyalandı", "Copied")} errorText={t("Kopyalanamadı", "Couldn't copy")} onClick={() => copy(window.location.href)}>
        {t("Bağlantıyı kopyala", "Copy link")}
      </Button>
      <IconButton icon={<CopyIcon />} label={t("Kodu kopyala", "Copy code")} variant="secondary" onClick={() => copy(t("<Button>Kaydet</Button>", "<Button>Save</Button>"))} />
    </>
  );
}

/** Pasif butonun nedeni: odaklanınca / üzerine gelince / dokununca görünür, ekran okuyucu da okur */
function DisabledReasonDemo() {
  const { toast } = useToast();
  const [accepted, setAccepted] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-4">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-primary" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
        {t("Kullanım koşullarını kabul ediyorum", "I accept the terms of use")}
      </label>
      <Button
        disabled={!accepted}
        disabledReason={t("Önce kullanım koşullarını kabul edin", "Accept the terms of use first")}
        onClick={() => toast({ tone: "success", title: t("Hesap oluşturuldu", "Account created"), duration: 2500 })}
      >
        {t("Hesap oluştur", "Create account")}
      </Button>
      <span className="w-full text-sm text-fg-muted">{t("Tab ile butona gel: neden görünür. Kutuyu işaretleyince buton çalışır.", "Tab to the button: the reason appears. Check the box and the button works.")}</span>
    </div>
  );
}

/** Onaylı silme: ilk tıklama "Emin misin?", ikinci tıklama siler; 3 sn içinde basılmazsa vazgeçilir */
function ConfirmDemo() {
  const { toast } = useToast();
  const [projects, setProjects] = useState([t("Eski kampanya", "Old campaign"), t("Deneme projesi", "Test project")]);
  return (
    <ul className="flex w-full max-w-md flex-col divide-y divide-border rounded-card border border-border">
      {projects.length === 0 && (
        <li className="flex items-center justify-between gap-3 px-3 py-2 text-sm text-fg-muted">
          {t("Proje kalmadı.", "No projects left.")}
          <Button size="sm" variant="ghost" onClick={() => setProjects([t("Eski kampanya", "Old campaign"), t("Deneme projesi", "Test project")])}>
            {t("Geri yükle", "Restore")}
          </Button>
        </li>
      )}
      {projects.map((p) => (
        <li key={p} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
          {p}
          <ConfirmButton
            size="sm"
            leftIcon={<TrashIcon />}
            onConfirm={() => {
              setProjects((list) => list.filter((x) => x !== p));
              toast({ tone: "danger", title: t(`"${p}" kalıcı olarak silindi`, `"${p}" permanently deleted`), duration: 2500 });
            }}
          >
            {/* Görünen yazı "Kalıcı sil"; ekran okuyucu hangi projenin silineceğini de duyar */}
            {t("Kalıcı sil", "Delete permanently")}<span className="sr-only"> {p}</span>
          </ConfirmButton>
        </li>
      ))}
    </ul>
  );
}

/** Bağlantı olarak buton: href verilince <a> çizilir (sağ tık → yeni sekmede aç çalışır) */
function LinkDemo() {
  return (
    <>
      <Button href="#toast" variant="secondary" rightIcon={<ArrowIcon />}>
        {t("Toast bölümüne git", "Go to the Toast section")}
      </Button>
      <Button href="#toast" variant="ghost" disabled disabledReason={t("Bu bağlantı şu an kapalı", "This link is currently disabled")}>
        {t("Kapalı bağlantı", "Disabled link")}
      </Button>
    </>
  );
}

/** Satır işlemleri: yalnızca ikonlu butonlar */
function IconButtonDemo() {
  const { toast } = useToast();
  const [refreshing, setRefreshing] = useState(false);
  return (
    <>
      <IconButton icon={<EditIcon />} label={t("Düzenle", "Edit")} onClick={() => toast({ title: t("Düzenle", "Edit"), duration: 2000 })} />
      <IconButton icon={<TrashIcon />} label={t("Sil", "Delete")} variant="danger" onClick={() => toast({ tone: "danger", title: t("Silindi", "Deleted"), duration: 2000 })} />
      <IconButton
        icon={<RefreshIcon />}
        label={t("Yenile", "Refresh")}
        variant="secondary"
        loading={refreshing}
        onClick={() => {
          setRefreshing(true);
          window.setTimeout(() => {
            setRefreshing(false);
            toast({ tone: "success", title: t("Liste yenilendi", "List refreshed"), duration: 2000 });
          }, 1000);
        }}
      />
      <IconButton icon={<EditIcon />} label={t("Düzenle (küçük)", "Edit (small)")} size="sm" />
      <IconButton icon={<EditIcon />} label={t("Düzenle (büyük)", "Edit (large)")} size="lg" variant="secondary" />
    </>
  );
}

/** Tek seçimli grup: Gün / Hafta / Ay */
function RangeDemo() {
  const [range, setRange] = useState("week");
  const labels: Record<string, string> = { day: t("bugün", "today"), week: t("bu hafta", "this week"), month: t("bu ay", "this month"), year: t("bu yıl", "this year") };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <ButtonGroup
        label={t("Zaman aralığı", "Time range")}
        value={range}
        onValueChange={setRange}
        options={[
          { value: "day", label: t("Gün", "Day") },
          { value: "week", label: t("Hafta", "Week") },
          { value: "month", label: t("Ay", "Month") },
          { value: "year", label: t("Yıl", "Year"), disabled: true },
        ]}
      />
      <span className="text-sm text-fg-muted" aria-live="polite">
        {t("Gösterilen", "Showing")}: {labels[range]}
      </span>
    </div>
  );
}

/** Eylem grubu: birbirine yapışık butonlar */
function ActionGroupDemo() {
  const { toast } = useToast();
  const say = (t: string) => () => toast({ title: t, duration: 2000 });
  return (
    <ButtonGroup label={t("Belge işlemleri", "Document actions")}>
      <Button variant="secondary" onClick={say(t("Kopyalandı", "Copied"))}>{t("Kopyala", "Copy")}</Button>
      <Button variant="secondary" onClick={say(t("Taşındı", "Moved"))}>{t("Taşı", "Move")}</Button>
      <Button variant="secondary" onClick={say(t("Arşivlendi", "Archived"))}>{t("Arşivle", "Archive")}</Button>
    </ButtonGroup>
  );
}

/** Kontrollerdeki değerlerle çizilen önizleme butonu; href doluysa bağlantı hâli */
function ButtonPreview({ values, onPress }: { values: Values; onPress: (title: string) => () => void }) {
  const common = {
    variant: values.variant as ButtonVariant,
    size: values.size as ButtonSize,
    loading: values.loading as boolean,
    loadingText: (values.loadingText as string) || undefined,
    success: values.success as boolean,
    successText: (values.successText as string) || undefined,
    error: values.error as boolean,
    errorText: (values.errorText as string) || undefined,
    progress: values.progress === t("yok", "none") ? undefined : Number(values.progress),
    shortcut: (values.shortcut as string) || undefined,
    disabled: values.disabled as boolean,
    disabledReason: (values.disabledReason as string) || undefined,
    fullWidth: values.fullWidth as boolean,
    leftIcon: values.leftIcon ? <PlusIcon /> : undefined,
    children: values.children as string,
  };
  const href = values.href as string;
  if (href) {
    // Önizlemedeki bağlantı sayfadan çıkarmasın: tıklama yalnızca nereye gideceğini söyler
    return (
      <Button
        {...common}
        href={href}
        onClick={(e: MouseEvent<HTMLElement>) => {
          e.preventDefault();
          onPress(t(`Bağlantı: ${href} adresine giderdi`, `Link: would go to ${href}`))();
        }}
      />
    );
  }
  return <Button {...common} onClick={onPress(t(`"${values.children}" tıklandı`, `"${values.children}" clicked`))} />;
}

function ButtonSection() {
  const { toast } = useToast();
  const [values, setValues] = useUrlValues("button", buttonControls, buttonDefaults);
  const say = (title: string) => () => toast({ title, duration: 2000 });
  return (
    <ComponentSection
      id="button"
      title="Button"
      description={t("Kullanıcının bir eylem başlatması için. Dört varyant, üç boyut; loading, success, error, progress ve disabled durumlarını destekler; onClick async ise bu durumları kendisi yönetir. Klavye kısayolu alabilir. Pasifse nedenini söyleyebilir (disabledReason). href verilince bağlantı (<a>) olarak çizilir. Geri alınamaz işlemler için iki adımlı ConfirmButton vardır.", "Lets the user start an action. Four variants, three sizes; supports loading, success, error, progress and disabled states, and manages them itself when onClick is async. Can take a keyboard shortcut. When disabled it can say why (disabledReason). Renders as a link (<a>) when given href. For irreversible actions there is a two-step ConfirmButton.")}
      controls={buttonControls}
      values={values}
      defaults={buttonDefaults}
      onValuesChange={setValues}
      preview={
        <div className={cn(values.fullWidth && "w-full max-w-sm")}>
          <ButtonPreview values={values} onPress={say} />
        </div>
      }
      code={buttonCode(values)}
      guidance={{
        use: [
          t("Bir işlemi başlatmak için: kaydet, gönder, sil, aç.", "To start an action: save, send, delete, open."),
          t("Sayfadaki en önemli işlem için primary; ikincil işlemler için secondary veya ghost.", "primary for the most important action on the page; secondary or ghost for the rest."),
          t("Geri alınamaz işlemler için danger; tek tıkla yanlışlıkla yapılmasın diye ConfirmButton (ör. kalıcı sil).", "danger for irreversible actions; ConfirmButton so they aren't done by a single accidental click (e.g. delete permanently)."),
          t("Küçük, sık işlemlerin sonucunu (kopyalandı) bildirim yerine butonun kendisinde göstermek için success.", "success to show the result of small, frequent actions (copied) on the button itself instead of a notification."),
          t("Bir koşul sağlanana kadar kullanılamayan buton için disabled + disabledReason (neden söylenir).", "disabled + disabledReason for a button that can't be used until a condition is met (the reason is told)."),
          t("Sunucuya giden işlemlerde onClick'ten Promise döndür: yükleniyor, başarı ve hata durumlarını buton kendisi gösterir.", "For server actions return a Promise from onClick: the button shows loading, success and error by itself."),
          t("Sık kullanılan ana işlem için (kaydet, ara) shortcut; bir şeyi açıp kapatmak için ToggleButton.", "shortcut for frequent main actions (save, search); ToggleButton to switch something on and off."),
          t("Buton görünümünde ama başka sayfaya götüren öğe için href (bağlantı olarak çizilir).", "href for something that looks like a button but goes to another page (renders as a link)."),
          t("Yer darsa ve ikon herkesçe biliniyorsa IconButton (düzenle, sil, yenile).", "IconButton when space is tight and the icon is universally known (edit, delete, refresh)."),
          t("Aynı konuya ait birkaç seçenekten biri seçilecekse ButtonGroup (Gün / Hafta / Ay).", "ButtonGroup to pick one of a few related options (Day / Week / Month)."),
        ],
        avoid: [
          t("Başka bir sayfaya gitmek için onClick ile yönlendirme: href ver, sağ tık → yeni sekmede aç da çalışsın.", "Navigating to another page with onClick: use href so right-click → open in new tab works too."),
          t("Aynı alanda birden fazla primary buton: kullanıcı asıl işlemin hangisi olduğunu anlayamaz.", "More than one primary button in the same area: the user can't tell which is the main action."),
          t("Etiketsiz ikon butonu: IconButton'da label zorunlu, ekran okuyucu onu okur.", "Icon buttons without a label: label is required on IconButton, screen readers read it."),
          t("Butonu pasif yapıp nedenini söylememek: disabledReason ver.", "Disabling a button without saying why: set disabledReason."),
          t("Uzun işlemlerde loading olmadan bırakmak: kullanıcı tekrar tekrar tıklar.", "Leaving long actions without loading: the user keeps clicking."),
          t("Geri alınabilen işlemde ConfirmButton: gereksiz ikinci tık; işlemi yap, bildirimde \"Geri al\" sun.", "ConfirmButton for undoable actions: a needless second click; just do it and offer \"Undo\" in a notification."),
          t("ToggleButton'ın yazısını duruma göre değiştirmek (\"Sessize al\" → \"Sesi aç\"): ekran okuyucu hem yazıyı hem durumu okur, kafa karıştırır.", "Changing a ToggleButton's text with its state (\"Mute\" → \"Unmute\"): screen readers read both the text and the state, which is confusing."),
          t("Tarayıcının bilinen kısayollarını (Ctrl+T, Ctrl+W) ezmek: kullanıcı sekmeyi açıp kapatamaz olur.", "Overriding well-known browser shortcuts (Ctrl+T, Ctrl+W): the user can no longer open or close tabs."),
        ],
      }}
      examples={[
        {
          title: t("Varyantlar", "Variants"),
          code: `<Button>Primary</Button>\n<Button variant="secondary">Secondary</Button>\n<Button variant="ghost">Ghost</Button>\n<Button variant="danger">Danger</Button>`,
          content: (
            <>
              <Button onClick={say(t("Primary: sayfadaki asıl eylem", "Primary: the main action on the page"))}>Primary</Button>
              <Button variant="secondary" onClick={say(t("Secondary: ikincil eylem", "Secondary: a secondary action"))}>Secondary</Button>
              <Button variant="ghost" onClick={say(t("Ghost: sade, düşük öncelikli eylem", "Ghost: a plain, low-priority action"))}>Ghost</Button>
              <Button variant="danger" onClick={say(t("Danger: geri alınamaz eylem", "Danger: an irreversible action"))}>Danger</Button>
            </>
          ),
        },
        {
          title: t("Boyutlar", "Sizes"),
          code: t(`<Button size="sm">Küçük</Button>\n<Button size="md">Orta</Button>\n<Button size="lg">Büyük</Button>`, `<Button size="sm">Small</Button>\n<Button size="md">Medium</Button>\n<Button size="lg">Large</Button>`),
          content: (
            <>
              <Button size="sm" onClick={say("sm: 32 px")}>{t("Küçük", "Small")}</Button>
              <Button size="md" onClick={say("md: 40 px")}>{t("Orta", "Medium")}</Button>
              <Button size="lg" onClick={say("lg: 48 px")}>{t("Büyük", "Large")}</Button>
            </>
          ),
        },
        {
          title: t("Durumlar: loading ve disabled", "States: loading and disabled"),
          code: t(`<Button loading>Kaydediliyor</Button>\n<Button disabled>Pasif</Button>\n<Button variant="secondary" disabled>Pasif ikincil</Button>`, `<Button loading>Saving</Button>\n<Button disabled>Disabled</Button>\n<Button variant="secondary" disabled>Disabled secondary</Button>`),
          content: (
            <>
              <Button loading>{t("Kaydediliyor", "Saving")}</Button>
              <Button disabled>{t("Pasif", "Disabled")}</Button>
              <Button variant="secondary" disabled>{t("Pasif ikincil", "Disabled secondary")}</Button>
            </>
          ),
        },
        {
          title: t("İkonlu", "With icons"),
          code: t(`<Button leftIcon={<PlusIcon />}>Yeni ekle</Button>\n<Button variant="secondary" rightIcon={<ArrowIcon />}>Devam et</Button>`, `<Button leftIcon={<PlusIcon />}>Add new</Button>\n<Button variant="secondary" rightIcon={<ArrowIcon />}>Continue</Button>`),
          content: (
            <>
              <Button leftIcon={<PlusIcon />} onClick={say(t("Yeni kayıt", "New record"))}>{t("Yeni ekle", "Add new")}</Button>
              <Button variant="secondary" rightIcon={<ArrowIcon />} onClick={say(t("Sonraki adım", "Next step"))}>{t("Devam et", "Continue")}</Button>
            </>
          ),
        },
        { title: t("Kendi kendini yöneten buton: onClick async ise yükleniyor → ✓ ya da ✕ (state gerekmez)", "Self-managing button: if onClick is async, loading → ✓ or ✕ (no state needed)"), content: <SaveDemo />, code: t(`<Button
  loadingText="Kaydediliyor…"
  successText="Kaydedildi"
  errorText="Kaydedilemedi"
  onClick={async () => {
    await api.save(form); // hata fırlatırsa buton ✕ gösterir
  }}
>
  Değişiklikleri kaydet
</Button>`, `<Button
  loadingText="Saving…"
  successText="Saved"
  errorText="Couldn't save"
  onClick={async () => {
    await api.save(form); // if it throws, the button shows ✕
  }}
>
  Save changes
</Button>`) },
        { title: t("Başarı geri bildirimi: kopyala → ✓ kopyalandı (bildirim açmadan)", "Success feedback: copy → ✓ copied (without a notification)"), content: <CopyDemo />, code: t(`// writeText Promise döndürür: ✓ ya da ✕ kendiliğinden gösterilir
<Button
  variant="secondary"
  successText="Kopyalandı"
  errorText="Kopyalanamadı"
  onClick={() => navigator.clipboard.writeText(url)}
>
  Bağlantıyı kopyala
</Button>`, `// writeText returns a Promise: ✓ or ✕ is shown automatically
<Button
  variant="secondary"
  successText="Copied"
  errorText="Couldn't copy"
  onClick={() => navigator.clipboard.writeText(url)}
>
  Copy link
</Button>`) },
        { title: t("Nedenini söyleyen pasif buton (disabledReason)", "Disabled button that says why (disabledReason)"), content: <DisabledReasonDemo />, code: t(`<Button
  disabled={!accepted}
  disabledReason="Önce kullanım koşullarını kabul edin"
  onClick={createAccount}
>
  Hesap oluştur
</Button>`, `<Button
  disabled={!accepted}
  disabledReason="Accept the terms of use first"
  onClick={createAccount}
>
  Create account
</Button>`) },
        { title: t("ConfirmButton: iki adımlı onay (3 sn içinde tekrar bas; Esc veya dışarı tıklayınca vazgeçilir)", "ConfirmButton: two-step confirmation (press again within 3 s; Esc or clicking outside cancels)"), content: <ConfirmDemo />, code: t(`<ConfirmButton size="sm" leftIcon={<TrashIcon />} onConfirm={() => deleteProject(id)}>
  Kalıcı sil
</ConfirmButton>`, `<ConfirmButton size="sm" leftIcon={<TrashIcon />} onConfirm={() => deleteProject(id)}>
  Delete permanently
</ConfirmButton>`) },
        { title: t("Bağlantı olarak buton (href → <a>)", "Button as a link (href → <a>)"), content: <LinkDemo />, code: t(`<Button href="/ayarlar" variant="secondary" rightIcon={<ArrowIcon />}>
  Ayarlara git
</Button>
<Button href="/rapor" disabled disabledReason="Rapor henüz hazır değil">
  Raporu aç
</Button>`, `<Button href="/settings" variant="secondary" rightIcon={<ArrowIcon />}>
  Go to settings
</Button>
<Button href="/report" disabled disabledReason="The report isn't ready yet">
  Open report
</Button>`) },
        { title: t("Klavye kısayolu (shortcut): Ctrl+S / ⌘S", "Keyboard shortcut (shortcut): Ctrl+S / ⌘S"), content: <ShortcutDemo />, code: t(`// Mod = Mac'te ⌘, diğerlerinde Ctrl
<Button shortcut="Mod+S" onClick={save}>Kaydet</Button>`, `// Mod = ⌘ on Mac, Ctrl elsewhere
<Button shortcut="Mod+S" onClick={save}>Save</Button>`) },
        { title: t("ToggleButton: aç/kapa (yazı değişmez, durum \"basılı\" olarak okunur)", "ToggleButton: on/off (text doesn't change, state is read as \"pressed\")"), content: <ToggleDemo />, code: t(`const [bold, setBold] = useState(false);

<ToggleButton pressed={bold} onPressedChange={setBold} aria-label="Kalın">
  <BoldIcon />
</ToggleButton>

// durumu kendisi tutsun:
<ToggleButton defaultPressed>Sessize al</ToggleButton>`, `const [bold, setBold] = useState(false);

<ToggleButton pressed={bold} onPressedChange={setBold} aria-label="Bold">
  <BoldIcon />
</ToggleButton>

// let it keep its own state:
<ToggleButton defaultPressed>Mute</ToggleButton>`) },
        { title: t("İlerleme gösteren buton (progress)", "Button with progress (progress)"), content: <ProgressDemo />, code: t(`const [progress, setProgress] = useState<number>();

<Button progress={progress} loadingText="Yükleniyor" onClick={() => upload(file, setProgress)}>
  Dosyayı yükle
</Button>
// yükleme ilerledikçe setProgress(0.4)…, bitince setProgress(undefined)`, `const [progress, setProgress] = useState<number>();

<Button progress={progress} loadingText="Uploading" onClick={() => upload(file, setProgress)}>
  Upload file
</Button>
// as the upload progresses setProgress(0.4)…, when done setProgress(undefined)`) },
        { title: t("IconButton: yalnızca ikon (label zorunlu, üzerine gelince ipucu)", "IconButton: icon only (label required, tooltip on hover)"), content: <IconButtonDemo />, code: t(`<IconButton icon={<EditIcon />} label="Düzenle" />
<IconButton icon={<TrashIcon />} label="Sil" variant="danger" />
<IconButton icon={<RefreshIcon />} label="Yenile" variant="secondary" onClick={refresh} />`, `<IconButton icon={<EditIcon />} label="Edit" />
<IconButton icon={<TrashIcon />} label="Delete" variant="danger" />
<IconButton icon={<RefreshIcon />} label="Refresh" variant="secondary" onClick={refresh} />`) },
        { title: t("ButtonGroup: tek seçim (ok tuşlarıyla gezilir, pasif seçenek atlanır)", "ButtonGroup: single choice (arrow keys move, disabled options are skipped)"), content: <RangeDemo />, code: t(`const [range, setRange] = useState("week");

<ButtonGroup
  label="Zaman aralığı"
  value={range}
  onValueChange={setRange}
  options={[
    { value: "day", label: "Gün" },
    { value: "week", label: "Hafta" },
    { value: "month", label: "Ay" },
    { value: "year", label: "Yıl", disabled: true },
  ]}
/>`, `const [range, setRange] = useState("week");

<ButtonGroup
  label="Time range"
  value={range}
  onValueChange={setRange}
  options={[
    { value: "day", label: "Day" },
    { value: "week", label: "Week" },
    { value: "month", label: "Month" },
    { value: "year", label: "Year", disabled: true },
  ]}
/>`) },
        { title: t("ButtonGroup: yapışık eylem butonları", "ButtonGroup: attached action buttons"), content: <ActionGroupDemo />, code: t(`<ButtonGroup label="Belge işlemleri">
  <Button variant="secondary">Kopyala</Button>
  <Button variant="secondary">Taşı</Button>
  <Button variant="secondary">Arşivle</Button>
</ButtonGroup>`, `<ButtonGroup label="Document actions">
  <Button variant="secondary">Copy</Button>
  <Button variant="secondary">Move</Button>
  <Button variant="secondary">Archive</Button>
</ButtonGroup>`) },
      ]}
      props={[
        { name: "variant", type: '"primary" | "secondary" | "ghost" | "danger"', default: '"primary"', description: t("Görsel stil", "Visual style") },
        { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: t("Yükseklik ve yazı boyutu", "Height and font size") },
        { name: "loading", type: "boolean", default: "false", description: t("Spinner gösterir, tıklamayı engeller, aria-busy ekler; yükleme öncesi genişlik korunur", "Shows a spinner, blocks clicks, adds aria-busy; keeps the width it had before loading") },
        { name: "loadingText", type: "ReactNode", description: t("Yüklenirken metnin yerine gösterilir (ör. \"Kaydediliyor…\")", "Shown instead of the text while loading (e.g. \"Saving…\")") },
        { name: "success", type: "boolean", default: "false", description: t("✓ ikonu gösterir (işlem bitti); genişlik korunur. Kısa süre sonra false yapmak sana kalır", "Shows a ✓ icon (done); width is kept. Setting it back to false shortly after is up to you") },
        { name: "successText", type: "ReactNode", description: t("success iken metnin yerine gösterilir (ör. \"Kaydedildi\"); değişiklik ekran okuyucuya duyurulur", "Shown instead of the text while success (e.g. \"Saved\"); the change is announced to screen readers") },
        { name: "onClick", type: "(e) => unknown", description: t("Promise döndürürse (async) buton kendini yönetir: sürerken yükleniyor, bitince ✓ (successText), hata olursa ✕ (errorText); başka state gerekmez", "If it returns a Promise (async) the button manages itself: loading while pending, ✓ when done (successText), ✕ on error (errorText); no other state needed") },
        { name: "error / errorText", type: "boolean, ReactNode", default: "false", description: t("✕ ikonu, kırmızı renk ve kısa sallanma (hareket azaltma tercihinde sallanmaz); errorText metnin yerine geçer", "✕ icon, red color and a short shake (no shake with reduced motion); errorText replaces the text") },
        { name: "feedbackDuration", type: "number (ms)", default: "1800", description: t("async onClick sonrası ✓ / ✕ ne kadar görünsün", "How long ✓ / ✕ stays visible after an async onClick") },
        { name: "onError", type: "(error) => void", description: t("async onClick hata verirse hatayla çağrılır (ör. hata izleme servisine gönder). Verilmezse hata konsola yazılır; sessizce kaybolmaz", "Called with the error if an async onClick fails (e.g. send it to an error tracker). If not set, the error is logged to the console; it never disappears silently") },
        { name: "progress", type: "number (0–1)", description: t("Buton soldan sağa dolar ve yüzdeyi gösterir; bu sürede tıklanamaz. Bitince undefined yap", "The button fills left to right and shows the percentage; it can't be clicked meanwhile. Set it to undefined when done") },
        { name: "shortcut", type: "string", description: t("Klavye kısayolu (ör. \"Mod+S\": Mac'te ⌘S, diğerlerinde Ctrl+S). Basılınca buton tıklanmış gibi çalışır; tuş etiketi görünür, ekran okuyucuya aria-keyshortcuts ile söylenir. Tek tuşlu kısayollar yazı yazarken çalışmaz", "Keyboard shortcut (e.g. \"Mod+S\": ⌘S on Mac, Ctrl+S elsewhere). Pressing it acts like a click; the key label is shown and told to screen readers via aria-keyshortcuts. Single-key shortcuts don't fire while typing") },
        { name: "disabled", type: "boolean", default: "false", description: t("Butonu pasif yapar", "Disables the button") },
        { name: "disabledReason", type: "string", description: t("Pasifliğin nedeni. Verilirse buton Tab ile odaklanabilir kalır ama çalışmaz; neden üzerine gelince, odaklanınca ve dokununca görünür, ekran okuyucuya açıklama olarak okunur", "Why it's disabled. If set, the button stays focusable with Tab but doesn't work; the reason shows on hover, focus and tap, and is read to screen readers as a description") },
        { name: "href", type: "string", description: t("Verilirse <a> çizilir (target, rel gibi bağlantı prop'ları da geçer). Pasifken href kaldırılır", "If set, renders an <a> (link props like target and rel pass through). href is removed while disabled") },
        { name: "leftIcon / rightIcon", type: "ReactNode", description: t("Metnin solunda / sağında ikon; loading iken sol ikonun yerini spinner, success iken ✓ alır", "Icon left / right of the text; while loading the spinner replaces the left icon, while success the ✓ does") },
        { name: "fullWidth", type: "boolean", default: "false", description: t("Genişliği %100 yapar", "Makes the width 100%") },
        { name: "type", type: '"button" | "submit" | "reset"', default: '"button"', description: t("Form içinde yanlışlıkla gönderim olmasın diye varsayılan button", "Defaults to button so it doesn't submit a form by accident") },
        { name: "...rest", type: "ButtonHTMLAttributes | AnchorHTMLAttributes", description: t("onClick, aria-* gibi tüm native prop'lar (href varsa bağlantınınkiler)", "All native props such as onClick and aria-* (the link's when href is set)") },
        { name: "ref", type: "Ref<HTMLButtonElement | HTMLAnchorElement>", description: t("Öğeye doğrudan erişim (ör. odak vermek)", "Direct access to the element (e.g. to focus it)") },
        { name: "buttonClasses()", type: "({ variant, size, fullWidth }) => string", description: t("Başka bir öğeye (ör. dosya seçen <label>) buton görünümü vermek için sınıflar", "Classes to give another element (e.g. a file-picking <label>) the button look") },
        { name: "<ConfirmButton onConfirm>", type: "() => void", description: t("İki adımlı buton: ilk tıklama onay ister, ikinci tıklama onConfirm'i çağırır. Çift tıklama sayılmaz", "Two-step button: the first click asks for confirmation, the second calls onConfirm. A double click doesn't count") },
        { name: "<ToggleButton pressed onPressedChange>", type: "boolean, (pressed) => void", description: t("Aç/kapa buton (ör. Kalın). Kontrolsüz kullanım için defaultPressed. Yazısı duruma göre değişmemeli; durum aria-pressed ile söylenir", "On/off button (e.g. Bold). defaultPressed for uncontrolled use. Its text shouldn't change with state; state is told via aria-pressed") },
        { name: "<ConfirmButton confirmText confirmTimeout>", type: "ReactNode, number", default: t('"Emin misin? Tekrar bas", 3000', '"Sure? Press again", 3000'), description: t("Onay beklerken yazı ve bekleme süresi (ms); süre dolunca, odak ayrılınca veya Esc ile vazgeçilir", "Text and wait time (ms) while awaiting confirmation; cancelled on timeout, blur or Esc") },
        { name: "<IconButton icon label>", type: "ReactNode, string", description: t("Kare, yalnızca ikonlu buton; label zorunlu (ekran okuyucu adı + ipucu). Varsayılan varyant ghost", "Square, icon-only button; label is required (screen reader name + tooltip). Default variant is ghost") },
        { name: "<ButtonGroup label>", type: "string", description: t("Grubun ekran okuyucu adı (zorunlu)", "Screen reader name of the group (required)") },
        { name: "<ButtonGroup options value onValueChange>", type: "{ value, label, disabled? }[]", description: t("Verilirse tek seçimli grup (radyo grubu); verilmezse içindeki Button'lar yapışık dizilir", "If set, a single-choice group (radio group); otherwise the Buttons inside are laid out attached") },
      ]}
    />
  );
}

/* ---------- Toast ---------- */

const toastControls: Control[] = [
  { name: "tone", type: "select", options: ["info", "success", "warning", "danger", "loading"], hint: t("Renk ve ikon; danger ekran okuyucuya hemen okunur; loading spinner gösterir", "Color and icon; danger is read immediately by screen readers; loading shows a spinner") },
  { name: "title", type: "text", hint: t("Başlık (zorunlu)", "Title (required)") },
  { name: "description", type: "text", hint: t("Başlığın altındaki ikinci satır (isteğe bağlı)", "Second line under the title (optional)") },
  { name: "duration", type: "select", options: ["2000", "4000", "8000", "0"], hint: t("Kaç ms sonra kapanır; 0 = kendiliğinden kapanmaz", "Closes after this many ms; 0 = never closes by itself") },
  { name: "action", type: "boolean", hint: t("\"Geri al\" gibi tek bir eylem düğmesi ekler", "Adds a single action button like \"Undo\"") },
  { name: "dismissible", type: "boolean", hint: t("Kapalıysa kullanıcı kapatamaz ve süreyle kapanmaz; yalnızca kod kapatır", "When off the user can't close it and it doesn't time out; only code closes it") },
  { name: "position", type: "select", options: ["bottom-right", "bottom-center", "bottom-left", "top-right", "top-center", "top-left"], hint: t("Bildirimlerin ekrandaki yeri (ToastProvider)", "Where notifications appear on screen (ToastProvider)") },
  { name: "stack", type: "boolean", hint: t("Yığın görünümü: bildirimler deste gibi durur, üzerine gelince açılır (ToastProvider)", "Stacked view: notifications sit like a deck and spread out on hover (ToastProvider)") },
];
const toastDefaults: Values = {
  tone: "success",
  title: t("Değişiklikler kaydedildi", "Changes saved"),
  description: t("Profil bilgilerin güncellendi.", "Your profile was updated."),
  duration: "4000",
  action: false,
  dismissible: true,
  position: "bottom-right",
  stack: false,
};

function toastCode(v: Values) {
  const a = [`tone: "${v.tone}"`, `title: "${v.title}"`];
  if (v.description) a.push(`description: "${v.description}"`);
  if (v.duration !== "4000") a.push(`duration: ${v.duration}`);
  if (v.action) a.push(t(`action: { label: "Geri al", onClick: undo }`, `action: { label: "Undo", onClick: undo }`));
  if (!v.dismissible) a.push("dismissible: false");
  const p = [v.position !== "bottom-right" && ` position="${v.position}"`, v.stack && " stack"].filter(Boolean).join("");
  const closeNote = v.dismissible ? "" : t(`\n\n// Sorun çözülünce kod kapatır\ndismiss(id);`, `\n\n// Code closes it once the problem is solved\ndismiss(id);`);
  return t(`// main.tsx (bir kez)\n<ToastProvider${p}>\n  <App />\n</ToastProvider>\n\n// herhangi bir bileşende\nconst { toast${v.dismissible ? "" : ", dismiss"} } = useToast();\n\n${v.dismissible ? "" : "const id = "}toast({\n  ${a.join(",\n  ")},\n});${closeNote}`, `// main.tsx (once)\n<ToastProvider${p}>\n  <App />\n</ToastProvider>\n\n// in any component\nconst { toast${v.dismissible ? "" : ", dismiss"} } = useToast();\n\n${v.dismissible ? "" : "const id = "}toast({\n  ${a.join(",\n  ")},\n});${closeNote}`);
}

function ToastTrigger({ v }: { v: Values }) {
  const { toast, dismissAll, dismiss } = useToast();
  const [lockedId, setLockedId] = useState<ToastId | null>(null);
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <Button
        onClick={() => {
          const id = toast({
            tone: v.tone as ToastTone,
            title: (v.title as string) || t("Bildirim", "Notification"),
            description: (v.description as string) || undefined,
            // Kapatılamayan bildirim süreyle de kapanmaz (yoksa kullanıcı kaçırırdı)
            duration: v.dismissible ? Number(v.duration) : 0,
            dismissible: v.dismissible as boolean,
            action: v.action ? { label: t("Geri al", "Undo"), onClick: () => toast({ title: t("Geri alındı", "Undone"), duration: 2000 }) } : undefined,
          });
          if (!v.dismissible) setLockedId(id);
        }}
      >
        {t("Toast göster", "Show toast")}
      </Button>
      {/* Kapatılamayan bildirimi kapatmanın tek yolu kod: önizlemede bunu bir düğme yapar */}
      {lockedId !== null && (
        <Button
          variant="secondary"
          onClick={() => {
            dismiss(lockedId);
            setLockedId(null);
          }}
        >
          {t("Kodla kapat", "Close by code")}
        </Button>
      )}
      {v.stack && (
        <Button
          variant="secondary"
          onClick={() => {
            dismissAll();
            [t("Yeni mesaj", "New message"), t("Yorum eklendi", "Comment added"), t("Dosya yüklendi", "File uploaded")].forEach((title, i) =>
              window.setTimeout(() => toast({ title, description: t("Desteyi açmak için üzerine gel.", "Hover to spread the deck."), duration: 8000 }), i * 150),
            );
          }}
        >
          {t("3 bildirimle dene", "Try with 3 notifications")}
        </Button>
      )}
    </div>
  );
}

function AllTones() {
  const { toast } = useToast();
  const items: { tone: ToastTone; label: string; title: string }[] = [
    { tone: "info", label: "Info", title: t("Yeni sürüm hazır", "New version ready") },
    { tone: "success", label: "Success", title: t("Kaydedildi", "Saved") },
    { tone: "warning", label: "Warning", title: t("Depolama %90 dolu", "Storage 90% full") },
    { tone: "danger", label: "Danger", title: t("Bağlantı koptu", "Connection lost") },
  ];
  return (
    <>
      {items.map((i) => (
        <Button key={i.tone} variant="secondary" size="sm" onClick={() => toast({ tone: i.tone, title: i.title })}>
          {i.label}
        </Button>
      ))}
    </>
  );
}

const sampleFiles = [t("Tasarım taslağı", "Design draft"), t("Toplantı notları", "Meeting notes"), t("Bütçe tablosu", "Budget sheet")];

/**
 * Silme + geri al + onClose: dosya önce "çöp kutusuna" gider. Bildirim "Geri al" DIŞINDA bir nedenle
 * kapanınca (süre, ×, kaydırma) silme kesinleşir. Gerçek uygulamada sunucuya silme isteği burada gider.
 */
function UndoDemo() {
  const { toast } = useToast();
  const [items, setItems] = useState(sampleFiles);
  const [log, setLog] = useState<string[]>([]);
  const remove = (name: string, index: number) => {
    setItems((p) => p.filter((x) => x !== name));
    toast({
      tone: "info",
      title: t(`"${name}" silindi`, `"${name}" deleted`),
      description: t("Sağa ya da sola kaydırarak da kapatabilirsin.", "You can also swipe it left or right to close it."),
      duration: 6000,
      action: {
        label: t("Geri al", "Undo"),
        countdown: true, // düğmede kalan saniye: "Geri al · 5"
        onClick: () =>
          setItems((p) => {
            const next = [...p];
            next.splice(Math.min(index, next.length), 0, name);
            return next;
          }),
      },
      onClose: (reason) =>
        setLog((p) =>
          [reason === "action" ? t(`"${name}" geri alındı`, `"${name}" restored`) : t(`"${name}" kalıcı olarak silindi (${TOAST_CLOSE_REASON_LABELS[reason]})`, `"${name}" permanently deleted (${TOAST_CLOSE_REASON_LABELS[reason]})`), ...p].slice(0, 4),
        ),
    });
  };
  return (
    <div className="flex w-full flex-wrap gap-4">
      <ul className="flex w-full max-w-sm flex-col divide-y divide-border rounded-card border border-border">
        {items.length === 0 && (
          <li className="flex items-center justify-between gap-3 px-3 py-2 text-sm text-fg-muted">
            {t("Liste boş.", "The list is empty.")}
            <Button size="sm" variant="ghost" onClick={() => setItems(sampleFiles)}>
              {t("Örnekleri geri yükle", "Restore the samples")}
            </Button>
          </li>
        )}
        {items.map((name, i) => (
          <li key={name} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            {name}
            <Button size="sm" variant="ghost" onClick={() => remove(name, i)} aria-label={t(`${name} sil`, `Delete ${name}`)}>
              {t("Sil", "Delete")}
            </Button>
          </li>
        ))}
      </ul>
      <div className="min-w-56 flex-1 text-sm">
        <p className="font-medium text-fg">{t("onClose kaydı", "onClose log")}</p>
        <ul className="mt-1 flex flex-col gap-0.5 text-fg-muted" aria-live="polite">
          {log.length === 0 ? <li>{t("Henüz yok. Bir dosyayı sil, sonra bildirimi kapat veya geri al.", "Nothing yet. Delete a file, then close the notification or undo.")}</li> : log.map((l, i) => <li key={`${l}-${i}`}>{l}</li>)}
        </ul>
      </div>
    </div>
  );
}

/** Sıra: aynı anda en fazla 4 görünür, fazlası sırada bekler */
function QueueDemo() {
  const { toast } = useToast();
  const [n, setN] = useState(0);
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          const start = n;
          for (let i = 1; i <= 6; i++) toast({ title: t(`Bildirim ${start + i}`, `Notification ${start + i}`), description: i > 4 ? t("Sıradaydı; biri kapanınca göründü.", "Was queued; showed up when one closed.") : undefined, duration: 3000 });
          setN(start + 6);
        }}
      >
        {t("6 bildirim gönder", "Send 6 notifications")}
      </Button>
      <span className="text-sm text-fg-muted">{t("İlk 4'ü görünür, kalanı \"+2 bildirim sırada\" olarak bekler; hiçbiri kaybolmaz.", "The first 4 show, the rest wait as \"+2 more queued\"; none get lost.")}</span>
    </>
  );
}

/** toast.promise: tek çağrıyla "Kaydediliyor…" → "Kaydedildi" / "Kaydedilemedi" */
function PromiseDemo() {
  const { promise } = useToast();
  const [busy, setBusy] = useState(false);
  const run = (fail: boolean) => {
    setBusy(true);
    const job = new Promise<string>((resolve, reject) =>
      window.setTimeout(() => (fail ? reject(new Error(t("Sunucuya ulaşılamadı", "Couldn't reach the server"))) : resolve(t("Profil", "Profile"))), 1500),
    );
    promise(job, {
      loading: t("Kaydediliyor…", "Saving…"),
      success: (name) => t(`${name} kaydedildi`, `${name} saved`),
      error: (e) => t(`Kaydedilemedi: ${(e as Error).message}`, `Couldn't save: ${(e as Error).message}`),
    })
      .catch(() => {})
      .finally(() => setBusy(false));
  };
  return (
    <>
      <Button loading={busy} onClick={() => run(false)}>
        {t("Başarılı işlem", "Successful action")}
      </Button>
      <Button variant="secondary" disabled={busy} onClick={() => run(true)}>
        {t("Hatalı işlem", "Failing action")}
      </Button>
    </>
  );
}

/** Aynı id: kaç kez basılırsa basılsın tek bildirim kalır, içeriği güncellenir */
function DedupeDemo() {
  const { toast } = useToast();
  const [count, setCount] = useState(0);
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          const n = count + 1;
          setCount(n);
          toast({ id: "baglanti", tone: "warning", title: t("Bağlantı yavaş", "Connection is slow"), description: t("Yeni bildirim açılmadı; bu güncellendi, kaç kez geldiği yanında yazıyor.", "No new notification opened; this one was updated, and shows how many times it arrived.") });
        }}
      >
        {t("Aynı uyarıyı tekrar gönder", "Send the same warning again")}
      </Button>
      <span className="text-sm text-fg-muted">{t("Basılma sayısı", "Times pressed")}: {count}</span>
    </>
  );
}

function DismissAllDemo() {
  const { toast, dismissAll } = useToast();
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => [t("Yeni mesaj", "New message"), t("Yorum eklendi", "Comment added"), t("Dosya yüklendi", "File uploaded")].forEach((t) => toast({ title: t, duration: 0 }))}
      >
        {t("3 kalıcı bildirim aç", "Open 3 persistent notifications")}
      </Button>
      <Button variant="ghost" onClick={dismissAll}>
        {t("Tümünü kapat", "Dismiss all")}
      </Button>
      <span className="text-sm text-fg-muted">
        {lang === "en" ? (
          <>
            Keyboard: <kbd className="rounded border border-border px-1">F8</kbd> jumps to notifications, <kbd className="rounded border border-border px-1">Esc</kbd> closes the focused one.
          </>
        ) : (
          <>
            Klavye: <kbd className="rounded border border-border px-1">F8</kbd> bildirimlere atlar, <kbd className="rounded border border-border px-1">Esc</kbd> odaktaki bildirimi kapatır.
          </>
        )}
      </span>
    </>
  );
}

/**
 * Kapatılamayan önemli bildirim: bağlantı koptukça ekranda kalır (× yok, süre yok, kaydırılamaz).
 * Bağlantı gelince AYNI bildirim güncellenir ve normal bir bildirime dönüp kendiliğinden kapanır.
 */
function ConnectionDemo() {
  const { toast, update } = useToast();
  const [online, setOnline] = useState(true);
  return (
    <>
      <Button
        variant={online ? "secondary" : "primary"}
        onClick={() => {
          if (online) {
            toast({ id: "connection", tone: "danger", title: t("Bağlantı koptu", "Connection lost"), description: t("Yeniden bağlanılıyor… Değişikliklerin bu cihazda saklanıyor.", "Reconnecting… Your changes are kept on this device."), dismissible: false });
          } else {
            update("connection", { tone: "success", title: t("Bağlantı geri geldi", "Back online"), description: t("Değişikliklerin gönderildi.", "Your changes were sent."), dismissible: true });
          }
          setOnline(!online);
        }}
      >
        {online ? t("Bağlantıyı kopar", "Go offline") : t("Bağlantıyı geri getir", "Go back online")}
      </Button>
      <span className="text-sm text-fg-muted" aria-live="polite">
        {t("Durum", "Status")}: {online ? t("çevrimiçi", "online") : t("çevrimdışı (bildirim kapatılamaz, \"Tümünü kapat\" da dokunmaz)", "offline (the notification can't be closed, \"Dismiss all\" doesn't touch it either)")}
      </span>
    </>
  );
}

/** Yığın görünümü: kendi Provider'ı (stack) ile, sayfadaki diğer bildirimlerle karışmasın diye üstte ortada */
function StackDemoButtons() {
  const { toast } = useToast();
  const [n, setN] = useState(0);
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          const titles = [t("Ayşe bir yorum yaptı", "Ayşe left a comment"), t("Rapor hazır", "Report ready"), t("Yeni üye katıldı", "A new member joined"), t("Yedekleme tamamlandı", "Backup completed")];
          titles.forEach((title, i) =>
            window.setTimeout(() => toast({ title: `${title} (${n + i + 1})`, tone: i === 1 ? "success" : "info", duration: 8000 }), i * 200),
          );
          setN(n + titles.length);
        }}
      >
        {t("4 bildirim gönder (üstte)", "Send 4 notifications (top)")}
      </Button>
      <span className="text-sm text-fg-muted">{t("Deste üstte ortada belirir; üzerine gel, Tab ile gir ya da dokun: açılır ve süreler durur.", "The deck appears top center; hover, Tab into it or tap: it spreads out and the timers pause.")}</span>
    </>
  );
}
function StackDemo() {
  return (
    <ToastProvider stack position="top-center" label={t("Yığın örneği bildirimleri", "Stack example notifications")} hotkey={false}>
      <StackDemoButtons />
    </ToastProvider>
  );
}

/** Sekme gizliyken süre işlemez: bildirimi gönder, başka sekmeye geç, dön */
function HiddenTabDemo() {
  const { toast } = useToast();
  return (
    <>
      <Button variant="secondary" onClick={() => toast({ title: t("Sen yokken geldi", "Arrived while you were away"), description: t("Başka sekmedeyken süre işlemedi; hâlâ buradayım.", "The timer didn't run while you were in another tab; I'm still here."), duration: 5000 })}>
        {t("5 sn'lik bildirim gönder", "Send a 5 s notification")}
      </Button>
      <span className="text-sm text-fg-muted">{t("Gönderdikten hemen sonra başka sekmeye geç, birkaç saniye bekle, geri dön: bildirim hâlâ duruyor.", "Right after sending, switch to another tab, wait a few seconds, come back: the notification is still there.")}</span>
    </>
  );
}

/** İlerleme bildirimi: dolan çubuk; bitince başarıya döner ve kendiliğinden kapanır */
function ProgressToastDemo() {
  const { toast, update } = useToast();
  const [busy, setBusy] = useState(false);
  const run = () => {
    setBusy(true);
    const id = toast({ tone: "loading", title: t("rapor.pdf yükleniyor", "Uploading report.pdf"), progress: 0 });
    let value = 0;
    const timer = window.setInterval(() => {
      value = Math.min(1, value + 0.06 + Math.random() * 0.1);
      if (value < 1) {
        update(id, { progress: value });
        return;
      }
      window.clearInterval(timer);
      update(id, { tone: "success", title: t("rapor.pdf yüklendi", "report.pdf uploaded"), progress: undefined });
      setBusy(false);
    }, 300);
  };
  return (
    <>
      <Button variant="secondary" loading={busy} onClick={run}>
        {t("Dosya yükle (bildirimle)", "Upload file (with notification)")}
      </Button>
      <span className="text-sm text-fg-muted">{t("Bildirimde dolan çubuk ve yüzde; yükleme sürerken kendiliğinden kapanmaz.", "A filling bar and percentage in the notification; it doesn't close by itself while uploading.")}</span>
    </>
  );
}

/** İki eylem: ana eylem vurgulu, ikincisi sönük */
function TwoActionsDemo() {
  const { toast } = useToast();
  const [answer, setAnswer] = useState<string | null>(null);
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setAnswer(null);
          toast({
            title: t("Ayşe seni \"Kampanya\" projesine davet etti", "Ayşe invited you to the \"Campaign\" project"),
            duration: 10000,
            action: { label: t("Katıl", "Join"), onClick: () => setAnswer(t("Katıldın", "You joined")) },
            secondaryAction: { label: t("Reddet", "Decline"), onClick: () => setAnswer(t("Reddettin", "You declined")) },
          });
        }}
      >
        {t("Davet bildirimi göster", "Show invite notification")}
      </Button>
      <span className="text-sm text-fg-muted" aria-live="polite">
        {answer ?? t("Henüz yanıt yok", "No answer yet")}
      </span>
    </>
  );
}

function ToastSection() {
  const [values, setValues] = useUrlValues("toast", toastControls, toastDefaults);
  return (
    <ComponentSection
      id="toast"
      title="Toast"
      description={t("İşlem sonucu gibi kısa, akışı bölmeyen bildirimler. Uygulama bir kez <ToastProvider> ile sarılır, sonra her yerden useToast() ile çağrılır. Süre dolunca kendiliğinden kapanır; × ile, Esc ile ya da telefonda yana kaydırarak kapatılır; fare üzerindeyken ve sekme arka plandayken süre durur. Aynı anda en fazla 4 tane görünür, fazlası sırada bekler. İstenirse deste gibi yığılır; kapananlar geçmişte okunabilir.", "Short, non-blocking notifications such as the result of an action. Wrap the app once in <ToastProvider>, then call useToast() from anywhere. Closes by itself when time runs out; can be closed with ×, Esc or by swiping on phones; the timer pauses on hover and while the tab is in the background. At most 4 show at once, the rest wait in a queue. Can optionally stack like a deck; closed ones can be read in the history.")}
      controls={toastControls}
      values={values}
      defaults={toastDefaults}
      onValuesChange={setValues}
      // Konum Provider'a ait olduğu için önizleme kendi Provider'ını kullanır
      preview={
        <ToastProvider position={values.position as ToastPosition} stack={values.stack as boolean} label={t("Önizleme bildirimleri", "Preview notifications")}>
          <ToastTrigger v={values} />
        </ToastProvider>
      }
      code={toastCode(values)}
      guidance={{
        use: [
          t("Bir işlemin sonucunu kısa süreliğine bildirmek için: kaydedildi, davet gönderildi.", "To briefly report the result of an action: saved, invite sent."),
          t("Geri alınabilir işlemlerde \"Geri al\" eylemi sunmak için.", "To offer an \"Undo\" action for undoable actions."),
          t("Arka planda süren bir işlemi izlemek için (toast.promise: Kaydediliyor… → Kaydedildi).", "To track a background task (toast.promise: Saving… → Saved)."),
          t("Sürdükçe görünmesi gereken bir durum için dismissible: false (ör. bağlantı koptu); düzelince kod günceller.", "dismissible: false for a condition that must stay visible while it lasts (e.g. connection lost); code updates it once resolved."),
          t("Çok sayıda bildirim gelen ekranlarda stack (deste) ve kaçırılanlar için <ToastHistory />.", "stack (deck) on screens with many notifications, and <ToastHistory /> for missed ones."),
        ],
        avoid: [
          t("Kullanıcının mutlaka okuması gereken bilgi için süreli bildirim: kaybolur. dismissible: false ver ya da sayfada kalıcı uyarı göster.", "A timed notification for information the user must read: it disappears. Use dismissible: false or a persistent on-page alert."),
          t("Kullanıcının kendi kapatabileceği bildirimde dismissible: false: × olmadan ekranda takılı kalır, rahatsız eder.", "dismissible: false on a notification the user could close: it gets stuck on screen without ×, which is annoying."),
          t("Kullanıcıdan onay almak için (ör. \"Silmek istediğine emin misin?\"): onay penceresi kullan.", "Asking the user for confirmation (e.g. \"Are you sure you want to delete?\"): use a confirmation dialog."),
          t("Form alanı hatalarını göstermek için: hata, ilgili alanın hemen altında olmalı.", "Showing form field errors: the error belongs right under the field."),
          t("Aynı mesajı üst üste yığmak için: sabit bir id ver, mevcut bildirim güncellensin.", "Piling up the same message: give it a fixed id so the existing notification is updated."),
        ],
      }}
      examples={[
        { title: t("Tüm tonlar (üst üste en fazla 4 tane kalır)", "All tones (at most 4 stay on screen)"), content: <AllTones />, code: t(`toast({ tone: "info", title: "Yeni sürüm hazır" });
toast({ tone: "success", title: "Kaydedildi" });
toast({ tone: "warning", title: "Depolama %90 dolu" });
toast({ tone: "danger", title: "Bağlantı koptu" });`, `toast({ tone: "info", title: "New version ready" });
toast({ tone: "success", title: "Saved" });
toast({ tone: "warning", title: "Storage 90% full" });
toast({ tone: "danger", title: "Connection lost" });`) },
        { title: t("Geri alınabilir silme: \"Geri al\" + onClose ile kesinleştirme (bildirimi kaydırarak da kapatabilirsin)", "Undoable delete: \"Undo\" + finalizing with onClose (you can also swipe the notification away)"), content: <UndoDemo />, code: t(`toast({
  title: \`"\${name}" silindi\`,
  duration: 6000,
  action: { label: "Geri al", onClick: () => restore(name), countdown: true },
  onClose: (reason) => {
    // "Geri al"a basılmadıysa silme kesinleşir
    if (reason !== "action") deleteForever(name);
  },
});`, `toast({
  title: \`"\${name}" deleted\`,
  duration: 6000,
  action: { label: "Undo", onClick: () => restore(name), countdown: true },
  onClose: (reason) => {
    // if "Undo" wasn't pressed, the deletion becomes final
    if (reason !== "action") deleteForever(name);
  },
});`) },
        { title: t("toast.promise: işlem sürerken yükleniyor, bitince başarı veya hata", "toast.promise: loading while running, then success or error"), content: <PromiseDemo />, code: t(`const { promise } = useToast();

promise(api.save(profile), {
  loading: "Kaydediliyor…",
  success: (name) => \`\${name} kaydedildi\`,
  error: (e) => \`Kaydedilemedi: \${(e as Error).message}\`,
});`, `const { promise } = useToast();

promise(api.save(profile), {
  loading: "Saving…",
  success: (name) => \`\${name} saved\`,
  error: (e) => \`Couldn't save: \${(e as Error).message}\`,
});`) },
        { title: t("Tekrarı önleme: aynı id ile gönderilen bildirim yığılmaz, güncellenir ve kaç kez geldiği (×3) yazar", "Deduplication: a notification sent with the same id doesn't pile up; it's updated and shows how many times it arrived (×3)"), content: <DedupeDemo />, code: t(`// Aynı id: yeni bildirim açılmaz, mevcut güncellenir
toast({ id: "baglanti", tone: "warning", title: "Bağlantı yavaş" });`, `// Same id: no new notification, the existing one is updated
toast({ id: "connection-slow", tone: "warning", title: "Connection is slow" });`) },
        { title: t("Sıra: fazla bildirim atılmaz, sırada bekler", "Queue: extra notifications aren't dropped, they wait"), content: <QueueDemo />, code: t(`// Aynı anda en fazla 4 görünür; fazlası sırada bekler
<ToastProvider max={4}>
  <App />
</ToastProvider>`, `// At most 4 visible at once; the rest wait in the queue
<ToastProvider max={4}>
  <App />
</ToastProvider>`) },
        { title: t("Tümünü kapat ve klavye kısayolları", "Dismiss all and keyboard shortcuts"), content: <DismissAllDemo />, code: t(`const { dismissAll } = useToast();

<Button variant="ghost" onClick={dismissAll}>Tümünü kapat</Button>
// F8: bildirimlere atla · Esc: odaktakini kapat`, `const { dismissAll } = useToast();

<Button variant="ghost" onClick={dismissAll}>Dismiss all</Button>
// F8: jump to notifications · Esc: close the focused one`) },
        {
          title: t("İlerleme bildirimi (progress): yükleme sürerken dolar, bitince başarıya döner", "Progress notification (progress): fills while uploading, turns into success when done"),
          content: <ProgressToastDemo />,
          code: t(`const { toast, update } = useToast();

const id = toast({ tone: "loading", title: "rapor.pdf yükleniyor", progress: 0 });
update(id, { progress: 0.6 }); // ilerledikçe
update(id, { tone: "success", title: "rapor.pdf yüklendi", progress: undefined }); // bitince`, `const { toast, update } = useToast();

const id = toast({ tone: "loading", title: "Uploading report.pdf", progress: 0 });
update(id, { progress: 0.6 }); // as it progresses
update(id, { tone: "success", title: "report.pdf uploaded", progress: undefined }); // when done`),
        },
        {
          title: t("İki eylem: ana eylem vurgulu, ikincisi sönük (secondaryAction)", "Two actions: the main one emphasized, the second muted (secondaryAction)"),
          content: <TwoActionsDemo />,
          code: t(`toast({
  title: 'Ayşe seni "Kampanya" projesine davet etti',
  action: { label: "Katıl", onClick: join },
  secondaryAction: { label: "Reddet", onClick: decline },
});`, `toast({
  title: 'Ayşe invited you to the "Campaign" project',
  action: { label: "Join", onClick: join },
  secondaryAction: { label: "Decline", onClick: decline },
});`),
        },
        { title: t("Kapatılamayan önemli bildirim (dismissible: false): sorun çözülünce kod günceller", "Important notification that can't be closed (dismissible: false): code updates it once the problem is solved"), content: <ConnectionDemo />, code: t(`const { toast, update } = useToast();

// Bağlantı koptu: kullanıcı kapatamaz, süreyle de kapanmaz
toast({ id: "connection", tone: "danger", title: "Bağlantı koptu", dismissible: false });

// Bağlantı geldi: aynı bildirim normale döner ve kendiliğinden kapanır
update("connection", { tone: "success", title: "Bağlantı geri geldi", dismissible: true });`, `const { toast, update } = useToast();

// Connection lost: the user can't close it, and it doesn't time out
toast({ id: "connection", tone: "danger", title: "Connection lost", dismissible: false });

// Back online: the same notification goes back to normal and closes by itself
update("connection", { tone: "success", title: "Back online", dismissible: true });`) },
        { title: t("Yığın görünümü (stack): deste gibi durur, üzerine gelince açılır", "Stacked view (stack): sits like a deck, spreads out on hover"), content: <StackDemo />, code: `<ToastProvider stack position="top-center">
  <App />
</ToastProvider>` },
        { title: t("Sekme gizliyken süre durur", "The timer pauses while the tab is hidden"), content: <HiddenTabDemo />, code: t(`// Ek kod gerekmez: sekme arka plandayken süre kendiliğinden durur
toast({ title: "Sen yokken geldi", duration: 5000 });`, `// No extra code needed: the timer pauses by itself while the tab is in the background
toast({ title: "Arrived while you were away", duration: 5000 });`) },
        { title: t("Bildirim geçmişi: kapananlar burada. Başlıktaki zil de aynı listeyi açar ve kaçırılanları sayar", "Notification history: closed ones live here. The bell in the header opens the same list and counts missed ones"), content: <ToastHistory className="max-w-md" />, code: t(`<ToastHistory />

// ya da kendi arayüzünle:
const { entries, unread, markRead, clear } = useToastHistory();

// başlık için hazır zil (kaçırılan sayısı + açılır panel):
<ToastHistoryButton />`, `<ToastHistory />

// or with your own UI:
const { entries, unread, markRead, clear } = useToastHistory();

// ready-made bell for the header (missed count + dropdown panel):
<ToastHistoryButton />`) },
      ]}
      props={[
        { name: "tone", type: '"info" | "success" | "warning" | "danger" | "loading"', default: '"info"', description: t("Renk ve ikon; danger ekran okuyucuya hemen (alert) okunur; loading spinner gösterir ve kendiliğinden kapanmaz", "Color and icon; danger is read immediately (alert); loading shows a spinner and doesn't close by itself") },
        { name: "title", type: "ReactNode", description: t("Başlık (zorunlu)", "Title (required)") },
        { name: "description", type: "ReactNode", description: t("Başlığın altındaki ikinci satır", "Second line under the title") },
        { name: "duration", type: "number (ms)", default: "4000", description: t("Otomatik kapanma süresi; 0 = kalıcı. Alttaki ince çubuk kalan süreyi gösterir, fare üzerindeyken durur", "Auto-close time; 0 = persistent. The thin bar at the bottom shows the time left and pauses on hover") },
        { name: "action", type: "{ label; onClick; countdown? }", description: t("Ana eylem düğmesi (ör. Geri al); tıklanınca bildirim kapanır. countdown: true ise kalan saniye düğmede yazar (Geri al · 4)", "Main action button (e.g. Undo); clicking it closes the notification. With countdown: true the seconds left show on the button (Undo · 4)") },
        { name: "secondaryAction", type: "{ label; onClick }", description: t("İkinci, sönük eylem (ör. Reddet). Kapanış nedeni \"secondaryAction\"", "A second, muted action (e.g. Decline). Close reason is \"secondaryAction\"") },
        { name: "progress", type: "number (0–1)", description: t("Dolan çubuk ve yüzde; bu sürede süreyle kapanmaz. update(id, { progress }) ile ilerlet, bitince undefined yap", "A filling bar and percentage; it doesn't time out meanwhile. Advance it with update(id, { progress }), set undefined when done") },
        { name: t("(tekrar sayısı)", "(repeat count)"), type: t("otomatik", "automatic"), description: t("Aynı id ile tekrar gönderilen bildirimin başlığında ×N görünür; ekran okuyucu \"(N. kez)\" der", "×N appears in the title of a notification re-sent with the same id; screen readers say \"(N times)\"") },
        { name: "<ToastProvider position>", type: '"top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right"', default: '"bottom-right"', description: t("Bildirimlerin ekrandaki yeri", "Where notifications appear on screen") },
        { name: "onClose", type: "(reason) => void", description: t("Kapanınca bir kez çağrılır. reason: timeout, close, action, swipe, escape, dismiss, dismissAll", "Called once on close. reason: timeout, close, action, swipe, escape, dismiss, dismissAll") },
        { name: "<ToastProvider max>", type: "number", default: "4", description: t("Aynı anda görünen en fazla bildirim; fazlası atılmaz, sırada bekler (süresi göründüğü an başlar)", "Max notifications visible at once; extras aren't dropped, they queue (their timer starts when they appear)") },
        { name: "<ToastProvider label>", type: "string", default: t('"Bildirimler"', '"Notifications"'), description: t("Bölgenin ekran okuyucu adı; birden fazla Provider varsa farklı ver", "Screen reader name of the region; use different ones if there are several Providers") },
        { name: "id", type: "string | number", description: t("Sabit kimlik: aynı id ile tekrar çağrılınca yeni bildirim açılmaz, mevcut güncellenir", "Fixed id: calling again with the same id updates the existing notification instead of opening a new one") },
        { name: "dismissible", type: "boolean", default: "true", description: t("false: × yok, kaydırma ve Esc çalışmaz, süreyle kapanmaz, sırada beklemez; yalnızca update/dismiss ile kapanır. dismissAll() dokunmaz", "false: no ×, swipe and Esc don't work, no timeout, never queued; closes only via update/dismiss. dismissAll() leaves it alone") },
        { name: "<ToastProvider stack>", type: "boolean", default: "false", description: t("Deste görünümü: en fazla 3 kart üst üste görünür; üzerine gelince, odaklanınca veya dokununca açılır ve açıkken süreler durur", "Deck view: up to 3 cards show stacked; spreads out on hover, focus or tap, and timers pause while open") },
        { name: "<ToastProvider historyLimit>", type: "number", default: "20", description: t("Geçmişte tutulan en fazla kayıt", "Max entries kept in the history") },
        { name: "<ToastHistory />", type: "{ className?, title? }", description: t("Kapanan bildirimlerin listesi: zaman ve kapanma nedeniyle (süre doldu, × ile kapatıldı…); Temizle düğmesi", "List of closed notifications with time and close reason (timed out, closed with ×…); Clear button") },
        { name: "<ToastHistoryButton />", type: "{ className? }", description: t("Başlık için zil: kaçırılan (süresi dolan ya da kodla kapanan) bildirim sayısı rozetle görünür; basınca geçmiş paneli açılır, Esc ile kapanır", "Bell for the header: the number of missed (timed out or closed by code) notifications shows as a badge; pressing it opens the history panel, Esc closes it") },
        { name: "useToastHistory()", type: "{ entries, unread, markRead, clear }", description: t("Geçmişi kendi arayüzünle göstermek için: entries (en yenisi başta), unread (kaçırılan sayısı), markRead() ve clear()", "To show the history with your own UI: entries (newest first), unread (missed count), markRead() and clear()") },
        { name: "<ToastProvider hotkey>", type: "string | false", default: '"F8"', description: t("Odağı bildirimlere taşıyan kısayol; odaktaki bildirim Esc ile kapanır", "Shortcut that moves focus to the notifications; Esc closes the focused one") },
        { name: "useToast()", type: "{ toast, update, dismiss, dismissAll, promise }", description: t("toast(options) id döndürür; update(id, options) içeriği değiştirir; dismiss(id) / dismissAll() kapatır", "toast(options) returns an id; update(id, options) changes the content; dismiss(id) / dismissAll() close") },
        { name: "promise(p, { loading, success, error })", type: "Promise<T>", description: t("İşlem sürerken yükleniyor bildirimi; bitince başarı ya da hata. success/error metin veya sonuca göre fonksiyon olabilir", "A loading notification while running; success or error when done. success/error can be text or a function of the result") },
      ]}
    />
  );
}

/* ---------- Input ---------- */

const inputControls: Control[] = [
  { name: "size", type: "select", options: ["sm", "md", "lg"], hint: t("Yükseklik ve yazı boyutu (Button ile uyumlu)", "Height and font size (matches Button)") },
  { name: "label", type: "text", hint: t("Alan başlığı", "Field label") },
  { name: "placeholder", type: "text", hint: t("İpucu metni", "Placeholder text") },
  { name: "hint", type: "text", hint: t("Alt yardımcı açıklama", "Helper text below") },
  { name: "error", type: "text", hint: t("Doluysa çerçeve hata rengine döner", "If set, the border turns the error color") },
  { name: "disabled", type: "boolean", hint: t("Girişi pasif yapar", "Disables the input") },
  { name: "fullWidth", type: "boolean", hint: t("Bulunduğu alanın tamamını kaplar", "Fills the full width of its container") },
];
const inputDefaults: Values = {
  size: "md",
  label: t("E-posta adresi", "Email address"),
  placeholder: t("ornek@cube.dev", "example@cube.dev"),
  hint: t("Bildirimler bu adrese gönderilir.", "Notifications are sent to this address."),
  error: "",
  disabled: false,
  fullWidth: true,
};

function inputCode(v: Values) {
  const a: string[] = [];
  if (v.label) a.push(`label="${v.label}"`);
  if (v.placeholder) a.push(`placeholder="${v.placeholder}"`);
  if (v.size !== "md") a.push(`size="${v.size}"`);
  if (v.hint) a.push(`hint="${v.hint}"`);
  if (v.error) a.push(`error="${v.error}"`);
  if (v.disabled) a.push("disabled");
  if (!v.fullWidth) a.push("fullWidth={false}");
  return a.length ? `<Input\n  ${a.join("\n  ")}\n/>` : "<Input />";
}

function InputSection() {
  const [values, setValues] = useUrlValues("input", inputControls, inputDefaults);
  const [text, setText] = useState("");
  return (
    <ComponentSection
      id="input"
      title="Input"
      description={t("Kullanıcıdan tek satırlık metin, e-posta, şifre veya sayı girişi almak için. Etiket (label), yardımcı açıklama (hint) ve hata durumlarını erişilebilir şekilde yönetir.", "For single-line text, email, password or number input. Handles the label, helper text (hint) and error states accessibly.")}
      controls={inputControls}
      values={values}
      defaults={inputDefaults}
      onValuesChange={setValues}
      preview={
        <div className="w-full max-w-sm">
          <Input
            size={values.size as InputSize}
            label={(values.label as string) || undefined}
            placeholder={(values.placeholder as string) || undefined}
            hint={(values.hint as string) || undefined}
            error={(values.error as string) || undefined}
            disabled={values.disabled as boolean}
            fullWidth={values.fullWidth as boolean}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
      }
      code={inputCode(values)}
      guidance={{
        use: [
          t("Kullanıcıdan kısa metin, e-posta, şifre veya arama terimi almak için.", "To get short text, an email, a password or a search term from the user."),
          t("Her input için mutlaka anlaşılır bir label kullan; sadece placeholder'a güvenme.", "Always give each input a clear label; don't rely on the placeholder alone."),
          t("Doğrulama hatalarını error prop'u ile alanın hemen altında göster.", "Show validation errors right under the field with the error prop."),
        ],
        avoid: [
          t("Uzun paragraflar veya çok satırlı açıklamalar için (bunun yerine textarea kullanılmalı).", "For long paragraphs or multi-line descriptions (use a textarea instead)."),
          t("Önceden tanımlı 3-5 seçenekten birini seçtirmek için (Select veya ButtonGroup kullan).", "To pick one of 3-5 predefined options (use Select or ButtonGroup)."),
        ],
      }}
      examples={[
        {
          title: t("Boyutlar", "Sizes"),
          code: t(`<Input size="sm" label="Küçük (sm)" placeholder="32 px" />
<Input size="md" label="Orta (md)" placeholder="40 px" />
<Input size="lg" label="Büyük (lg)" placeholder="48 px" />`, `<Input size="sm" label="Small (sm)" placeholder="32 px" />
<Input size="md" label="Medium (md)" placeholder="40 px" />
<Input size="lg" label="Large (lg)" placeholder="48 px" />`),
          content: (
            <div className="flex w-full max-w-md flex-col gap-3">
              <Input size="sm" label={t("Küçük (sm)", "Small (sm)")} placeholder="32 px" />
              <Input size="md" label={t("Orta (md)", "Medium (md)")} placeholder="40 px" />
              <Input size="lg" label={t("Büyük (lg)", "Large (lg)")} placeholder="48 px" />
            </div>
          ),
        },
        {
          title: t("Durumlar: Hata ve Pasif", "States: Error and Disabled"),
          code: t(`<Input label="Kullanıcı adı" defaultValue="admin" error="Bu kullanıcı adı zaten alınmış." />
<Input label="Kurum kodu" defaultValue="CUBE-2026" disabled hint="Bu alan değiştirilemez." />`, `<Input label="Username" defaultValue="admin" error="This username is already taken." />
<Input label="Organization code" defaultValue="CUBE-2026" disabled hint="This field can't be changed." />`),
          content: (
            <div className="flex w-full max-w-md flex-col gap-3">
              <Input label={t("Kullanıcı adı", "Username")} defaultValue="admin" error={t("Bu kullanıcı adı zaten alınmış.", "This username is already taken.")} />
              <Input label={t("Kurum kodu", "Organization code")} defaultValue="CUBE-2026" disabled hint={t("Bu alan değiştirilemez.", "This field can't be changed.")} />
            </div>
          ),
        },
      ]}
      props={[
        { name: "label", type: "ReactNode", description: t("Input üstündeki etiket; tıklanınca input'a odaklanır", "Label above the input; clicking it focuses the input") },
        { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: t("Yükseklik ve yazı boyutu", "Height and font size") },
        { name: "hint", type: "ReactNode", description: t("Alt kısımda gösterilen yardımcı metin", "Helper text shown below") },
        { name: "error", type: "ReactNode", description: t("Hata mesajı; çerçeveyi danger rengine çevirir ve aria-invalid ekler", "Error message; turns the border the danger color and adds aria-invalid") },
        { name: "leftIcon / rightIcon", type: "ReactNode", description: t("Input içinde sol veya sağ tarafta ikon", "Icon on the left or right inside the input") },
        { name: "fullWidth", type: "boolean", default: "true", description: t("Genişliği %100 yapar", "Makes the width 100%") },
        { name: "disabled", type: "boolean", default: "false", description: t("Input'u pasif yapar", "Disables the input") },
      ]}
    />
  );
}

/* ---------- Select ---------- */

const sampleRoles = [
  { value: "dev", label: t("Frontend Geliştirici", "Frontend Developer") },
  { value: "design", label: t("UI/UX Tasarımcı", "UI/UX Designer") },
  { value: "pm", label: t("Ürün Yöneticisi", "Product Manager") },
  { value: "qa", label: t("Test Uzmanı (Pasif)", "QA Specialist (Disabled)"), disabled: true },
];

const selectControls: Control[] = [
  { name: "size", type: "select", options: ["sm", "md", "lg"], hint: t("Yükseklik ve yazı boyutu", "Height and font size") },
  { name: "label", type: "text", hint: t("Alan başlığı", "Field label") },
  { name: "placeholder", type: "text", hint: t("Seçim yapılmadan önce görünen metin", "Text shown before a choice is made") },
  { name: "hint", type: "text", hint: t("Alt yardımcı açıklama", "Helper text below") },
  { name: "error", type: "text", hint: t("Hata mesajı", "Error message") },
  { name: "disabled", type: "boolean", hint: t("Seçimi pasif yapar", "Disables the select") },
];
const selectDefaults: Values = {
  size: "md",
  label: t("Ekip rolü", "Team role"),
  placeholder: t("Bir rol seçiniz...", "Select a role..."),
  hint: t("Yetkiler seçilen role göre atanır.", "Permissions are assigned based on the selected role."),
  error: "",
  disabled: false,
};

function selectCode(v: Values) {
  const a: string[] = [`options={roles}`];
  if (v.label) a.push(`label="${v.label}"`);
  if (v.placeholder !== t("Seçim yapınız...", "Select an option...")) a.push(`placeholder="${v.placeholder}"`);
  if (v.size !== "md") a.push(`size="${v.size}"`);
  if (v.hint) a.push(`hint="${v.hint}"`);
  if (v.error) a.push(`error="${v.error}"`);
  if (v.disabled) a.push("disabled");
  return `<Select\n  ${a.join("\n  ")}\n/>`;
}

function SelectSection() {
  const [values, setValues] = useUrlValues("select", selectControls, selectDefaults);
  const [selected, setSelected] = useState("");
  return (
    <ComponentSection
      id="select"
      title="Select"
      description={t("Kullanıcının önceden tanımlanmış seçenekler listesinden tek bir değer seçmesi için açılır menü.", "A dropdown for picking a single value from a predefined list of options.")}
      controls={selectControls}
      values={values}
      defaults={selectDefaults}
      onValuesChange={setValues}
      preview={
        <div className="w-full max-w-sm">
          <Select
            size={values.size as SelectSize}
            label={(values.label as string) || undefined}
            placeholder={(values.placeholder as string) || undefined}
            hint={(values.hint as string) || undefined}
            error={(values.error as string) || undefined}
            disabled={values.disabled as boolean}
            options={sampleRoles}
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          />
        </div>
      }
      code={selectCode(values)}
      guidance={{
        use: [
          t("4 veya daha fazla seçenek arasından tek bir seçim yapılacaksa (şehir, kategori, rol).", "When picking one of 4 or more options (city, category, role)."),
          t("Form içinde Input ve Button ile aynı hizada açılır liste gerektiğinde.", "When a form needs a dropdown aligned with Input and Button."),
        ],
        avoid: [
          t("Yalnızca 2-3 kısa seçenek varsa ve ekranda yer varsa (ButtonGroup daha hızlı seçim sağlar).", "When there are only 2-3 short options and enough room (ButtonGroup is faster to choose from)."),
          t("Açık/kapalı gibi ikili durumlar için (checkbox veya toggle kullan).", "For on/off states (use a checkbox or toggle)."),
        ],
      }}
      examples={[
        {
          title: t("Varsayılan ve Hata Durumu", "Default and Error State"),
          code: t(`<Select label="Şehir" options={cities} defaultValue="ist" />
<Select label="Departman" options={roles} defaultValue="" error="Lütfen bir departman seçin." />`, `<Select label="City" options={cities} defaultValue="ist" />
<Select label="Department" options={roles} defaultValue="" error="Please select a department." />`),
          content: (
            <div className="flex w-full max-w-md flex-col gap-3">
              <Select label={t("Şehir", "City")} options={[{ value: "ist", label: "İstanbul" }, { value: "ank", label: "Ankara" }, { value: "izm", label: "İzmir" }]} defaultValue="ist" />
              <Select label={t("Departman", "Department")} options={sampleRoles} defaultValue="" error={t("Lütfen bir departman seçin.", "Please select a department.")} />
            </div>
          ),
        },
      ]}
      props={[
        { name: "options", type: "{ value: string; label: string; disabled?: boolean }[]", description: t("Açılır listede gösterilecek seçenekler (zorunlu)", "Options shown in the dropdown (required)") },
        { name: "label", type: "ReactNode", description: t("Select üstündeki etiket", "Label above the select") },
        { name: "placeholder", type: "string", default: t('"Seçim yapınız..."', '"Select an option..."'), description: t("Henüz seçim yapılmadığında görünen devre dışı ilk seçenek", "Disabled first option shown before anything is selected") },
        { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: t("Yükseklik ve yazı boyutu", "Height and font size") },
        { name: "hint / error", type: "ReactNode", description: t("Alt yardımcı metin veya hata uyarısı", "Helper text or error message below") },
        { name: "disabled", type: "boolean", default: "false", description: t("Select'i pasif yapar", "Disables the select") },
      ]}
    />
  );
}

/* ---------- Modal ---------- */

const modalControls: Control[] = [
  { name: "size", type: "select", options: ["sm", "md", "lg"], hint: t("Pencere genişliği", "Dialog width") },
  { name: "title", type: "text", hint: t("Modal başlığı", "Modal title") },
  { name: "description", type: "text", hint: t("Başlık altı açıklama", "Description under the title") },
  { name: "closeOnBackdropClick", type: "boolean", hint: t("Dışarıya tıklanınca kapansın mı?", "Close when clicking outside?") },
];
const modalDefaults: Values = {
  size: "md",
  title: t("Yeni üye davet et", "Invite a new member"),
  description: t("Ekip arkadaşının bilgilerini girerek çalışma alanına davet edebilirsin.", "Enter your teammate's details to invite them to the workspace."),
  closeOnBackdropClick: true,
};

function modalCode(v: Values) {
  const a = [`open={open}`, `onClose={() => setOpen(false)}`];
  if (v.title) a.push(`title="${v.title}"`);
  if (v.description) a.push(`description="${v.description}"`);
  if (v.size !== "md") a.push(`size="${v.size}"`);
  if (!v.closeOnBackdropClick) a.push("closeOnBackdropClick={false}");
  return t(`<Modal\n  ${a.join("\n  ")}\n  footer={\n    <>\n      <Button variant="secondary" onClick={() => setOpen(false)}>Vazgeç</Button>\n      <Button onClick={handleSave}>Kaydet</Button>\n    </>\n  }\n>\n  {/* Modal içeriği */}\n</Modal>`, `<Modal\n  ${a.join("\n  ")}\n  footer={\n    <>\n      <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>\n      <Button onClick={handleSave}>Save</Button>\n    </>\n  }\n>\n  {/* Modal content */}\n</Modal>`);
}

function ModalSection() {
  const { toast } = useToast();
  const [values, setValues] = useUrlValues("modal", modalControls, modalDefaults);
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <ComponentSection
      id="modal"
      title="Modal"
      description={t("Kullanıcının mevcut sayfa bağlamını kaybetmeden odaklanması gereken kritik onaylar, formlar veya detay pencereleri. Esc tuşu, dışarı tıklama ve kapatma butonu ile yönetilir.", "Critical confirmations, forms or detail windows the user must focus on without losing the page context. Closed with Esc, an outside click or the close button.")}
      controls={modalControls}
      values={values}
      defaults={modalDefaults}
      onValuesChange={setValues}
      preview={
        <>
          <Button onClick={() => setOpen(true)}>{t("Modalı Aç", "Open modal")}</Button>
          <Modal
            open={open}
            onClose={() => setOpen(false)}
            size={values.size as ModalSize}
            title={(values.title as string) || undefined}
            description={(values.description as string) || undefined}
            closeOnBackdropClick={values.closeOnBackdropClick as boolean}
            footer={
              <>
                <Button variant="secondary" onClick={() => setOpen(false)}>
                  {t("Vazgeç", "Cancel")}
                </Button>
                <Button
                  onClick={() => {
                    setOpen(false);
                    toast({ tone: "success", title: t("Davet gönderildi", "Invite sent") });
                  }}
                >
                  {t("Gönder", "Send")}
                </Button>
              </>
            }
          >
            <div className="flex flex-col gap-3">
              <Input label={t("Ad Soyad", "Full name")} placeholder={t("Örn: Zeynep Kaya", "E.g. Zeynep Kaya")} />
              <Select label={t("Rol", "Role")} options={sampleRoles} />
            </div>
          </Modal>
        </>
      }
      code={modalCode(values)}
      guidance={{
        use: [
          t("Geri alınamaz işlemlerden önce kullanıcıdan kesin onay almak için (ör. hesabı sil).", "To get explicit confirmation before irreversible actions (e.g. delete account)."),
          t("Kullanıcıyı sayfadan uzaklaştırmadan kısa bir form doldurtmak için.", "To have the user fill a short form without leaving the page."),
        ],
        avoid: [
          t("Sadece işlem sonucu bildirmek için (akışı bölmeyen Toast bileşenini kullan).", "Just to report an action's result (use the non-blocking Toast)."),
          t("Çok uzun, sayfalarca kaydırma gerektiren içerikler için (ayrı bir sayfa aç).", "For very long content that needs lots of scrolling (open a separate page)."),
        ],
      }}
      examples={[
        {
          title: t("Tehlikeli İşlem Onayı (Danger Confirm)", "Dangerous Action Confirmation (Danger Confirm)"),
          code: t(`<Modal
  open={open}
  onClose={() => setOpen(false)}
  size="sm"
  title="Projeyi silmek istediğine emin misin?"
  description="Bu işlem geri alınamaz."
  footer={
    <>
      <Button variant="secondary" onClick={() => setOpen(false)}>İptal</Button>
      <Button variant="danger" onClick={deleteProject}>Evet, Sil</Button>
    </>
  }
/>`, `<Modal
  open={open}
  onClose={() => setOpen(false)}
  size="sm"
  title="Are you sure you want to delete the project?"
  description="This action can't be undone."
  footer={
    <>
      <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
      <Button variant="danger" onClick={deleteProject}>Yes, delete</Button>
    </>
  }
/>`),
          content: (
            <>
              <Button variant="danger" onClick={() => setConfirmOpen(true)}>
                {t("Projeyi Sil", "Delete project")}
              </Button>
              <Modal
                open={confirmOpen}
                onClose={() => setConfirmOpen(false)}
                size="sm"
                title={t("Projeyi silmek istediğine emin misin?", "Are you sure you want to delete the project?")}
                description={t("Bu işlem geri alınamaz ve tüm bileşen kayıtları kalıcı olarak silinir.", "This can't be undone and all component records will be permanently deleted.")}
                footer={
                  <>
                    <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
                      {t("İptal", "Cancel")}
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => {
                        setConfirmOpen(false);
                        toast({ tone: "danger", title: t("Proje silindi", "Project deleted") });
                      }}
                    >
                      {t("Evet, Sil", "Yes, delete")}
                    </Button>
                  </>
                }
              >
                <p className="text-sm text-fg-muted">{t("Devam etmeden önce yedek aldığından emin ol.", "Make sure you have a backup before continuing.")}</p>
              </Modal>
            </>
          ),
        },
      ]}
      props={[
        { name: "open", type: "boolean", description: t("Modalın görünür olup olmadığını belirler (zorunlu)", "Whether the modal is visible (required)") },
        { name: "onClose", type: "() => void", description: t("Esc, dış tıklama veya × butonuna basıldığında çalışır (zorunlu)", "Runs on Esc, an outside click or the × button (required)") },
        { name: "title", type: "ReactNode", description: t("Üst başlık; aria-labelledby ile bağlanır", "Top title; linked via aria-labelledby") },
        { name: "description", type: "ReactNode", description: t("Başlığın altındaki açıklama metni", "Description text under the title") },
        { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: t("Pencere maksimum genişliği", "Maximum dialog width") },
        { name: "closeOnBackdropClick", type: "boolean", default: "true", description: t("Arka plan karartmasına tıklandığında kapanmasını sağlar", "Closes when the dimmed backdrop is clicked") },
        { name: "footer", type: "ReactNode", description: t("Alt çizginin altında sağa hizalı aksiyon butonları alanı", "Right-aligned action button area below the divider") },
      ]}
    />
  );
}

/* ---------- Badge ---------- */

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

const badgeControls: Control[] = [
  { name: "tone", type: "select", options: ["neutral", "primary", "success", "warning", "danger", "info"], hint: t("Anlam rengi: nötr, marka, başarı, uyarı, hata, bilgi", "Meaning color: neutral, brand, success, warning, error, info") },
  { name: "variant", type: "select", options: ["soft", "solid", "outline"], hint: t("Açık zemin, dolu zemin veya yalnızca çerçeve", "Light fill, solid fill or outline only") },
  { name: "size", type: "select", options: ["sm", "md"], hint: t("Yükseklik (20 / 24 px)", "Height (20 / 24 px)") },
  { name: "children", type: "text", hint: t("Rozetin yazısı; kısa tut (1-2 kelime)", "Badge text; keep it short (1-2 words)") },
  { name: "dot", type: "boolean", hint: t("Solda durum noktası", "Status dot on the left") },
  { name: "removable", type: "boolean", hint: t("onRemove verir: sağda × butonu çıkar", "Sets onRemove: a × button appears on the right") },
];
const badgeDefaults: Values = {
  tone: "success",
  variant: "soft",
  size: "md",
  children: t("Yayında", "Live"),
  dot: true,
  removable: false,
};

function badgeCode(v: Values) {
  const a: string[] = [];
  if (v.tone !== "neutral") a.push(`tone="${v.tone}"`);
  if (v.variant !== "soft") a.push(`variant="${v.variant}"`);
  if (v.size !== "md") a.push(`size="${v.size}"`);
  if (v.dot) a.push("dot");
  if (v.removable) a.push("onRemove={handleRemove}");
  return `<Badge${a.length ? ` ${a.join(" ")}` : ""}>${v.children}</Badge>`;
}

function FilterTagsDemo() {
  const all = ["React", "Tailwind", "TypeScript", "Vite"];
  const [tags, setTags] = useState(all);
  return (
    <>
      {tags.map((t) => (
        <Badge key={t} tone="primary" onRemove={() => setTags((prev) => prev.filter((x) => x !== t))}>
          {t}
        </Badge>
      ))}
      {tags.length < all.length && (
        <Button size="sm" variant="ghost" onClick={() => setTags(all)}>
          {t("Geri getir", "Bring back")}
        </Button>
      )}
    </>
  );
}

function BadgeSection() {
  const { toast } = useToast();
  const [values, setValues] = useUrlValues("badge", badgeControls, badgeDefaults);
  return (
    <ComponentSection
      id="badge"
      title="Badge"
      description={t("Bir öğenin durumunu, kategorisini veya sayısını kısa bir etiketle gösterir. Etkileşimsizdir; yalnızca onRemove verilirse içinde kaldırma butonu olur.", "Shows an item's status, category or count as a short label. Not interactive; only gets a remove button when onRemove is set.")}
      controls={badgeControls}
      values={values}
      defaults={badgeDefaults}
      onValuesChange={setValues}
      preview={
        <Badge
          tone={values.tone as BadgeTone}
          variant={values.variant as BadgeVariant}
          size={values.size as BadgeSize}
          dot={values.dot as boolean}
          onRemove={values.removable ? () => toast({ tone: "info", title: t("onRemove çağrıldı", "onRemove called"), duration: 2000 }) : undefined}
        >
          {(values.children as string) || "Badge"}
        </Badge>
      }
      code={badgeCode(values)}
      guidance={{
        use: [
          t("Bir kaydın durumunu göstermek için (Yayında, Taslak, Arşivlendi).", "To show a record's status (Live, Draft, Archived)."),
          t("Sayı veya kategori etiketi için (3 yeni, Beta, Ücretsiz).", "For a count or category label (3 new, Beta, Free)."),
          t("Seçili filtreleri kaldırılabilir etiketler halinde listelemek için (onRemove).", "To list selected filters as removable tags (onRemove)."),
        ],
        avoid: [
          t("Tıklanınca bir işlem yapan öğeler için (Button kullan); rozet tıklanabilir görünmemeli.", "For things that do something when clicked (use Button); a badge shouldn't look clickable."),
          t("Uzun cümleler için; rozet 1-2 kelimeyi geçmemeli.", "For long sentences; a badge shouldn't exceed 1-2 words."),
          t("Anlamı yalnızca renkle vermek için; metin de durumu söylemeli (renk körlüğü).", "To convey meaning by color alone; the text must state it too (color blindness)."),
        ],
      }}
      examples={[
        {
          title: t("Tonlar (soft)", "Tones (soft)"),
          code: t(`<Badge>Taslak</Badge>
<Badge tone="primary">Yeni</Badge>
<Badge tone="success" dot>Yayında</Badge>
<Badge tone="warning" dot>Beklemede</Badge>
<Badge tone="danger" dot>Başarısız</Badge>
<Badge tone="info">Beta</Badge>`, `<Badge>Draft</Badge>
<Badge tone="primary">New</Badge>
<Badge tone="success" dot>Live</Badge>
<Badge tone="warning" dot>Pending</Badge>
<Badge tone="danger" dot>Failed</Badge>
<Badge tone="info">Beta</Badge>`),
          content: (
            <>
              <Badge>{t("Taslak", "Draft")}</Badge>
              <Badge tone="primary">{t("Yeni", "New")}</Badge>
              <Badge tone="success" dot>
                {t("Yayında", "Live")}
              </Badge>
              <Badge tone="warning" dot>
                {t("Beklemede", "Pending")}
              </Badge>
              <Badge tone="danger" dot>
                {t("Başarısız", "Failed")}
              </Badge>
              <Badge tone="info">Beta</Badge>
            </>
          ),
        },
        {
          title: t("Varyantlar: soft / solid / outline", "Variants: soft / solid / outline"),
          code: t(`<Badge tone="primary">Soft</Badge>
<Badge tone="primary" variant="solid">Solid</Badge>
<Badge tone="primary" variant="outline">Outline</Badge>
<Badge tone="success" variant="solid" icon={<CheckIcon />}>Doğrulandı</Badge>
<Badge tone="danger" variant="solid" size="sm">12</Badge>`, `<Badge tone="primary">Soft</Badge>
<Badge tone="primary" variant="solid">Solid</Badge>
<Badge tone="primary" variant="outline">Outline</Badge>
<Badge tone="success" variant="solid" icon={<CheckIcon />}>Verified</Badge>
<Badge tone="danger" variant="solid" size="sm">12</Badge>`),
          content: (
            <>
              <Badge tone="primary">Soft</Badge>
              <Badge tone="primary" variant="solid">
                Solid
              </Badge>
              <Badge tone="primary" variant="outline">
                Outline
              </Badge>
              <Badge tone="success" variant="solid" icon={<CheckIcon />}>
                {t("Doğrulandı", "Verified")}
              </Badge>
              <Badge tone="danger" variant="solid" size="sm">
                12
              </Badge>
            </>
          ),
        },
        { title: t("Kaldırılabilir filtre etiketleri", "Removable filter tags"), code: `{tags.map((t) => (
  <Badge key={t} tone="primary" onRemove={() => removeTag(t)}>
    {t}
  </Badge>
))}`, content: <FilterTagsDemo /> },
      ]}
      props={[
        { name: "tone", type: '"neutral" | "primary" | "success" | "warning" | "danger" | "info"', default: '"neutral"', description: t("Anlam rengi", "Meaning color") },
        { name: "variant", type: '"soft" | "solid" | "outline"', default: '"soft"', description: t("Dolgu stili", "Fill style") },
        { name: "size", type: '"sm" | "md"', default: '"md"', description: t("Yükseklik ve iç boşluk", "Height and padding") },
        { name: "dot", type: "boolean", default: "false", description: t("Solda durum noktası (ekran okuyucudan gizli)", "Status dot on the left (hidden from screen readers)") },
        { name: "icon", type: "ReactNode", description: t("Solda ikon; verilirse dot yerine geçer", "Icon on the left; replaces dot when set") },
        { name: "onRemove", type: "() => void", description: t("Verilirse sağda × butonu çıkar", "If set, a × button appears on the right") },
        { name: "removeLabel", type: "string", default: t('"Kaldır"', '"Remove"'), description: t('× butonunun ekran okuyucu adı; metinle birleşir: "Kaldır: React"', '× button\'s screen reader name; joined with the text: "Remove: React"') },
      ]}
    />
  );
}

/* ---------- EmptyState ---------- */

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4 4" />
  </svg>
);
const AlertIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4 2.5 20h19z" />
    <path d="M12 10v4M12 17h.01" />
  </svg>
);

const emptyControls: Control[] = [
  { name: "title", type: "text", hint: t("Ne olduğunu söyleyen kısa başlık (zorunlu)", "Short title saying what's going on (required)") },
  { name: "description", type: "text", hint: t("Neden boş ve ne yapılabilir", "Why it's empty and what can be done") },
  { name: "size", type: "select", options: ["sm", "md"], hint: t("sm: kart/tablo içi, md: sayfa ortası", "sm: inside a card/table, md: middle of a page") },
  { name: "tone", type: "select", options: ["neutral", "danger"], hint: t("danger: içerik hata yüzünden gelmediyse", "danger: if content failed to load because of an error") },
  { name: "bordered", type: "boolean", hint: t("Kesik çizgili çerçeve", "Dashed border") },
  { name: "action", type: "boolean", hint: t("Ana eylem butonu ekler", "Adds a main action button") },
];
const emptyDefaults: Values = {
  title: t("Henüz proje yok", "No projects yet"),
  description: t("İlk projeni oluşturduğunda burada listelenecek.", "Your first project will be listed here once you create it."),
  size: "md",
  tone: "neutral",
  bordered: true,
  action: true,
};

function emptyCode(v: Values) {
  const a: string[] = [`title="${v.title}"`];
  if (v.description) a.push(`description="${v.description}"`);
  if (v.size !== "md") a.push(`size="${v.size}"`);
  if (v.tone !== "neutral") a.push(`tone="${v.tone}"`);
  if (v.bordered) a.push("bordered");
  if (v.action) a.push(t(`action={<Button leftIcon={<PlusIcon />}>Proje oluştur</Button>}`, `action={<Button leftIcon={<PlusIcon />}>Create project</Button>}`));
  return `<EmptyState\n  ${a.join("\n  ")}\n/>`;
}

function SearchEmptyDemo() {
  const items = ["Button", "Input", "Select", "Modal", "Badge", "Toast"];
  const [query, setQuery] = useState("zzz");
  const results = items.filter((i) => i.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="flex w-full flex-col gap-3">
      <Input label={t("Bileşen ara", "Search components")} value={query} onChange={(e) => setQuery(e.target.value)} />
      {results.length ? (
        <div className="flex flex-wrap gap-2">
          {results.map((r) => (
            <Badge key={r}>{r}</Badge>
          ))}
        </div>
      ) : (
        <EmptyState
          size="sm"
          icon={<SearchIcon />}
          title={t(`"${query}" için sonuç yok`, `No results for "${query}"`)}
          description={t("Yazımı kontrol et veya daha genel bir kelime dene.", "Check the spelling or try a more general word.")}
          action={
            <Button size="sm" variant="secondary" onClick={() => setQuery("")}>
              {t("Aramayı temizle", "Clear search")}
            </Button>
          }
        />
      )}
    </div>
  );
}

function EmptyStateSection() {
  const { toast } = useToast();
  const [values, setValues] = useUrlValues("empty", emptyControls, emptyDefaults);
  return (
    <ComponentSection
      id="empty-state"
      title="Empty State"
      description={t("Gösterilecek içerik olmadığında boş bir alan yerine ne olduğunu ve sonraki adımı anlatır: liste boş, arama sonuçsuz veya veri yüklenemedi.", "When there's nothing to show, explains what happened and the next step instead of a blank area: empty list, no search results or data failed to load.")}
      controls={emptyControls}
      values={values}
      defaults={emptyDefaults}
      onValuesChange={setValues}
      preview={
        <EmptyState
          title={(values.title as string) || t("Başlık", "Title")}
          description={(values.description as string) || undefined}
          size={values.size as EmptyStateSize}
          tone={values.tone as EmptyStateTone}
          bordered={values.bordered as boolean}
          icon={values.tone === "danger" ? <AlertIcon /> : undefined}
          action={
            values.action ? (
              <Button leftIcon={<PlusIcon />} variant={values.tone === "danger" ? "secondary" : "primary"} onClick={() => toast({ tone: "info", title: t("Eylem tıklandı", "Action clicked"), duration: 2000 })}>
                {values.tone === "danger" ? t("Tekrar dene", "Try again") : t("Proje oluştur", "Create project")}
              </Button>
            ) : undefined
          }
        />
      }
      code={emptyCode(values)}
      guidance={{
        use: [
          t("Bir liste, tablo veya panel ilk kez boşken (kullanıcıya nasıl başlayacağını göster).", "When a list, table or panel is empty for the first time (show the user how to start)."),
          t("Arama/filtre sonuç vermediğinde (filtreleri temizleme eylemi sun).", "When a search/filter returns nothing (offer to clear the filters)."),
          t("Veri yüklenemediğinde tone=\"danger\" ile, tekrar deneme eylemiyle birlikte.", "When data fails to load, with tone=\"danger\" and a retry action."),
        ],
        avoid: [
          t("Veri hâlâ yüklenirken (LoadingState kullan; önce boş ekran göstermek yanıltır).", "While data is still loading (use LoadingState; showing an empty screen first is misleading)."),
          t("Kısa süreli işlem sonuçları için (Toast kullan).", "For short-lived action results (use Toast)."),
          t("Kullanıcıyı suçlayan metinlerle; ne olduğunu ve çözümü nötr dille anlat.", "With text that blames the user; explain what happened and the fix in neutral language."),
        ],
      }}
      examples={[
        {
          title: t("Arama sonuçsuz (sm, kart içi): yazınca sonuç gelir", "No search results (sm, inside a card): results appear as you type"),
          code: t(`<EmptyState
  size="sm"
  icon={<SearchIcon />}
  title={\`"\${query}" için sonuç yok\`}
  description="Yazımı kontrol et veya daha genel bir kelime dene."
  action={<Button size="sm" variant="secondary" onClick={() => setQuery("")}>Aramayı temizle</Button>}
/>`, `<EmptyState
  size="sm"
  icon={<SearchIcon />}
  title={\`No results for "\${query}"\`}
  description="Check the spelling or try a more general word."
  action={<Button size="sm" variant="secondary" onClick={() => setQuery("")}>Clear search</Button>}
/>`),
          content: <SearchEmptyDemo />,
        },
        {
          title: t("Hata durumu", "Error state"),
          code: t(`<EmptyState
  tone="danger"
  icon={<AlertIcon />}
  title="Projeler yüklenemedi"
  description="Bağlantında bir sorun olabilir. Birkaç saniye sonra tekrar dene."
  action={<Button variant="secondary" onClick={retry}>Tekrar dene</Button>}
  secondaryAction={<Button variant="ghost">Destek</Button>}
/>`, `<EmptyState
  tone="danger"
  icon={<AlertIcon />}
  title="Couldn't load projects"
  description="There may be a problem with your connection. Try again in a few seconds."
  action={<Button variant="secondary" onClick={retry}>Try again</Button>}
  secondaryAction={<Button variant="ghost">Support</Button>}
/>`),
          content: (
            <EmptyState
              tone="danger"
              icon={<AlertIcon />}
              title={t("Projeler yüklenemedi", "Couldn't load projects")}
              description={t("Bağlantında bir sorun olabilir. Birkaç saniye sonra tekrar dene.", "There may be a problem with your connection. Try again in a few seconds.")}
              action={
                <Button variant="secondary" onClick={() => toast({ tone: "info", title: t("Tekrar deneniyor…", "Retrying…"), duration: 2000 })}>
                  {t("Tekrar dene", "Try again")}
                </Button>
              }
              secondaryAction={
                <Button variant="ghost" onClick={() => toast({ tone: "info", title: t("Destek sayfası açılırdı", "The support page would open"), duration: 2000 })}>
                  {t("Destek", "Support")}
                </Button>
              }
            />
          ),
        },
      ]}
      props={[
        { name: "title", type: "ReactNode", description: t("Kısa başlık (zorunlu)", "Short title (required)") },
        { name: "description", type: "ReactNode", description: t("Açıklama; neden boş ve ne yapılabilir", "Description; why it's empty and what can be done") },
        { name: "icon", type: "ReactNode | false", default: t("kutu ikonu", "box icon"), description: t("Başlık üstündeki ikon; false ile gizlenir", "Icon above the title; hidden with false") },
        { name: "action / secondaryAction", type: "ReactNode", description: t("Ana ve ikincil eylem (genelde Button)", "Main and secondary action (usually Button)") },
        { name: "size", type: '"sm" | "md"', default: '"md"', description: t("sm: kart içi, md: sayfa ortası", "sm: inside a card, md: middle of a page") },
        { name: "tone", type: '"neutral" | "danger"', default: '"neutral"', description: t("danger: hata durumu rengi", "danger: error state color") },
        { name: "headingLevel", type: '"h2" | "h3" | "h4"', default: '"h3"', description: t("Başlığın HTML seviyesi; sayfa başlık sırasını korur", "HTML level of the heading; keeps the page's heading order") },
        { name: "bordered", type: "boolean", default: "false", description: t("Kesik çizgili çerçeve", "Dashed border") },
      ]}
    />
  );
}

/* ---------- LoadingState ---------- */

const loadingControls: Control[] = [
  { name: "variant", type: "select", options: ["spinner", "skeleton", "overlay"], hint: t("Dönen gösterge, içerik iskeleti veya içeriğin üstüne perde", "Spinning indicator, content skeleton or a veil over the content") },
  { name: "label", type: "text", hint: t("Ekran okuyucuya (ve spinner/overlay'de ekrana) yazılan metin", "Text for screen readers (and on screen for spinner/overlay)") },
  { name: "hideLabel", type: "boolean", hint: t("Metni yalnızca ekran okuyucuya bırakır", "Leaves the text for screen readers only") },
  { name: "size", type: "select", options: ["sm", "md", "lg"], hint: t("Spinner boyutu (spinner/overlay)", "Spinner size (spinner/overlay)") },
  { name: "lines", type: "select", options: ["1", "2", "3", "4", "5"], hint: t("İskelet satır sayısı (skeleton)", "Number of skeleton lines (skeleton)") },
  { name: "avatar", type: "boolean", hint: t("Başta avatar dairesi (skeleton)", "Avatar circle at the start (skeleton)") },
];
const loadingDefaults: Values = {
  variant: "spinner",
  label: t("Yükleniyor…", "Loading…"),
  hideLabel: false,
  size: "md",
  lines: "3",
  avatar: false,
};

function loadingCode(v: Values) {
  const a: string[] = [];
  if (v.variant !== "spinner") a.push(`variant="${v.variant}"`);
  if (v.label !== t("Yükleniyor…", "Loading…")) a.push(`label="${v.label}"`);
  if (v.hideLabel) a.push("hideLabel");
  if (v.variant !== "skeleton" && v.size !== "md") a.push(`size="${v.size}"`);
  if (v.variant === "skeleton") {
    if (v.lines !== "3") a.push(`lines={${v.lines}}`);
    if (v.avatar) a.push("avatar");
  }
  const attrs = a.length ? ` ${a.join(" ")}` : "";
  if (v.variant === "overlay") return `<LoadingState${attrs} loading={saving}>\n  <ProfileForm />\n</LoadingState>`;
  return `<LoadingState${attrs} />`;
}

function FakeCard() {
  return (
    <div className="flex flex-col gap-3 rounded-card border border-border bg-surface/40 p-4">
      <Input label={t("Ad Soyad", "Full name")} defaultValue="Zeynep Kaya" />
      <Button size="sm">{t("Kaydet", "Save")}</Button>
    </div>
  );
}

function FetchDemo() {
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  useEffect(() => {
    if (state !== "loading") return;
    const t = window.setTimeout(() => setState("done"), 1500);
    return () => window.clearTimeout(t);
  }, [state]);
  return (
    <div className="flex w-full flex-col gap-3">
      <div>
        <Button size="sm" variant="secondary" loading={state === "loading"} onClick={() => setState("loading")}>
          {t("Veriyi getir", "Fetch data")}
        </Button>
      </div>
      <div className="min-h-24 rounded-card border border-border p-4">
        {state === "idle" && <EmptyState size="sm" icon={false} title={t("Henüz veri yok", "No data yet")} description={t("Getirmek için butona bas.", "Press the button to fetch it.")} />}
        {state === "loading" && <LoadingState variant="skeleton" avatar lines={2} label={t("Kullanıcı getiriliyor", "Fetching user")} />}
        {state === "done" && (
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-full bg-primary-soft font-semibold text-primary" aria-hidden="true">
              ZK
            </span>
            <div className="flex flex-col">
              <span className="font-medium">Zeynep Kaya</span>
              <span className="text-sm text-fg-muted">{t("Frontend Geliştirici", "Frontend Developer")}</span>
            </div>
            <Badge tone="success" dot className="ml-auto">
              {t("Aktif", "Active")}
            </Badge>
          </div>
        )}
      </div>
    </div>
  );
}

function LoadingStateSection() {
  const [values, setValues] = useUrlValues("loading", loadingControls, loadingDefaults);
  const variant = values.variant as LoadingStateVariant;
  return (
    <ComponentSection
      id="loading-state"
      title="Loading State"
      description={t('Veri beklenirken kullanıcıya bir şeylerin olduğunu gösterir. role="status" ile ekran okuyucuya duyurulur. Üç biçimi var: spinner, skeleton (içerik iskeleti) ve overlay (mevcut içeriğin üstüne perde).', 'Shows the user that something is happening while data loads. Announced to screen readers via role="status". Three forms: spinner, skeleton (content placeholder) and overlay (a veil over existing content).')}
      controls={loadingControls}
      values={values}
      defaults={loadingDefaults}
      onValuesChange={setValues}
      preview={
        <div className="w-full max-w-sm">
          <LoadingState
            variant={variant}
            label={(values.label as string) || t("Yükleniyor…", "Loading…")}
            hideLabel={values.hideLabel as boolean}
            size={values.size as LoadingStateSize}
            lines={Number(values.lines)}
            avatar={values.avatar as boolean}
            className={variant === "overlay" ? "rounded-card" : undefined}
          >
            {variant === "overlay" ? <FakeCard /> : undefined}
          </LoadingState>
        </div>
      }
      code={loadingCode(values)}
      guidance={{
        use: [
          t("skeleton: içeriğin şekli belliyse (liste, kart, profil); sayfa zıplamaz.", "skeleton: when the content's shape is known (list, card, profile); the page doesn't jump."),
          t("spinner: şekli belli olmayan veya kısa beklemeler için (bir panel, bir arama).", "spinner: for waits of unknown shape or short waits (a panel, a search)."),
          t("overlay: kullanıcı içeriği görürken kaydetme gibi bir işlem sürüyorsa; içerik kilitlenir.", "overlay: when something like saving runs while the user sees the content; the content is locked."),
        ],
        avoid: [
          t("Bir butonun kendi işlemi için (Button'ın loading prop'unu kullan).", "For a button's own action (use Button's loading prop)."),
          t("Çok kısa (300 ms altı) işlemler için; göz kırpması gibi görünür, gecikmeli göster.", "For very short (under 300 ms) actions; it looks like a flicker, show it with a delay."),
          t("Aynı ekranda birden fazla spinner ile; tek bir yükleme durumu yeterli.", "With several spinners on the same screen; one loading state is enough."),
        ],
      }}
      examples={[
        {
          title: t("Spinner boyutları", "Spinner sizes"),
          code: t(`<LoadingState size="sm" hideLabel label="Yükleniyor" />
<LoadingState size="md" label="Orta" />
<LoadingState size="lg" label="Büyük" />`, `<LoadingState size="sm" hideLabel label="Loading" />
<LoadingState size="md" label="Medium" />
<LoadingState size="lg" label="Large" />`),
          content: (
            <>
              <LoadingState size="sm" hideLabel label={t("Küçük yükleniyor", "Small loading")} className="p-2" />
              <LoadingState size="md" label={t("Orta", "Medium")} className="p-2" />
              <LoadingState size="lg" label={t("Büyük", "Large")} className="p-2" />
            </>
          ),
        },
        {
          title: t("Skeleton parçaları ile özel iskelet (kart)", "Custom skeleton built from Skeleton pieces (card)"),
          code: t(`<div role="status" aria-label="Kart yükleniyor">
  <Skeleton height="8rem" />
  <Skeleton width="70%" height="1rem" />
  <Skeleton width="45%" />
</div>`, `<div role="status" aria-label="Loading card">
  <Skeleton height="8rem" />
  <Skeleton width="70%" height="1rem" />
  <Skeleton width="45%" />
</div>`),
          content: (
            <div role="status" aria-label={t("Kart yükleniyor", "Loading card")} className="flex w-full max-w-xs flex-col gap-3 rounded-card border border-border p-4">
              <Skeleton height="8rem" className="rounded-control" />
              <Skeleton width="70%" height="1rem" />
              <Skeleton width="45%" />
            </div>
          ),
        },
        { title: t("Gerçek akış: boş → yükleniyor → içerik", "Real flow: empty → loading → content"), code: t(`{state === "loading" ? (
  <LoadingState variant="skeleton" avatar lines={2} label="Kullanıcı getiriliyor" />
) : user ? (
  <UserCard user={user} />
) : (
  <EmptyState size="sm" icon={false} title="Henüz veri yok" />
)}`, `{state === "loading" ? (
  <LoadingState variant="skeleton" avatar lines={2} label="Fetching user" />
) : user ? (
  <UserCard user={user} />
) : (
  <EmptyState size="sm" icon={false} title="No data yet" />
)}`), content: <FetchDemo /> },
      ]}
      props={[
        { name: "variant", type: '"spinner" | "skeleton" | "overlay"', default: '"spinner"', description: t("Yükleme biçimi", "Loading style") },
        { name: "label", type: "string", default: t('"Yükleniyor…"', '"Loading…"'), description: t("Ekran okuyucu metni; spinner/overlay'de ekranda da görünür", "Screen reader text; also shown on screen for spinner/overlay") },
        { name: "hideLabel", type: "boolean", default: "false", description: t("Metni ekranda gizler, ekran okuyucu yine duyar", "Hides the text on screen; screen readers still hear it") },
        { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: t("Spinner boyutu", "Spinner size") },
        { name: "lines", type: "number", default: "3", description: t("skeleton: satır sayısı; son satır kısa çizilir", "skeleton: number of lines; the last line is drawn shorter") },
        { name: "avatar", type: "boolean", default: "false", description: t("skeleton: başta daire", "skeleton: circle at the start") },
        { name: "loading", type: "boolean", default: "true", description: t("overlay: perde görünür mü; açıkken içerik inert (kilitli)", "overlay: whether the veil shows; while on, the content is inert (locked)") },
        { name: "children", type: "ReactNode", description: t("overlay: üstüne perde inecek içerik", "overlay: the content the veil covers") },
        { name: "<Skeleton>", type: "width, height, circle", description: t("Özel iskeletler kurmak için tek parça", "A single piece for building custom skeletons") },
      ]}
    />
  );
}

/* ---------- Sayfa ---------- */

// İnce çizgili, sade simgeler: kalın çizgi küçük düğmede kaba duruyordu
const SunIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="3.5" />
    <path d="M12 3.5v1.5M12 19v1.5M3.5 12H5M19 12h1.5M6 6l1 1M17 17l1 1M6 18l1-1M17 7l1-1" />
  </svg>
);
const MoonIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19.5 14.2A7.5 7.5 0 0 1 9.8 4.5a7.5 7.5 0 1 0 9.7 9.7z" />
  </svg>
);

/**
 * Tema düğmesi: yazı yerine geçilecek temanın simgesi (koyu temadayken güneş, açıkta ay).
 * Ne yaptığı ekran okuyucuya ve üzerine gelince ipucu olarak söylenir. Seçim tarayıcıda hatırlanır;
 * hiç seçim yapılmadıysa ilk açılışta cihazın teması kullanılır (bkz. index.html).
 */
function ThemeButton() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? "dark");
  const [chosen, setChosen] = useState(false);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    if (!chosen) return; // cihazdan gelen tema kaydedilmez: cihaz değişince site de değişsin
    try {
      localStorage.setItem("mds-theme", theme);
    } catch {
      // kaydedilemezse yalnızca bu oturumda geçerli olur
    }
  }, [theme, chosen]);
  // Kullanıcı seçim yapmadıysa cihazın teması değişince (ör. akşam otomatik koyu) site de değişir
  useEffect(() => {
    if (chosen || !window.matchMedia) return;
    const query = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => setTheme(query.matches ? "light" : "dark");
    query.addEventListener?.("change", onChange);
    return () => query.removeEventListener?.("change", onChange);
  }, [chosen]);
  const next = theme === "dark" ? "light" : "dark";
  return (
    <IconButton
      // Yalnızca simge yeniden çizilip hafifçe belirir; düğme yerinde kalır (klavye odağı kaybolmaz)
      icon={
        <span key={theme} className="flex animate-[tooltip-in_250ms_ease-out]">
          {theme === "dark" ? <SunIcon /> : <MoonIcon />}
        </span>
      }
      label={t(`${next === "light" ? "Açık" : "Koyu"} temaya geç`, `Switch to ${next} theme`)}
      variant="secondary"
      size="sm"
      className="glass rounded-full border-border-strong/55! hover:border-primary/60!"
      onClick={() => {
        setChosen(true);
        setTheme(next);
      }}
    />
  );
}

const KeyboardIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="6" width="18" height="12" rx="2" />
    <path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10" />
  </svg>
);
const CloseIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

const Kbd = ({ children }: { children: ReactNode }) => (
  <kbd className="inline-flex min-w-6 items-center justify-center rounded-md border border-border-strong/60 bg-surface/60 px-1.5 py-0.5 font-sans text-xs font-medium text-fg">
    {children}
  </kbd>
);

/**
 * Klavye kısayolları rehberi: "?" tuşu ya da başlıktaki klavye düğmesi açar.
 * Tarayıcının kendi <dialog> öğesi kullanılır: odak içeride tutulur, Esc kapatır, kapanınca odak açan düğmeye döner.
 */
function ShortcutsHelp() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const open = () => {
    const d = dialogRef.current;
    if (!d || d.open) return;
    if (typeof d.showModal === "function") d.showModal();
    else d.setAttribute("open", ""); // showModal desteklemeyen ortam (ör. test)
  };
  const close = () => {
    const d = dialogRef.current;
    if (!d) return;
    if (typeof d.close === "function") d.close();
    else d.removeAttribute("open");
  };
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "?" || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;
      e.preventDefault();
      open();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const save = formatShortcut(parseShortcut("Mod+S"));
  const rows: { keys: ReactNode; what: string }[] = [
    { keys: <Kbd>?</Kbd>, what: t("Bu listeyi aç", "Open this list") },
    { keys: <><Kbd>Tab</Kbd> <Kbd>Shift</Kbd>+<Kbd>Tab</Kbd></>, what: t("Öğeler arasında ileri / geri git", "Move forward / back between items") },
    { keys: <><Kbd>Enter</Kbd> <Kbd>{t("Boşluk", "Space")}</Kbd></>, what: t("Odaktaki butona bas", "Press the focused button") },
    { keys: <><Kbd>←</Kbd> <Kbd>→</Kbd> <Kbd>Home</Kbd> <Kbd>End</Kbd></>, what: t("ButtonGroup seçenekleri arasında gez ve seç", "Move between and pick ButtonGroup options") },
    { keys: <Kbd>F8</Kbd>, what: t("Bildirimlere atla", "Jump to notifications") },
    { keys: <Kbd>Esc</Kbd>, what: t("Odaktaki bildirimi, açık paneli ya da onay bekleyen butonu kapat", "Close the focused notification, the open panel or a button awaiting confirmation") },
    { keys: <Kbd>{save}</Kbd>, what: t("Kaydet (Button bölümündeki kısayol örneği)", "Save (the shortcut example in the Button section)") },
  ];
  return (
    <>
      <IconButton
        icon={<KeyboardIcon />}
        label={t("Klavye kısayolları (?)", "Keyboard shortcuts (?)")}
        variant="secondary"
        size="sm"
        aria-keyshortcuts="?"
        // Dokunmatik cihazda klavye yok: düğme gizlenir
        className="glass rounded-full border-border-strong/55! hover:border-primary/60! pointer-coarse:hidden"
        onClick={open}
      />
      <dialog
        ref={dialogRef}
        aria-labelledby="shortcuts-title"
        // Pencerenin dışına (karartılmış alana) tıklanınca kapanır: o tıklama dialog'un kendisine gelir
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        className="glass-strong m-auto w-[min(30rem,calc(100vw-2rem))] rounded-card p-0 text-fg backdrop:bg-black/40 backdrop:backdrop-blur-sm"
      >
        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 id="shortcuts-title" className="font-display text-xl font-light tracking-tight">
              {t("Klavye kısayolları", "Keyboard shortcuts")}
            </h2>
            <IconButton icon={<CloseIcon />} label={t("Kapat", "Close")} size="sm" onClick={close} />
          </div>
          <dl className="flex flex-col divide-y divide-border text-sm">
            {rows.map((r) => (
              <div key={r.what} className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-fg-muted">{r.what}</dt>
                <dd className="flex shrink-0 flex-wrap items-center justify-end gap-1">{r.keys}</dd>
              </div>
            ))}
          </dl>
        </div>
      </dialog>
    </>
  );
}

/**
 * Dil anahtarı (TR / EN): sürgü sağa kayınca arayüz İngilizce olur. Seçim tarayıcıda hatırlanır.
 * Ekran okuyucu bunu "English" adlı bir anahtar (switch) olarak duyar; açık = İngilizce.
 * Sürgü önce yerine kayar, sonra sayfa yeni dille yeniden açılır (bkz. lib/i18n.ts).
 */
function LanguageSwitch() {
  const [english, setEnglish] = useState(lang === "en");
  return (
    <button
      type="button"
      role="switch"
      aria-checked={english}
      aria-label="English"
      title={english ? "Türkçeye geç" : "Switch to English"}
      onClick={() => {
        const next = !english;
        setEnglish(next);
        window.setTimeout(() => setLang(next ? "en" : "tr"), 180);
      }}
      className="glass relative inline-flex h-8 shrink-0 items-center rounded-full border-border-strong/55! p-0.5 text-xs font-semibold transition-colors hover:border-primary/60! focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {/* Kayan zemin: seçili dilin altında durur */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-0.5 bottom-0.5 left-0.5 w-9 rounded-full bg-primary transition-transform duration-200 ease-out motion-reduce:transition-none",
          english && "translate-x-9",
        )}
      />
      <span aria-hidden="true" className={cn("relative w-9 text-center transition-colors", english ? "text-fg-muted" : "text-on-primary")}>
        TR
      </span>
      <span aria-hidden="true" className={cn("relative w-9 text-center transition-colors", english ? "text-on-primary" : "text-fg-muted")}>
        EN
      </span>
    </button>
  );
}

const sections = [
  { id: "button", label: "Button" },
  { id: "toast", label: "Toast" },
  { id: "input", label: "Input" },
  { id: "select", label: "Select" },
  { id: "modal", label: "Modal" },
  { id: "badge", label: "Badge" },
  { id: "empty-state", label: "Empty State" },
  { id: "loading-state", label: "Loading State" },
];

/**
 * Şu an ekranda okunan bölüm: ekranın üst-orta bandına giren bölüm "aktif" sayılır.
 * Kaydırma olayını her karede dinlemek yerine IntersectionObserver kullanılır (akıcılık için).
 */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [ids]);
  return active;
}

const sectionIds = sections.map((s) => s.id);

export function App() {
  const active = useActiveSection(sectionIds);
  return (
    <div className="flex min-h-screen flex-col gap-3 p-2 md:p-3">
      {/* Başlık sayfanın üstünde durur, kaydırınca peşinden gelmez */}
      <header className="glass flex flex-wrap items-center justify-between gap-3 rounded-card px-4 py-2.5">
        {/* Marka: elmas işaret + CUBE; renk vurgu token'ından gelir */}
        <a href="#" className="flex min-w-0 flex-col gap-0.5 rounded-control px-1 py-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          <span className="flex items-center gap-2 text-primary">
            <svg className="size-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2.5 21.5 12 12 21.5 2.5 12z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              <path d="M12 7.5 16.5 12 12 16.5 7.5 12z" fill="currentColor" />
            </svg>
            <span className="font-display text-2xl leading-none font-bold tracking-wide">CUBE</span>
          </span>
          <span className="truncate text-xs text-fg-muted">Mini Design System</span>
        </a>
        {/* Telefonda: üst satırda logo + tema, bağlantılar alt satırda */}
        <nav aria-label={t("Bileşenler", "Components")} className="order-last flex w-full flex-wrap items-center gap-2 text-sm sm:order-none sm:w-auto">
          {sections.map((s) => {
            const current = active === s.id;
            return (
              <a
                key={s.id}
                href={`#${s.id}`}
                // Ekran okuyucu "şu anki konum" der; görünürde de vurgulanır
                aria-current={current ? "location" : undefined}
                className={cn(
                  // Cam kenarlı, yuvarlak bağlantı: başlık camının üstünde ayrı bir cam parça gibi durur
                  // "!": glass kendi soluk kenar rengini verir; burada kenar belirgin olsun diye o ezilir
                  "glass rounded-full border-border-strong/55! px-4 py-1.5 font-medium text-fg-muted transition-colors",
                  "hover:border-primary/60! hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  current && "border-primary/80! bg-primary-soft! text-primary hover:text-primary",
                )}
              >
                {s.label}
              </a>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSwitch />
          <ShortcutsHelp />
          <ToastHistoryButton />
          <ThemeButton />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-16 px-2 py-6 sm:px-4">
        <ButtonSection />
        <ToastSection />
        <InputSection />
        <SelectSection />
        <ModalSection />
        <BadgeSection />
        <EmptyStateSection />
        <LoadingStateSection />
      </main>
    </div>
  );
}
