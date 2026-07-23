import { useEffect, useState } from "react";
import { CATALOG } from "../../gesture/catalog";
import { BISINDO_MIN_SAMPLES } from "../../gesture/constants";
import { listDatasets, downloadJson, isConfigured } from "../../lib/supabase";

const PASSCODE = import.meta.env.VITE_ADMIN_PASSCODE || "";

// Bentuk minimal file sesi yang kita baca (lihat exporter.ts).
interface SessionFile {
  contributor?: { contributorId?: string };
  gestures?: { label?: string; samples?: unknown[] }[];
}

interface Aggregate {
  files: number;
  contributors: Set<string>;
  perLabel: Record<string, number>; // label → total sampel
  totalSamples: number;
}

function emptyAgg(): Aggregate {
  return { files: 0, contributors: new Set(), perLabel: {}, totalSamples: 0 };
}

export default function Admin() {
  // Gerbang ringan (bukan auth kuat) — sesuai spec.
  const [authed, setAuthed] = useState(() => !PASSCODE);
  const [pass, setPass] = useState("");
  // Rate-limit ringan: setiap 5 percobaan salah → jeda naik (anti tebak brute kasar).
  const [attempts, setAttempts] = useState(0);
  const [lockUntil, setLockUntil] = useState(0);

  function tryAuth() {
    if (performance.now() < lockUntil) return;
    if (pass === PASSCODE) {
      setAuthed(true);
      return;
    }
    const n = attempts + 1;
    setAttempts(n);
    if (n % 5 === 0) {
      // jeda 5 dtk × kelipatan, dibatasi 30 dtk
      setLockUntil(performance.now() + Math.min(n / 5, 6) * 5000);
    }
  }

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [agg, setAgg] = useState<Aggregate | null>(null);
  const [files, setFiles] = useState<string[]>([]);

  async function load() {
    if (!isConfigured()) {
      setErr(
        "Koneksi ke penyimpanan dataset belum aktif. Set kredensial Supabase lalu muat ulang halaman.",
      );
      return;
    }
    setLoading(true);
    setErr("");
    try {
      const paths = await listDatasets();
      setFiles(paths);
      const a = emptyAgg();
      for (const p of paths) {
        try {
          const json = (await downloadJson(p)) as SessionFile;
          a.files++;
          const cid = json.contributor?.contributorId;
          if (cid) a.contributors.add(cid);
          for (const g of json.gestures ?? []) {
            if (!g.label) continue;
            const n = g.samples?.length ?? 0;
            a.perLabel[g.label] = (a.perLabel[g.label] ?? 0) + n;
            a.totalSamples += n;
          }
        } catch {
          /* skip file rusak */
        }
      }
      setAgg(a);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  // Tick 1 dtk agar hitung mundur lock ter-render turun.
  const [nowMs, setNowMs] = useState(() => performance.now());
  useEffect(() => {
    if (authed || lockUntil === 0) return;
    const t = setInterval(() => setNowMs(performance.now()), 500);
    return () => clearInterval(t);
  }, [authed, lockUntil]);
  const locked = nowMs < lockUntil;
  const lockSecs = Math.max(0, Math.ceil((lockUntil - nowMs) / 1000));

  if (!authed) {
    return (
      <div className="main">
        <div className="card stack">
          <div>
            <h1>Admin · Maintainer</h1>
            <h2>Masukkan passcode untuk melihat ringkasan dataset.</h2>
          </div>
          <input
            type="password"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            placeholder="passcode"
            autoFocus
            aria-label="Passcode admin"
            onKeyDown={(e) => e.key === "Enter" && tryAuth()}
          />
          <button className="btn" onClick={tryAuth} disabled={locked}>
            {locked ? `Tunggu ${lockSecs} dtk…` : "Masuk"}
          </button>
          {attempts > 0 && (
            <div className="hint" role="alert" style={{ color: "var(--red)" }}>
              Passcode salah ({attempts}×).
              {locked
                ? ` Terlalu banyak percobaan — coba lagi dalam ${lockSecs} dtk.`
                : " Periksa kembali lalu coba lagi."}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="main">
      <div className="stack">
        <div className="btnrow" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <h1 style={{ margin: 0 }}>Admin · Ringkasan Dataset</h1>
          <button className="btn sm" onClick={load} disabled={loading}>
            {loading ? <span className="spinner" /> : agg ? "Muat Ulang" : "Muat Data"}
          </button>
        </div>

        <p className="muted" style={{ fontSize: 13 }}>
          Hanya pratinjau cepat. Pipeline resmi tetap{" "}
          <code>pull.py → merge.py → coverage.py → validate.py</code>.
        </p>

        {err && (
          <div className="warn" role="alert" style={{ borderColor: "var(--red)", color: "#ff8a82" }}>
            {err}
            <br />
            <span style={{ color: "var(--muted)" }}>
              Coba tekan “Muat Ulang”. Bila terus gagal, periksa koneksi & kredensial.
            </span>
          </div>
        )}

        {agg && (
          <>
            <div className="card">
              <div className="stat">
                <span>File sesi</span>
                <span className="v">{agg.files}</span>
              </div>
              <div className="stat">
                <span>Kontributor unik (perkiraan)</span>
                <span className="v">{agg.contributors.size}</span>
              </div>
              <div className="stat">
                <span>Total sampel</span>
                <span className="v">{agg.totalSamples}</span>
              </div>
              <div className="stat" style={{ borderBottom: "none" }}>
                <span>Huruf lengkap (≥{BISINDO_MIN_SAMPLES})</span>
                <span className="v">
                  {CATALOG.filter((c) => (agg.perLabel[c.label] ?? 0) >= BISINDO_MIN_SAMPLES).length}{" "}
                  / {CATALOG.length}
                </span>
              </div>
            </div>

            <h2 style={{ margin: "4px 0" }}>Cakupan per huruf</h2>
            <div className="covlegend" aria-hidden="true">
              <span><i className="ok" /> lengkap (≥{BISINDO_MIN_SAMPLES})</span>
              <span><i className="low" /> sebagian</span>
              <span><i className="zero" /> belum ada</span>
            </div>
            <div className="cov">
              {CATALOG.map((c) => {
                const n = agg.perLabel[c.label] ?? 0;
                const cls = n === 0 ? "zero" : n >= BISINDO_MIN_SAMPLES ? "ok" : "low";
                return (
                  <div key={c.label} className={`c ${cls}`}>
                    <b>{c.label}</b>
                    {n}
                  </div>
                );
              })}
            </div>

            <h2 style={{ margin: "8px 0 4px" }}>File ({files.length})</h2>
            <div className="card" style={{ maxHeight: 280, overflowY: "auto", padding: 12 }}>
              {files.map((f) => (
                <div
                  key={f}
                  className="hint"
                  style={{ wordBreak: "break-all", padding: "4px 0" }}
                >
                  {f.split("/").pop()}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
