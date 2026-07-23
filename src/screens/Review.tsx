import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../state/AppContext";
import { CATALOG } from "../gesture/catalog";
import {
  exportSession,
  sessionFileName,
  formatTimestamp,
} from "../gesture/exporter";
import { completedCount, totalSamples } from "../state/sessionStore";
import { uploadSession, isConfigured } from "../lib/supabase";
import { BISINDO_MIN_SAMPLES } from "../gesture/constants";

type UploadState = "idle" | "uploading" | "done" | "error";

export default function Review() {
  const nav = useNavigate();
  const { profile, samples } = useApp();
  const [state, setState] = useState<UploadState>("idle");
  const [err, setErr] = useState("");
  const [downloading, setDownloading] = useState(false);

  if (!profile) {
    nav("/setup");
    return null;
  }

  const done = completedCount(samples, BISINDO_MIN_SAMPLES);
  const total = totalSamples(samples);
  const incomplete = CATALOG.filter(
    (c) => (samples[c.label]?.length ?? 0) < BISINDO_MIN_SAMPLES,
  ).map((c) => c.label);

  function buildFile(): { name: string; json: string } {
    const now = new Date();
    const json = exportSession(profile!, samples, now.toISOString());
    const name = sessionFileName(
      profile!.contributorId,
      profile!.sessionId,
      formatTimestamp(now),
    );
    return { name, json };
  }

  function download() {
    setDownloading(true);
    try {
      const { name, json } = buildFile();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  }

  async function send() {
    if (!isConfigured()) {
      // Pesan ramah-user, bukan istilah dev seperti ".env.local".
      setErr(
        "Pengiriman ke server belum aktif. Tenang — tekan “Download .json” dan simpan filenya; datamu tetap aman untuk dikirim nanti.",
      );
      setState("error");
      return;
    }
    setState("uploading");
    setErr("");
    try {
      const { name, json } = buildFile();
      const res = await uploadSession(profile!.contributorId, name, json);
      // Sukses → Done bawa info untuk kartu hasil + hapus draft di sana.
      nav("/done", {
        state: {
          fileName: name,
          path: res.path,
          contributorId: profile!.contributorId,
          sessionId: profile!.sessionId,
        },
      });
    } catch (e) {
      setErr((e as Error).message);
      setState("error");
    }
  }

  return (
    <div className="card stack">
      <div>
        <h1>Ringkasan sesi</h1>
        <h2>
          👤 {profile.displayName} · <code>{profile.sessionId}</code>
        </h2>
      </div>

      <div className="stat">
        <span>Huruf lengkap (≥{BISINDO_MIN_SAMPLES})</span>
        <span className="v">
          {done} / {CATALOG.length}
        </span>
      </div>
      <div className="stat">
        <span>Total sampel</span>
        <span className="v">{total}</span>
      </div>

      {incomplete.length > 0 && (
        // Nada proporsional: sedikit huruf kurang = info ramah, bukan alarm merah.
        <div className={incomplete.length > CATALOG.length / 2 ? "warn" : "note"}>
          {incomplete.length > CATALOG.length / 2 ? "⚠ " : "ℹ️ "}
          {incomplete.length} huruf belum lengkap: <b>{incomplete.join(", ")}</b>
          <br />
          Boleh dikirim sebagian — data digabung per huruf, jadi kamu bisa lanjut
          kapan saja.
        </div>
      )}

      {state === "error" && (
        <div
          className="warn"
          role="alert"
          style={{ borderColor: "var(--red)", color: "#ff8a82" }}
        >
          {err}
        </div>
      )}

      <div className="btnrow">
        <button
          className="btn secondary"
          onClick={download}
          disabled={total === 0 || downloading}
        >
          {downloading ? "Menyiapkan…" : "⬇ Download .json"}
        </button>
        <button
          className="btn"
          onClick={send}
          disabled={total === 0 || state === "uploading"}
          aria-live="polite"
        >
          {state === "uploading" ? (
            <>
              <span className="spinner" /> Mengirim…
            </>
          ) : state === "error" ? (
            "Coba Lagi"
          ) : (
            "Kirim ke Server"
          )}
        </button>
      </div>

      {state === "error" && (
        <div className="hint">File lokal aman — kamu bisa Download .json sebagai cadangan.</div>
      )}

      <button className="btn ghost sm" onClick={() => nav("/capture")}>
        ← Kembali merekam
      </button>
    </div>
  );
}
