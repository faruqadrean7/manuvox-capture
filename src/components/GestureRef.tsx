import { useEffect, useState } from "react";
import { refImageUrl, poseDesc } from "../gesture/refs";
import type { GestureType } from "../gesture/types";

// Overlay referensi pose di pojok kamera (PiP). Tap → perbesar layar penuh.
// Gambar dari public/refs/<label>.png; bila tidak ada → fallback teks ringkas.
export default function GestureRef({
  label,
  gestureType,
  handCount,
}: {
  label: string;
  gestureType: GestureType;
  handCount: number;
}) {
  const [hasImg, setHasImg] = useState<boolean | null>(null);
  const [zoom, setZoom] = useState(false);
  const url = refImageUrl(label);
  const desc = poseDesc(label);

  // Cek keberadaan gambar tanpa menampilkan ikon "broken image".
  useEffect(() => {
    let alive = true;
    setHasImg(null);
    setZoom(false);
    const img = new Image();
    img.onload = () => alive && setHasImg(true);
    img.onerror = () => alive && setHasImg(false);
    img.src = url;
    return () => {
      alive = false;
    };
  }, [url]);

  const typeText = gestureType === "DYNAMIC" ? "Dinamis (peragakan gerakannya)" : "Statis";

  return (
    <>
      <button
        className="refpip"
        onClick={() => hasImg && setZoom(true)}
        aria-label={hasImg ? `Contoh huruf ${label}, ketuk untuk perbesar` : `Contoh huruf ${label}`}
      >
        <div className="refpip-cap">{hasImg ? "Contoh · ketuk ⤢" : "Contoh"}</div>
        {hasImg ? (
          <img src={url} alt={`Contoh ${label}`} />
        ) : (
          <div className="refpip-fallback">
            <div className="big">{label}</div>
            <div className="sub">
              {handCount} tangan · {gestureType === "DYNAMIC" ? "dinamis" : "statis"}
            </div>
            {desc && <div className="sub">{desc}</div>}
            {!desc && <div className="sub muted">peragakan sesuai BISINDO</div>}
          </div>
        )}
      </button>

      {zoom && hasImg && (
        <div className="refzoom" onClick={() => setZoom(false)}>
          <div className="refzoom-inner" onClick={(e) => e.stopPropagation()}>
            <img src={url} alt={`Contoh ${label}`} />
            <div className="refzoom-meta">
              <b>Huruf {label}</b> · {typeText} · {handCount} tangan
            </div>
            <button className="btn sm" onClick={() => setZoom(false)}>
              Tutup
            </button>
          </div>
        </div>
      )}
    </>
  );
}
