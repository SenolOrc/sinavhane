import { FIZIK_TANIMLARI } from "./fizik";
import { baglayiciYolu, sekilId } from "./geometri";
import type { TuvalOlcusu } from "./sabitler";
import type { BaglayiciYonu, Nokta, Sekil } from "./tipler";
import type { Kutu } from "./yerlesim";

export const SERI_ELEMANLAR = ["direnc", "ampul", "ampermetre"] as const;
type SeriEleman = typeof SERI_ELEMANLAR[number];
type Tel = Extract<Sekil, { tur: "baglayici" }>;

export function devreTeliMi(sekiller: Sekil[], tel: Sekil | undefined): tel is Tel {
  if (tel?.tur !== "baglayici" || (tel.stil ?? "dik") !== "dik" || tel.okUcu !== "yok") return false;
  return [tel.kaynak, tel.hedef].every((uc) => {
    if (!("sekilId" in uc)) return false;
    const s = sekiller.find((aday) => aday.id === uc.sekilId);
    return s?.tur === "fizik" && (s.nesne === "dugum" || FIZIK_TANIMLARI[s.nesne]?.grup === "elektrik");
  });
}

function duzKesimler(yol: Nokta[]) {
  const kesimler: { bas: Nokta; son: Nokta; dx: number; dy: number; uzunluk: number }[] = [];
  for (let i = 1; i < yol.length; i++) {
    const bas = yol[i - 1], son = yol[i];
    const dx = Math.sign(son.x - bas.x), dy = Math.sign(son.y - bas.y);
    const uzunluk = Math.hypot(son.x - bas.x, son.y - bas.y);
    const onceki = kesimler[kesimler.length - 1];
    if (onceki && onceki.dx === dx && onceki.dy === dy) {
      onceki.son = son;
      onceki.uzunluk += uzunluk;
    } else {
      kesimler.push({ bas, son, dx, dy, uzunluk });
    }
  }
  return kesimler.sort((a, b) => b.uzunluk - a.uzunluk);
}

/** Eski dış uçları ve tel biçimini koruyarak bir telin yerine iki tel ve bir eleman üretir. */
export function teleSeriEkle(sekiller: Sekil[], tel: Tel, nesne: SeriEleman, tuval: TuvalOlcusu, engeller: Kutu[]) {
  if (!devreTeliMi(sekiller, tel) || !sekiller.includes(tel)) return null;
  const tanim = FIZIK_TANIMLARI[nesne];
  for (const { bas, son, dx, dy, uzunluk } of duzKesimler(baglayiciYolu(sekiller, tel) ?? [])) {
    const w = Math.min(tanim.w, uzunluk - 12);
    if (w < 32 || (dx && dy)) continue;
    const h = tanim.h * w / tanim.w;
    const cx = (bas.x + son.x) / 2, cy = (bas.y + son.y) / 2;
    const kutu = { x: cx - (dy ? h : w) / 2, y: cy - (dy ? w : h) / 2, w: dy ? h : w, h: dy ? w : h };
    if (kutu.x < 0 || kutu.y < 0 || kutu.x + kutu.w > tuval.w || kutu.y + kutu.h > tuval.h) continue;
    if (engeller.some((k) => k.x < kutu.x + kutu.w && k.x + k.w > kutu.x && k.y < kutu.y + kutu.h && k.y + k.h > kutu.y)) continue;

    const eleman: Sekil = {
      id: sekilId(), tur: "fizik", nesne, kalinlik: tel.kalinlik, x: cx - w / 2, y: cy - h / 2, w, h,
      ...(dy ? { donus: 90 } : {}), ...(tanim.etiket ? { etiket: tanim.etiket } : {}),
      ...(tel.grupId ? { grupId: tel.grupId } : {}),
    };
    const giris: BaglayiciYonu = dx > 0 ? "sol" : dx < 0 ? "sag" : dy > 0 ? "ust" : "alt";
    const cikis: BaglayiciYonu = dx > 0 ? "sag" : dx < 0 ? "sol" : dy > 0 ? "alt" : "ust";
    const ilk: Tel = { ...tel, hedef: { sekilId: eleman.id, yon: giris } };
    const ikinci: Tel = { ...tel, id: sekilId(), kaynak: { sekilId: eleman.id, yon: cikis } };
    delete ikinci.etiket;
    const yeni = sekiller.slice();
    yeni.splice(yeni.indexOf(tel), 1, eleman, ilk, ikinci);
    return { sekiller: yeni, eleman };
  }
  return null;
}
