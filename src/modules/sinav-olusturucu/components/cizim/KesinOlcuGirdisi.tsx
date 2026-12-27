type Props = {
  etiket: string;
  deger: number;
  adim: number;
  kaydet: (ham: string) => void;
};

export function KesinOlcuGirdisi({ etiket, deger, adim, kaydet }: Props) {
  const gosterilen = String(Number(deger.toFixed(2)));
  return <input aria-label={etiket} type="number" step={adim} defaultValue={gosterilen}
    onBlur={(e) => {
      const girdi = e.currentTarget;
      if (girdi.value === "" || !Number.isFinite(girdi.valueAsNumber)) {
        girdi.value = gosterilen;
      } else if (girdi.value !== gosterilen) {
        kaydet(girdi.value);
      }
    }}
    onKeyDown={(e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        e.currentTarget.value = gosterilen;
        e.currentTarget.blur();
      } else if (e.key === "Enter") {
        e.currentTarget.blur();
      }
    }}
    className="w-20 rounded-md border border-slate-200 px-2 py-1 text-xs font-normal text-slate-700" />;
}
