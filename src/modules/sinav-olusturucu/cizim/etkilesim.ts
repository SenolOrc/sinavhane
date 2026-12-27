// Doğrudan etkileşim (direct manipulation) yardımcıları — saf geometri.
//
// (Geometri köşe/nokta tutamaçları ve çift tıklama hedefi: geometriEtkilesim.ts.)
// - Grafikte `noktalar` eğrisinin köşe noktası tutamaçları (eksen adımına yakalanır).
// - Akış/fizik şekillerinde 4 bağlantı portu (üst, sağ, alt, sol).
// - Yüzen araç çubuğunun "Yatay çevir" ve "90° döndür" işlemleri.
//
// Editörden ayrı durur: hepsi birim testle yoklanabilir, tuval gerektirmez.

import type { BaglayiciYonu, GrafikEgrisi, GrafikVerisi, Nokta, Sekil } from "./tipler";
import { hizZamanKoseleri, hizZamanEvreleri, egriVurguNoktalari, grafikDuzeni, guzelAdim, HAREKET_SINIRI, type GrafikDuzeni } from "./grafik";
import { FIZIK_TANIMLARI } from "./fizik";
import { noktaSegmenteUzaklik, panelZeminiMi, tutunmaNoktasi } from "./geometri";

type FizikSekli = Extract<Sekil, { tur: "fizik" }>;
const RAD = Math.PI / 180;

const dondur = (p: Nokta, m: Nokta, derece: number): Nokta => {
  if (Math.abs(derece) < 0.01) return p;
  const r = derece * RAD, c = Math.cos(r), s = Math.sin(r);
  const dx = p.x - m.x, dy = p.y - m.y;
  return { x: m.x + dx * c - dy * s, y: m.y + dx * s + dy * c };
};

// ── Fizik nesnesinin yerel ↔ dünya dönüşümü (fizikCiz ile aynı: ayna, sonra dönüş) ──

export function fizikMerkezi(s: { x: number; y: number; w: number; h: number }): Nokta {
  return { x: s.x + s.w / 2, y: s.y + s.h / 2 };
}

export function fizikYereldenDunyaya(s: FizikSekli, p: Nokta): Nokta {
  const m = fizikMerkezi(s);
  const aynali = s.ayna ? { x: 2 * m.x - p.x, y: p.y } : p;
  return dondur(aynali, m, s.donus ?? 0);
}

export function fizikDunyadanYerele(s: FizikSekli, p: Nokta): Nokta {
  const m = fizikMerkezi(s);
  const q = dondur(p, m, -(s.donus ?? 0));
  return s.ayna ? { x: 2 * m.x - q.x, y: q.y } : q;
}

// ── Grafik köşe noktaları ──────────────────────────────────────────────────

/** grafikCiz ile aynı pencere (denklemli grafikte eşit birim düzeltmesi dahil). */
export function grafikPenceresi(s: FizikSekli, veri: GrafikVerisi): GrafikDuzeni {
  const d = { ...grafikDuzeni(veri) };
  if (veri.egriler.some((e) => e.tur === "denklem") && s.w > 0 && s.h > 0) {
    const birimX = (d.xMax - d.xMin) / s.w, birimY = (d.yMax - d.yMin) / s.h;
    if (birimY < birimX) {
      const yarim = (birimX * s.h) / 2, m = (d.yMin + d.yMax) / 2;
      d.yMin = m - yarim; d.yMax = m + yarim;
    } else {
      const yarim = (birimY * s.w) / 2, m = (d.xMin + d.xMax) / 2;
      d.xMin = m - yarim; d.xMax = m + yarim;
    }
  }
  return d;
}

export type GrafikNoktaTutamaci = { egri: number; nokta: number; x: number; y: number; veriX: number; veriY: number };

/** Hareket eğrisinin tuvalde tutulabilecek köşe noktaları (veri koordinatında). */
function hareketTutamacVerileri(e: Extract<GrafikEgrisi, { tur: "hareket" }>): Nokta[] {
  if (e.buyukluk === "hiz") return hizZamanKoseleri(e);
  if (e.buyukluk === "ivme") {
    const sonuc: Nokta[] = [];
    let t = 0;
    for (const ev of e.evreler) {
      const dt = Math.max(0, ev.sure);
      t += dt;
      sonuc.push({ x: t, y: ev.ivme });
    }
    return sonuc;
  }
  return egriVurguNoktalari(e);
}

/** `noktalar`, `isaret` ve `hareket` (v–t, x–t, a–t) eğrilerinin köşe noktaları, dünya koordinatında. */
export function grafikNoktaTutamaclari(s: Sekil, pencere?: GrafikDuzeni): GrafikNoktaTutamaci[] {
  if (s.tur !== "fizik" || s.nesne !== "grafik" || !s.grafik) return [];
  const veri = s.grafik;
  const d = pencere ?? grafikPenceresi(s, veri);
  if (![d.xMin, d.xMax, d.yMin, d.yMax].every(Number.isFinite) || d.xMax <= d.xMin || d.yMax <= d.yMin) return [];
  const sonuc: GrafikNoktaTutamaci[] = [];
  veri.egriler.forEach((e, ei) => {
    const liste: Nokta[] =
      e.tur === "noktalar" || e.tur === "isaret" ? e.noktalar
      : e.tur === "hareket" ? hareketTutamacVerileri(e)
      : [];
    liste.forEach((p, ni) => {
      const yerel = { x: s.x + ((p.x - d.xMin) / (d.xMax - d.xMin)) * s.w, y: s.y + s.h - ((p.y - d.yMin) / (d.yMax - d.yMin)) * s.h };
      sonuc.push({ egri: ei, nokta: ni, veriX: p.x, veriY: p.y, ...fizikYereldenDunyaya(s, yerel) });
    });
  });
  return sonuc;
}

const yuvarla = (v: number, adim: number) => {
  const r = Math.round(v / adim) * adim;
  return Math.round(r * 1e9) / 1e9;
};

const kisitla = (v: number) => Math.max(-HAREKET_SINIRI, Math.min(HAREKET_SINIRI, Math.round(v * 1e6) / 1e6));

/**
 * Dünya noktasını grafik veri koordinatına çevirir. `serbest: true` ise ince
 * adıma (eksen adımının 1/10'u), aksi halde eksen adımına yakalar.
 * Grafik kutusunun dışındaysa (10 px pay hariç) `null` döner.
 */
export function grafikDunyaNoktasi(
  s: FizikSekli,
  dunya: Nokta,
  pencere?: GrafikDuzeni,
  secenek: { serbest?: boolean; sinirla?: boolean } = {},
): Nokta | null {
  const veri = s.grafik;
  if (!veri || s.w <= 0 || s.h <= 0) return null;
  const d = pencere ?? grafikPenceresi(s, veri);
  if (![d.xMin, d.xMax, d.yMin, d.yMax].every(Number.isFinite) || d.xMax <= d.xMin || d.yMax <= d.yMin) return null;
  const p = fizikDunyadanYerele(s, dunya);
  if (secenek.sinirla !== false) {
    const pay = 10;
    if (p.x < s.x - pay || p.x > s.x + s.w + pay || p.y < s.y - pay || p.y > s.y + s.h + pay) return null;
  }
  const hamX = d.xMin + ((p.x - s.x) / s.w) * (d.xMax - d.xMin);
  const hamY = d.yMin + ((s.y + s.h - p.y) / s.h) * (d.yMax - d.yMin);
  const xAdim = d.xAdim > 0 ? (secenek.serbest ? d.xAdim / 10 : d.xAdim) : (secenek.serbest ? 0.1 : 1);
  const yAdim = d.yAdim > 0 ? (secenek.serbest ? d.yAdim / 10 : d.yAdim) : (secenek.serbest ? 0.1 : 1);
  const X = Math.max(d.xMin, Math.min(d.xMax, yuvarla(hamX, xAdim)));
  const Y = Math.max(d.yMin, Math.min(d.yMax, yuvarla(hamY, yAdim)));
  return { x: X, y: Y };
}

/** Hareket eğrisinde bir köşe noktasını yeni (X, Y) değerine taşır. */
function hareketKoseGuncelle(
  e: Extract<GrafikEgrisi, { tur: "hareket" }>,
  nokta: number,
  X: number,
  Y: number,
  minAdim: number,
): GrafikEgrisi | null {
  const pts = hareketTutamacVerileri(e);
  if (nokta < 0 || nokta >= pts.length) return null;
  if (e.buyukluk === "hiz") {
    pts[nokta] = { x: nokta === 0 ? 0 : X, y: Y };
    const hareket = hizZamanEvreleri(pts);
    return hareket ? { ...e, ...hareket } : null;
  }
  if (e.buyukluk === "ivme") {
    const bitisler = pts.map((q) => q.x);
    const tPrev = nokta === 0 ? 0 : bitisler[nokta - 1];
    const tNext = bitisler[nokta + 1];
    let nx = Math.max(tPrev + minAdim, X);
    if (tNext !== undefined && nx > tNext - minAdim) nx = Math.max(tPrev + minAdim, tNext - minAdim);
    const yeniEvreler = e.evreler.map((ev, k) => {
      if (k === nokta) return { sure: kisitla(nx - tPrev), ivme: kisitla(Y) };
      if (k === nokta + 1 && tNext !== undefined) return { ...ev, sure: kisitla(tNext - nx) };
      return ev;
    });
    return { ...e, evreler: yeniEvreler };
  }
  // Konum–zaman (parabolik olabilir): serbest sürüklemede köşeleri VE parabolik kavisi koruyarak `noktalar` eğrisine çevirir.
  let nx = X;
  if (nokta === 0) nx = 0;
  else {
    const onceki = pts[nokta - 1], sonraki = pts[nokta + 1];
    if (onceki && nx < onceki.x) nx = onceki.x;
    if (sonraki && nx > sonraki.x) nx = sonraki.x;
  }
  const noktalar = pts.map((q, i) => (i === nokta ? { x: kisitla(nx), y: kisitla(Y) } : q));
  // x(t) = x0 + v0·u + ½·a·u² parabolünde orta nokta sapması dy = -⅛·a·dt²: parabolik eğrilik kaybolmaz.
  const kavis = e.evreler.map((ev) => kisitla(-0.125 * ev.ivme * Math.max(0, ev.sure) ** 2));
  const kavisVar = kavis.some((k) => Math.abs(k) > 1e-6);
  return {
    tur: "noktalar",
    noktalar,
    ...(kavisVar ? { kavis } : {}),
    renk: e.renk,
    alan: e.alan,
    kesik: e.kesik,
    cizgi: e.cizgi,
    kilavuz: e.kilavuz,
    etiket: e.etiket,
  };
}

/**
 * Grafik köşe noktasını dünya noktasına taşır: değer eksen ADIMINA (kılavuz
 * çizgilerine) yakalanır (`serbest: true` ise ince adıma), pencere içinde kalır;
 * zaman grafiğinde (noktalar) komşu noktaların x'ini geçemez (eğri geri dönmesin).
 * `pencere` sürükleme başında dondurulan penceredir.
 */
export function grafikNoktaTasi(
  s: FizikSekli,
  egri: number,
  nokta: number,
  dunya: Nokta,
  pencere: GrafikDuzeni,
  secenek: { serbest?: boolean } = {},
): GrafikVerisi | null {
  const veri = s.grafik;
  const e = veri?.egriler[egri];
  if (!veri || !e) return null;
  const pt = grafikDunyaNoktasi(s, dunya, pencere, { serbest: secenek.serbest, sinirla: false });
  if (!pt) return null;
  let { x: X, y: Y } = pt;
  if (e.tur === "hareket") {
    if (e.buyukluk === "hiz") {
      const eski = hizZamanKoseleri(e)[nokta];
      if (!eski) return null;
      const p = fizikDunyadanYerele(s, dunya);
      const px = s.x + (eski.x - pencere.xMin) * s.w / (pencere.xMax - pencere.xMin);
      const py = s.y + s.h - (eski.y - pencere.yMin) * s.h / (pencere.yMax - pencere.yMin);
      if (Math.abs(p.x - px) <= 4) X = eski.x;
      if (Math.abs(p.y - py) <= 4) Y = eski.y;
    }
    const minAdim = secenek.serbest ? Math.max(0.05, (pencere.xAdim || 1) / 10) : Math.max(0.1, pencere.xAdim > 0 ? pencere.xAdim / 2 : 0.5);
    const yeniEgri = hareketKoseGuncelle(e, nokta, X, Y, minAdim);
    if (!yeniEgri) return null;
    return { ...veri, egriler: veri.egriler.map((k, i) => (i === egri ? yeniEgri : k)) };
  }
  if (e.tur !== "noktalar" && e.tur !== "isaret") return null;
  if (e.tur === "noktalar") {
    const onceki = e.noktalar[nokta - 1], sonraki = e.noktalar[nokta + 1];
    if (onceki && X < onceki.x) X = onceki.x;
    if (sonraki && X > sonraki.x) X = sonraki.x;
  }
  const noktalar = e.noktalar.map((q, i) => (i === nokta ? { ...q, x: X, y: Y } : q));
  return { ...veri, egriler: veri.egriler.map((k, i) => (i === egri ? ({ ...k, noktalar } as typeof k) : k)) };
}

/**
 * Tuvalde grafiğin içine tıklayarak yeni bir köşe noktası ekler.
 * Grafik boşsa (`egriler: []`) yeni bir `noktalar` eğrisi başlatır; `noktalar`
 * eğrisinde x sırasına göre doğru araya ekler; `hareket` eğrisinde önce
 * köşeleri koruyarak `noktalar`'a dönüştürüp ekler.
 */
export function grafikNoktaEkle(
  s: FizikSekli,
  dunya: Nokta,
  pencere?: GrafikDuzeni,
  secenek: { serbest?: boolean; egriIndex?: number } = {},
): GrafikVerisi | null {
  const veri = s.grafik;
  if (!veri) return null;
  const d = pencere ?? grafikPenceresi(s, veri);
  const pt = grafikDunyaNoktasi(s, dunya, d, { serbest: secenek.serbest, sinirla: true });
  if (!pt) return null;
  const xSabit = {
    xMin: veri.xMin ?? d.xMin,
    xMax: veri.xMax ?? d.xMax,
    yMin: veri.yMin ?? d.yMin,
    yMax: veri.yMax ?? d.yMax,
    xAdim: veri.xAdim ?? d.xAdim,
    yAdim: veri.yAdim ?? d.yAdim,
  };
  if (veri.egriler.length === 0) {
    return {
      ...veri,
      ...xSabit,
      egriler: [{ tur: "noktalar", noktalar: [pt], renk: "#2563eb", kilavuz: true, nokta: true }],
    };
  }
  const hedefIdx =
    secenek.egriIndex !== undefined && veri.egriler[secenek.egriIndex]
      ? secenek.egriIndex
      : veri.egriler.findIndex((e) => e.tur === "noktalar" || e.tur === "isaret" || e.tur === "hareket");
  if (hedefIdx < 0) {
    if (veri.egriler.length >= 4) return null;
    const renkler = ["#2563eb", "#dc2626", "#16a34a", "#ea580c"];
    const yeni: GrafikEgrisi = { tur: "noktalar", noktalar: [pt], renk: renkler[veri.egriler.length % renkler.length], kilavuz: true, nokta: true };
    return { ...veri, ...xSabit, egriler: [...veri.egriler, yeni] };
  }
  const hedef = veri.egriler[hedefIdx];
  const siraliEkle = (liste: Nokta[], q: Nokta): Nokta[] => {
    const idx = liste.findIndex((p) => p.x > q.x);
    return idx < 0 ? [...liste, q] : [...liste.slice(0, idx), q, ...liste.slice(idx)];
  };
  if (hedef.tur === "noktalar") {
    if (hedef.noktalar.length >= 80) return null;
    const noktalar = siraliEkle(hedef.noktalar, pt);
    return { ...veri, egriler: veri.egriler.map((k, i) => (i === hedefIdx ? { ...hedef, noktalar } : k)) };
  }
  if (hedef.tur === "isaret") {
    if (hedef.noktalar.length >= 40) return null;
    const kullanilan = new Set(hedef.noktalar.map((p) => (p.ad ?? "").trim()));
    const ad = "ABCDEFGHKLMNPRSTUVYZ".split("").find((h) => !kullanilan.has(h)) ?? "";
    const noktalar = [...hedef.noktalar, ad ? { ...pt, ad } : pt];
    return { ...veri, egriler: veri.egriler.map((k, i) => (i === hedefIdx ? { ...hedef, noktalar } : k)) };
  }
  if (hedef.tur === "hareket") {
    const mevcut = hareketTutamacVerileri(hedef);
    const noktalar = siraliEkle(mevcut, pt);
    const yeni: GrafikEgrisi = {
      tur: "noktalar",
      noktalar,
      renk: hedef.renk,
      alan: hedef.alan,
      kesik: hedef.kesik,
      cizgi: hedef.cizgi,
      kilavuz: hedef.kilavuz,
      etiket: hedef.etiket,
    };
    return { ...veri, egriler: veri.egriler.map((k, i) => (i === hedefIdx ? yeni : k)) };
  }
  return null;
}

/**
 * Grafik verisinde sabitlenmiş bir eksen aralığı (xMin/xMax/yMin/yMax) varsa
 * ve girilen/var olan bir nokta (ör. 2400) bunun dışına taşıyorsa pencereyi
 * otomatik genişletir ve adım sıkışırsa otomatiğe (`undefined`) bırakır.
 */
export function grafikPencereGenislet(veri: GrafikVerisi, yeniNokta?: Nokta): GrafikVerisi {
  const xs: number[] = [];
  const ys: number[] = [];
  if (yeniNokta && Number.isFinite(yeniNokta.x) && Number.isFinite(yeniNokta.y)) {
    xs.push(yeniNokta.x);
    ys.push(yeniNokta.y);
  }
  for (const e of veri.egriler) {
    if (e.tur === "noktalar" || e.tur === "isaret") {
      for (const p of e.noktalar) { xs.push(p.x); ys.push(p.y); }
    } else if (e.tur === "hareket") {
      for (const p of hareketTutamacVerileri(e)) { xs.push(p.x); ys.push(p.y); }
    }
  }
  if (!xs.length) return veri;
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  let { xMin, xMax, yMin, yMax, xAdim, yAdim } = veri;
  let degisti = false;
  if (xMin !== undefined && minX < xMin) {
    const a = guzelAdim(Math.max(1, (xMax ?? maxX) - minX), 6);
    xMin = Math.floor(minX / a) * a;
    degisti = true;
  }
  if (xMax !== undefined && maxX > xMax) {
    const a = guzelAdim(Math.max(1, maxX - (xMin ?? minX)), 6);
    xMax = Math.ceil(maxX / a) * a;
    degisti = true;
  }
  if (yMin !== undefined && minY < yMin) {
    const a = guzelAdim(Math.max(1, (yMax ?? maxY) - minY), 6);
    yMin = Math.floor(minY / a) * a;
    degisti = true;
  }
  if (yMax !== undefined && maxY > yMax) {
    const a = guzelAdim(Math.max(1, maxY - (yMin ?? minY)), 6);
    yMax = Math.ceil(maxY / a) * a;
    degisti = true;
  }
  if (!degisti) return veri;
  const xAralik = (xMax ?? maxX) - (xMin ?? minX);
  const yAralik = (yMax ?? maxY) - (yMin ?? minY);
  if (xAdim !== undefined && xAralik > 0 && (xAralik / xAdim > 16 || xAralik / xAdim < 2)) xAdim = undefined;
  if (yAdim !== undefined && yAralik > 0 && (yAralik / yAdim > 16 || yAralik / yAdim < 2)) yAdim = undefined;
  return { ...veri, xMin, xMax, yMin, yMax, xAdim, yAdim };
}

/**
 * Eksen aralığı (xMin/xMax/yMin/yMax) elle büyük/küçük bir değere çekildiğinde
 * eski sabit adım (`xAdim`/`yAdim`) eksende > 20 veya < 2 çizgi bırakacaksa
 * adımı otomatik (`undefined`) yapar — ör. y maks = 2000 yazınca ızgara anında
 * 0, 500, 1000, 1500, 2000'e geçer.
 */
export function grafikAralikGuncelle(
  veri: GrafikVerisi,
  yama: Partial<Pick<GrafikVerisi, "xMin" | "xMax" | "yMin" | "yMax" | "xAdim" | "yAdim">>,
): GrafikVerisi {
  const sonraki = { ...veri, ...yama };
  if (("xMin" in yama || "xMax" in yama) && !("xAdim" in yama) && sonraki.xAdim !== undefined) {
    const d = grafikDuzeni({ ...sonraki, xAdim: undefined });
    const aralik = d.xMax - d.xMin;
    if (aralik > 0 && (aralik / sonraki.xAdim > 20 || aralik / sonraki.xAdim < 2)) sonraki.xAdim = undefined;
  }
  if (("yMin" in yama || "yMax" in yama) && !("yAdim" in yama) && sonraki.yAdim !== undefined) {
    const d = grafikDuzeni({ ...sonraki, yAdim: undefined });
    const aralik = d.yMax - d.yMin;
    if (aralik > 0 && (aralik / sonraki.yAdim > 20 || aralik / sonraki.yAdim < 2)) sonraki.yAdim = undefined;
  }
  return sonraki;
}

export type GrafikKavisTutamaci = { egri: number; segment: number; x: number; y: number; kavis: number };

/** `noktalar` eğrisinin her aralığının (segment) orta noktasında 2. derece parabol bükme tutamacı (mor). */
export function grafikKavisTutamaclari(s: Sekil, pencere?: GrafikDuzeni): GrafikKavisTutamaci[] {
  if (s.tur !== "fizik" || s.nesne !== "grafik" || !s.grafik) return [];
  const veri = s.grafik;
  const d = pencere ?? grafikPenceresi(s, veri);
  if (![d.xMin, d.xMax, d.yMin, d.yMax].every(Number.isFinite) || d.xMax <= d.xMin || d.yMax <= d.yMin) return [];
  const sonuc: GrafikKavisTutamaci[] = [];
  veri.egriler.forEach((e, ei) => {
    if (e.tur !== "noktalar" || e.cizgisiz || e.noktalar.length < 2) return;
    for (let i = 0; i < e.noktalar.length - 1; i += 1) {
      const a = e.noktalar[i], b = e.noktalar[i + 1];
      if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-9) continue;
      const dy = e.kavis?.[i] ?? 0;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 + dy;
      const yerel = {
        x: s.x + ((mx - d.xMin) / (d.xMax - d.xMin)) * s.w,
        y: s.y + s.h - ((my - d.yMin) / (d.yMax - d.yMin)) * s.h,
      };
      sonuc.push({ egri: ei, segment: i, kavis: dy, ...fizikYereldenDunyaya(s, yerel) });
    }
  });
  return sonuc;
}

/** Grafik segmentinin orta noktasını yukarı/aşağı çekerek 2. derece parabolik kavis verir. */
export function grafikKavisTasi(
  s: FizikSekli,
  egri: number,
  segment: number,
  dunya: Nokta,
  pencere: GrafikDuzeni,
  secenek: { serbest?: boolean } = {},
): GrafikVerisi | null {
  const veri = s.grafik;
  const e = veri?.egriler[egri];
  if (!veri || !e || e.tur !== "noktalar" || segment < 0 || segment >= e.noktalar.length - 1) return null;
  const pt = grafikDunyaNoktasi(s, dunya, pencere, { serbest: secenek.serbest, sinirla: false });
  if (!pt) return null;
  const a = e.noktalar[segment], b = e.noktalar[segment + 1];
  const ortaY = (a.y + b.y) / 2;
  let dy = pt.y - ortaY;
  // Düz çizgiye çok yakınsa kendiliğinden 0'a (tam düz) oturur.
  const duzEsik = (pencere.yMax - pencere.yMin) * 0.035;
  if (!secenek.serbest && Math.abs(dy) < duzEsik) dy = 0;
  dy = kisitla(dy);
  const kavis = Array.from({ length: e.noktalar.length - 1 }, (_, i) => (i === segment ? dy : (e.kavis?.[i] ?? 0)));
  const kavisVar = kavis.some((k) => Math.abs(k) > 1e-6);
  const yeniEgri: GrafikEgrisi = kavisVar ? { ...e, kavis } : (() => { const { kavis: _k, ...geri } = e; return geri; })();
  return { ...veri, egriler: veri.egriler.map((k, i) => (i === egri ? yeniEgri : k)) };
}

/** Grafikte tek bir köşe noktasını sayısal (x, y) değeriyle günceller (yerinde baloncuk); taşarsa ekseni genişletir. */
export function grafikNoktaGuncelle(
  veri: GrafikVerisi,
  egriIndex: number,
  noktaIndex: number,
  yama: { x?: number; y?: number; ad?: string },
): GrafikVerisi | null {
  const e = veri.egriler[egriIndex];
  if (!e) return null;
  if (e.tur === "noktalar" || e.tur === "isaret") {
    const mevcut = e.noktalar[noktaIndex];
    if (!mevcut) return null;
    const nx = yama.x !== undefined && Number.isFinite(yama.x) ? kisitla(yama.x) : mevcut.x;
    const ny = yama.y !== undefined && Number.isFinite(yama.y) ? kisitla(yama.y) : mevcut.y;
    const noktalar = e.noktalar.map((q, i) => {
      if (i !== noktaIndex) return q;
      if (e.tur === "isaret") {
        const eskiAd = "ad" in q ? q.ad : undefined;
        const ad = yama.ad !== undefined ? yama.ad.trim() : eskiAd;
        return ad ? { x: nx, y: ny, ad } : { x: nx, y: ny };
      }
      return { x: nx, y: ny };
    });
    const guncel: GrafikVerisi = { ...veri, egriler: veri.egriler.map((k, i) => (i === egriIndex ? ({ ...k, noktalar } as GrafikEgrisi) : k)) };
    return grafikPencereGenislet(guncel, { x: nx, y: ny });
  }
  if (e.tur === "hareket") {
    const pts = hareketTutamacVerileri(e);
    const mevcut = pts[noktaIndex];
    if (!mevcut) return null;
    const nx = yama.x !== undefined && Number.isFinite(yama.x) ? kisitla(yama.x) : mevcut.x;
    const ny = yama.y !== undefined && Number.isFinite(yama.y) ? kisitla(yama.y) : mevcut.y;
    const yeniEgri = hareketKoseGuncelle(e, noktaIndex, nx, ny, 0.05);
    if (!yeniEgri) return null;
    const guncel: GrafikVerisi = { ...veri, egriler: veri.egriler.map((k, i) => (i === egriIndex ? yeniEgri : k)) };
    return grafikPencereGenislet(guncel, { x: nx, y: ny });
  }
  return null;
}

/** Grafikte bir köşe noktasını siler (yerinde baloncuk). */
export function grafikNoktaSil(veri: GrafikVerisi, egriIndex: number, noktaIndex: number): GrafikVerisi | null {
  const e = veri.egriler[egriIndex];
  if (!e) return null;
  if (e.tur === "noktalar" || e.tur === "isaret") {
    if (!e.noktalar[noktaIndex]) return null;
    const kalan = e.noktalar.filter((_, i) => i !== noktaIndex);
    if (kalan.length === 0) {
      return { ...veri, egriler: veri.egriler.filter((_, i) => i !== egriIndex) };
    }
    const temizEgri =
      e.tur === "noktalar" && e.kavis
        ? (() => {
            const { kavis: _k, ...geri } = e;
            return { ...geri, noktalar: kalan };
          })()
        : { ...e, noktalar: kalan };
    return { ...veri, egriler: veri.egriler.map((k, i) => (i === egriIndex ? (temizEgri as GrafikEgrisi) : k)) };
  }
  if (e.tur === "hareket") {
    if (e.buyukluk === "hiz") {
      const koseler = hizZamanKoseleri(e);
      if (noktaIndex <= 0 || noktaIndex >= koseler.length) return null;
      const hareket = hizZamanEvreleri(koseler.filter((_, i) => i !== noktaIndex));
      return hareket ? { ...veri, egriler: veri.egriler.map((k, i) => i === egriIndex ? { ...e, ...hareket } : k) } : null;
    }
    if (e.evreler.length <= 1) {
      return { ...veri, egriler: veri.egriler.filter((_, i) => i !== egriIndex) };
    }
    const silIdx = e.buyukluk === "ivme" ? noktaIndex : Math.max(0, Math.min(e.evreler.length - 1, noktaIndex - 1));
    return {
      ...veri,
      egriler: veri.egriler.map((k, i) => (i === egriIndex ? { ...e, evreler: e.evreler.filter((_, j) => j !== silIdx) } : k)),
    };
  }
  return null;
}

/** Grafikteki ön değer eğrilerini temizler, eksen aralığını koruyup çizime hazır kareli alan bırakır. */
export function grafikDegerleriTemizle(veri: GrafikVerisi): GrafikVerisi {
  const d = grafikDuzeni(veri);
  return {
    ...veri,
    egriler: [],
    xMin: veri.xMin ?? d.xMin,
    xMax: veri.xMax ?? d.xMax,
    yMin: veri.yMin ?? d.yMin,
    yMax: veri.yMax ?? d.yMax,
    xAdim: veri.xAdim ?? d.xAdim,
    yAdim: veri.yAdim ?? d.yAdim,
    izgara: true,
    sayilar: veri.sayilar === "kilavuz" ? "oto" : (veri.sayilar ?? "oto"),
  };
}

// ── Bağlantı portları ──────────────────────────────────────────────────────

const PORTSUZ = ["kareliAlan", "egikKuvvet", "optikDuzenek", "siviKabi", "grafik", "istatistik", "sema", "kimya", "koordinat", "aciYayi", "dikAci", "esIsaret", "ucgenABC", "dikUcgen", "benzerUcgen", "cemberGeo", "cokgenAd"];

/** Kenarlarından bağlayıcı çekilebilen şekil mi? (akış kutusu, fizik nesnesi) */
export function portluMu(s: Sekil): boolean {
  if (s.tur === "akis") return true;
  if (s.tur !== "fizik") return false;
  if (panelZeminiMi(s)) return false;
  // Fizik şekilleri (atış, enerji, çarpışma, tork…) `geo` taşır ama birbirine bağlanabilir: kutu kenarlarından.
  if (s.nesne === "fizikSekil") return true;
  if (PORTSUZ.includes(s.nesne) || FIZIK_TANIMLARI[s.nesne]?.grup === "geometri") return false;
  // Geometri ailesine yeni eklenen nesneler (veri `geo`) de portsuz.
  return !s.geo;
}

export type BaglantiPortu = { yon: Exclude<BaglayiciYonu, "oto">; x: number; y: number };

/** Dört kenarın ortası (dünyada). Yön, dönmüş şekilde portun DÜNYADAKİ yönüdür. */
export function baglantiPortlari(s: Sekil): BaglantiPortu[] {
  if (!portluMu(s) || (s.tur !== "akis" && s.tur !== "fizik")) return [];
  const m = { x: s.x + s.w / 2, y: s.y + s.h / 2 };
  // Fizik şeklinde noktalar çizimin gerçek kenarından gelir (tutunmaNoktasi zaten döndürür).
  if (s.tur === "fizik" && s.nesne === "fizikSekil") {
    return (["ust", "sag", "alt", "sol"] as const).map((y0) => {
      const d = tutunmaNoktasi(s, y0);
      const aci = Math.atan2(d.y - m.y, d.x - m.x) / RAD;
      const yon: BaglantiPortu["yon"] = aci >= -45 && aci < 45 ? "sag" : aci >= 45 && aci < 135 ? "alt" : aci >= -135 && aci < -45 ? "ust" : "sol";
      return { yon, x: d.x, y: d.y };
    });
  }
  const yerel = [
    { x: m.x, y: s.y }, { x: s.x + s.w, y: m.y }, { x: m.x, y: s.y + s.h }, { x: s.x, y: m.y },
  ];
  return yerel.map((p) => {
    const d = dondur(p, m, s.donus ?? 0);
    const aci = Math.atan2(d.y - m.y, d.x - m.x) / RAD;
    const yon: BaglantiPortu["yon"] = aci >= -45 && aci < 45 ? "sag" : aci >= 45 && aci < 135 ? "alt" : aci >= -135 && aci < -45 ? "ust" : "sol";
    return { yon, x: d.x, y: d.y };
  });
}

// ── Çevir / döndür ─────────────────────────────────────────────────────────

const aynala = (p: Nokta, cx: number): Nokta => ({ x: 2 * cx - p.x, y: p.y });
const noktaMerkezX = (noktalar: Nokta[]) => (Math.min(...noktalar.map((p) => p.x)) + Math.max(...noktalar.map((p) => p.x))) / 2;
const tersAci = (d?: number) => (d ? ((360 - d) % 360) : undefined);

/** Şekli kendi dikey ekseni etrafında yatay çevirir (dünyada ayna görüntüsü). */
export function sekilYatayCevir(s: Sekil): Sekil {
  const donus = tersAci(s.donus);
  const ortak = donus === undefined ? (() => { const k = { ...s } as Record<string, unknown>; delete k.donus; return k; })() : { ...s, donus };
  switch (s.tur) {
    case "fizik": return { ...(ortak as FizikSekli), ayna: !s.ayna };
    case "dogru": {
      const cx = (s.x1 + s.x2) / 2;
      return {
        ...(ortak as typeof s),
        x1: 2 * cx - s.x1,
        x2: 2 * cx - s.x2,
        ...(s.kavis ? { kavis: { x: 2 * cx - s.kavis.x, y: s.kavis.y } } : {}),
      };
    }
    case "ucgen": {
      const cx = noktaMerkezX([{ x: s.x1, y: 0 }, { x: s.x2, y: 0 }, { x: s.x3, y: 0 }]);
      return { ...(ortak as typeof s), x1: 2 * cx - s.x1, x2: 2 * cx - s.x2, x3: 2 * cx - s.x3 };
    }
    case "cokgen": case "dalga": case "serbest": {
      const cx = noktaMerkezX(s.noktalar);
      return { ...(ortak as typeof s), noktalar: s.noktalar.map((p) => aynala(p, cx)) };
    }
    case "dikdortgen":
      if (s.serbestKoseler) {
        const cx = noktaMerkezX(s.serbestKoseler);
        return { ...(ortak as typeof s), serbestKoseler: s.serbestKoseler.map((p) => aynala(p, cx)) };
      }
      return ortak as Sekil;
    case "elips": case "akis":
      return ortak as Sekil;
    default:
      return s;
  }
}

/** 90° saat yönünde döndürür (bağlayıcı ve metin dışında). */
export function sekilDondur90(s: Sekil): Sekil {
  if (s.tur === "baglayici") return s;
  return { ...s, donus: (((s.donus ?? 0) + 90) % 360) } as Sekil;
}

export function cevrilebilirMi(s: Sekil): boolean {
  return s.tur !== "baglayici" && s.tur !== "metin";
}

// ── Yerinde düzenleme balonunun yeri ───────────────────────────────────────

export type EkranKutusu = { x: number; y: number; w: number; h: number };

/**
 * Çift tıklama balonunun konumu (kaydırma kabı koordinatı). Balon düzenlenen
 * şeklin kutusuna (`kacin`: adlar/etiketler dahil) DEĞMEZ ve görünür alana
 * (`gorunur`) sığar: önce tıklanan yarıya göre sağ/sol yan, sonra alt, sonra
 * üst denenir. Hiçbiri tam sığmazsa en geniş boşluk seçilir; balon o boşluğa
 * `maxH` ile kısaltılır (içerik kaydırılır). Sığacak boşluk hiç yoksa (şekil
 * görünür alanı kaplıyor) balon görünür alanın içinde tutulur.
 */
export function balonYerlesimi(o: { nokta: Nokta; kacin: EkranKutusu | null; gorunur: EkranKutusu; w: number; h: number; bosluk?: number }): { left: number; top: number; maxH: number } {
  const { nokta, gorunur: g } = o;
  const pay = 8, b = o.bosluk ?? 12;
  const w = Math.min(o.w, g.w - 2 * pay);
  const enCokH = Math.max(120, g.h - 2 * pay);
  const h = Math.min(o.h, enCokH);
  const sinirX = (x: number) => Math.max(g.x + pay, Math.min(x, g.x + g.w - pay - w));
  const sinirY = (y: number, hh: number) => Math.max(g.y + pay, Math.min(y, g.y + g.h - pay - hh));
  const k = o.kacin;
  if (!k) return { left: sinirX(nokta.x + 14), top: sinirY(nokta.y + 14, h), maxH: enCokH };
  type Aday = { left: number; top: number; oda: number; tamSigar: boolean; dikey: boolean };
  const sagOda = g.x + g.w - pay - (k.x + k.w + b);
  const solOda = k.x - b - (g.x + pay);
  const altOda = g.y + g.h - pay - (k.y + k.h + b);
  const ustOda = k.y - b - (g.y + pay);
  const yanTop = sinirY(nokta.y - h / 3, h);
  const sag: Aday = { left: k.x + k.w + b, top: yanTop, oda: sagOda, tamSigar: sagOda >= w, dikey: false };
  const sol: Aday = { left: k.x - b - w, top: yanTop, oda: solOda, tamSigar: solOda >= w, dikey: false };
  const alt: Aday = { left: sinirX(nokta.x - w / 2), top: k.y + k.h + b, oda: altOda, tamSigar: altOda >= h, dikey: true };
  const ust: Aday = { left: sinirX(nokta.x - w / 2), top: k.y - b - Math.min(h, Math.max(0, ustOda)), oda: ustOda, tamSigar: ustOda >= h, dikey: true };
  const yanlar = nokta.x >= k.x + k.w / 2 ? [sag, sol] : [sol, sag];
  const sira = [...yanlar, alt, ust];
  const tam = sira.find((a) => a.tamSigar);
  if (tam) return { left: tam.left, top: tam.top, maxH: enCokH };
  // Dikey boşluklarda balon kısaltılabilir (en az ~140 px kalsın); yanlarda genişlik kısaltılamaz.
  const dikeyAday = [alt, ust].filter((a) => a.oda >= 140).sort((p, q) => q.oda - p.oda)[0];
  if (dikeyAday) {
    const maxH = Math.min(enCokH, dikeyAday.oda);
    const top = dikeyAday === ust ? k.y - b - Math.min(h, maxH) : dikeyAday.top;
    return { left: dikeyAday.left, top, maxH };
  }
  // Yer yok: şekil görünür alanı kaplıyor. Tıklanan noktanın karşı köşesine yasla.
  return { left: sinirX(nokta.x >= g.x + g.w / 2 ? g.x : g.x + g.w), top: sinirY(nokta.y >= g.y + g.h / 2 ? g.y : g.y + g.h, h), maxH: enCokH };
}

// ── Serbest çizgi yumuşatma ve otomatik şekil tanıma (Hold-to-Snap) ────────

/**
 * Serbest el çizgisini 3 noktalı ağırlıklı ortalama + Ramer–Douglas–Peucker
 * ile süzüp pürüzsüzleştirir. Başlangıç ve bitiş noktalarını aynen korur.
 */
export function serbestYumusat(noktalar: Nokta[], tolerans = 2): Nokta[] {
  if (noktalar.length < 5) return noktalar;
  const ort: Nokta[] = [noktalar[0]];
  for (let i = 1; i < noktalar.length - 1; i += 1) {
    ort.push({
      x: (noktalar[i - 1].x + noktalar[i].x * 2 + noktalar[i + 1].x) / 4,
      y: (noktalar[i - 1].y + noktalar[i].y * 2 + noktalar[i + 1].y) / 4,
    });
  }
  ort.push(noktalar[noktalar.length - 1]);
  const rdp = (dizi: Nokta[]): Nokta[] => {
    if (dizi.length <= 2) return dizi;
    let enUzak = 0;
    let indeks = 0;
    const bas = dizi[0], son = dizi[dizi.length - 1];
    for (let i = 1; i < dizi.length - 1; i += 1) {
      const u = noktaSegmenteUzaklik(dizi[i], bas, son);
      if (u > enUzak) { enUzak = u; indeks = i; }
    }
    if (enUzak > tolerans) {
      return [...rdp(dizi.slice(0, indeks + 1)).slice(0, -1), ...rdp(dizi.slice(indeks))];
    }
    return [bas, son];
  };
  return rdp(ort);
}

/**
 * Serbest çizginin sonunda yarım saniye sabit beklenince (Hold-to-Snap)
 * düz doğru veya daire/elips olarak tanınabilirse geometrik karşılığını döner.
 */
export function serbestSekilTani(
  noktalar: Nokta[],
): { tur: "dogru"; x1: number; y1: number; x2: number; y2: number } | { tur: "elips"; x: number; y: number; w: number; h: number } | null {
  if (noktalar.length < 5) return null;
  const bas = noktalar[0], son = noktalar[noktalar.length - 1];
  const aciklik = Math.hypot(son.x - bas.x, son.y - bas.y);
  let yolBoyu = 0;
  for (let i = 1; i < noktalar.length; i += 1) {
    yolBoyu += Math.hypot(noktalar[i].x - noktalar[i - 1].x, noktalar[i].y - noktalar[i - 1].y);
  }
  if (yolBoyu < 24) return null;
  // 1) Düz doğru testi: uçlar arası uzaklık yol boyunun ≥ %88'i ve maksimum sapma küçük.
  if (aciklik / yolBoyu > 0.88) {
    let sapma = 0;
    for (const p of noktalar) sapma = Math.max(sapma, noktaSegmenteUzaklik(p, bas, son));
    if (sapma < Math.max(14, aciklik * 0.08)) {
      return { tur: "dogru", x1: bas.x, y1: bas.y, x2: son.x, y2: son.y };
    }
  }
  // 2) Kapalı daire / elips testi
  const xs = noktalar.map((p) => p.x), ys = noktalar.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const w = maxX - minX, h = maxY - minY;
  if (w > 22 && h > 22 && aciklik < Math.max(w, h) * 0.45) {
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, rx = w / 2, ry = h / 2;
    const hata = noktalar.reduce((t, p) => t + Math.abs(Math.hypot((p.x - cx) / rx, (p.y - cy) / ry) - 1), 0) / noktalar.length;
    if (hata < 0.24) return { tur: "elips", x: minX, y: minY, w, h };
  }
  return null;
}

/** Kavisli doğrunun (kuadratik Bezier) eğri üstündeki orta noktası (t = 0.5). */
export function dogruKavisOrtasi(s: { x1: number; y1: number; x2: number; y2: number; kavis?: Nokta }): Nokta {
  const k = s.kavis ?? { x: (s.x1 + s.x2) / 2, y: (s.y1 + s.y2) / 2 };
  return { x: 0.25 * s.x1 + 0.5 * k.x + 0.25 * s.x2, y: 0.25 * s.y1 + 0.5 * k.y + 0.25 * s.y2 };
}

/** Doğrunun orta noktasını `hedef`e çekerek kuadratik kontrol noktasını hesaplar (düze yakınsa undefined). */
export function dogruKavisHesapla(s: { x1: number; y1: number; x2: number; y2: number }, hedef: Nokta): Nokta | undefined {
  const mx = (s.x1 + s.x2) / 2, my = (s.y1 + s.y2) / 2;
  if (Math.hypot(hedef.x - mx, hedef.y - my) < 6) return undefined;
  return { x: 2 * hedef.x - mx, y: 2 * hedef.y - my };
}
