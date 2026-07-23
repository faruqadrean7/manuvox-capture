// Aset referensi pose huruf BISINDO (spec UI §2.4 + §7 pertanyaan terbuka).
//
// Gambar: taruh file di `public/refs/<LABEL>.png` (mis. public/refs/A.png,
// public/refs/0.png). Komponen otomatis pakai bila file ada, fallback ke teks
// bila tidak. Tidak perlu ubah kode saat menambah gambar.
//
// CATATAN PENTING (kenapa deskripsi pose dikosongkan):
//   Bentuk huruf BISINDO yang kita punya BELUM divalidasi komunitas Tuli
//   (catalog.ts: verified=false). Menulis deskripsi jari yang salah berisiko
//   membuat kontributor meniru pose keliru → dataset rusak. Jadi sampai ada
//   sumber tervalidasi, kita TIDAK mengarang deskripsi. Isi `desc` di bawah
//   hanya bila deskripsinya sudah dikonfirmasi.

/** URL gambar referensi untuk satu label (belum tentu ada filenya). */
export function refImageUrl(label: string): string {
  // import.meta.env.BASE_URL menghormati `base` Vite (deploy subfolder).
  return `${import.meta.env.BASE_URL}refs/${label}.png`;
}

/**
 * Deskripsi pose tervalidasi per label. KOSONG by default — lihat catatan di
 * atas. Isi hanya entri yang sudah dikonfirmasi komunitas Tuli, mis.:
 *   export const POSE_DESC: Record<string, string> = { A: "Kepalan ..." };
 */
export const POSE_DESC: Record<string, string> = {};

export function poseDesc(label: string): string | undefined {
  return POSE_DESC[label];
}
