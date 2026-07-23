import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useApp } from "../state/AppContext";
import { clearDraft } from "../state/sessionStore";

interface DoneState {
  fileName: string;
  path: string;
  contributorId: string;
  sessionId: string;
}

export default function Done() {
  const nav = useNavigate();
  const loc = useLocation();
  const { setProfile, setSamples } = useApp();
  const st = loc.state as DoneState | null;
  const [copied, setCopied] = useState(false);

  // Upload sukses → hapus draft sesi & reset state sesi (spec §4.3).
  useEffect(() => {
    if (!st) return;
    clearDraft(st.sessionId);
    setProfile(null);
    setSamples({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st?.sessionId]);

  if (!st) {
    nav("/");
    return null;
  }

  function copy() {
    navigator.clipboard?.writeText(st!.contributorId).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <div className="card stack center">
      <div style={{ fontSize: 52 }}>✅</div>
      <div>
        <h1>Terkirim. Terima kasih! 🙏</h1>
        <h2>Kontribusimu membantu membuka suara untuk teman Tuli.</h2>
      </div>

      {/* Contributor ID = callout menonjol: ini satu-satunya cara user
          melanjutkan identitas yang sama nanti. */}
      <div className="idcallout" style={{ textAlign: "left" }}>
        <label>🔑 Contributor ID kamu — simpan baik-baik</label>
        <div className="copybox">
          <code>{st.contributorId}</code>
          <button onClick={copy} aria-label="Salin Contributor ID">
            {copied ? "Tersalin ✓" : "Salin"}
          </button>
        </div>
        <div className="hint" aria-live="polite">
          {copied
            ? "Tersalin ke papan klip."
            : "Pakai lagi lewat menu “Punya ID lama” untuk melanjutkan identitas yang sama di lain waktu / perangkat lain."}
        </div>
      </div>

      <div className="hint" style={{ wordBreak: "break-all", textAlign: "left" }}>
        Tersimpan sebagai <b>{st.fileName}</b>
        <br />
        <span className="muted">
          Nama file memuat ID kamu + waktu sesi — memudahkan maintainer menggabung data.
        </span>
      </div>

      <div className="btnrow">
        <button className="btn secondary" onClick={() => nav("/setup")}>
          Rekam sesi baru
        </button>
        <button className="btn" onClick={() => nav("/")}>
          Selesai
        </button>
      </div>
    </div>
  );
}
