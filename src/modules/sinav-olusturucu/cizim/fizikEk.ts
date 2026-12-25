// Fizik ek şekilleri: ışın üzerine ara ok, halka akım, solenoid (alan çizgileriyle),
// düz tel alan çizgileri, ⊗/⊙ alanı, iki kaynaklı girişim deseni, enerji düzeyi diyagramı
// ve devre düğüm noktası.
//
// Hepsi tek kutuya (x, y, w, h) çizilir; küçük ayarlar `s.ek` (FizikEk) içindedir:
// ters (yön), sayi / sayi2 (adet), metin / metin2 (enerji düzeyleri ve geçişleri).
// Siyah-beyaz baskıda okunur: yalnız siyah çizgi, ⊗/⊙ için içi boş daire + çarpı / nokta.

import type { FizikEk, Nokta, Sekil } from "./tipler";
import { MUREKKEP } from "./sabitler";
import { FIZIK_ETIKET_PUNTO, fizikMetniCiz, fizikMetniOlcu } from "./fizik";

type FizikSekli = Extract<Sekil, { tur: "fizik" }>;

export const FIZIK_EK_NESNELERI = [
  "isinOk", "halkaAkim", "solenoid", "telAlan", "alanNokta", "akimliTel", "dalgaGirisim", "enerjiDuzeyi",
  "transformator", "paralelLevha", "olcuOku",
] as const;
export const fizikEkMi = (nesne: string) => (FIZIK_EK_NESNELERI as readonly string[]).includes(nesne);

const TAM = Math.PI * 2;

function cizgi(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

/** (x, y) ucunda `aci` yönüne bakan dolu ok başı. */
function okBasi(ctx: CanvasRenderingContext2D, x: number, y: number, aci: number, boy: number) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - boy * Math.cos(aci - 0.42), y - boy * Math.sin(aci - 0.42));
  ctx.lineTo(x - boy * Math.cos(aci + 0.42), y - boy * Math.sin(aci + 0.42));
  ctx.closePath();
  ctx.fill();
}

/** Sayfaya giren (⊗: daire + çarpı) ya da çıkan (⊙: daire + nokta) alan/akım simgesi. */
export function girenCikanSimgesi(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, giren: boolean) {
  ctx.save();
  ctx.lineWidth = Math.max(1, ctx.lineWidth * 0.85);
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAM); ctx.stroke();
  if (giren) {
    const d = r * Math.SQRT1_2;
    cizgi(ctx, cx - d, cy - d, cx + d, cy + d);
    cizgi(ctx, cx - d, cy + d, cx + d, cy - d);
  } else {
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.6, r * 0.3), 0, TAM); ctx.fill();
  }
  ctx.restore();
}

const sinirla = (v: number | undefined, varsayilan: number, a: number, b: number) =>
  Math.max(a, Math.min(b, Math.round(Number.isFinite(v as number) ? (v as number) : varsayilan)));

// ── Işın üzerine ara ok ────────────────────────────────────────────────────

function isinOkCiz(ctx: CanvasRenderingContext2D, s: FizikSekli, ek: FizikEk) {
  const { x, y, w, h } = s;
  const cy = y + h / 2;
  const n = sinirla(ek.sayi, 1, 0, 4);
  const sonOk = ek.sayi2 === 1;
  const ters = ek.ters === true;
  const boy = 9 + s.kalinlik * 1.2;
  cizgi(ctx, x, cy, x + w, cy);
  const aci = ters ? Math.PI : 0;
  for (let i = 1; i <= n; i += 1) {
    const px = x + (w * i) / (n + 1);
    okBasi(ctx, px + (ters ? -boy * 0.5 : boy * 0.5), cy, aci, boy);
  }
  if (sonOk) okBasi(ctx, ters ? x : x + w, cy, aci, boy);
}

// ── Halka akım ─────────────────────────────────────────────────────────────

/** Yarı-elips yay üstünde, yönü (dx, dy) olan küçük ok. */
function yayOku(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number, boy = 7) {
  okBasi(ctx, x + dx * boy * 0.5, y + dy * boy * 0.5, Math.atan2(dy, dx), boy);
}

function halkaAkimCiz(ctx: CanvasRenderingContext2D, s: FizikSekli, ek: FizikEk) {
  const { x, y, w, h } = s;
  const cx = x + w / 2, cy = y + h / 2;
  const ters = ek.ters === true;
  // Halkanın kesiti: solda ⊙, sağda ⊗ (eksen yukarı); ters → tersi.
  const d = Math.min(w * 0.16, 40);
  const r = 7;
  girenCikanSimgesi(ctx, cx - d, cy, r, ters);
  girenCikanSimgesi(ctx, cx + d, cy, r, !ters);
  // Merkez ekseni (yukarı = +, ters → aşağı)
  const yon = ters ? 1 : -1;
  cizgi(ctx, cx, y + 4, cx, y + h - 4);
  okBasi(ctx, cx, yon < 0 ? y + 2 : y + h - 2, yon < 0 ? -Math.PI / 2 : Math.PI / 2, 10);
  // Her telin etrafında kapalı alan çizgileri: iç taraf eksen yönünde, dış taraf tersine
  const adet = sinirla(ek.sayi, 2, 1, 3);
  for (let k = 1; k <= adet; k += 1) {
    const u = (d * k) / (adet + 0.6); // iç taraf (merkeze yakın)
    const v = d + (w / 2 - d - 6) * (k / adet); // dış taraf
    for (const taraf of [1, -1]) {
      const iX = cx + taraf * u, oX = cx + taraf * v;
      const ort = (iX + oX) / 2, a = Math.abs(oX - iX) / 2;
      const b = Math.min(h / 2 - 6, 24 + k * (h / 2 - 30) / adet);
      ctx.beginPath(); ctx.ellipse(ort, cy, a, b, 0, 0, TAM); ctx.stroke();
      // iç kenarda eksen yönünde, dış kenarda ters yönde ok
      yayOku(ctx, iX, cy, 0, yon, 8);
      yayOku(ctx, oX, cy, 0, -yon, 8);
    }
  }
}

// ── Solenoid ───────────────────────────────────────────────────────────────

function solenoidCiz(ctx: CanvasRenderingContext2D, s: FizikSekli, ek: FizikEk) {
  const { x, y, w, h } = s;
  const cy = y + h / 2;
  const sarim = sinirla(ek.sayi, 6, 3, 14);
  const x0 = x + w * 0.24, x1 = x + w * 0.76;
  const ry = Math.min(h * 0.2, 30);
  const adim = (x1 - x0) / sarim;
  const yon = ek.ters ? -1 : 1;
  // Sarımlar: eğik ön teller (alt-sol → üst-sağ yarı elips)
  ctx.save();
  for (let i = 0; i < sarim; i += 1) {
    const cx = x0 + adim * (i + 0.5);
    ctx.beginPath();
    ctx.ellipse(cx, cy, adim * 0.55, ry, 0, -Math.PI / 2, Math.PI / 2, false);
    ctx.stroke();
  }
  // Uç telleri (üst kenar boyunca arka teller ince)
  ctx.lineWidth = Math.max(0.8, ctx.lineWidth * 0.55);
  cizgi(ctx, x0 - adim * 0.05, cy - ry, x1, cy - ry);
  ctx.restore();
  // Besleme telleri
  cizgi(ctx, x, cy + ry, x0 + adim * 0.5, cy + ry);
  cizgi(ctx, x1 + adim * 0.05, cy - ry, x + w, cy - ry);
  // İç alan çizgileri: eksene paralel, ortada ok
  for (const k of [-0.45, 0, 0.45]) {
    const yy = cy + ry * k;
    ctx.save(); ctx.lineWidth = Math.max(0.9, ctx.lineWidth * 0.7);
    cizgi(ctx, x0 - 6, yy, x1 + 6, yy);
    ctx.restore();
    okBasi(ctx, (x0 + x1) / 2 + yon * 8, yy, yon > 0 ? 0 : Math.PI, 8);
  }
  // Dış dönüş çizgileri: sağ uçtan çıkıp yukarı/aşağıdan dolanarak sola döner
  for (const taraf of [-1, 1]) {
    const dis = taraf * Math.min(h * 0.46, ry + 26);
    for (const katsayi of [0.62, 1]) {
      const yy = cy + dis * katsayi;
      ctx.save(); ctx.lineWidth = Math.max(0.9, ctx.lineWidth * 0.7);
      ctx.beginPath();
      const sagUc = yon > 0 ? x1 + 6 : x0 - 6, solUc = yon > 0 ? x0 - 6 : x1 + 6;
      ctx.moveTo(sagUc, cy + ry * 0.45 * taraf);
      ctx.bezierCurveTo(sagUc + yon * w * 0.2, yy, solUc - yon * w * 0.2, yy, solUc, cy + ry * 0.45 * taraf);
      ctx.stroke();
      ctx.restore();
      okBasi(ctx, (x0 + x1) / 2 - yon * 6, yy, yon > 0 ? Math.PI : 0, 8);
    }
  }
}

// ── Düz tel alanı ──────────────────────────────────────────────────────────

function telAlanCiz(ctx: CanvasRenderingContext2D, s: FizikSekli, ek: FizikEk) {
  const { x, y, w, h } = s;
  const cx = x + w / 2, cy = y + h / 2;
  const giren = ek.ters === true; // ⊗: akım sayfaya giriyor → alan saat yönünde
  const adet = sinirla(ek.sayi, 3, 1, 5);
  const R = Math.min(w, h) / 2 - 4;
  girenCikanSimgesi(ctx, cx, cy, Math.min(9, R / (adet + 1)), giren);
  for (let k = 1; k <= adet; k += 1) {
    const r = Math.max(14, (R * k) / adet);
    ctx.save(); ctx.lineWidth = Math.max(1, ctx.lineWidth * 0.8);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAM); ctx.stroke();
    ctx.restore();
    // Ok: çemberin üstünde (açı -90°), teğet yönü: saat yönü (giren) → +x; saat tersi (çıkan) → −x
    const yon = giren ? 1 : -1;
    okBasi(ctx, cx + yon * 5, cy - r, yon > 0 ? 0 : Math.PI, 8);
  }
}

// ── ⊗ / ⊙ alanı ────────────────────────────────────────────────────────────

/** Alan çizgisi yönü (ek.metin): boş = ⊗/⊙ simgeleri; aksi hâlde oklu paralel çizgiler. */
export const ALAN_CIZGI_YONLERI = ["sag", "sol", "yukari", "asagi"] as const;
export type AlanCizgiYonu = (typeof ALAN_CIZGI_YONLERI)[number];
export const alanCizgiYonu = (ek: FizikEk): AlanCizgiYonu | null => ((ALAN_CIZGI_YONLERI as readonly string[]).includes(ek.metin ?? "") ? (ek.metin as AlanCizgiYonu) : null);

function alanNoktaCiz(ctx: CanvasRenderingContext2D, s: FizikSekli, ek: FizikEk) {
  const { x, y, w, h } = s;
  const sutun = sinirla(ek.sayi, 5, 1, 14);
  const satir = sinirla(ek.sayi2, 3, 1, 10);
  const yon = alanCizgiYonu(ek);
  if (yon) {
    // Düzgün alan çizgileri: yöne paralel, eşit aralıklı, ucunda ok (yatayda satır, düşeyde sütun sayısı kadar).
    const yatay = yon === "sag" || yon === "sol";
    const n = yatay ? satir : sutun;
    const boy = Math.max(6, Math.min(13, Math.min(w, h) * 0.18));
    ctx.save();
    ctx.lineWidth = Math.max(1, ctx.lineWidth * 0.85);
    for (let i = 0; i < n; i += 1) {
      const t = (i + 0.5) / n;
      if (yatay) {
        const yy = y + h * t, a = yon === "sag" ? x + 2 : x + w - 2, b = yon === "sag" ? x + w - 2 : x + 2;
        cizgi(ctx, a, yy, b - (yon === "sag" ? boy * 0.7 : -boy * 0.7), yy);
        okBasi(ctx, b, yy, yon === "sag" ? 0 : Math.PI, boy);
      } else {
        const xx = x + w * t, a = yon === "asagi" ? y + 2 : y + h - 2, b = yon === "asagi" ? y + h - 2 : y + 2;
        cizgi(ctx, xx, a, xx, b - (yon === "asagi" ? boy * 0.7 : -boy * 0.7));
        okBasi(ctx, xx, b, yon === "asagi" ? Math.PI / 2 : -Math.PI / 2, boy);
      }
    }
    ctx.restore();
    return;
  }
  const giren = ek.ters === true;
  const cw = w / sutun, ch = h / satir;
  const r = Math.max(3, Math.min(10, Math.min(cw, ch) * 0.28));
  for (let i = 0; i < sutun; i += 1) for (let j = 0; j < satir; j += 1) girenCikanSimgesi(ctx, x + cw * (i + 0.5), y + ch * (j + 0.5), r, giren);
}

// ── Akım taşıyan tel ───────────────────────────────────────────────────────
// MEB kitabındaki görünüm: uzun ince ÇUBUK (çift çizgi, beyaz dolgu, yuvarlak uçlar) — dolgusu altındaki
// ⊗/⊙ simgelerini örter. Akım çubuğun kendisiyle değil, YANINDAKİ küçük oklu "i" ile gösterilir.
//
// Ayarlar (s.ek): sayi = çubuk kalınlığı (3–16, varsayılan 7), ters = akım ters yönde (←),
// sayi2 = 1 → yatayla açıyı göster (kesikli yatay çizgi + yay + derece; açı `donus`tan gelir),
// metin = "cikan" | "giren" → KESİT kipi: tel sayfaya dik; küçük daire içinde ⊙ / ⊗.
// Etiket (s.etiket, varsayılan "i") ve yeri (s.etiketYeri: ust | alt) normal fizik etiketidir;
// ama yazı hep DÜZ çizilir (şekil döndükçe okunaklı kalır).

export const TEL_KESIT_KIPLERI = ["cikan", "giren"] as const;
export const telKesitKipi = (ek: FizikEk): "cikan" | "giren" | null => ((TEL_KESIT_KIPLERI as readonly string[]).includes(ek.metin ?? "") ? (ek.metin as "cikan" | "giren") : null);
export const telKalinligi = (ek: FizikEk) => sinirla(ek.sayi, 7, 3, 16);


type TelGeo = {
  merkez: Nokta; t: number; kesit: "cikan" | "giren" | null; yer: 1 | -1; etiket: string;
  /** Yerel (dönmemiş) nokta → dünya (döndürme + ayna). */
  dunya: (p: Nokta) => Nokta;
  /** Çubuğun dünyadaki iki ucu; solda olan `sol`. */
  sol: Nokta; sag: Nokta;
  /** Çubuğun yatayla açısı (derece, −90…90); yukarı eğik negatif (ekranda). */
  egim: number;
  aciGoster: boolean;
  /** Akım okunun yerel merkezi / etiketin yerel merkezi. */
  okMerkez: Nokta; etiketYerel: Nokta; okBoy: number; kesitR: number;
};

function telGeo(s: FizikSekli, ek: FizikEk): TelGeo {
  const merkez = { x: s.x + s.w / 2, y: s.y + s.h / 2 };
  const r = ((s.donus ?? 0) * Math.PI) / 180, co = Math.cos(r), si = Math.sin(r), ay = s.ayna ? -1 : 1;
  const dunya = (p: Nokta): Nokta => {
    const dx = (p.x - merkez.x) * ay, dy = p.y - merkez.y;
    return { x: merkez.x + dx * co - dy * si, y: merkez.y + dx * si + dy * co };
  };
  const t = telKalinligi(ek);
  const kesit = telKesitKipi(ek);
  const yer: 1 | -1 = (s.etiketYeri ?? "ust") === "alt" ? 1 : -1; // yerel y işareti: üst = −1
  const a = dunya({ x: s.x, y: merkez.y }), b = dunya({ x: s.x + s.w, y: merkez.y });
  const [sol, sag] = a.x < b.x || (a.x === b.x && a.y > b.y) ? [a, b] : [b, a];
  const egim = (Math.atan2(sag.y - sol.y, sag.x - sol.x) * 180) / Math.PI;
  const okBoy = Math.max(18, Math.min(44, s.w * 0.3));
  const okOff = t / 2 + 7;
  const kesitR = Math.max(8, Math.min(22, t * 1.5));
  return {
    merkez, t, kesit, yer, etiket: (s.etiket ?? "").trim(), dunya, sol, sag, egim, aciGoster: ek.sayi2 === 1 && !kesit,
    okMerkez: { x: merkez.x, y: merkez.y + yer * okOff }, okBoy, kesitR,
    etiketYerel: kesit ? { x: merkez.x, y: merkez.y + yer * (kesitR + 11) } : { x: merkez.x, y: merkez.y + yer * (okOff + 13) },
  };
}

const dereceYazisi = (d: number) => `${String(Math.round(Math.abs(d) * 10) / 10).replace(".", ",")}°`;

function kapsul(ctx: CanvasRenderingContext2D, x1: number, x2: number, cy: number, t: number) {
  const r = t / 2;
  ctx.beginPath();
  ctx.moveTo(x1 + r, cy - r);
  ctx.lineTo(x2 - r, cy - r);
  ctx.arc(x2 - r, cy, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(x1 + r, cy + r);
  ctx.arc(x1 + r, cy, r, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.closePath();
}

/** Çizim bağlamı şekil döndürme/aynasıyla dönmüşken, dünya (dönmemiş) eksenlerine geri döner. */
function dunyadaCiz(ctx: CanvasRenderingContext2D, s: FizikSekli, merkez: Nokta, f: () => void) {
  ctx.save();
  ctx.translate(merkez.x, merkez.y);
  ctx.scale(s.ayna ? -1 : 1, 1);
  ctx.rotate((-(s.donus ?? 0) * Math.PI) / 180);
  ctx.translate(-merkez.x, -merkez.y);
  f();
  ctx.restore();
}

function akimliTelCiz(ctx: CanvasRenderingContext2D, s: FizikSekli, ek: FizikEk) {
  const g = telGeo(s, ek);
  const { merkez, t } = g;
  const cy = merkez.y;
  const lw = Math.max(1.2, ctx.lineWidth);
  const punto = FIZIK_ETIKET_PUNTO;

  if (g.kesit) {
    // KESİT: tel sayfaya dik → beyaz dolgulu daire + ⊙ / ⊗ ve yanında "i".
    ctx.save();
    ctx.lineWidth = lw;
    ctx.beginPath(); ctx.arc(merkez.x, cy, g.kesitR, 0, TAM);
    ctx.fillStyle = "#ffffff"; ctx.fill();
    ctx.fillStyle = MUREKKEP;
    girenCikanSimgesi(ctx, merkez.x, cy, g.kesitR, g.kesit === "giren");
    ctx.restore();
  } else {
    // Açı göstergesi (dünya eksenlerinde): kesikli yatay başvuru çizgisi, yay ve derece. Çubuktan ÖNCE çizilir.
    if (g.aciGoster && Math.abs(g.egim) >= 0.5) {
      const uz = Math.max(36, s.w * 0.85), yr = Math.max(16, Math.min(34, s.w * 0.28));
      const ac = (g.egim * Math.PI) / 180;
      dunyadaCiz(ctx, s, merkez, () => {
        ctx.save();
        ctx.lineWidth = Math.max(1, lw * 0.6);
        ctx.setLineDash([3, 3]);
        cizgi(ctx, g.sol.x - 4, g.sol.y, g.sol.x + uz, g.sol.y);
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(g.sol.x, g.sol.y, yr, 0, ac, ac < 0); ctx.stroke();
        // Derece: dikey kolun DIŞINDA (kitaptaki gibi): yukarı eğikte çizginin altında, aşağı eğikte üstünde.
        const yz = dereceYazisi(g.egim), yo = fizikMetniOlcu(ctx, yz, 15), yx = g.sol.x + yr + 22, yy = g.sol.y + (ac < 0 ? 12 : -12);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(yx - yo.w / 2 - 2, yy - yo.h / 2, yo.w + 4, yo.h);
        ctx.fillStyle = MUREKKEP;
        fizikMetniCiz(ctx, yz, yx, yy, 15, "orta");
        ctx.restore();
      });
    }
    // Çubuk: çift çizgi (dış koyu + iç ince gri), beyaz dolgu → altındakini örter.
    ctx.save();
    ctx.lineWidth = lw;
    kapsul(ctx, s.x, s.x + s.w, cy, t);
    ctx.fillStyle = "#ffffff"; ctx.fill(); ctx.stroke();
    if (t >= 5) {
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = "#9ca3af";
      kapsul(ctx, s.x + 2.4, s.x + s.w - 2.4, cy, Math.max(1.5, t - 4.8));
      ctx.stroke();
    }
    ctx.restore();
    // Akım oku: çubuğun yanında (etiket tarafı), küçük dolu ok başlı.
    const ters = ek.ters === true;
    const ox = g.okMerkez.x, oy = g.okMerkez.y, yarim = g.okBoy / 2;
    const bas = ters ? ox + yarim : ox - yarim, son = ters ? ox - yarim : ox + yarim;
    ctx.save();
    // Beyaz halo: ok, altındaki ⊗/⊙ simgeleriyle karışmasın.
    const govde = () => { cizgi(ctx, bas, oy, son - (ters ? -7 : 7), oy); okBasi(ctx, son, oy, ters ? Math.PI : 0, 10); };
    ctx.strokeStyle = "#ffffff"; ctx.fillStyle = "#ffffff"; ctx.lineWidth = 6;
    govde();
    ctx.strokeStyle = MUREKKEP; ctx.fillStyle = MUREKKEP; ctx.lineWidth = Math.max(1.4, lw * 0.8);
    govde();
    ctx.restore();
  }
  if (g.etiket) {
    const w = g.dunya(g.etiketYerel);
    const o = fizikMetniOlcu(ctx, g.etiket, punto);
    dunyadaCiz(ctx, s, merkez, () => {
      // Etiketin arkası beyaz: altındaki alan simgeleri yazıyı bozmasın.
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(w.x - o.w / 2 - 2, w.y - o.h / 2 - 1, o.w + 4, o.h + 2);
      ctx.fillStyle = MUREKKEP;
      fizikMetniCiz(ctx, g.etiket, w.x, w.y, punto, "orta");
    });
  }
}

/** Telin DÜNYA sınırı (çubuk + akım oku + etiket + açı göstergesi): içerik kırpılmasın diye `sinirlar.ts` kullanır. */
export function akimliTelSiniri(ctx: CanvasRenderingContext2D, s: FizikSekli) {
  const ek: FizikEk = s.ek ?? {};
  const g = telGeo(s, ek);
  const noktalar: Nokta[] = [];
  if (g.kesit) {
    noktalar.push({ x: g.merkez.x - g.kesitR, y: g.merkez.y - g.kesitR }, { x: g.merkez.x + g.kesitR, y: g.merkez.y + g.kesitR });
  } else {
    const yarim = g.t / 2 + 7 + 14;
    for (const [px, sg] of [[s.x, -1], [s.x + s.w, 1]] as const) for (const dy of [-yarim, yarim]) noktalar.push(g.dunya({ x: px + sg * 0, y: g.merkez.y + dy }));
    if (g.aciGoster && Math.abs(g.egim) >= 0.5) {
      const uz = Math.max(36, s.w * 0.85), yr = Math.max(16, Math.min(34, s.w * 0.28));
      noktalar.push({ x: g.sol.x - 4, y: g.sol.y - 6 }, { x: g.sol.x + uz, y: g.sol.y + 6 }, { x: g.sol.x + yr + 44, y: g.sol.y + (g.egim < 0 ? 22 : -22) });
    }
  }
  if (g.etiket) {
    const o = fizikMetniOlcu(ctx, g.etiket, FIZIK_ETIKET_PUNTO), w = g.dunya(g.etiketYerel);
    noktalar.push({ x: w.x - o.w / 2 - 3, y: w.y - o.h / 2 - 3 }, { x: w.x + o.w / 2 + 3, y: w.y + o.h / 2 + 3 });
  }
  const x = Math.min(...noktalar.map((p) => p.x)), y = Math.min(...noktalar.map((p) => p.y));
  return { x, y, w: Math.max(...noktalar.map((p) => p.x)) - x, h: Math.max(...noktalar.map((p) => p.y)) - y };
}

// ── Girişim deseni ─────────────────────────────────────────────────────────

/** Düğüm (sönüm) çizgisi: |r1 − r2| = fark; odaklar (sx, cy ± c). */
function dugumCizgisi(ctx: CanvasRenderingContext2D, sx: number, cy: number, c: number, fark: number, kutu: { x: number; y: number; w: number; h: number }, isaret: number) {
  const a = fark / 2;
  const b2 = c * c - a * a;
  if (a <= 0 || b2 <= 0) return;
  const b = Math.sqrt(b2);
  ctx.beginPath();
  let ilk = true;
  for (let u = 0; u <= 3.2; u += 0.08) {
    const X = b * Math.sinh(u), Y = isaret * a * Math.cosh(u);
    const px = sx + X, py = cy + Y;
    if (px > kutu.x + kutu.w + 2 || py < kutu.y - 2 || py > kutu.y + kutu.h + 2) break;
    if (ilk) { ctx.moveTo(px, py); ilk = false; } else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function dalgaGirisimCiz(ctx: CanvasRenderingContext2D, s: FizikSekli, ek: FizikEk) {
  const { x, y, w, h } = s;
  const cy = y + h / 2;
  const lam = Math.max(8, Math.min(60, ek.sayi ?? 20));
  const d = Math.max(lam * 1.2, Math.min(h * 0.8, ek.sayi2 ?? h * 0.4));
  const sx = x + 8;
  const kaynaklar = [cy - d / 2, cy + d / 2];
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.lineWidth = Math.max(0.9, ctx.lineWidth * 0.55);
  for (const ky of kaynaklar) {
    for (let r = lam; r < w * 1.4 && r < 700; r += lam) {
      ctx.beginPath(); ctx.arc(sx, ky, r, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    }
  }
  if (ek.ters) {
    // Düğüm çizgileri (sönümlü girişim): kalın kesikli hiperboller; merkez çizgisi (yapıcı) düz
    ctx.lineWidth = Math.max(1.4, ctx.lineWidth * 2.2);
    ctx.setLineDash([7, 5]);
    for (let m = 0; (m + 0.5) * lam < d; m += 1) {
      const fark = (m + 0.5) * lam;
      dugumCizgisi(ctx, sx, cy, d / 2, fark, { x, y, w, h }, 1);
      dugumCizgisi(ctx, sx, cy, d / 2, fark, { x, y, w, h }, -1);
    }
    ctx.setLineDash([]);
  }
  ctx.restore();
  for (const [i, ky] of kaynaklar.entries()) {
    ctx.beginPath(); ctx.arc(sx, ky, 3.4, 0, TAM); ctx.fill();
    fizikMetniCiz(ctx, `S_${i + 1}`, sx - 4, ky + (i === 0 ? -13 : 13), 16, "sag");
  }
}

// ── Enerji düzeyi diyagramı ────────────────────────────────────────────────

export type EnerjiDuzeyi = { ad: string; e: number };
export type EnerjiGecisi = { bas: number; son: number; etiket: string };

const sayiOku = (t: string) => Number(t.trim().replace(",", ".").replace(/[−–]/g, "-"));

/** "n=1:-13,6; n=2:-3,4" → düzeyler (yazılış sırası). Okunamazsa hata metni. */
export function enerjiDuzeyleriOku(metin: string): { duzeyler: EnerjiDuzeyi[] } | { hata: string } {
  const parcalar = metin.split(/[;\n]/).map((p) => p.trim()).filter(Boolean);
  if (parcalar.length < 2) return { hata: "En az 2 düzey yazın: n=1:-13,6; n=2:-3,4" };
  if (parcalar.length > 10) return { hata: "En çok 10 düzey" };
  const duzeyler: EnerjiDuzeyi[] = [];
  for (const p of parcalar) {
    const i = p.lastIndexOf(":");
    const ad = i > 0 ? p.slice(0, i).trim() : `${duzeyler.length + 1}`;
    const e = sayiOku(i > 0 ? p.slice(i + 1) : p);
    if (!Number.isFinite(e)) return { hata: `"${p.slice(0, 24)}": ad:değer biçiminde yazın (n=1:-13,6)` };
    duzeyler.push({ ad, e });
  }
  return { duzeyler };
}

/** "3>1; 3>2:Hα" → geçişler (1 tabanlı düzey sırası; üst>alt = ışıma, alt>üst = soğurma). */
export function enerjiGecisleriOku(metin: string, duzeySayisi: number): { gecisler: EnerjiGecisi[] } | { hata: string } {
  const parcalar = metin.split(/[;\n]/).map((p) => p.trim()).filter(Boolean);
  if (parcalar.length > 12) return { hata: "En çok 12 geçiş" };
  const gecisler: EnerjiGecisi[] = [];
  for (const p of parcalar) {
    const m = /^(\d+)\s*[>→-]\s*(\d+)\s*(?::\s*(.*))?$/.exec(p);
    if (!m) return { hata: `"${p.slice(0, 24)}": geçiş "3>1" ya da "3>2:Hα" biçiminde yazılır` };
    const bas = Number(m[1]), son = Number(m[2]);
    if (bas < 1 || son < 1 || bas > duzeySayisi || son > duzeySayisi || bas === son) return { hata: `"${p}": düzey sırası 1–${duzeySayisi} arasında ve farklı olmalı` };
    gecisler.push({ bas, son, etiket: (m[3] ?? "").trim() });
  }
  return { gecisler };
}

export const ENERJI_VARSAYILAN_DUZEYLER = "n=1:-13,6; n=2:-3,4; n=3:-1,51; n=4:-0,85";
export const ENERJI_VARSAYILAN_GECISLER = "2>1; 3>1; 4>2";

const eVYaz = (e: number) => `${String(Math.round(e * 100) / 100).replace(".", ",").replace("-", "−")} eV`;

/**
 * Enerji diyagramının yerleşimi — çizim ve dış pay (PNG kırpma sınırı) AYNI
 * hesabı kullansın diye tek yerde.
 */
function enerjiYerlesimi(s: FizikSekli, ek: FizikEk) {
  const { x, y, w, h } = s;
  const d = enerjiDuzeyleriOku(ek.metin ?? ENERJI_VARSAYILAN_DUZEYLER);
  const varsayilanD = enerjiDuzeyleriOku(ENERJI_VARSAYILAN_DUZEYLER) as { duzeyler: EnerjiDuzeyi[] };
  const duzeyler = "duzeyler" in d ? d.duzeyler : varsayilanD.duzeyler;
  const g = enerjiGecisleriOku(ek.metin2 ?? ENERJI_VARSAYILAN_GECISLER, duzeyler.length);
  const gecisler = "gecisler" in g ? g.gecisler : [];
  const sol = x + w * 0.2, sag = x + w * 0.8;
  const ust = y + 10, alt = y + h - 10;
  const es = ek.ters === true; // eşit aralıklı
  const sirali = [...duzeyler.keys()].sort((a, b) => duzeyler[a].e - duzeyler[b].e);
  const emin = Math.min(...duzeyler.map((q) => q.e)), emax = Math.max(...duzeyler.map((q) => q.e));
  const konumY = (i: number) => {
    if (es || emax - emin < 1e-9) return alt - ((alt - ust) * sirali.indexOf(i)) / Math.max(1, duzeyler.length - 1);
    return alt - ((duzeyler[i].e - emin) / (emax - emin)) * (alt - ust);
  };
  const ys = duzeyler.map((_, i) => konumY(i));
  // Yazı konumları: gerçek ölçekte birbirine çok yakın düzeylerin (n=3, n=4…)
  // yazıları üst üste binmesin diye aşağıdan yukarı en az 15 px aralıkla açılır;
  // çizgiler gerçek konumunda kalır, kayan yazıya ince bir kılavuz çizilir.
  const yaziY = [...ys];
  const asagidan = [...ys.keys()].sort((a, b) => ys[b] - ys[a]);
  for (let k = 1; k < asagidan.length; k += 1) {
    const onceki = yaziY[asagidan[k - 1]];
    if (onceki - yaziY[asagidan[k]] < 15) yaziY[asagidan[k]] = onceki - 15;
  }
  const gecisX = (i: number) => sol + ((sag - sol) * (i + 1)) / (gecisler.length + 1);
  return { duzeyler, gecisler, sol, sag, ys, yaziY, gecisX };
}

/**
 * Enerji diyagramında yazıların kutu DIŞINA taşan payı (yerel, dönüşsüz).
 * Düzey adları solda sağa yaslı, eV değerleri sağda sola yaslı yazılıyor;
 * dar kutuda ya da uzun adlarda (ör. "n=∞ (iyon)") kutunun dışına çıkıyor ve
 * PNG dışa aktarımında kırpılıyordu (ölçüldü: 0,55 ölçekli varsayılan
 * diyagramda sağda 19 px).
 */
export function enerjiDuzeyiDisPayi(ctx: CanvasRenderingContext2D, s: FizikSekli) {
  const ek: FizikEk = s.ek ?? {};
  const { duzeyler, gecisler, sol, sag, ys, yaziY, gecisX } = enerjiYerlesimi(s, ek);
  const PAY = 4;
  let x0 = s.x, x1 = s.x + s.w, y0 = s.y, y1 = s.y + s.h;
  const kat = (sx: number, ex: number, cy: number, yh: number) => {
    x0 = Math.min(x0, sx - PAY); x1 = Math.max(x1, ex + PAY);
    y0 = Math.min(y0, cy - yh / 2 - PAY); y1 = Math.max(y1, cy + yh / 2 + PAY);
  };
  duzeyler.forEach((q, i) => {
    const ad = fizikMetniOlcu(ctx, q.ad, 16);
    kat(sol - 8 - ad.w, sol - 8, yaziY[i], ad.h);
    const ev = fizikMetniOlcu(ctx, eVYaz(q.e), 15);
    kat(sag + 8, sag + 8 + ev.w, yaziY[i], ev.h);
  });
  gecisler.forEach((gc, i) => {
    if (!gc.etiket) return;
    const o = fizikMetniOlcu(ctx, gc.etiket, 15);
    kat(gecisX(i) + 5, gecisX(i) + 5 + o.w, (ys[gc.bas - 1] + ys[gc.son - 1]) / 2, o.h);
  });
  return { sol: s.x - x0, ust: s.y - y0, sag: x1 - (s.x + s.w), alt: y1 - (s.y + s.h) };
}

function enerjiDuzeyiCiz(ctx: CanvasRenderingContext2D, s: FizikSekli, ek: FizikEk) {
  const { duzeyler, gecisler, sol, sag, ys, yaziY, gecisX } = enerjiYerlesimi(s, ek);
  // Düzey çizgileri ve yazıları
  duzeyler.forEach((q, i) => {
    cizgi(ctx, sol, ys[i], sag, ys[i]);
    if (Math.abs(yaziY[i] - ys[i]) > 0.5) {
      ctx.save(); ctx.lineWidth = 0.8;
      cizgi(ctx, sol - 6, yaziY[i], sol, ys[i]);
      cizgi(ctx, sag, ys[i], sag + 6, yaziY[i]);
      ctx.restore();
    }
    fizikMetniCiz(ctx, q.ad, sol - 8, yaziY[i], 16, "sag");
    fizikMetniCiz(ctx, eVYaz(q.e), sag + 8, yaziY[i], 15, "sol");
  });
  // Geçiş okları: birbirinden ayrık x konumlarında
  gecisler.forEach((gc, i) => {
    const px = gecisX(i);
    const y1 = ys[gc.bas - 1], y2 = ys[gc.son - 1];
    const yon = y2 > y1 ? 1 : -1;
    cizgi(ctx, px, y1, px, y2 - yon * 6);
    okBasi(ctx, px, y2, yon > 0 ? Math.PI / 2 : -Math.PI / 2, 10);
    if (gc.etiket) fizikMetniCiz(ctx, gc.etiket, px + 5, (y1 + y2) / 2, 15, "sol");
  });
}

// ── Transformatör ──────────────────────────────────────────────────────────
// Demir çekirdek + primer/sekonder sarımlar; tekli ya da seri bağlı ikili (K–L–M–N).
// Ayarlar (s.ek): sayi = primer sarım (2–12, varsayılan 4), sayi2 = sekonder sarım (2–12, varsayılan 8),
// metin = "ikili" → iki çekirdekli K–L–M–N transformatör, ters = manyetik akı çizgisi (Φ),
// metin2 = "-" → alt sarım etiketlerini gizle (özel etiketler için "N_1|N_2" ya da "K|L|M|N").

function trafoSarimCiz(ctx: CanvasRenderingContext2D, bacakX: number, bacakW: number, yUst: number, yAlt: number, sarim: number, yon: "sol" | "sag") {
  const adim = (yAlt - yUst) / sarim;
  const xL = bacakX - 2.5;
  const xR = bacakX + bacakW + 2.5;
  const lw = ctx.lineWidth;
  for (let i = 0; i < sarim; i += 1) {
    const y0 = yUst + i * adim;
    const y1 = y0 + adim;
    // Arka ince kesikli geçiş
    ctx.save();
    ctx.lineWidth = Math.max(0.8, lw * 0.5);
    ctx.strokeStyle = "#64748b";
    ctx.setLineDash([2.5, 2.5]);
    ctx.beginPath();
    ctx.moveTo(xL + 2, y0 + adim * 0.16);
    ctx.lineTo(xR - 2, y0 + adim * 0.05);
    ctx.stroke();
    ctx.restore();
    // Ön kalın sarım (beyaz halo + koyu çizgi → çekirdeğin üstünden geçtiği net görünür)
    const dCiz = () => {
      ctx.beginPath();
      if (yon === "sol") {
        ctx.moveTo(xL, y0 + adim * 0.22);
        ctx.bezierCurveTo(xL + bacakW * 0.25, y1 + adim * 0.18, xR - bacakW * 0.2, y1 + adim * 0.18, xR, y0 + adim * 0.58);
      } else {
        ctx.moveTo(xR, y0 + adim * 0.22);
        ctx.bezierCurveTo(xR - bacakW * 0.25, y1 + adim * 0.18, xL + bacakW * 0.2, y1 + adim * 0.18, xL, y0 + adim * 0.58);
      }
      ctx.stroke();
    };
    ctx.save();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = lw + 2.4;
    dCiz();
    ctx.strokeStyle = MUREKKEP;
    ctx.lineWidth = lw;
    dCiz();
    ctx.restore();
  }
}

function trafoCekirdekCiz(
  ctx: CanvasRenderingContext2D,
  x0: number, y0: number, cw: number, ch: number,
  nSol: number, nSag: number,
  dolgu: string | undefined, akiGoster: boolean,
) {
  const th = Math.max(11, Math.min(24, Math.min(cw, ch) * 0.17));
  ctx.save();
  ctx.fillStyle = dolgu ?? "#eef2f6";
  ctx.fillRect(x0, y0, cw, ch);
  ctx.strokeRect(x0, y0, cw, ch);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x0 + th, y0 + th, cw - th * 2, ch - th * 2);
  ctx.strokeRect(x0 + th, y0 + th, cw - th * 2, ch - th * 2);
  if (akiGoster) {
    ctx.save();
    ctx.lineWidth = Math.max(0.9, ctx.lineWidth * 0.6);
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(x0 + th * 0.5, y0 + th * 0.5, cw - th, ch - th);
    ctx.setLineDash([]);
    ctx.fillStyle = MUREKKEP;
    okBasi(ctx, x0 + cw / 2 + 5, y0 + th * 0.5, 0, 7);
    okBasi(ctx, x0 + cw / 2 - 5, y0 + ch - th * 0.5, Math.PI, 7);
    ctx.restore();
  }
  ctx.restore();
  const sUst = y0 + th + Math.max(4, (ch - th * 2) * 0.08);
  const sAlt = y0 + ch - th - Math.max(4, (ch - th * 2) * 0.08);
  trafoSarimCiz(ctx, x0, th, sUst, sAlt, nSol, "sol");
  trafoSarimCiz(ctx, x0 + cw - th, th, sUst, sAlt, nSag, "sag");
  return { th, sUst, sAlt };
}

function transformatorCiz(ctx: CanvasRenderingContext2D, s: FizikSekli, ek: FizikEk) {
  const { x, y, w, h } = s;
  const ikili = ek.metin === "ikili";
  const n1 = sinirla(ek.sayi, 4, 2, 12);
  const n2 = sinirla(ek.sayi2, 8, 2, 12);
  const aki = ek.ters === true;
  const etiketGizli = ek.metin2 === "-" || s.id === "simge";
  const altPay = etiketGizli ? 2 : 18;
  const y0 = y + 3;
  const ch = Math.max(32, h - altPay - 4);
  const etiketler = (ek.metin2 && ek.metin2 !== "-" ? ek.metin2 : ikili ? "K|L|M|N" : "N_1|N_2").split("|");

  if (!ikili) {
    const ucPay = Math.max(12, w * 0.14);
    const x0 = x + ucPay;
    const cw = Math.max(44, w - ucPay * 2);
    const { th, sUst, sAlt } = trafoCekirdekCiz(ctx, x0, y0, cw, ch, n1, n2, s.dolgu, aki);
    // Sol ve sağ bağlantı uçları (devre telleri kenara tam oturur)
    cizgi(ctx, x, sUst + 2, x0, sUst + 2);
    cizgi(ctx, x, sAlt - 2, x0, sAlt - 2);
    cizgi(ctx, x0 + cw, sUst + 2, x + w, sUst + 2);
    cizgi(ctx, x0 + cw, sAlt - 2, x + w, sAlt - 2);
    if (!etiketGizli) {
      const ey = y + h - 7;
      if (etiketler[0]?.trim()) fizikMetniCiz(ctx, etiketler[0].trim(), x0 + th / 2, ey, 14, "orta");
      if (etiketler[1]?.trim()) fizikMetniCiz(ctx, etiketler[1].trim(), x0 + cw - th / 2, ey, 14, "orta");
    }
    return;
  }

  // Seri bağlı ikili transformatör (K–L ve M–N)
  const ucPay = Math.max(8, w * 0.07);
  const ara = Math.max(16, w * 0.14);
  const cw = Math.max(36, (w - ucPay * 2 - ara) / 2);
  const xA = x + ucPay;
  const xB = xA + cw + ara;
  const n3 = Math.max(2, Math.min(12, Math.round((n1 + n2) / 2)));
  const a = trafoCekirdekCiz(ctx, xA, y0, cw, ch, n1, n2, s.dolgu, aki);
  const b = trafoCekirdekCiz(ctx, xB, y0, cw, ch, n3, n2, s.dolgu, aki);
  cizgi(ctx, x, a.sUst + 2, xA, a.sUst + 2);
  cizgi(ctx, x, a.sAlt - 2, xA, a.sAlt - 2);
  cizgi(ctx, xA + cw, a.sUst + 2, xB, b.sUst + 2);
  cizgi(ctx, xA + cw, a.sAlt - 2, xB, b.sAlt - 2);
  cizgi(ctx, xB + cw, b.sUst + 2, x + w, b.sUst + 2);
  cizgi(ctx, xB + cw, b.sAlt - 2, x + w, b.sAlt - 2);
  if (!etiketGizli) {
    const ey = y + h - 7;
    const xs = [xA + a.th / 2, xA + cw - a.th / 2, xB + b.th / 2, xB + cw - b.th / 2];
    xs.forEach((px, i) => {
      if (etiketler[i]?.trim()) fizikMetniCiz(ctx, etiketler[i].trim(), px, ey, 13, "orta");
    });
  }
}

// ── Paralel yüklü levhalar ─────────────────────────────────────────────────
// Ayarlar (s.ek): metin = "yatay" → üst/alt levha (varsayılan dikey: sol/sağ),
// ters = kutupları çevir (+/− ↔ −/+), sayi = düzgün E ok sayısı (0–6, varsayılan 4),
// sayi2 = eşit aralıklı kesikli bölme çizgisi (0 = kapalı, 2–5 bölme).

function artiEksiCiz(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, arti: boolean) {
  ctx.save();
  ctx.lineWidth = Math.max(1.2, ctx.lineWidth * 0.78);
  cizgi(ctx, cx - r, cy, cx + r, cy);
  if (arti) cizgi(ctx, cx, cy - r, cx, cy + r);
  ctx.restore();
}

function paralelLevhaCiz(ctx: CanvasRenderingContext2D, s: FizikSekli, ek: FizikEk) {
  const { x, y, w, h } = s;
  const yatay = ek.metin === "yatay";
  const ters = ek.ters === true;
  const okAdet = sinirla(ek.sayi, 4, 0, 6);
  const bolme = sinirla(ek.sayi2, 0, 0, 5);
  const simge = s.id === "simge";
  const isaretPay = simge ? 5 : 14;
  const levhaK = Math.max(5, Math.min(9, Math.min(w, h) * 0.06));
  const rIsaret = simge ? 2.4 : 4;

  if (!yatay) {
    const solX = x + isaretPay;
    const sagX = x + w - isaretPay - levhaK;
    const icSol = solX + levhaK;
    const icSag = sagX;
    // Levhalar
    ctx.save();
    ctx.fillStyle = s.dolgu ?? "#e2e8f0";
    ctx.fillRect(solX, y, levhaK, h);
    ctx.strokeRect(solX, y, levhaK, h);
    ctx.fillRect(sagX, y, levhaK, h);
    ctx.strokeRect(sagX, y, levhaK, h);
    ctx.restore();
    // Dış yüzlerde + / − işaretleri
    const isaretSayi = simge ? 3 : Math.max(3, Math.min(6, Math.round(h / 26)));
    for (let i = 0; i < isaretSayi; i += 1) {
      const py = y + ((i + 0.5) / isaretSayi) * h;
      artiEksiCiz(ctx, x + isaretPay * 0.45, py, rIsaret, !ters);
      artiEksiCiz(ctx, x + w - isaretPay * 0.45, py, rIsaret, ters);
    }
    // Eşpotansiyel bölmeler (opsiyonel)
    if (bolme >= 2 && icSag - icSol > 18) {
      ctx.save();
      ctx.lineWidth = Math.max(0.85, ctx.lineWidth * 0.55);
      ctx.setLineDash([4, 4]);
      for (let i = 1; i < bolme; i += 1) {
        const bx = icSol + ((icSag - icSol) * i) / bolme;
        cizgi(ctx, bx, y + 2, bx, y + h - 2);
      }
      ctx.restore();
    }
    // Düzgün E alan okları (+ → −)
    if (okAdet > 0 && icSag - icSol > 20) {
      const boy = simge ? 5 : 8;
      ctx.save();
      ctx.lineWidth = Math.max(0.95, ctx.lineWidth * 0.65);
      for (let i = 0; i < okAdet; i += 1) {
        const py = y + ((i + 0.5) / okAdet) * h;
        const a = ters ? icSag - 8 : icSol + 8;
        const b = ters ? icSol + 8 : icSag - 8;
        ctx.setLineDash([5, 3.5]);
        cizgi(ctx, a, py, b + (ters ? boy * 0.6 : -boy * 0.6), py);
        ctx.setLineDash([]);
        okBasi(ctx, b, py, ters ? Math.PI : 0, boy);
      }
      ctx.restore();
    }
    return;
  }

  // Yatay levhalar (üst / alt)
  const ustY = y + isaretPay;
  const altY = y + h - isaretPay - levhaK;
  const icUst = ustY + levhaK;
  const icAlt = altY;
  ctx.save();
  ctx.fillStyle = s.dolgu ?? "#e2e8f0";
  ctx.fillRect(x, ustY, w, levhaK);
  ctx.strokeRect(x, ustY, w, levhaK);
  ctx.fillRect(x, altY, w, levhaK);
  ctx.strokeRect(x, altY, w, levhaK);
  ctx.restore();
  const isaretSayi = simge ? 3 : Math.max(3, Math.min(6, Math.round(w / 32)));
  for (let i = 0; i < isaretSayi; i += 1) {
    const px = x + ((i + 0.5) / isaretSayi) * w;
    artiEksiCiz(ctx, px, y + isaretPay * 0.45, rIsaret, !ters);
    artiEksiCiz(ctx, px, y + h - isaretPay * 0.45, rIsaret, ters);
  }
  if (bolme >= 2 && icAlt - icUst > 18) {
    ctx.save();
    ctx.lineWidth = Math.max(0.85, ctx.lineWidth * 0.55);
    ctx.setLineDash([4, 4]);
    for (let i = 1; i < bolme; i += 1) {
      const by = icUst + ((icAlt - icUst) * i) / bolme;
      cizgi(ctx, x + 2, by, x + w - 2, by);
    }
    ctx.restore();
  }
  if (okAdet > 0 && icAlt - icUst > 20) {
    const boy = simge ? 5 : 8;
    ctx.save();
    ctx.lineWidth = Math.max(0.95, ctx.lineWidth * 0.65);
    for (let i = 0; i < okAdet; i += 1) {
      const px = x + ((i + 0.5) / okAdet) * w;
      const a = ters ? icAlt - 8 : icUst + 8;
      const b = ters ? icUst + 8 : icAlt - 8;
      ctx.setLineDash([5, 3.5]);
      cizgi(ctx, px, a, px, b + (ters ? boy * 0.6 : -boy * 0.6));
      ctx.setLineDash([]);
      okBasi(ctx, px, b, ters ? -Math.PI / 2 : Math.PI / 2, boy);
    }
    ctx.restore();
  }
}

// ── Ölçü / mesafe oku (d, 2d, L, h) ────────────────────────────────────────
// Ayarlar (s.ek): ters = düz çizgi (varsayılan kesikli), sayi = 1 → uç çentikleri gizle.

function olcuOkuCiz(ctx: CanvasRenderingContext2D, s: FizikSekli, ek: FizikEk) {
  const { x, y, w, h } = s;
  const cy = y + h / 2;
  const boy = Math.max(6, Math.min(11, w * 0.16));
  const centik = ek.sayi !== 1;
  const centikYari = Math.min(h * 0.42, 9);
  ctx.save();
  ctx.lineWidth = Math.max(1.1, ctx.lineWidth * 0.78);
  if (centik) {
    cizgi(ctx, x, cy - centikYari, x, cy + centikYari);
    cizgi(ctx, x + w, cy - centikYari, x + w, cy + centikYari);
  }
  if (!ek.ters) ctx.setLineDash([5, 4]);
  if (w > boy * 1.6) cizgi(ctx, x + boy * 0.7, cy, x + w - boy * 0.7, cy);
  ctx.setLineDash([]);
  okBasi(ctx, x, cy, Math.PI, boy);
  okBasi(ctx, x + w, cy, 0, boy);
  ctx.restore();
}

// ── Dışa açık ──────────────────────────────────────────────────────────────

/** Ek şekillerin gövdesi (dönüş/ayna `fizikCiz`de uygulanır). */
export function fizikEkCiz(ctx: CanvasRenderingContext2D, s: FizikSekli) {
  const ek: FizikEk = s.ek ?? {};
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  switch (s.nesne) {
    case "isinOk": isinOkCiz(ctx, s, ek); break;
    case "halkaAkim": halkaAkimCiz(ctx, s, ek); break;
    case "solenoid": solenoidCiz(ctx, s, ek); break;
    case "telAlan": telAlanCiz(ctx, s, ek); break;
    case "alanNokta": alanNoktaCiz(ctx, s, ek); break;
    case "akimliTel": akimliTelCiz(ctx, s, ek); break;
    case "dalgaGirisim": dalgaGirisimCiz(ctx, s, ek); break;
    case "enerjiDuzeyi": enerjiDuzeyiCiz(ctx, s, ek); break;
    case "transformator": transformatorCiz(ctx, s, ek); break;
    case "paralelLevha": paralelLevhaCiz(ctx, s, ek); break;
    case "olcuOku": olcuOkuCiz(ctx, s, ek); break;
    default: break;
  }
  ctx.restore();
  ctx.fillStyle = MUREKKEP;
}

export type { Nokta };
