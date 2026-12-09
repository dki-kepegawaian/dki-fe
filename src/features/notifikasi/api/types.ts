// Bentuk JSON dki-be entities.Notifikasi (GET /api/notifikasi).
export interface Notifikasi {
  id: string;
  user_id: string;
  judul: string;
  pesan: string;
  /** Rute backend, mis. "/cuti/<id>", "/anjab/sekolah/<id>". */
  tautan: string;
  dibaca_at: string | null;
  created_at: string;
}

export interface NotifikasiQuery {
  page?: number;
  per_page?: number;
  /** 1 = hanya yang belum dibaca. */
  belum_dibaca?: 0 | 1;
}
