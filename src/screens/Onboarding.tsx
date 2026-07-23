import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../state/AppContext";
import { createIdentity, importIdentity } from "../gesture/identity";

// Validasi format ID sama dengan importIdentity() (identity.ts): "c_<hex≥6>"
// atau UUID 32–36 char. Dipakai untuk feedback as-you-type sebelum submit.
function isValidId(raw: string): boolean {
  const v = raw.trim();
  return /^c_[0-9a-fA-F]{6,}$/.test(v) || /^[0-9a-fA-F-]{32,36}$/.test(v);
}

export default function Onboarding() {
  const nav = useNavigate();
  const { setIdentity } = useApp();
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"new" | "import">("new");
  const [importVal, setImportVal] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const importOk = mode !== "import" || isValidId(importVal);
  const canSubmit = !!name.trim() && importOk && !busy;

  function go() {
    if (!canSubmit) return;
    setBusy(true);
    if (mode === "new") {
      const id = createIdentity(name || "Anonim");
      setIdentity(id);
      nav("/setup");
    } else {
      const id = importIdentity(importVal, name || "Anonim");
      if (!id) {
        setErr("Format Contributor ID tidak dikenali. Contoh: c_8f2d71ab");
        setBusy(false);
        return;
      }
      setIdentity(id);
      nav("/setup");
    }
  }

  return (
    <div className="card stack">
      <div>
        <h1>Siapa nama panggilanmu?</h1>
        <h2>Tidak perlu nama asli — hanya untuk mengenali datamu sendiri.</h2>
      </div>

      {/* Pilih jelas: buat baru vs masuk pakai ID lama */}
      <div className="seg" role="group" aria-label="Pilih cara masuk">
        <button
          className={mode === "new" ? "on" : ""}
          aria-pressed={mode === "new"}
          onClick={() => {
            setMode("new");
            setErr("");
          }}
        >
          ✨ Kontributor baru
        </button>
        <button
          className={mode === "import" ? "on" : ""}
          aria-pressed={mode === "import"}
          onClick={() => {
            setMode("import");
            setErr("");
          }}
        >
          🔑 Punya ID lama
        </button>
      </div>

      <div>
        <label>Nama panggilan</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="mis. Faruq"
          autoFocus
        />
        <div className="hint">
          Nama tidak harus unik — banyak orang boleh memakai nama yang sama.
        </div>
      </div>

      {mode === "import" && (
        <div>
          <label>Contributor ID lama</label>
          <input
            type="text"
            value={importVal}
            onChange={(e) => {
              setImportVal(e.target.value);
              setErr("");
            }}
            placeholder="c_8f2d71ab"
            aria-invalid={importVal.length > 0 && !importOk}
          />
          {err ? (
            <div className="hint" style={{ color: "var(--red)" }}>{err}</div>
          ) : importVal.length > 0 && !importOk ? (
            <div className="hint" style={{ color: "var(--yellow)" }}>
              Format belum pas — contoh: <code>c_8f2d71ab</code>
            </div>
          ) : (
            <div className="hint">
              ID kamu tampil di layar Selesai setelah sesi pertama.
            </div>
          )}
        </div>
      )}

      <button className="btn" onClick={go} disabled={!canSubmit}>
        {busy ? "Memuat…" : mode === "new" ? "Buat & Lanjut" : "Masuk & Lanjut"}
      </button>
    </div>
  );
}
