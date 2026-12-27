// Tuvalde çift tıklanan yerde açılan küçük düzenleme baloncuğu (inline popover):
// - üçgen kenarı: kenar etiketi + eş kenar tırtığı
// - üçgen köşesi: köşe adı, açı etiketi, açı işareti, eş açı yayı
// - çember/çokgen noktası: nokta adı
// - akış kutusu / fizik nesnesi / bağlayıcı: metin ya da etiket (_ ^ ve Yunan harfleri)
// Değişiklik anında uygulanır; Enter/Esc/dışarı tıklama kapatır.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Eraser, PenTool, Trash2, X } from "lucide-react";

import { useDisariTiklama } from "@/lib/disariTiklama";
import type { GrafikVerisi, Sekil } from "../../cizim/tipler";
import type { GeometriVerisi } from "../../cizim/tipler";
import { geometriEtiketiAyarla, geometriEtiketiOku, type GeoEtiketYamasi, type GeoHedef } from "../../cizim/geometriEtkilesim";
import { geometriVerisiGecerliMi, varsayilanGeometri } from "../../cizim/geometriSekilleri";
import { balonYerlesimi, grafikAralikGuncelle, grafikNoktaGuncelle, grafikNoktaSil, grafikNoktaTutamaclari, type EkranKutusu } from "../../cizim/etkilesim";
import { grafikVerisiGecerliMi, varsayilanGrafik } from "../../cizim/grafik";
import { OndalikGirdisi } from "../GrafikPaneli";
import type { Nokta } from "../../cizim/tipler";

type FizikSekli = Extract<Sekil, { tur: "fizik" }>;

export type BalonHedefi =
  | { tur: "geo"; sekilId: string; hedef: GeoHedef; ad?: string }
  | { tur: "metin"; sekilId: string }
  | { tur: "grafikNokta"; sekilId: string; egri: number; nokta: number }
  | { tur: "grafik"; sekilId: string };

const SEMBOLLER = ["°", "α", "β", "θ", "μ", "Δ", "Ω", "π", "ε", "λ", "·"];
const BOLUM = "text-[10px] font-bold uppercase tracking-wide text-slate-500";

function Hap({ aktif, onClick, children, etiket }: { aktif: boolean; onClick: () => void; children: ReactNode; etiket?: string }) {
  return (
    <button type="button" aria-pressed={aktif} aria-label={etiket} onClick={onClick}
      className={`h-10 min-w-10 rounded-lg px-2.5 text-sm font-semibold ${aktif ? "bg-brand-100 text-brand-700" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
      {children}
    </button>
  );
}

/** Metin kutusu + alt/üst simge ve sembol düğmeleri (imlecin olduğu yere yazar). */
function SembolluGirdi({ deger, onDegis, etiket, yerTutucu, cokSatir, onBitir, odakla }: {
  deger: string; onDegis: (v: string) => void; etiket: string; yerTutucu?: string; cokSatir?: boolean; onBitir: () => void; odakla?: boolean;
}) {
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!odakla) return;
    const t = window.setTimeout(() => { ref.current?.focus(); ref.current?.select?.(); }, 0);
    return () => window.clearTimeout(t);
  }, [odakla]);
  const ekle = (m: string) => {
    const g = ref.current;
    const bas = g?.selectionStart ?? deger.length, son = g?.selectionEnd ?? deger.length;
    onDegis(deger.slice(0, bas) + m + deger.slice(son));
    window.setTimeout(() => { g?.focus(); g?.setSelectionRange(bas + m.length, bas + m.length); }, 0);
  };
  const ortak = {
    ref,
    "aria-label": etiket,
    value: deger,
    placeholder: yerTutucu,
    onChange: (e: { target: { value: string } }) => onDegis(e.target.value),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onBitir(); }
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onBitir(); }
    },
    className: "w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm text-slate-800 outline-none focus:border-brand-400",
  };
  return (
    <div className="flex flex-col gap-1.5">
      {cokSatir ? <textarea rows={2} {...ortak} /> : <input {...ortak} />}
      <div className="flex flex-wrap gap-1">
        <button type="button" title="Alt simge (m_1)" aria-label="Alt simge" onMouseDown={(e) => e.preventDefault()} onClick={() => ekle("_")}
          className="h-9 min-w-9 rounded-md border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50">xₙ</button>
        <button type="button" title="Üst simge (v^2)" aria-label="Üst simge" onMouseDown={(e) => e.preventDefault()} onClick={() => ekle("^")}
          className="h-9 min-w-9 rounded-md border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50">xⁿ</button>
        {SEMBOLLER.map((s) => (
          <button key={s} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => ekle(s)}
            className="h-9 min-w-9 rounded-md border border-slate-200 bg-white px-1 text-sm text-slate-600 hover:bg-slate-50">{s}</button>
        ))}
      </div>
    </div>
  );
}

export function YerindeDuzenleBalonu({ hedef, sekil, konum, guncelle, kapat, onGrafikCizBaslat, onGrafikTemizle }: {
  hedef: BalonHedefi;
  sekil: Sekil;
  /** Tıklanan nokta, kaçınılacak şekil kutusu ve görünür alan (kaydırma kabı koordinatı). */
  konum: { nokta: Nokta; kacin: EkranKutusu | null; gorunur: EkranKutusu };
  /** Şekli verilen yeni hâliyle değiştirir (geçmiş kaydını çağıran yönetir). */
  guncelle: (yeni: Sekil) => void;
  kapat: () => void;
  onGrafikCizBaslat?: () => void;
  onGrafikTemizle?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDisariTiklama(true, kapat, ref);
  // Balonun gerçek yüksekliği ölçülür; yer, şekle değmeyecek ve görünür alana
  // sığacak biçimde ona göre seçilir (ilk çizimde tahmini 320 px).
  const [noktaUyarisi, setNoktaUyarisi] = useState("");
  const [yukseklik, setYukseklik] = useState(320);
  useLayoutEffect(() => {
    const el = ref.current;
    const olcu = el ? Math.ceil(el.scrollHeight) : 0;
    if (olcu > 0 && Math.abs(olcu - yukseklik) > 1) setYukseklik(olcu);
  });
  const yer = balonYerlesimi({ ...konum, w: 300, h: yukseklik });
  useEffect(() => {
    const tus = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); kapat(); } };
    window.addEventListener("keydown", tus, true);
    return () => window.removeEventListener("keydown", tus, true);
  }, [kapat]);

  let baslik = "Düzenle";
  let icerik: ReactNode = null;
  const fiz = sekil.tur === "fizik" ? (sekil as FizikSekli) : null;
  const geo = fiz?.geo;

  if (hedef.tur === "geo" && fiz) {
    const v: GeometriVerisi = geo && geometriVerisiGecerliMi(geo) ? geo : varsayilanGeometri(fiz.nesne);
    const deger = geometriEtiketiOku(v, hedef.hedef) ?? {};
    const yaz = (yama: GeoEtiketYamasi) => guncelle({ ...fiz, geo: geometriEtiketiAyarla(v, hedef.hedef, yama) });
    const kose = hedef.hedef.tur === "kose";
    baslik = kose ? `${hedef.ad || deger.ad || "Köşe"} ${v.tur === "cember" ? "noktası" : "köşesi"}` : `${hedef.ad || ""} kenarı`.trim();
    icerik = (
      <>
        {deger.ad !== undefined && (
          <>
            <span className={BOLUM}>{v.tur === "ucgen" || v.tur === "dortgen" ? "Köşe adı" : "Nokta adı"}</span>
            <SembolluGirdi odakla etiket={v.tur === "ucgen" || v.tur === "dortgen" ? "Köşe adı" : "Nokta adı"} deger={deger.ad} yerTutucu="A" onDegis={(t) => yaz({ ad: t })} onBitir={kapat} />
          </>
        )}
        {deger.aciEtiket !== undefined && (
          <>
            <span className={`${BOLUM} mt-1`}>Açı etiketi</span>
            <SembolluGirdi etiket="Açı etiketi" deger={deger.aciEtiket} yerTutucu="ör. 60°, α, 2x" onDegis={(t) => yaz({ aciEtiket: t })} onBitir={kapat} />
          </>
        )}
        {deger.aciIsareti !== undefined && (
          <>
            <span className={`${BOLUM} mt-1`}>Açı işareti</span>
            <div className="flex gap-1.5">
              {([["yok", "Yok"], ["yay", "Yay"], ["dik", "Dik açı ∟"]] as const).map(([d, ad]) => (
                <Hap key={d} aktif={deger.aciIsareti === d} onClick={() => yaz({ aciIsareti: d })}>{ad}</Hap>
              ))}
            </div>
          </>
        )}
        {deger.esAci !== undefined && (
          <>
            <span className={`${BOLUM} mt-1`}>Eş açı yayı</span>
            <div className="flex gap-1.5">
              {[0, 1, 2, 3].map((n) => (
                <Hap key={n} aktif={deger.esAci === n} etiket={`Eş açı yayı: ${n}`} onClick={() => yaz({ esAci: n })}>{n}</Hap>
              ))}
            </div>
          </>
        )}
        {deger.kenarEtiket !== undefined && (
          <>
            <span className={BOLUM}>Kenar etiketi</span>
            <SembolluGirdi odakla etiket="Kenar etiketi" deger={deger.kenarEtiket} yerTutucu="ör. 5 cm, x+2, a" onDegis={(t) => yaz({ kenarEtiket: t })} onBitir={kapat} />
          </>
        )}
        {deger.esKenar !== undefined && (
          <>
            <span className={`${BOLUM} mt-1`}>Eş kenar işareti</span>
            <div className="flex gap-1.5">
              {[0, 1, 2, 3].map((n) => (
                <Hap key={n} aktif={deger.esKenar === n} etiket={`Eş kenar tırtığı: ${n}`} onClick={() => yaz({ esKenar: n })}>
                  {n === 0 ? "Yok" : "|".repeat(n)}
                </Hap>
              ))}
            </div>
          </>
        )}
        {kose && deger.ad === undefined && <p className="text-xs text-slate-500">Bu noktanın adı “Ayrıntılar” panelinden değiştirilir.</p>}
      </>
    );
  } else if (hedef.tur === "metin") {
    if (sekil.tur === "akis") {
      baslik = "Kutu metni";
      icerik = sekil.denklem
        ? <p className="text-xs text-slate-500">Bu kutu denklem gösteriyor. Değiştirmek için “Ayrıntılar” panelindeki “Denklemi düzenle”yi kullanın.</p>
        : <SembolluGirdi odakla cokSatir etiket="Kutu metni" deger={sekil.metin} yerTutucu="Kutunun metni (Shift+Enter: yeni satır)" onDegis={(t) => guncelle({ ...sekil, metin: t })} onBitir={kapat} />;
    } else if (sekil.tur === "fizik") {
      baslik = "Etiket";
      icerik = <SembolluGirdi odakla etiket="Şekil etiketi" deger={sekil.etiket ?? ""} yerTutucu="ör. m_1   R_1   4 Ω" onDegis={(t) => guncelle({ ...sekil, etiket: t })} onBitir={kapat} />;
    } else if (sekil.tur === "baglayici") {
      baslik = "Ok etiketi";
      icerik = (
        <>
          <SembolluGirdi odakla etiket="Bağlayıcı etiketi" deger={sekil.etiket ?? ""} yerTutucu="ör. Evet, F, v" onDegis={(t) => guncelle({ ...sekil, etiket: t })} onBitir={kapat} />
          <div className="flex gap-1.5">
            {["Evet", "Hayır"].map((h) => <Hap key={h} aktif={sekil.etiket === h} onClick={() => guncelle({ ...sekil, etiket: h })}>{h}</Hap>)}
          </div>
        </>
      );
    }
  } else if (hedef.tur === "grafikNokta" && fiz && fiz.nesne === "grafik") {
    const veri: GrafikVerisi = fiz.grafik && grafikVerisiGecerliMi(fiz.grafik) ? fiz.grafik : varsayilanGrafik();
    const egri = veri.egriler[hedef.egri];
    const tutamac = grafikNoktaTutamaclari(fiz).find((t) => t.egri === hedef.egri && t.nokta === hedef.nokta);
    if (egri && tutamac) {
      const ad = egri.tur === "isaret" ? egri.noktalar[hedef.nokta]?.ad ?? "" : undefined;
      baslik = `${hedef.nokta + 1}. köşe noktası`;
      const noktaYaz = (yama: { x?: number; y?: number; ad?: string }) => {
        const yeni = grafikNoktaGuncelle(veri, hedef.egri, hedef.nokta, yama);
        setNoktaUyarisi(yeni ? "" : "Zaman sırasını ve sayısal sınırları kontrol edin.");
        if (yeni) guncelle({ ...fiz, grafik: yeni });
      };
      icerik = (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <OndalikGirdisi etiket={veri.xEtiket || "x"} deger={tutamac.veriX} genis onDegis={(v) => { if (v !== undefined) noktaYaz({ x: v }); }} />
            <OndalikGirdisi etiket={veri.yEtiket || "y"} deger={tutamac.veriY} genis onDegis={(v) => { if (v !== undefined) noktaYaz({ y: v }); }} />
          </div>
          {noktaUyarisi && <span role="alert">{noktaUyarisi}</span>}
          {ad !== undefined && (
            <>
              <span className={`${BOLUM} mt-1`}>Nokta adı</span>
              <SembolluGirdi etiket="Nokta adı" deger={ad} yerTutucu="A" onDegis={(t) => noktaYaz({ ad: t })} onBitir={kapat} />
            </>
          )}
          <div className="mt-1 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                const yeni = grafikNoktaSil(veri, hedef.egri, hedef.nokta);
                if (yeni) guncelle({ ...fiz, grafik: yeni });
                kapat();
              }}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <Trash2 size={14} /> Noktayı sil
            </button>
            <button type="button" onClick={kapat} className="h-9 rounded-lg bg-brand-600 px-3 text-xs font-semibold text-white hover:bg-brand-700">
              Tamam
            </button>
          </div>
          <span className="text-[10px] text-slate-500">Noktayı tuvalde sürükleyerek de taşıyabilirsiniz (Alt: serbest adım).</span>
        </>
      );
    }
  } else if (hedef.tur === "grafik" && fiz && fiz.nesne === "grafik") {
    const veri: GrafikVerisi = fiz.grafik && grafikVerisiGecerliMi(fiz.grafik) ? fiz.grafik : varsayilanGrafik();
    const yaz = (yama: Partial<GrafikVerisi>) => guncelle({ ...fiz, grafik: { ...veri, ...yama } });
    const sayilar = veri.sayilar ?? "oto";
    baslik = "Grafik hızlı düzenle";
    icerik = (
      <>
        <div className="flex flex-wrap gap-1.5">
          {onGrafikCizBaslat && (
            <button
              type="button"
              onClick={() => { kapat(); onGrafikCizBaslat(); }}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-lg bg-brand-600 px-2.5 text-xs font-semibold text-white hover:bg-brand-700"
            >
              <PenTool size={14} /> Tıklayarak nokta ekle
            </button>
          )}
          {onGrafikTemizle && (
            <button
              type="button"
              onClick={() => { kapat(); onGrafikTemizle(); }}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              <Eraser size={14} /> Temizle
            </button>
          )}
        </div>
        <span className={`${BOLUM} mt-1`}>Eksen adları</span>
        <div className="grid grid-cols-2 gap-1.5">
          <label className="grid gap-0.5 text-[11px] font-semibold text-slate-600">
            Yatay eksen
            <input aria-label="Hızlı yatay eksen" value={veri.xEtiket} maxLength={40} onChange={(e) => yaz({ xEtiket: e.target.value })}
              placeholder="t (s)" className="rounded-md border border-slate-200 px-2 py-1 text-xs font-normal text-slate-800" />
          </label>
          <label className="grid gap-0.5 text-[11px] font-semibold text-slate-600">
            Dikey eksen
            <input aria-label="Hızlı dikey eksen" value={veri.yEtiket} maxLength={40} onChange={(e) => yaz({ yEtiket: e.target.value })}
              placeholder="v (m/s)" className="rounded-md border border-slate-200 px-2 py-1 text-xs font-normal text-slate-800" />
          </label>
        </div>
        <label className="grid gap-0.5 text-[11px] font-semibold text-slate-600">
          Başlık
          <input aria-label="Hızlı grafik başlığı" value={fiz.etiket ?? ""} maxLength={80} onChange={(e) => guncelle({ ...fiz, etiket: e.target.value })}
            placeholder="Şekil I" className="rounded-md border border-slate-200 px-2 py-1 text-xs font-normal text-slate-800" />
        </label>
        <span className={`${BOLUM} mt-1`}>Eksen aralığı</span>
        <div className="flex flex-wrap gap-1.5">
          <OndalikGirdisi etiket="x min" deger={veri.xMin} bos="oto" onDegis={(v) => guncelle({ ...fiz, grafik: grafikAralikGuncelle(veri, { xMin: v }) })} />
          <OndalikGirdisi etiket="x maks" deger={veri.xMax} bos="oto" onDegis={(v) => guncelle({ ...fiz, grafik: grafikAralikGuncelle(veri, { xMax: v }) })} />
          <OndalikGirdisi etiket="y min" deger={veri.yMin} bos="oto" onDegis={(v) => guncelle({ ...fiz, grafik: grafikAralikGuncelle(veri, { yMin: v }) })} />
          <OndalikGirdisi etiket="y maks" deger={veri.yMax} bos="oto" onDegis={(v) => guncelle({ ...fiz, grafik: grafikAralikGuncelle(veri, { yMax: v }) })} />
        </div>
        <div className="mt-1 flex flex-wrap gap-1">
          <Hap aktif={!!veri.izgara} onClick={() => yaz({ izgara: !veri.izgara })}>Izgara</Hap>
          {([["oto", "Düzenli"], ["kilavuz", "Köşeler"], ["yok", "Sayısız"]] as const).map(([id, ad]) => (
            <Hap key={id} aktif={sayilar === id} onClick={() => yaz({ sayilar: id })}>{ad}</Hap>
          ))}
        </div>
      </>
    );
  }
  if (!icerik) return null;
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={baslik}
      data-testid="yerinde-duzenle"
      className="absolute z-30 flex w-[300px] max-w-[calc(100%-16px)] flex-col gap-1.5 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-3 shadow-xl"
      style={{ left: yer.left, top: yer.top, maxHeight: yer.maxH }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-slate-700">{baslik}</span>
        <button type="button" aria-label="Kapat" onClick={kapat} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"><X size={16} /></button>
      </div>
      {icerik}
    </div>
  );
}

