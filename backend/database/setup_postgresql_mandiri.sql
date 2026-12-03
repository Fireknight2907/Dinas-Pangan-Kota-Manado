-- ====================================================================
-- Modul: Skrip Inisialisasi Basis Data PostgreSQL Mandiri (On-Premise / Lokal)
-- SISTEM INFORMASI PANGAN KOTA MANADO (SIPATOKAAN)
-- DINAS PANGAN PEMERINTAH KOTA MANADO
-- ====================================================================
-- 100% setara dengan skema Cloud Supabase (14 tabel + 8 fungsi RPC +
-- trigger riwayat harga + trigger NOTIFY realtime bawaan PostgreSQL),
-- tanpa ketergantungan role khusus Supabase (anon/authenticated/RLS),
-- dan 0% data dummy (hanya data struktural akun awal & referensi resmi).
-- ====================================================================

-- 1. Ekstensi Kriptografi & UUID (Mendukung PostgreSQL 12+)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Bersihkan tabel lama agar skema bersih & bebas bentrok kolom
DROP TABLE IF EXISTS pejabat_penandatangan CASCADE;
DROP TABLE IF EXISTS item_pengajuan_harga CASCADE;
DROP TABLE IF EXISTS pengajuan_harga CASCADE;
DROP TABLE IF EXISTS riwayat_harga_pangan CASCADE;
DROP TABLE IF EXISTS pendaftar_gpm CASCADE;
DROP TABLE IF EXISTS acara_gpm CASCADE;
DROP TABLE IF EXISTS harga_pangan CASCADE;
DROP TABLE IF EXISTS pengguna CASCADE;
DROP TABLE IF EXISTS master_komoditas CASCADE;
DROP TABLE IF EXISTS master_komoditas_induk CASCADE;
DROP TABLE IF EXISTS master_kategori CASCADE;
DROP TABLE IF EXISTS master_satuan CASCADE;
DROP TABLE IF EXISTS master_pasar CASCADE;
DROP TABLE IF EXISTS master_kecamatan CASCADE;

-- 3. Tabel Pengguna (Superadmin, Admin, Kadis, Kabid, Staf)
CREATE TABLE pengguna (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama VARCHAR(150) NOT NULL,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    kata_sandi VARCHAR(255) NOT NULL,
    peran VARCHAR(50) NOT NULL,
    bidang VARCHAR(150) DEFAULT 'Bidang Cadangan dan Distribusi Pangan',
    foto_profil TEXT DEFAULT '',
    dibuat_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Tabel Master Data Resmi (3NF & Kompatibel Penuh dengan Supabase)
CREATE TABLE master_kategori (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama_kategori VARCHAR(100) UNIQUE NOT NULL,
    dibuat_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE master_satuan (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama_satuan VARCHAR(50) UNIQUE NOT NULL,
    dibuat_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE master_kecamatan (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama_kecamatan VARCHAR(100) UNIQUE NOT NULL,
    dibuat_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE master_komoditas_induk (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama_induk VARCHAR(100) UNIQUE NOT NULL,
    kategori_id UUID REFERENCES master_kategori(id) ON DELETE SET NULL,
    dibuat_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE master_komoditas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kelompok_komoditas VARCHAR(100) NOT NULL,
    nama_komoditas VARCHAR(150) UNIQUE NOT NULL,
    kategori VARCHAR(50) NOT NULL DEFAULT 'Bahan Pokok',
    satuan_bawaan VARCHAR(50) NOT NULL DEFAULT '1 KG',
    kata_kunci TEXT DEFAULT '',
    prioritas_tampil INT NOT NULL DEFAULT 50,
    satuan_id UUID REFERENCES master_satuan(id) ON DELETE SET NULL,
    kategori_id UUID REFERENCES master_kategori(id) ON DELETE SET NULL,
    induk_id UUID REFERENCES master_komoditas_induk(id) ON DELETE SET NULL,
    dibuat_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_master_komoditas_kelompok
    ON master_komoditas (prioritas_tampil ASC, LOWER(kelompok_komoditas), LOWER(nama_komoditas));

CREATE TABLE master_pasar (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama_pasar VARCHAR(150) UNIQUE NOT NULL,
    alamat TEXT DEFAULT '',
    kecamatan VARCHAR(100) DEFAULT '',
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    kecamatan_id UUID REFERENCES master_kecamatan(id) ON DELETE SET NULL,
    dibuat_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    diperbarui_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_master_pasar_nama ON master_pasar (LOWER(nama_pasar));

-- 5. Tabel Pejabat Penandatangan Laporan Resmi (Kadis & Kabid)
CREATE TABLE pejabat_penandatangan (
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

-- 6. Tabel Acara GPM (Gerakan Pangan Murah)
CREATE TABLE acara_gpm (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama_acara VARCHAR(255) NOT NULL,
    lokasi VARCHAR(255) NOT NULL,
    kecamatan VARCHAR(100) NOT NULL DEFAULT 'Wenang',
    tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
    jam_mulai VARCHAR(10) NOT NULL DEFAULT '08:00',
    jam_selesai VARCHAR(10) NOT NULL DEFAULT '14:00',
    batas_hadir VARCHAR(10),
    latitude DOUBLE PRECISION NOT NULL DEFAULT 1.4883,
    longitude DOUBLE PRECISION NOT NULL DEFAULT 124.8436,
    kuota_maksimal INT NOT NULL DEFAULT 250,
    komoditas_tersedia TEXT,
    deskripsi TEXT,
    mode_pendaftaran VARCHAR(20) NOT NULL DEFAULT 'keduanya',
    mode_penerima VARCHAR(20) NOT NULL DEFAULT 'individu',
    status VARCHAR(30) NOT NULL DEFAULT 'Aktif',
    petugas_id UUID,
    dibuat_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    diperbarui_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_acara_gpm_jadwal
    ON acara_gpm (status, tanggal ASC, jam_mulai ASC, dibuat_pada ASC);

-- 7. Tabel Pendaftar GPM (Antrean & Barcode Warga)
CREATE TABLE pendaftar_gpm (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    acara_id UUID NOT NULL REFERENCES acara_gpm(id) ON DELETE CASCADE,
    nama_pendaftar VARCHAR(150) NOT NULL,
    nomor_telepon VARCHAR(30) DEFAULT '-',
    nik VARCHAR(16),
    jalur_pendaftaran VARCHAR(20) DEFAULT 'Daring',
    nomor_antrean INT NOT NULL,
    kode_barcode VARCHAR(100) UNIQUE NOT NULL,
    status_kehadiran VARCHAR(30) NOT NULL DEFAULT 'Menunggu',
    waktu_kehadiran TIMESTAMP WITH TIME ZONE,
    status_pengambilan VARCHAR(30) NOT NULL DEFAULT 'Belum Diambil',
    waktu_pengambilan TIMESTAMP WITH TIME ZONE,
    no_kk VARCHAR(16),
    nama_kepala_keluarga VARCHAR(150),
    jumlah_anggota INT DEFAULT 1,
    petugas_verifikasi UUID REFERENCES pengguna(id) ON DELETE SET NULL,
    waktu_mendaftar TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_pendaftar_gpm_acara_status ON pendaftar_gpm (acara_id, status_kehadiran);
CREATE UNIQUE INDEX idx_pendaftar_gpm_acara_nik_unik
    ON pendaftar_gpm (acara_id, nik) WHERE nik IS NOT NULL AND TRIM(nik) <> '';
CREATE UNIQUE INDEX idx_pendaftar_gpm_acara_kk_unik
    ON pendaftar_gpm (acara_id, no_kk) WHERE no_kk IS NOT NULL AND TRIM(no_kk) <> '';

-- 8. Tabel Harga Pangan & Riwayat Harga Pangan
CREATE TABLE harga_pangan (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama_komoditas VARCHAR(150) NOT NULL,
    kategori VARCHAR(50) NOT NULL DEFAULT 'Bahan Pokok',
    satuan VARCHAR(20) NOT NULL DEFAULT '1 KG',
    harga NUMERIC(12, 2) NOT NULL,
    nama_pasar VARCHAR(150) NOT NULL,
    tanggal_penetapan VARCHAR(50) NOT NULL DEFAULT '',
    status VARCHAR(30) NOT NULL DEFAULT 'Terbit',
    is_terkini BOOLEAN NOT NULL DEFAULT TRUE,
    prioritas_tampil INT NOT NULL DEFAULT 50,
    jumlah_dilihat INT NOT NULL DEFAULT 0,
    catatan_perubahan TEXT DEFAULT '',
    bidang VARCHAR(100) DEFAULT 'Bidang Cadangan dan Distribusi Pangan',
    petugas_id UUID,
    pasar_id UUID REFERENCES master_pasar(id) ON DELETE SET NULL,
    komoditas_id UUID REFERENCES master_komoditas(id) ON DELETE SET NULL,
    satuan_id UUID REFERENCES master_satuan(id) ON DELETE SET NULL,
    dibuat_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    diperbarui_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE riwayat_harga_pangan (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    harga_pangan_id UUID REFERENCES harga_pangan(id) ON DELETE CASCADE,
    nama_komoditas VARCHAR(150) NOT NULL,
    kategori VARCHAR(50) NOT NULL DEFAULT 'Bahan Pokok',
    nama_pasar VARCHAR(150) NOT NULL,
    satuan VARCHAR(30) NOT NULL DEFAULT '1 KG',
    harga_lama NUMERIC(12, 2),
    harga_baru NUMERIC(12, 2) NOT NULL,
    selisih NUMERIC(12, 2) NOT NULL DEFAULT 0,
    keterangan TEXT DEFAULT '',
    dicatat_pada TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_harga_pangan_prioritas
    ON harga_pangan (prioritas_tampil ASC, jumlah_dilihat DESC, diperbarui_pada DESC);
CREATE INDEX idx_riwayat_harga_komoditas_waktu
    ON riwayat_harga_pangan (LOWER(TRIM(nama_komoditas)), dicatat_pada DESC);
CREATE INDEX idx_riwayat_harga_id
    ON riwayat_harga_pangan (harga_pangan_id, dicatat_pada DESC);

-- 9. Tabel Pengajuan Harga Batch per Pasar (Staf -> Verifikasi Kabid)
CREATE TABLE pengajuan_harga (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pasar_id UUID REFERENCES master_pasar(id) ON DELETE SET NULL,
    nama_pasar VARCHAR(150) NOT NULL,
    tanggal_pengambilan DATE NOT NULL DEFAULT CURRENT_DATE,
    petugas_id UUID REFERENCES pengguna(id) ON DELETE SET NULL,
    nama_petugas VARCHAR(150) NOT NULL DEFAULT 'Petugas Lapangan',
    status VARCHAR(30) NOT NULL DEFAULT 'Diajukan',
    catatan_verifikasi TEXT DEFAULT '',
    dibuat_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    diperbarui_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_pengajuan_harga_status CHECK (status IN ('Draft', 'Diajukan', 'Diverifikasi', 'Ditolak'))
);

CREATE TABLE item_pengajuan_harga (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pengajuan_id UUID NOT NULL REFERENCES pengajuan_harga(id) ON DELETE CASCADE,
    komoditas_id UUID REFERENCES master_komoditas(id) ON DELETE SET NULL,
    nama_komoditas VARCHAR(150) NOT NULL,
    kategori VARCHAR(50) NOT NULL DEFAULT 'Bahan Pokok',
    satuan VARCHAR(50) NOT NULL DEFAULT '1 KG',
    harga_lama NUMERIC(12, 2),
    harga NUMERIC(12, 2) NOT NULL CHECK (harga > 0),
    prioritas_tampil INT NOT NULL DEFAULT 50,
    dibuat_pada TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_pengajuan_harga_status_waktu ON pengajuan_harga (status, dibuat_pada DESC);
CREATE INDEX idx_pengajuan_harga_pasar_tgl ON pengajuan_harga (pasar_id, tanggal_pengambilan DESC);
CREATE INDEX idx_item_pengajuan_harga_parent ON item_pengajuan_harga (pengajuan_id);

-- ====================================================================
-- 10. TRIGGER OTOMATIS RIWAYAT HARGA & REALTIME PG_NOTIFY (LOKAL)
-- ====================================================================
CREATE OR REPLACE FUNCTION fn_set_diperbarui_pada_harga()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF (NEW.nama_komoditas IS DISTINCT FROM OLD.nama_komoditas)
       OR (NEW.kategori IS DISTINCT FROM OLD.kategori)
       OR (NEW.satuan IS DISTINCT FROM OLD.satuan)
       OR (NEW.harga IS DISTINCT FROM OLD.harga)
       OR (NEW.nama_pasar IS DISTINCT FROM OLD.nama_pasar)
       OR (NEW.status IS DISTINCT FROM OLD.status)
       OR (NEW.tanggal_penetapan IS DISTINCT FROM OLD.tanggal_penetapan) THEN
        NEW.diperbarui_pada := CURRENT_TIMESTAMP;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_set_diperbarui_pada_harga
    BEFORE UPDATE ON harga_pangan
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada_harga();

CREATE OR REPLACE FUNCTION fn_catat_riwayat_harga_terbit()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    v_harga_lama NUMERIC(12, 2);
    v_selisih    NUMERIC(12, 2);
    v_ket        TEXT;
BEGIN
    IF LOWER(COALESCE(NEW.status, '')) <> 'terbit' THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        INSERT INTO riwayat_harga_pangan (
            harga_pangan_id, nama_komoditas, kategori, nama_pasar, satuan,
            harga_lama, harga_baru, selisih, keterangan, dicatat_pada
        ) VALUES (
            NEW.id, NEW.nama_komoditas, COALESCE(NEW.kategori, 'Bahan Pokok'),
            NEW.nama_pasar, COALESCE(NEW.satuan, '1 KG'),
            NULL, NEW.harga, 0,
            COALESCE(NULLIF(TRIM(NEW.catatan_perubahan), ''), 'Penetapan harga resmi awal'),
            COALESCE(NEW.diperbarui_pada, NEW.dibuat_pada, CURRENT_TIMESTAMP)
        );
    ELSIF TG_OP = 'UPDATE' THEN
        IF LOWER(COALESCE(OLD.status, '')) <> 'terbit' THEN
            SELECT r.harga_baru INTO v_harga_lama
              FROM riwayat_harga_pangan r
             WHERE r.harga_pangan_id = NEW.id
                OR (LOWER(TRIM(r.nama_komoditas)) = LOWER(TRIM(NEW.nama_komoditas))
                    AND LOWER(TRIM(r.nama_pasar)) = LOWER(TRIM(NEW.nama_pasar)))
             ORDER BY r.dicatat_pada DESC LIMIT 1;

            IF v_harga_lama IS NULL OR v_harga_lama IS DISTINCT FROM NEW.harga THEN
                v_selisih := CASE WHEN v_harga_lama IS NULL THEN 0 ELSE NEW.harga - v_harga_lama END;
                v_ket := CASE
                    WHEN v_harga_lama IS NULL THEN 'Diterbitkan pertama kali (Terverifikasi Kabid)'
                    ELSE COALESCE(NULLIF(TRIM(NEW.catatan_perubahan), ''), 'Perubahan harga terverifikasi Kabid')
                END;
                INSERT INTO riwayat_harga_pangan (
                    harga_pangan_id, nama_komoditas, kategori, nama_pasar, satuan,
                    harga_lama, harga_baru, selisih, keterangan, dicatat_pada
                ) VALUES (
                    NEW.id, NEW.nama_komoditas, COALESCE(NEW.kategori, 'Bahan Pokok'),
                    NEW.nama_pasar, COALESCE(NEW.satuan, '1 KG'),
                    v_harga_lama, NEW.harga, v_selisih, v_ket, CURRENT_TIMESTAMP
                );
            END IF;
        ELSIF NEW.harga IS DISTINCT FROM OLD.harga THEN
            INSERT INTO riwayat_harga_pangan (
                harga_pangan_id, nama_komoditas, kategori, nama_pasar, satuan,
                harga_lama, harga_baru, selisih, keterangan, dicatat_pada
            ) VALUES (
                NEW.id, NEW.nama_komoditas, COALESCE(NEW.kategori, 'Bahan Pokok'),
                NEW.nama_pasar, COALESCE(NEW.satuan, '1 KG'),
                OLD.harga, NEW.harga, NEW.harga - OLD.harga,
                COALESCE(NULLIF(TRIM(NEW.catatan_perubahan), ''), 'Penyesuaian harga resmi'),
                CURRENT_TIMESTAMP
            );
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_catat_riwayat_harga_terbit
    AFTER INSERT OR UPDATE ON harga_pangan
    FOR EACH ROW EXECUTE FUNCTION fn_catat_riwayat_harga_terbit();

-- Trigger Realtime PostgreSQL (LISTEN/NOTIFY): bahkan ubahan langsung dari pgAdmin/psql ikut siar realtime!
CREATE OR REPLACE FUNCTION fn_siarkan_perubahan_realtime()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    PERFORM pg_notify(
        'sipatokaan_perubahan',
        json_build_object(
            'tabel', TG_TABLE_NAME,
            'aksi', TG_OP,
            'waktu', EXTRACT(EPOCH FROM CURRENT_TIMESTAMP)::BIGINT
        )::TEXT
    );
    RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_notify_harga_pangan AFTER INSERT OR UPDATE OR DELETE ON harga_pangan FOR EACH STATEMENT EXECUTE FUNCTION fn_siarkan_perubahan_realtime();
CREATE TRIGGER trg_notify_pengajuan_harga AFTER INSERT OR UPDATE OR DELETE ON pengajuan_harga FOR EACH STATEMENT EXECUTE FUNCTION fn_siarkan_perubahan_realtime();
CREATE TRIGGER trg_notify_acara_gpm AFTER INSERT OR UPDATE OR DELETE ON acara_gpm FOR EACH STATEMENT EXECUTE FUNCTION fn_siarkan_perubahan_realtime();
CREATE TRIGGER trg_notify_pendaftar_gpm AFTER INSERT OR UPDATE OR DELETE ON pendaftar_gpm FOR EACH STATEMENT EXECUTE FUNCTION fn_siarkan_perubahan_realtime();
CREATE TRIGGER trg_notify_master_pasar AFTER INSERT OR UPDATE OR DELETE ON master_pasar FOR EACH STATEMENT EXECUTE FUNCTION fn_siarkan_perubahan_realtime();
CREATE TRIGGER trg_notify_master_komoditas AFTER INSERT OR UPDATE OR DELETE ON master_komoditas FOR EACH STATEMENT EXECUTE FUNCTION fn_siarkan_perubahan_realtime();
CREATE TRIGGER trg_notify_master_satuan AFTER INSERT OR UPDATE OR DELETE ON master_satuan FOR EACH STATEMENT EXECUTE FUNCTION fn_siarkan_perubahan_realtime();
CREATE TRIGGER trg_notify_master_kecamatan AFTER INSERT OR UPDATE OR DELETE ON master_kecamatan FOR EACH STATEMENT EXECUTE FUNCTION fn_siarkan_perubahan_realtime();
CREATE TRIGGER trg_notify_master_induk AFTER INSERT OR UPDATE OR DELETE ON master_komoditas_induk FOR EACH STATEMENT EXECUTE FUNCTION fn_siarkan_perubahan_realtime();
CREATE TRIGGER trg_notify_pengguna AFTER INSERT OR UPDATE OR DELETE ON pengguna FOR EACH STATEMENT EXECUTE FUNCTION fn_siarkan_perubahan_realtime();
CREATE TRIGGER trg_notify_penandatangan AFTER INSERT OR UPDATE OR DELETE ON pejabat_penandatangan FOR EACH STATEMENT EXECUTE FUNCTION fn_siarkan_perubahan_realtime();

-- ====================================================================
-- 11. SELURUH FUNGSI RPC (100% IDENTIK DENGAN CLOUD SUPABASE)
-- ====================================================================
CREATE OR REPLACE FUNCTION rpc_tambah_lihat_komoditas(p_nama_komoditas TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    UPDATE harga_pangan
       SET jumlah_dilihat = COALESCE(jumlah_dilihat, 0) + 1
     WHERE LOWER(TRIM(nama_komoditas)) = LOWER(TRIM(p_nama_komoditas))
       AND LOWER(COALESCE(status, '')) = 'terbit';
END;
$$;

CREATE OR REPLACE FUNCTION rpc_login_pengguna(
    p_identifier TEXT,
    p_hash_sandi TEXT
)
RETURNS TABLE (
    id          UUID,
    nama        VARCHAR,
    username    VARCHAR,
    email       VARCHAR,
    peran       VARCHAR,
    bidang      VARCHAR,
    foto_profil TEXT
)
LANGUAGE plpgsql AS $$
DECLARE
    v_identifier TEXT := lower(trim(p_identifier));
BEGIN
    RETURN QUERY
    SELECT p.id, p.nama, p.username, p.email, p.peran, p.bidang, p.foto_profil
      FROM pengguna p
     WHERE (lower(trim(p.username)) = v_identifier OR lower(trim(p.email)) = v_identifier)
       AND p.kata_sandi = p_hash_sandi
     LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION fn_parse_jam_gpm(p_jam TEXT, p_default TIME DEFAULT TIME '23:59:00')
RETURNS TIME LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
    v_bersih TEXT := REPLACE(TRIM(COALESCE(p_jam, '')), '.', ':');
    v_match  TEXT[];
    v_jam    INT;
    v_menit  INT;
BEGIN
    v_match := REGEXP_MATCH(v_bersih, '(\d{1,2}):(\d{2})');
    IF v_match IS NULL THEN RETURN p_default; END IF;
    v_jam := v_match[1]::INT;
    v_menit := v_match[2]::INT;
    IF v_jam < 0 OR v_jam > 23 OR v_menit < 0 OR v_menit > 59 THEN RETURN p_default; END IF;
    RETURN MAKE_TIME(v_jam, v_menit, 0);
END;
$$;

CREATE OR REPLACE FUNCTION fn_hitung_batas_hadir(
    p_jam_mulai TEXT,
    p_jam_selesai TEXT,
    p_batas_hadir TEXT DEFAULT NULL
)
RETURNS TIME LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
    v_mulai   TIME := fn_parse_jam_gpm(p_jam_mulai, TIME '08:00:00');
    v_selesai TIME := fn_parse_jam_gpm(p_jam_selesai, TIME '14:00:00');
    v_batas   TIME;
BEGIN
    IF p_batas_hadir IS NOT NULL AND TRIM(p_batas_hadir) <> '' THEN
        v_batas := fn_parse_jam_gpm(p_batas_hadir, NULL);
        IF v_batas IS NOT NULL AND v_batas > v_mulai AND v_batas <= v_selesai THEN
            RETURN v_batas;
        END IF;
    END IF;
    RETURN v_selesai;
END;
$$;

CREATE OR REPLACE FUNCTION rpc_sinkron_status_gpm_otomatis()
RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE
    v_wita_sekarang TIMESTAMP := (NOW() AT TIME ZONE 'Asia/Makassar');
    v_jumlah_tutup  INT := 0;
    v_jumlah_hangus INT := 0;
BEGIN
    UPDATE acara_gpm
       SET status = 'Selesai', diperbarui_pada = CURRENT_TIMESTAMP
     WHERE LOWER(COALESCE(status, '')) = 'aktif'
       AND (tanggal + fn_parse_jam_gpm(jam_selesai, TIME '23:59:00')) <= v_wita_sekarang;
    GET DIAGNOSTICS v_jumlah_tutup = ROW_COUNT;

    UPDATE pendaftar_gpm pg
       SET status_kehadiran = 'Hangus'
      FROM acara_gpm a
     WHERE pg.acara_id = a.id
       AND LOWER(COALESCE(a.status, '')) = 'aktif'
       AND LOWER(COALESCE(a.mode_pendaftaran, 'keduanya')) <> 'langsung'
       AND LOWER(COALESCE(pg.jalur_pendaftaran, 'daring')) = 'daring'
       AND LOWER(COALESCE(pg.status_kehadiran, 'menunggu')) = 'menunggu'
       AND (a.tanggal + fn_hitung_batas_hadir(a.jam_mulai, a.jam_selesai, a.batas_hadir)) <= v_wita_sekarang;
    GET DIAGNOSTICS v_jumlah_hangus = ROW_COUNT;

    RETURN JSONB_BUILD_OBJECT(
        'jumlah_ditutup', v_jumlah_tutup,
        'jumlah_hangus', v_jumlah_hangus,
        'waktu_server_wita', TO_CHAR(v_wita_sekarang, 'YYYY-MM-DD"T"HH24:MI:SS"+08:00"')
    );
END;
$$;

DROP FUNCTION IF EXISTS rpc_ringkasan_pendaftar_gpm();
CREATE OR REPLACE FUNCTION rpc_ringkasan_pendaftar_gpm()
RETURNS TABLE (acara_id UUID, total_terdaftar INT, total_hadir INT, total_menunggu INT, total_hangus INT)
LANGUAGE plpgsql AS $$
BEGIN
    PERFORM rpc_sinkron_status_gpm_otomatis();
    RETURN QUERY
    SELECT p.acara_id,
           COUNT(*) FILTER (WHERE LOWER(COALESCE(p.status_kehadiran, 'menunggu')) <> 'hangus')::INT,
           COUNT(*) FILTER (WHERE LOWER(COALESCE(p.status_kehadiran, '')) = 'hadir')::INT,
           COUNT(*) FILTER (WHERE LOWER(COALESCE(p.status_kehadiran, 'menunggu')) = 'menunggu')::INT,
           COUNT(*) FILTER (WHERE LOWER(COALESCE(p.status_kehadiran, '')) = 'hangus')::INT
      FROM pendaftar_gpm p
     GROUP BY p.acara_id;
END;
$$;

DROP FUNCTION IF EXISTS rpc_daftar_antrean_gpm(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN);
DROP FUNCTION IF EXISTS rpc_daftar_antrean_gpm(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT, INT);
CREATE OR REPLACE FUNCTION rpc_daftar_antrean_gpm(
    p_acara_id UUID, p_nama_pendaftar TEXT, p_nomor_telepon TEXT DEFAULT '-',
    p_nik TEXT DEFAULT '', p_jalur_pendaftaran TEXT DEFAULT 'Daring',
    p_prefix_kode TEXT DEFAULT 'GPM-MND', p_langsung_hadir BOOLEAN DEFAULT FALSE,
    p_no_kk TEXT DEFAULT NULL, p_nama_kepala_keluarga TEXT DEFAULT NULL, p_jumlah_anggota INT DEFAULT 1
)
RETURNS TABLE (
    id UUID, acara_id UUID, nama_pendaftar VARCHAR, nomor_telepon VARCHAR,
    nik VARCHAR, jalur_pendaftaran VARCHAR, nomor_antrean INT, kode_barcode VARCHAR,
    status_kehadiran VARCHAR, waktu_kehadiran TIMESTAMP WITH TIME ZONE, waktu_mendaftar TIMESTAMP WITH TIME ZONE,
    status_pengambilan VARCHAR, waktu_pengambilan TIMESTAMP WITH TIME ZONE,
    no_kk VARCHAR, nama_kepala_keluarga VARCHAR, jumlah_anggota INT
) LANGUAGE plpgsql AS $$
DECLARE
    v_acara RECORD;
    v_wita_sekarang TIMESTAMP := (NOW() AT TIME ZONE 'Asia/Makassar');
    v_waktu_selesai TIMESTAMP;
    v_jam_batas TIME;
    v_waktu_batas TIMESTAMP;
    v_terisi INT;
    v_nomor_baru INT;
    v_nik_bersih TEXT := REGEXP_REPLACE(COALESCE(p_nik, ''), '[^0-9]', '', 'g');
    v_kk_bersih TEXT := REGEXP_REPLACE(COALESCE(p_no_kk, ''), '[^0-9]', '', 'g');
    v_nama_bersih TEXT := TRIM(COALESCE(p_nama_pendaftar, ''));
    v_telp_bersih TEXT := COALESCE(NULLIF(TRIM(COALESCE(p_nomor_telepon, '')), ''), '-');
    v_jalur_bersih TEXT := CASE WHEN LOWER(COALESCE(p_jalur_pendaftaran, '')) = 'langsung' THEN 'Langsung' ELSE 'Daring' END;
    v_prefix TEXT := UPPER(COALESCE(NULLIF(TRIM(p_prefix_kode), ''), 'GPM-MND'));
    v_jml_anggota INT := GREATEST(1, COALESCE(p_jumlah_anggota, 1));
    v_kode_barcode TEXT;
BEGIN
    IF LENGTH(v_nik_bersih) <> 16 THEN RAISE EXCEPTION 'NIK wajib terdiri dari tepat 16 digit angka!'; END IF;
    IF LENGTH(v_nama_bersih) < 3 THEN RAISE EXCEPTION 'Nama lengkap pendaftar minimal 3 karakter!'; END IF;

    SELECT * INTO v_acara FROM acara_gpm a WHERE a.id = p_acara_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Jadwal acara GPM tidak ditemukan di basis data.'; END IF;

    IF v_jalur_bersih = 'Daring' AND LOWER(COALESCE(v_acara.mode_pendaftaran, 'keduanya')) = 'langsung' THEN
        RAISE EXCEPTION 'Kegiatan GPM "%" hanya melayani pendaftaran langsung di lokasi acara (tanpa pendaftaran daring).', v_acara.nama_acara;
    END IF;

    v_waktu_selesai := v_acara.tanggal + fn_parse_jam_gpm(v_acara.jam_selesai, TIME '23:59:00');
    IF v_waktu_selesai <= v_wita_sekarang THEN
        IF LOWER(COALESCE(v_acara.status, '')) = 'aktif' THEN
            UPDATE acara_gpm SET status = 'Selesai', diperbarui_pada = CURRENT_TIMESTAMP WHERE acara_gpm.id = p_acara_id;
        END IF;
        RAISE EXCEPTION 'Pendaftaran ditutup: Kegiatan GPM "%" telah berakhir sesuai jadwal (% WITA).', v_acara.nama_acara, v_acara.jam_selesai;
    END IF;
    IF LOWER(COALESCE(v_acara.status, '')) <> 'aktif' THEN
        RAISE EXCEPTION 'Pendaftaran ditutup: Kegiatan GPM "%" sudah berstatus Selesai/Terkunci.', v_acara.nama_acara;
    END IF;

    IF LOWER(COALESCE(v_acara.mode_pendaftaran, 'keduanya')) <> 'langsung' THEN
        v_jam_batas := fn_hitung_batas_hadir(v_acara.jam_mulai, v_acara.jam_selesai, v_acara.batas_hadir);
        v_waktu_batas := v_acara.tanggal + v_jam_batas;
        IF v_wita_sekarang >= v_waktu_batas THEN
            UPDATE pendaftar_gpm
               SET status_kehadiran = 'Hangus'
             WHERE pendaftar_gpm.acara_id = p_acara_id
               AND LOWER(COALESCE(pendaftar_gpm.jalur_pendaftaran, 'daring')) = 'daring'
               AND LOWER(COALESCE(pendaftar_gpm.status_kehadiran, 'menunggu')) = 'menunggu';
            IF v_jalur_bersih = 'Daring' THEN
                RAISE EXCEPTION 'Pendaftaran daring sudah ditutup karena melewati batas hadir (% WITA). Sisa kuota kini dialihkan untuk warga yang datang langsung ke lokasi.', TO_CHAR(v_jam_batas, 'HH24:MI');
            END IF;
        END IF;
    END IF;

    IF EXISTS (SELECT 1 FROM pendaftar_gpm pg WHERE pg.acara_id = p_acara_id AND pg.nik = v_nik_bersih) THEN
        RAISE EXCEPTION 'Pendaftaran ditolak: NIK (%) sudah terdaftar pada kegiatan GPM ini! Satu NIK hanya berlaku untuk 1 nomor antrean.', v_nik_bersih;
    END IF;

    IF LOWER(COALESCE(v_acara.mode_penerima, 'individu')) = 'keluarga' THEN
        IF v_jalur_bersih = 'Daring' AND LENGTH(v_kk_bersih) <> 16 THEN
            RAISE EXCEPTION 'Kegiatan GPM ini berbasis Keluarga (1 KK = 1 Antrean). Nomor Kartu Keluarga (KK) wajib tepat 16 digit!';
        END IF;
        IF LENGTH(v_kk_bersih) > 0 AND LENGTH(v_kk_bersih) <> 16 THEN
            RAISE EXCEPTION 'Nomor Kartu Keluarga (KK) harus tepat 16 digit angka!';
        END IF;
        IF LENGTH(v_kk_bersih) = 16 AND EXISTS (SELECT 1 FROM pendaftar_gpm pg WHERE pg.acara_id = p_acara_id AND pg.no_kk = v_kk_bersih) THEN
            RAISE EXCEPTION 'Pendaftaran ditolak: Nomor KK (%) sudah terdaftar pada kegiatan GPM ini! Satu keluarga hanya berlaku untuk 1 nomor antrean.', v_kk_bersih;
        END IF;
    END IF;

    SELECT COUNT(*)::INT INTO v_terisi
      FROM pendaftar_gpm pg
     WHERE pg.acara_id = p_acara_id
       AND LOWER(COALESCE(pg.status_kehadiran, 'menunggu')) <> 'hangus';
    IF v_terisi >= COALESCE(v_acara.kuota_maksimal, 0) THEN
        RAISE EXCEPTION 'Kuota antrean telah habis (% / % kuota aktif terisi). Silakan pilih lokasi GPM lain atau hubungi Kepala Bidang untuk penambahan kuota.', v_terisi, COALESCE(v_acara.kuota_maksimal, 0);
    END IF;

    SELECT COALESCE(MAX(pg.nomor_antrean), 0) + 1 INTO v_nomor_baru FROM pendaftar_gpm pg WHERE pg.acara_id = p_acara_id;
    v_kode_barcode := v_prefix || '-' || LPAD(v_nomor_baru::TEXT, 3, '0') || '-' || UPPER(SUBSTRING(MD5(gen_random_uuid()::TEXT) FROM 1 FOR 4));

    RETURN QUERY
    INSERT INTO pendaftar_gpm (
        acara_id, nama_pendaftar, nomor_telepon, nik, jalur_pendaftaran,
        nomor_antrean, kode_barcode, status_kehadiran, waktu_kehadiran,
        no_kk, nama_kepala_keluarga, jumlah_anggota
    )
    VALUES (
        p_acara_id, v_nama_bersih, v_telp_bersih, v_nik_bersih, v_jalur_bersih,
        v_nomor_baru, v_kode_barcode,
        CASE WHEN p_langsung_hadir THEN 'Hadir' ELSE 'Menunggu' END,
        CASE WHEN p_langsung_hadir THEN CURRENT_TIMESTAMP ELSE NULL END,
        NULLIF(v_kk_bersih, ''),
        COALESCE(NULLIF(TRIM(COALESCE(p_nama_kepala_keluarga, '')), ''), CASE WHEN v_kk_bersih <> '' THEN v_nama_bersih ELSE NULL END),
        v_jml_anggota
    )
    RETURNING
        pendaftar_gpm.id, pendaftar_gpm.acara_id, pendaftar_gpm.nama_pendaftar, pendaftar_gpm.nomor_telepon,
        pendaftar_gpm.nik, pendaftar_gpm.jalur_pendaftaran, pendaftar_gpm.nomor_antrean, pendaftar_gpm.kode_barcode,
        pendaftar_gpm.status_kehadiran, pendaftar_gpm.waktu_kehadiran, pendaftar_gpm.waktu_mendaftar,
        pendaftar_gpm.status_pengambilan, pendaftar_gpm.waktu_pengambilan,
        pendaftar_gpm.no_kk, pendaftar_gpm.nama_kepala_keluarga, pendaftar_gpm.jumlah_anggota;
END;
$$;

DROP FUNCTION IF EXISTS rpc_verifikasi_kehadiran_gpm(TEXT, TEXT);
DROP FUNCTION IF EXISTS rpc_verifikasi_kehadiran_gpm(TEXT, TEXT, UUID);
CREATE OR REPLACE FUNCTION rpc_verifikasi_kehadiran_gpm(
    p_kode_barcode TEXT,
    p_status_baru TEXT DEFAULT 'Hadir',
    p_petugas_id UUID DEFAULT NULL
)
RETURNS TABLE (
    id UUID, acara_id UUID, nama_pendaftar VARCHAR, nomor_telepon VARCHAR,
    nik VARCHAR, jalur_pendaftaran VARCHAR, nomor_antrean INT, kode_barcode VARCHAR,
    status_kehadiran VARCHAR, waktu_kehadiran TIMESTAMP WITH TIME ZONE, waktu_mendaftar TIMESTAMP WITH TIME ZONE,
    status_pengambilan VARCHAR, waktu_pengambilan TIMESTAMP WITH TIME ZONE
) LANGUAGE plpgsql AS $$
DECLARE
    v_pendaftar RECORD;
    v_acara RECORD;
    v_wita_sekarang TIMESTAMP := (NOW() AT TIME ZONE 'Asia/Makassar');
    v_waktu_selesai TIMESTAMP;
    v_jam_batas TIME;
    v_waktu_batas TIMESTAMP;
    v_status_final TEXT := CASE WHEN LOWER(COALESCE(p_status_baru, '')) = 'menunggu' THEN 'Menunggu' ELSE 'Hadir' END;
BEGIN
    SELECT * INTO v_pendaftar FROM pendaftar_gpm pg WHERE UPPER(TRIM(pg.kode_barcode)) = UPPER(TRIM(COALESCE(p_kode_barcode, ''))) LIMIT 1 FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Tiket dengan kode QR "%" tidak ditemukan di basis data.', p_kode_barcode; END IF;

    IF LOWER(COALESCE(v_pendaftar.status_kehadiran, '')) = 'hangus' THEN
        RAISE EXCEPTION 'Tiket antrean #% atas nama "%" sudah HANGUS karena melewati batas hadir daring. Kuota telah dialihkan ke antrean langsung di lokasi.', v_pendaftar.nomor_antrean, v_pendaftar.nama_pendaftar;
    END IF;

    IF v_status_final = 'Hadir' AND LOWER(COALESCE(v_pendaftar.status_kehadiran, '')) = 'hadir' THEN
        RAISE EXCEPTION 'Tiket antrean #% atas nama "%" sudah pernah diverifikasi Hadir sebelumnya.', v_pendaftar.nomor_antrean, v_pendaftar.nama_pendaftar;
    END IF;

    SELECT * INTO v_acara FROM acara_gpm a WHERE a.id = v_pendaftar.acara_id FOR UPDATE;
    IF FOUND THEN
        v_waktu_selesai := v_acara.tanggal + fn_parse_jam_gpm(v_acara.jam_selesai, TIME '23:59:00');
        IF v_waktu_selesai <= v_wita_sekarang THEN
            IF LOWER(COALESCE(v_acara.status, '')) = 'aktif' THEN
                UPDATE acara_gpm SET status = 'Selesai', diperbarui_pada = CURRENT_TIMESTAMP WHERE acara_gpm.id = v_acara.id;
            END IF;
            RAISE EXCEPTION 'Verifikasi QR dikunci: Jadwal kegiatan GPM "%" telah berakhir (% WITA).', v_acara.nama_acara, v_acara.jam_selesai;
        END IF;
        IF LOWER(COALESCE(v_acara.status, '')) <> 'aktif' THEN
            RAISE EXCEPTION 'Verifikasi QR dikunci: Kegiatan GPM "%" sudah ditutup/selesai.', v_acara.nama_acara;
        END IF;

        IF v_status_final = 'Hadir'
           AND LOWER(COALESCE(v_acara.mode_pendaftaran, 'keduanya')) <> 'langsung'
           AND LOWER(COALESCE(v_pendaftar.jalur_pendaftaran, 'daring')) = 'daring'
           AND LOWER(COALESCE(v_pendaftar.status_kehadiran, 'menunggu')) = 'menunggu' THEN
            v_jam_batas := fn_hitung_batas_hadir(v_acara.jam_mulai, v_acara.jam_selesai, v_acara.batas_hadir);
            v_waktu_batas := v_acara.tanggal + v_jam_batas;
            IF v_wita_sekarang >= v_waktu_batas THEN
                UPDATE pendaftar_gpm SET status_kehadiran = 'Hangus' WHERE pendaftar_gpm.id = v_pendaftar.id;
                RAISE EXCEPTION 'Tiket antrean #% atas nama "%" sudah HANGUS karena melewati batas hadir daring (% WITA). Kuota telah dialihkan ke antrean langsung di lokasi.', v_pendaftar.nomor_antrean, v_pendaftar.nama_pendaftar, TO_CHAR(v_jam_batas, 'HH24:MI');
            END IF;
        END IF;
    END IF;

    RETURN QUERY
    UPDATE pendaftar_gpm pg
       SET status_kehadiran = v_status_final,
           waktu_kehadiran = CASE WHEN v_status_final = 'Hadir' THEN CURRENT_TIMESTAMP ELSE NULL END,
           petugas_verifikasi = COALESCE(p_petugas_id, pg.petugas_verifikasi)
     WHERE pg.id = v_pendaftar.id
    RETURNING pg.id, pg.acara_id, pg.nama_pendaftar, pg.nomor_telepon, pg.nik, pg.jalur_pendaftaran, pg.nomor_antrean, pg.kode_barcode, pg.status_kehadiran, pg.waktu_kehadiran, pg.waktu_mendaftar, pg.status_pengambilan, pg.waktu_pengambilan;
END;
$$;

DROP FUNCTION IF EXISTS rpc_konfirmasi_pengambilan_gpm(UUID, UUID);
CREATE OR REPLACE FUNCTION rpc_konfirmasi_pengambilan_gpm(
    p_pendaftar_id UUID,
    p_petugas_id UUID DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    status_kehadiran VARCHAR,
    status_pengambilan VARCHAR,
    waktu_pengambilan TIMESTAMP WITH TIME ZONE
) LANGUAGE plpgsql AS $$
DECLARE
    v_pendaftar RECORD;
    v_acara RECORD;
    v_wita_sekarang TIMESTAMP := (NOW() AT TIME ZONE 'Asia/Makassar');
    v_waktu_selesai TIMESTAMP;
BEGIN
    SELECT * INTO v_pendaftar FROM pendaftar_gpm pg WHERE pg.id = p_pendaftar_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Data pendaftar GPM tidak ditemukan di basis data.'; END IF;
    IF LOWER(COALESCE(v_pendaftar.status_kehadiran, '')) <> 'hadir' THEN
        RAISE EXCEPTION 'Warga atas nama "%" belum diverifikasi Hadir.', v_pendaftar.nama_pendaftar;
    END IF;
    IF LOWER(COALESCE(v_pendaftar.status_pengambilan, '')) = 'sudah diambil' THEN
        RAISE EXCEPTION 'Bahan pangan untuk antrean #% (%) sudah diambil sebelumnya.', v_pendaftar.nomor_antrean, v_pendaftar.nama_pendaftar;
    END IF;
    SELECT * INTO v_acara FROM acara_gpm a WHERE a.id = v_pendaftar.acara_id FOR UPDATE;
    IF FOUND THEN
        v_waktu_selesai := v_acara.tanggal + fn_parse_jam_gpm(v_acara.jam_selesai, TIME '23:59:00');
        IF v_waktu_selesai <= v_wita_sekarang OR LOWER(COALESCE(v_acara.status, '')) <> 'aktif' THEN
            RAISE EXCEPTION 'Konfirmasi pengambilan dikunci: Kegiatan GPM "%" telah berakhir/selesai.', v_acara.nama_acara;
        END IF;
    END IF;
    RETURN QUERY
    UPDATE pendaftar_gpm pg
       SET status_pengambilan = 'Sudah Diambil',
           waktu_pengambilan = CURRENT_TIMESTAMP,
           petugas_verifikasi = COALESCE(p_petugas_id, pg.petugas_verifikasi)
     WHERE pg.id = p_pendaftar_id
    RETURNING pg.id, pg.status_kehadiran, pg.status_pengambilan, pg.waktu_pengambilan;
END;
$$;

CREATE OR REPLACE FUNCTION rpc_ubah_kuota_acara_gpm(p_acara_id UUID, p_kuota_baru INT)
RETURNS TABLE (id UUID, nama_acara VARCHAR, kuota_maksimal INT, status VARCHAR)
LANGUAGE plpgsql AS $$
DECLARE
    v_acara RECORD;
    v_wita_sekarang TIMESTAMP := (NOW() AT TIME ZONE 'Asia/Makassar');
    v_waktu_selesai TIMESTAMP;
    v_terisi INT;
BEGIN
    IF p_kuota_baru IS NULL OR p_kuota_baru < 1 THEN RAISE EXCEPTION 'Kuota maksimal harus berupa angka minimal 1.'; END IF;
    SELECT * INTO v_acara FROM acara_gpm a WHERE a.id = p_acara_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Acara GPM tidak ditemukan.'; END IF;
    v_waktu_selesai := v_acara.tanggal + fn_parse_jam_gpm(v_acara.jam_selesai, TIME '23:59:00');
    IF v_waktu_selesai <= v_wita_sekarang OR LOWER(COALESCE(v_acara.status, '')) <> 'aktif' THEN
        IF LOWER(COALESCE(v_acara.status, '')) = 'aktif' THEN
            UPDATE acara_gpm SET status = 'Selesai', diperbarui_pada = CURRENT_TIMESTAMP WHERE acara_gpm.id = p_acara_id;
        END IF;
        RAISE EXCEPTION 'Kuota tidak dapat diubah karena kegiatan GPM sudah berakhir/selesai.';
    END IF;
    SELECT COUNT(*)::INT INTO v_terisi
      FROM pendaftar_gpm pg
     WHERE pg.acara_id = p_acara_id
       AND LOWER(COALESCE(pg.status_kehadiran, 'menunggu')) <> 'hangus';
    IF p_kuota_baru < v_terisi THEN
        RAISE EXCEPTION 'Kuota baru (%) tidak boleh lebih kecil dari jumlah antrean aktif saat ini (%).', p_kuota_baru, v_terisi;
    END IF;
    RETURN QUERY
    UPDATE acara_gpm a SET kuota_maksimal = p_kuota_baru, diperbarui_pada = CURRENT_TIMESTAMP WHERE a.id = p_acara_id
    RETURNING a.id, a.nama_acara, a.kuota_maksimal, a.status;
END;
$$;

-- ====================================================================
-- 12. DATA STRUKTURAL RESMI AWAL (0% DATA DUMMY HARGA / GPM)
-- ====================================================================

-- Slot Penandatangan Laporan Resmi (Diisi oleh Admin/Superadmin di menu Penandatangan)
INSERT INTO pejabat_penandatangan (kode_jabatan, nama_jabatan, nama_lengkap_gelar, nip) VALUES
('Kadis', 'Kepala Dinas Pangan Kota Manado', '', ''),
('Kabid', 'Kepala Bidang Cadangan dan Distribusi Pangan', '', '')
ON CONFLICT (kode_jabatan) DO NOTHING;

-- Akun Awal Petugas & Pimpinan (Kata sandi bawaan: 12345678 — SHA-256 + Salt SIPATOKAAN)
INSERT INTO pengguna (nama, username, email, kata_sandi, peran, bidang) VALUES
('Superadmin', 'superadmin', 'superadmin@manado.go.id', 'eac2df603310203df1681272475908a04214f8b9900347fc1982d4a7b10ca481', 'Superadmin', 'Superadmin'),
('Admin Dinas Pangan', 'admin', 'admin@manado.go.id', 'eac2df603310203df1681272475908a04214f8b9900347fc1982d4a7b10ca481', 'Admin', 'Admin'),
('Kepala Bidang', 'kabid', 'kabid@manado.go.id', 'eac2df603310203df1681272475908a04214f8b9900347fc1982d4a7b10ca481', 'Kabid', 'Bidang Cadangan dan Distribusi Pangan'),
('Staf Lapangan', 'staf', 'staf@manado.go.id', 'eac2df603310203df1681272475908a04214f8b9900347fc1982d4a7b10ca481', 'Staf', 'Bidang Cadangan dan Distribusi Pangan'),
('Kepala Dinas Pangan', 'kadis', 'kadis@manado.go.id', 'eac2df603310203df1681272475908a04214f8b9900347fc1982d4a7b10ca481', 'Kadis', 'Pimpinan Dinas Pangan Kota Manado')
ON CONFLICT (username) DO NOTHING;

-- Master Kategori, Satuan Resmi (Terkunci per 1), & 11 Kecamatan Resmi Kota Manado
INSERT INTO master_kategori (nama_kategori) VALUES
('Bahan Pokok'), ('Hewani'), ('Sayuran'), ('Buah'), ('Lainnya')
ON CONFLICT (nama_kategori) DO NOTHING;

INSERT INTO master_satuan (nama_satuan) VALUES
('1 KG'), ('1 Liter'), ('1 Baki'), ('1 Ikat'), ('1 Ekor'), ('1 Bungkus')
ON CONFLICT (nama_satuan) DO NOTHING;

INSERT INTO master_kecamatan (nama_kecamatan) VALUES
('Wenang'), ('Tikala'), ('Wanea'), ('Sario'), ('Malalayang'),
('Tuminting'), ('Singkil'), ('Mapanget'), ('Paal Dua'),
('Bunaken'), ('Bunaken Kepulauan')
ON CONFLICT (nama_kecamatan) DO NOTHING;
