// Serbest çizim, kavisli doğru, 2. derece parabolik grafik ve büyük değer ölçekleme senaryoları.

import type { GrafikVerisi, Sekil } from "../src/modules/sinav-olusturucu/cizim/tipler";
import { egriParcalari, grafikVerisiGecerliMi, hareketGrafigi, ORNEK_EVRELER } from "../src/modules/sinav-olusturucu/cizim/grafik";
import {
  dogruKavisHesapla,
  dogruKavisOrtasi,
  grafikAralikGuncelle,
  grafikDegerleriTemizle,
  grafikKavisTasi,
  grafikKavisTutamaclari,
  grafikNoktaEkle,
  grafikNoktaGuncelle,
  grafikNoktaSil,
  grafikNoktaTasi,
  grafikNoktaTutamaclari,
  grafikPenceresi,
  serbestSekilTani,
  serbestYumusat,
} from "../src/modules/sinav-olusturucu/cizim/etkilesim";
import { sekilGecerliMi } from "../src/modules/sinav-olusturucu/cizim/sablon";
import { FIZIK_TANIMLARI, fizikCiz, fizikSimgeCiz } from "../src/modules/sinav-olusturucu/cizim/fizik";
import { FIZIK_HAZIR_SAHNELER } from "../src/modules/sinav-olusturucu/cizim/fizikSahneSablonlari";
import { kutuphaneAra, kutuphaneGirdileri } from "../src/modules/sinav-olusturucu/cizim/kutuphane";

type FizikSekli = Extract<Sekil, { tur: "fizik" }>;

function dogrula(kosul: unknown, mesaj: string) {
  if (!kosul) throw new Error(`SERBEST-GRAFIK BAŞARISIZ: ${mesaj}`);
}

function grafikSekli(grafik: GrafikVerisi): FizikSekli {
  return { id: "g1", tur: "fizik", nesne: "grafik", kalinlik: 2, x: 100, y: 100, w: 300, h: 200, grafik };
}

// 1) v–t (hareket) grafiğinde köşe tutamaçları görünür ve sürükleyince canlı hareket evreleri güncellenir.
{
  const s = grafikSekli(hareketGrafigi("hiz", 0, 0, ORNEK_EVRELER));
  const t = grafikNoktaTutamaclari(s);
  dogrula(t.length === 4, `v–t grafiğinde 4 köşe tutamacı olmalı (${t.length})`);
  dogrula(t[1].veriX === 4 && t[1].veriY === 20, `2. köşe (4, 20) olmalı: (${t[1].veriX}, ${t[1].veriY})`);

  const penc = grafikPenceresi(s, s.grafik!);
  const hedefY = s.y + s.h - ((10 - penc.yMin) / (penc.yMax - penc.yMin)) * s.h;
  const yeni = grafikNoktaTasi(s, 0, 1, { x: t[1].x, y: hedefY }, penc);
  dogrula(yeni && grafikVerisiGecerliMi(yeni), "v–t sürükleme sonucu geçerli GrafikVerisi olmalı");
  const e = yeni!.egriler[0];
  dogrula(e.tur === "hareket" && e.buyukluk === "hiz", `v–t hareket eğrisi olarak kalmalı (${e.tur})`);
  if (e.tur === "hareket") {
    dogrula(Math.abs(e.evreler[0].ivme - 2.5) < 0.01, `yeni 1. evre ivmesi 10/4 = 2.5 olmalı (${e.evreler[0].ivme})`);
  }
  console.log("✓ v–t (hareket) grafiği köşe tutamaçları ve canlı sürükleme");
}

// 2) a–t (ivme) grafiğinde her evrenin tutamacı sürüklenebilir.
{
  const s = grafikSekli(hareketGrafigi("ivme", 0, 0, ORNEK_EVRELER));
  const t = grafikNoktaTutamaclari(s);
  dogrula(t.length === 3, `a–t grafiğinde 3 evre tutamacı olmalı (${t.length})`);
  const penc = grafikPenceresi(s, s.grafik!);
  const hedefY = s.y + s.h - ((2 - penc.yMin) / (penc.yMax - penc.yMin)) * s.h;
  const yeni = grafikNoktaTasi(s, 0, 0, { x: t[0].x, y: hedefY }, penc);
  dogrula(yeni && yeni.egriler[0].tur === "hareket", "a–t sürükleme sonrası hareket kalmalı");
  if (yeni && yeni.egriler[0].tur === "hareket") {
    dogrula(Math.abs(yeni.egriler[0].evreler[0].ivme - 2) < 0.01, `1. evre ivmesi 2 olmalı (${yeni.egriler[0].evreler[0].ivme})`);
  }
  console.log("✓ a–t (ivme) grafiği evre sürükleme");
}

// 3) Alt / serbest sürükleme eksen adımından ince değer kabul eder.
{
  const s = grafikSekli({
    egriler: [{ tur: "noktalar", noktalar: [{ x: 0, y: 0 }, { x: 4, y: 20 }, { x: 8, y: 20 }], renk: "#2563eb" }],
    xEtiket: "t (s)",
    yEtiket: "v (m/s)",
    xMin: 0, xMax: 10, yMin: 0, yMax: 25, xAdim: 2, yAdim: 5,
  });
  const penc = grafikPenceresi(s, s.grafik!);
  const dunya = {
    x: s.x + ((4.4 - penc.xMin) / (penc.xMax - penc.xMin)) * s.w,
    y: s.y + s.h - ((17.5 - penc.yMin) / (penc.yMax - penc.yMin)) * s.h,
  };
  const serbest = grafikNoktaTasi(s, 0, 1, dunya, penc, { serbest: true });
  dogrula(serbest && serbest.egriler[0].tur === "noktalar", "serbest sürükleme geçerli olmalı");
  if (serbest && serbest.egriler[0].tur === "noktalar") {
    const p = serbest.egriler[0].noktalar[1];
    dogrula(Math.abs(p.x - 4.4) < 0.05 && Math.abs(p.y - 17.5) < 0.05, `serbest adımda (4.4, 17.5) bekleniyordu: (${p.x}, ${p.y})`);
  }
  console.log("✓ Grafik köşe sürüklemede Alt (serbest adım)");
}

// 4) Ön değerleri temizle + boş grafikte tıklayarak sıfırdan grafik çiz + 2. derece parabol bükme + büyük değer otomatik ölçekleme.
{
  const baslangic = hareketGrafigi("hiz", 0, 0, ORNEK_EVRELER);
  const temiz = grafikDegerleriTemizle(baslangic);
  dogrula(temiz.egriler.length === 0 && temiz.izgara === true && temiz.xMax !== undefined, "temizlenen grafik boş, ızgaralı ve eksen aralığı korunmuş olmalı");

  let s = grafikSekli(temiz);
  const penc = grafikPenceresi(s, s.grafik!);
  const noktaDunya = (X: number, Y: number) => ({
    x: s.x + ((X - penc.xMin) / (penc.xMax - penc.xMin)) * s.w,
    y: s.y + s.h - ((Y - penc.yMin) / (penc.yMax - penc.yMin)) * s.h,
  });

  const g1 = grafikNoktaEkle(s, noktaDunya(0, 0), penc);
  dogrula(g1 && g1.egriler.length === 1 && g1.egriler[0].tur === "noktalar" && g1.egriler[0].noktalar.length === 1, "boş grafiğe ilk tık yeni eğri açmalı");
  s = { ...s, grafik: g1! };
  s = { ...s, grafik: grafikNoktaEkle(s, noktaDunya(8, 20), penc)! };
  const g3 = grafikNoktaEkle(s, noktaDunya(4, 10), penc)!;
  dogrula(g3.egriler[0].tur === "noktalar" && g3.egriler[0].noktalar.map((p) => p.x).join() === "0,4,8", "eklenen noktalar x sırasına yerleşmeli");

  // 2. derece parabolik kavis bükme (x–t hızlanan/yavaşlayan parabol)
  s = { ...s, grafik: g3 };
  const kavisler = grafikKavisTutamaclari(s, penc);
  dogrula(kavisler.length === 2, `2 aralık için 2 kavis tutamacı olmalı (${kavisler.length})`);
  const egriBukuldu = grafikKavisTasi(s, 0, 0, noktaDunya(2, 10), penc)!;
  dogrula(grafikVerisiGecerliMi(egriBukuldu), "kavisli grafik verisi geçerli olmalı");
  const parcalar = egriParcalari(egriBukuldu.egriler[0]);
  dogrula(parcalar[0].length > 10, `parabolik aralık sık örneklenmeli (${parcalar[0].length})`);

  // Büyük değer girilince (y = 2400) eksen aralığı otomatik genişler ve adım otomatiğe açılır
  const buyuk = grafikNoktaGuncelle(egriBukuldu, 0, 1, { x: 4, y: 2400 })!;
  dogrula(buyuk.yMax !== undefined && buyuk.yMax >= 2400 && buyuk.yAdim === undefined, `büyük değerde eksen genişlemeli: yMax=${buyuk.yMax}, yAdim=${buyuk.yAdim}`);
  const elleAralik = grafikAralikGuncelle({ ...temiz, yMax: 25, yAdim: 5 }, { yMax: 2000 });
  dogrula(elleAralik.yAdim === undefined, "yMax=2000 yapılınca eski yAdim=5 temizlenmeli");

  const g5 = grafikNoktaSil(buyuk, 0, 1)!;
  dogrula(g5.egriler[0].tur === "noktalar" && g5.egriler[0].noktalar.length === 2, "yerinde nokta silme");
  dogrula(grafikVerisiGecerliMi(g5), "son grafik verisi geçerli olmalı");
  console.log("✓ Ön değerleri temizle + tıklayarak çiz + 2. derece parabol + büyük değer otomatik ölçek");
}

// 5) Serbest çizgi yumuşatma, Hold-to-Snap şekil tanıma ve bükülebilir doğru
{
  const titrek = Array.from({ length: 16 }, (_, i) => ({ x: 100 + i * 12, y: 200 + (i % 2 === 0 ? 1.5 : -1.5) }));
  const yumusak = serbestYumusat(titrek);
  dogrula(yumusak.length < titrek.length && yumusak[0].x === 100 && yumusak[yumusak.length - 1].x === titrek[titrek.length - 1].x, "serbest çizgi yumuşatılmalı ve uçlar korunmalı");
  const dogruTanima = serbestSekilTani(titrek);
  dogrula(dogruTanima?.tur === "dogru", "düz çizilen serbest çizgi doğru olarak tanınmalı");

  const cember = Array.from({ length: 32 }, (_, i) => {
    const a = (i / 31) * Math.PI * 2;
    return { x: 200 + 60 * Math.cos(a), y: 200 + 60 * Math.sin(a) };
  });
  const daireTanima = serbestSekilTani(cember);
  dogrula(daireTanima?.tur === "elips", "kapalı dairesel serbest çizgi elips olarak tanınmalı");

  const k = dogruKavisHesapla({ x1: 100, y1: 200, x2: 300, y2: 200 }, { x: 200, y: 120 });
  dogrula(k && Math.abs(k.y - 40) < 1e-6, `kavis kontrol noktası (200, 40) olmalı: ${JSON.stringify(k)}`);
  const orta = dogruKavisOrtasi({ x1: 100, y1: 200, x2: 300, y2: 200, kavis: k });
  dogrula(Math.abs(orta.x - 200) < 1e-6 && Math.abs(orta.y - 120) < 1e-6, "eğri ortası hedeflenen noktadan geçmeli");
  dogrula(sekilGecerliMi({ id: "d1", tur: "dogru", kalinlik: 2, x1: 100, y1: 200, x2: 300, y2: 200, kavis: k }), "kavisli doğru şablon doğrulamasından geçmeli");
  console.log("✓ Serbest çizgi yumuşatma + Hold-to-Snap + bükülebilir doğru");
}

// 6) Yeni elektromanyetizma ve ölçü parçaları + 4 hazır sahne
{
  const sahteCtx = () => new Proxy({ font: "", lineWidth: 1 } as Record<string, unknown>, {
    get(h, k: string) {
      if (k === "measureText") return (m: string) => ({ width: [...m].length * 9 });
      if (k in h) return h[k];
      return () => undefined;
    },
    set(h, k: string, v) { h[k] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;

  const yeniler = ["acKaynak", "transformator", "paralelLevha", "olcuOku"] as const;
  for (const n of yeniler) {
    const t = FIZIK_TANIMLARI[n];
    const sekil: FizikSekli = { id: `t-${n}`, tur: "fizik", nesne: n, kalinlik: 2, x: 40, y: 40, w: t.w, h: t.h, etiket: t.etiket };
    dogrula(sekilGecerliMi(sekil), `${n} şablon doğrulamasından geçmeli`);
    fizikCiz(sahteCtx(), sekil);
    fizikSimgeCiz(sahteCtx(), n, 44, 30);
  }
  // Transformatör ikili (K-L-M-N) + Paralel levha yatay & bölmeli + Ölçü oku düz çizgi
  fizikCiz(sahteCtx(), { id: "tr2", tur: "fizik", nesne: "transformator", kalinlik: 2, x: 0, y: 0, w: 260, h: 130, ek: { metin: "ikili", sayi: 3, sayi2: 6, ters: true } });
  fizikCiz(sahteCtx(), { id: "pl2", tur: "fizik", nesne: "paralelLevha", kalinlik: 2, x: 0, y: 0, w: 200, h: 140, ek: { metin: "yatay", ters: true, sayi: 5, sayi2: 3 } });
  fizikCiz(sahteCtx(), { id: "ol2", tur: "fizik", nesne: "olcuOku", kalinlik: 2, x: 0, y: 0, w: 120, h: 24, ek: { ters: true, sayi: 1 }, etiket: "2d" });

  // 4 yeni hazır sahne kayıtlı, tüm şekilleri geçerli ve aramada bulunuyor
  const sahneIdler = ["transformator-devre", "paralel-levha-sapma", "induksiyon-rayi", "manyetik-sapma"];
  for (const sid of sahneIdler) {
    const s = FIZIK_HAZIR_SAHNELER.find((x) => x.id === sid);
    dogrula(!!s, `${sid} sahnesi kayıtlı olmalı`);
    const sekiller = s!.olustur();
    dogrula(sekiller.length >= 4 && sekiller.every(sekilGecerliMi), `${sid} sahnesi geçerli şekiller üretmeli`);
  }
  const girdiler = kutuphaneGirdileri();
  dogrula(kutuphaneAra(girdiler, "transformator").length >= 2, "transformatör araması parça ve sahneyi bulmalı");
  dogrula(kutuphaneAra(girdiler, "paralel levha").length >= 2, "paralel levha araması parça ve sahneyi bulmalı");
  dogrula(kutuphaneAra(girdiler, "induksiyon").length >= 1, "indüksiyon araması sahneyi bulmalı");
  dogrula(kutuphaneAra(girdiler, "olcu").length >= 1, "ölçü araması ölçü okunu bulmalı");
  console.log("✓ Transformatör, AC kaynak, paralel levha, ölçü oku ve 4 elektromanyetizma sahnesi");
}

console.log("TÜM SERBEST ÇİZİM VE GRAFİK SENARYOLARI BAŞARILI");

{
  const veri = hareketGrafigi("hiz", 0, 0, [{ sure: 1.5, ivme: 1 }, { sure: 2, ivme: 1 }, { sure: 1, ivme: -1 }]);
  const s = grafikSekli(veri);
  const tutamac = grafikNoktaTutamaclari(s)[1];
  const pencere = grafikPenceresi(s, veri);
  for (const [dx, dy] of [[2, -30], [24, 2]]) {
    const yeni = grafikNoktaTasi(s, 0, 1, { x: tutamac.x + dx, y: tutamac.y + dy }, pencere)!;
    const k = grafikNoktaTutamaclari(grafikSekli(yeni))[1];
    dogrula(dx === 2 ? k.veriX === 1.5 : k.veriY === 1.5, "sabit eksendeki kesirli değer korunur");
  }
  dogrula(!grafikNoktaGuncelle(veri, 0, 1, { x: 9 }), "sırayı geçen zaman reddedilir");
  const sil = grafikNoktaSil(veri, 0, 1)!;
  const kalan = grafikNoktaTutamaclari(grafikSekli(sil));
  dogrula(kalan[1].veriX === 3.5 && kalan[1].veriY === 3.5 && kalan[2].veriX === 4.5 && kalan[2].veriY === 2.5, "ara köşe silinince diğer zaman ve hızlar korunur");
}
