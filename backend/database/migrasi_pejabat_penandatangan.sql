-- ============================================================================
-- // Modul: Migrasi Tabel Pejabat Penandatangan Laporan Resmi (Kadis & Kabid)
-- SIPATOKAAN — Dinas Pangan Kota Manado (IDEMPOTENT & AMAN)
--
-- Fungsi:
--   Menyimpan identitas resmi pejabat penandatangan laporan (Nama Lengkap
--   beserta Gelar, NIP, dan Label Jabatan Resmi) yang dikelola oleh Admin &
--   Superadmin pada menu "Penandatangan", sehingga laporan PDF/Excel Kabid &
--   Kadis otomatis terisi resmi dari sistem (bukan dari username login).
--
-- CARA JALANKAN: Salin seluruh isi berkas ini dan jalankan SEKALI di Supabase SQL Editor.
-- ============================================================================

CREATE TABLE IF NOT EXISTS pejabat_penandatangan (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kode_jabatan VARCHAR(20) UNIQUE NOT NULL,
    nama_jabatan VARCHAR(180) NOT NULL,
    nama_lengkap_gelar VARCHAR(200) NOT NULL DEFAULT '',
    nip VARCHAR(40) NOT NULL DEFAULT '',
    diperbarui_oleh VARCHAR(150) NOT NULL DEFAULT '',
    dibuat_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    diperbarui_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_pejabat_kode_jabatan CHECK (kode_jabatan IN ('Kadis', 'Kabid'))
);

CREATE INDEX IF NOT EXISTS idx_pejabat_penandatangan_kode
    ON pejabat_penandatangan (kode_jabatan);

-- Inisialisasi 2 slot struktural kosong (0% nama/NIP dummy — diisi resmi oleh Admin/Superadmin)
INSERT INTO pejabat_penandatangan (kode_jabatan, nama_jabatan, nama_lengkap_gelar, nip)
VALUES
    ('Kadis', 'Kepala Dinas Pangan Kota Manado', '', ''),
    ('Kabid', 'Kepala Bidang Cadangan dan Distribusi Pangan', '', '')
ON CONFLICT (kode_jabatan) DO NOTHING;

-- Aktifkan RLS & Hak Akses REST Supabase (seragam dengan tabel master kedinasan)
ALTER TABLE pejabat_penandatangan ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Akses pejabat_penandatangan" ON pejabat_penandatangan;
CREATE POLICY "Akses pejabat_penandatangan"
    ON pejabat_penandatangan
    FOR ALL
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON pejabat_penandatangan TO anon, authenticated;
