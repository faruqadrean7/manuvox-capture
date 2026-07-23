import { useState } from "react";
import { useApp } from "../state/AppContext";
import { importIdentity, saveIdentity } from "../gesture/identity";

export default function IdentityDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { identity, setIdentity } = useApp();
  const [name, setName] = useState("");
  const [importVal, setImportVal] = useState("");
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);

  function copy() {
    if (!identity) return;
    navigator.clipboard?.writeText(identity.contributorId).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  function saveName() {
    if (!identity) return;
    const next = { ...identity, displayName: name.trim() || "Anonim" };
    saveIdentity(next);
    setIdentity(next);
    setEditing(false);
  }

  function doImport() {
    const id = importIdentity(importVal, identity?.displayName ?? "Anonim");
    if (!id) {
      setErr("Format tidak dikenali. Contoh: c_8f2d71ab");
      return;
    }
    setIdentity(id);
    setImportVal("");
    setErr("");
    onClose();
  }

  return (
    <>
      <div className={`drawer-bg${open ? " show" : ""}`} onClick={onClose} />
      <aside className={`drawer${open ? " show" : ""}`} aria-hidden={!open}>
        <div
          className="btnrow"
          style={{ justifyContent: "space-between", alignItems: "center" }}
        >
          <h1 style={{ margin: 0 }}>Profil / Identitas</h1>
          <button className="btn ghost sm" onClick={onClose} aria-label="Tutup panel profil">
            ✕
          </button>
        </div>

        {identity ? (
          <div className="stack" style={{ marginTop: 16 }}>
            <div>
              <label>Nama</label>
              {editing ? (
                <div className="btnrow">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={identity.displayName}
                    autoFocus
                  />
                  <button className="btn sm" onClick={saveName}>
                    Simpan
                  </button>
                </div>
              ) : (
                <div className="btnrow" style={{ alignItems: "center" }}>
                  <b style={{ flex: 1 }}>{identity.displayName}</b>
                  <button
                    className="btn ghost sm"
                    onClick={() => {
                      setName(identity.displayName);
                      setEditing(true);
                    }}
                  >
                    Ubah
                  </button>
                </div>
              )}
            </div>

            <div>
              <label>Contributor ID</label>
              <div className="copybox">
                <code>{identity.contributorId}</code>
                <button onClick={copy} aria-label="Salin Contributor ID">
                  {copied ? "✓" : "Salin"}
                </button>
              </div>
            </div>

            <div className="note">
              Pindah perangkat / cache terhapus? Tempel ID lama untuk melanjutkan
              identitas yang sama.
            </div>

            <div>
              <label>Import Contributor ID lama</label>
              <div className="copybox">
                <input
                  type="text"
                  value={importVal}
                  onChange={(e) => {
                    setImportVal(e.target.value);
                    setErr("");
                  }}
                  placeholder="c_8f2d71ab"
                />
                <button onClick={doImport}>Import</button>
              </div>
              {err && (
                <div className="hint" style={{ color: "var(--red)" }}>
                  {err}
                </div>
              )}
            </div>

            <div className="warn">
              ⚠ Mengganti ID tidak menghapus data yang sudah terkirim ke server.
            </div>
          </div>
        ) : (
          <p className="muted" style={{ marginTop: 16 }}>
            Belum ada identitas.
          </p>
        )}
      </aside>
    </>
  );
}
