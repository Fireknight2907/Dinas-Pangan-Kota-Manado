-- ============================================================================
-- MIGRASI BATAS HADIR DARING & PENGALIHAN KUOTA HANGUS GPM (OPSI A — IDEMPOTEN)
-- SIPATOKAAN — Dinas Pangan Pemerintah Kota Manado
--
-- Aturan Bisnis:
--   1. Setiap acara GPM memiliki kolom `batas_hadir` (VARCHAR(10), format HH:MM WITA).
--      Jika kosong, otomatis dihitung 2 jam sebelum jam_selesai (atau titik tengah
--      jika durasi acara <= 2 jam).
--   2. Sebelum `batas_hadir`: kuota pendaftar Daring dilindungi penuh.
--   3. Setelah melewati `batas_hadir` (WITA):
--      - Pendaftaran jalur Daring otomatis ditutup.
--      - Tiket Daring yang masih berstatus 'Menunggu' otomatis diubah menjadi 'Hangus'.
--      - Kuota terpakai hanya menghitung pendaftar aktif (Hadir + Menunggu, tidak
--        termasuk 'Hangus'), sehingga seluruh slot 'Hangus' otomatis terbuka untuk
--        warga lokal jalur Langsung di lokasi hingga jam_selesai.
--      - Tiket berstatus 'Hangus' otomatis ditolak saat scan QR oleh petugas.
--
-- CARA JALANKAN: Salin seluruh isi file ini dan jalankan SEKALI di Supabase SQL Editor.
-- ============================================================================

-- 1. Tambah kolom batas_hadir pada acara_gpm
ALTER TABLE acara_gpm
    ADD COLUMN IF NOT EXISTS batas_hadir VARCHAR(10);

-- 2. Fungsi pembantu menghitung batas hadir efektif (default 2 jam sebelum jam_selesai)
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
    v_durasi  INTERVAL;
BEGIN
    IF p_batas_hadir IS NOT NULL AND TRIM(p_batas_hadir) <> '' THEN
        v_batas := fn_parse_jam_gpm(p_batas_hadir, NULL);
        IF v_batas IS NOT NULL AND v_batas > v_mulai AND v_batas < v_selesai THEN
            RETURN v_batas;
        END IF;
    END IF;

    IF v_selesai <= v_mulai THEN
        RETURN v_selesai;
    END IF;

    v_durasi := v_selesai - v_mulai;
    IF v_durasi > INTERVAL '2 hours' THEN
        RETURN (v_selesai - INTERVAL '2 hours')::TIME;
    END IF;

    RETURN (v_mulai + (v_durasi / 2))::TIME;
END;
$$;

-- 3. Sinkronisasi otomatis: Tutup acara lewat jam_selesai + Hanguskan tiket Daring lewat batas_hadir
CREATE OR REPLACE FUNCTION rpc_sinkron_status_gpm_otomatis()
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    v_wita_sekarang TIMESTAMP := (NOW() AT TIME ZONE 'Asia/Makassar');
    v_jumlah_tutup  INT := 0;
    v_jumlah_hangus INT := 0;
BEGIN
    -- 3a. Tutup acara yang sudah lewat jam selesai (WITA)
    UPDATE acara_gpm
       SET status = 'Selesai', diperbarui_pada = CURRENT_TIMESTAMP
     WHERE LOWER(COALESCE(status, '')) = 'aktif'
       AND (tanggal + fn_parse_jam_gpm(jam_selesai, TIME '23:59:00')) <= v_wita_sekarang;
    GET DIAGNOSTICS v_jumlah_tutup = ROW_COUNT;

    -- 3b. Ubah tiket Daring yang masih 'Menunggu' menjadi 'Hangus' jika melewati batas_hadir
    UPDATE pendaftar_gpm pg
       SET status_kehadiran = 'Hangus'
      FROM acara_gpm a
     WHERE pg.acara_id = a.id
       AND LOWER(COALESCE(a.status, '')) = 'aktif'
       AND LOWER(COALESCE(a.mode_pendaftaran, 'online')) <> 'langsung'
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

-- 4. Ringkasan Pendaftar per Acara (total_terdaftar = aktif non-Hangus, plus total_hangus)
DROP FUNCTION IF EXISTS rpc_ringkasan_pendaftar_gpm();

CREATE OR REPLACE FUNCTION rpc_ringkasan_pendaftar_gpm()
RETURNS TABLE (
    acara_id UUID,
    total_terdaftar INT,
    total_hadir INT,
    total_menunggu INT,
    total_hangus INT
)
LANGUAGE plpgsql SECURITY DEFINER AS $$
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

-- 5. RPC Pendaftaran Antrean Atomik (tutup Daring setelah batas_hadir + kuota Hangus terbuka untuk Langsung)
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
) LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    v_acara RECORD;
    v_wita_sekarang TIMESTAMP := (NOW() AT TIME ZONE 'Asia/Makassar');
    v_waktu_selesai TIMESTAMP;
    v_waktu_batas   TIMESTAMP;
    v_jam_batas     TIME;
    v_terisi_aktif  INT;
    v_nomor_baru    INT;
    v_nik_bersih    TEXT := REGEXP_REPLACE(COALESCE(p_nik, ''), '[^0-9]', '', 'g');
    v_kk_bersih     TEXT := REGEXP_REPLACE(COALESCE(p_no_kk, ''), '[^0-9]', '', 'g');
    v_nama_bersih   TEXT := TRIM(COALESCE(p_nama_pendaftar, ''));
    v_telp_bersih   TEXT := COALESCE(NULLIF(TRIM(COALESCE(p_nomor_telepon, '')), ''), '-');
    v_jalur_bersih  TEXT := CASE WHEN LOWER(COALESCE(p_jalur_pendaftaran, '')) = 'langsung' THEN 'Langsung' ELSE 'Daring' END;
    v_prefix        TEXT := UPPER(COALESCE(NULLIF(TRIM(p_prefix_kode), ''), 'GPM-MND'));
    v_jml_anggota   INT := GREATEST(1, COALESCE(p_jumlah_anggota, 1));
    v_kode_barcode  TEXT;
BEGIN
    IF LENGTH(v_nik_bersih) <> 16 THEN RAISE EXCEPTION 'NIK wajib terdiri dari tepat 16 digit angka!'; END IF;
    IF LENGTH(v_nama_bersih) < 3 THEN RAISE EXCEPTION 'Nama lengkap pendaftar minimal 3 karakter!'; END IF;

    SELECT * INTO v_acara FROM acara_gpm a WHERE a.id = p_acara_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Jadwal acara GPM tidak ditemukan di basis data.'; END IF;

    IF v_jalur_bersih = 'Daring' AND LOWER(COALESCE(v_acara.mode_pendaftaran, 'online')) = 'langsung' THEN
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

    -- Evaluasi Batas Hadir Daring (Opsi A): lewat batas -> hanguskan Daring 'Menunggu' & alihkan kuota ke Langsung
    IF LOWER(COALESCE(v_acara.mode_pendaftaran, 'online')) <> 'langsung' THEN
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

    -- Hitung kuota terpakai AKTIF (tidak termasuk tiket Hangus agar slot Hangus terbuka untuk warga lokal)
    SELECT COUNT(*)::INT INTO v_terisi_aktif
      FROM pendaftar_gpm pg
     WHERE pg.acara_id = p_acara_id
       AND LOWER(COALESCE(pg.status_kehadiran, 'menunggu')) <> 'hangus';

    IF v_terisi_aktif >= COALESCE(v_acara.kuota_maksimal, 0) THEN
        RAISE EXCEPTION 'Kuota antrean telah habis (% / % kuota aktif terisi). Silakan pilih lokasi GPM lain atau hubungi Kepala Bidang untuk penambahan kuota.', v_terisi_aktif, COALESCE(v_acara.kuota_maksimal, 0);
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

-- 6. RPC Verifikasi Kehadiran QR (Tolak otomatis jika tiket sudah Hangus / melewati batas hadir)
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
) LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    v_pendaftar RECORD;
    v_acara RECORD;
    v_wita_sekarang TIMESTAMP := (NOW() AT TIME ZONE 'Asia/Makassar');
    v_waktu_selesai TIMESTAMP;
    v_jam_batas     TIME;
    v_waktu_batas   TIMESTAMP;
    v_status_final  TEXT := CASE WHEN LOWER(COALESCE(p_status_baru, '')) = 'menunggu' THEN 'Menunggu' ELSE 'Hadir' END;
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

        -- Tolak jika pendaftar Daring baru scan lewat batas hadir
        IF v_status_final = 'Hadir'
           AND LOWER(COALESCE(v_acara.mode_pendaftaran, 'online')) <> 'langsung'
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

-- 7. RPC Ubah Kuota (bandingkan terhadap kuota aktif non-Hangus)
CREATE OR REPLACE FUNCTION rpc_ubah_kuota_acara_gpm(p_acara_id UUID, p_kuota_baru INT)
RETURNS TABLE (id UUID, nama_acara VARCHAR, kuota_maksimal INT, status VARCHAR)
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    v_acara RECORD;
    v_wita_sekarang TIMESTAMP := (NOW() AT TIME ZONE 'Asia/Makassar');
    v_waktu_selesai TIMESTAMP;
    v_terisi_aktif INT;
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
    SELECT COUNT(*)::INT INTO v_terisi_aktif
      FROM pendaftar_gpm pg
     WHERE pg.acara_id = p_acara_id
       AND LOWER(COALESCE(pg.status_kehadiran, 'menunggu')) <> 'hangus';
    IF p_kuota_baru < v_terisi_aktif THEN
        RAISE EXCEPTION 'Kuota baru (%) tidak boleh lebih kecil dari jumlah antrean aktif saat ini (%).', p_kuota_baru, v_terisi_aktif;
    END IF;
    RETURN QUERY
    UPDATE acara_gpm a SET kuota_maksimal = p_kuota_baru, diperbarui_pada = CURRENT_TIMESTAMP WHERE a.id = p_acara_id
    RETURNING a.id, a.nama_acara, a.kuota_maksimal, a.status;
END;
$$;

GRANT EXECUTE ON FUNCTION rpc_sinkron_status_gpm_otomatis() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION rpc_ringkasan_pendaftar_gpm() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION rpc_daftar_antrean_gpm(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT, INT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION rpc_verifikasi_kehadiran_gpm(TEXT, TEXT, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION rpc_ubah_kuota_acara_gpm(UUID, INT) TO anon, authenticated;
