import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../state/AppContext";
import { latestDraft, completedCount } from "../state/sessionStore";
import { BISINDO_MIN_SAMPLES } from "../gesture/constants";

export default function Welcome() {
  const nav = useNavigate();
  const { identity } = useApp();
  const draft = latestDraft();
  const [busy, setBusy] = useState<null | "start" | "resume">(null);
  const hasDraft = !!draft && draft.profile.contributorId === identity?.contributorId;
  const draftDone = draft ? completedCount(draft.samples, BISINDO_MIN_SAMPLES) : 0;

  function start() {
    setBusy("start");
    nav(identity ? "/setup" : "/onboarding");
  }

  return (
    <div className="stack">
      <section className="hero">
        <div className="logo">🤟</div>
        <h1>Bantu teman Tuli didengar</h1>
        <p className="lead">
          ManuVox menerjemahkan bahasa isyarat BISINDO menjadi suara. Agar
          terjemahannya akurat, kami butuh banyak contoh gerakan dari banyak
          orang. Kamu bisa bantu — cukup lewat kamera, langsung dari browser ini.
        </p>
      </section>

      {/* Draft-recovery: kartu menonjol bila ada sesi belum dikirim */}
      {hasDraft && (
        <div className="draftcard">
          <div className="draftcard-body">
            <b>▶ Lanjutkan sesi sebelumnya</b>
            <span>
              Kamu punya sesi yang belum dikirim
              {draftDone > 0 ? ` — ${draftDone} huruf sudah lengkap` : ""}.
            </span>
          </div>
          <button
            className="btn green sm"
            disabled={busy !== null}
            onClick={() => {
              setBusy("resume");
              nav("/capture");
            }}
          >
            {busy === "resume" ? "Membuka…" : "Lanjutkan →"}
          </button>
        </div>
      )}

      <div className="mission">
        <div className="item">
          <span className="ic">🦻</span>
          <div>
            <b>Teknologi untuk teman disabilitas</b>
            <span>
              Setiap rekaman membantu komputer mengenali isyarat tangan, supaya
              teman Tuli bisa berkomunikasi lebih mudah dengan siapa saja.
            </span>
          </div>
        </div>
        <div className="item">
          <span className="ic">⚡</span>
          <div>
            <b>Cepat & tanpa ribet</b>
            <span>
              Tanpa daftar, tanpa email, tanpa pasang aplikasi. Beri nama
              panggilan, lalu rekam huruf demi huruf. Sekitar 10–15 menit.
            </span>
          </div>
        </div>
        <div className="item">
          <span className="ic">🔒</span>
          <div>
            <b>Anonim & aman</b>
            <span>
              Kami hanya menyimpan titik-titik gerakan tangan, bukan wajah atau
              video kamu. Identitasmu tetap rahasia.
            </span>
          </div>
        </div>
      </div>

      <p className="thanks">
        Terima kasih sudah mau ikut berkontribusi. 🙏
        <br />
        Kebaikan kecilmu hari ini membuka suara untuk banyak orang.
      </p>

      <button className="btn" onClick={start} disabled={busy !== null}>
        {busy === "start"
          ? "Memuat…"
          : identity
            ? "Mulai Rekam"
            : "Mulai — Beri Nama Panggilan"}
      </button>
      <button
        className="btn ghost sm"
        disabled={busy !== null}
        onClick={() => nav("/onboarding")}
      >
        Sudah punya Contributor ID? Masuk lagi
      </button>
    </div>
  );
}
