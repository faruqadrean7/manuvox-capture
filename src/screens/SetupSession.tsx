import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../state/AppContext";
import { newSessionId } from "../gesture/identity";
import { preloadEngine, usePreload } from "../lib/preload";
import type {
  AgeRange,
  BodyPosture,
  ContributorProfile,
  Gender,
  HandednessPref,
} from "../gesture/exporter";

const AGES: AgeRange[] = ["<18", "18-25", "26-35", "36-50", ">50"];

function Seg<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { v: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.v}
          className={value === o.v ? "on" : ""}
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function SetupSession() {
  const nav = useNavigate();
  const { identity, setProfile } = useApp();
  const [gender, setGender] = useState<Gender | null>(null);
  const [age, setAge] = useState<AgeRange | null>(null);
  const [posture, setPosture] = useState<BodyPosture | null>(null);
  const [handed, setHanded] = useState<HandednessPref | null>(null);
  const [span, setSpan] = useState("");
  const [native, setNative] = useState(false);
  const preload = usePreload();

  useEffect(() => {
    if (!identity) nav("/onboarding");
  }, [identity, nav]);

  // Preload model + WASM di background selagi kontributor mengisi form ini,
  // sehingga layar Capture nanti terasa instan (bukan menunggu unduh 8MB).
  useEffect(() => {
    preloadEngine();
  }, []);

  const filledCount = [gender, age, posture, handed].filter(Boolean).length;
  const ready = filledCount === 4;

  function start() {
    if (!identity || !ready) return;
    const profile: ContributorProfile = {
      contributorId: identity.contributorId,
      displayName: identity.displayName,
      sessionId: newSessionId(), // §2.3 — digenerate saat sesi MULAI
      gender: gender!,
      ageRange: age!,
      bodyPosture: posture!,
      handedness: handed!,
      handSpanCm: span ? Number(span) : null,
      isBisindoNative: native,
    };
    setProfile(profile);
    nav("/capture");
  }

  return (
    <div className="card stack">
      <div>
        <h1>Sedikit tentang kamu</h1>
        <h2>Membantu data mewakili beragam orang. Tidak ada yang mengidentifikasi.</h2>
      </div>

      <div className="warn">
        ⓘ Nanti pakai <b>kamera depan</b> — pastikan tangan terlihat jelas & cahaya
        cukup. Model sedang disiapkan di latar belakang.
      </div>

      <div>
        <label>Jenis kelamin</label>
        <Seg
          label="Jenis kelamin"
          value={gender}
          onChange={setGender}
          options={[
            { v: "L", label: "Laki-laki" },
            { v: "P", label: "Perempuan" },
          ]}
        />
      </div>

      <div>
        <label>Rentang umur</label>
        <Seg
          label="Rentang umur"
          value={age}
          onChange={setAge}
          options={AGES.map((a) => ({ v: a, label: a }))}
        />
      </div>

      <div>
        <label>Postur tubuh</label>
        <Seg
          label="Postur tubuh"
          value={posture}
          onChange={setPosture}
          options={[
            { v: "kecil", label: "Kecil" },
            { v: "sedang", label: "Sedang" },
            { v: "besar", label: "Besar" },
          ]}
        />
      </div>

      <div>
        <label>Tangan dominan</label>
        <Seg
          label="Tangan dominan"
          value={handed}
          onChange={setHanded}
          options={[
            { v: "kanan", label: "Kanan" },
            { v: "kiri", label: "Kiri" },
          ]}
        />
      </div>

      <div>
        <label>Rentang tangan (cm, opsional)</label>
        <input
          type="number"
          value={span}
          onChange={(e) => setSpan(e.target.value)}
          placeholder="mis. 17.5"
          inputMode="decimal"
        />
      </div>

      <label style={{ display: "flex", gap: 10, alignItems: "center", margin: 0 }}>
        <input
          type="checkbox"
          checked={native}
          onChange={(e) => setNative(e.target.checked)}
          style={{ width: 18, height: 18 }}
        />
        Saya pengguna BISINDO aktif
      </label>

      {!ready && (
        <div className="hint" aria-live="polite">
          Lengkapi {4 - filledCount} pilihan lagi untuk mulai ({filledCount}/4).
        </div>
      )}

      {preload.phase === "downloading" && (
        <div className="hint">
          Menyiapkan model deteksi…{" "}
          {preload.percent != null ? `${Math.round(preload.percent * 100)}%` : ""}
          <span className="bar" style={{ marginTop: 6 }}>
            <i
              style={{
                width:
                  preload.percent != null ? `${preload.percent * 100}%` : "40%",
              }}
            />
          </span>
        </div>
      )}

      <button className="btn" onClick={start} disabled={!ready}>
        Mulai Rekam
      </button>
    </div>
  );
}
