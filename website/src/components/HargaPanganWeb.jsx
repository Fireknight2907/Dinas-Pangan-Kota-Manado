// ===================================================================================
// Modul Tampilan Publik Informasi Harga Pangan Kota Manado (Website)
// Fungsi: Menyajikan harga pangan terverifikasi dari basis data tanpa data dummy,
//         dilengkapi 3 menu publik (Harga Pangan, Gerakan Pangan Murah, Daftar Pasar),
//         filter 3-level cascading dropdown (Kategori -> Kelompok -> Jenis/Varian),
//         filter wilayah cascading (Kecamatan -> Pasar), urutan default Termurah ->
//         Termahal, algoritma "Paling Banyak Dicari" berbasis klik & pencarian nyata,
//         serta Tabel Perbandingan Pasar dinamis yang mengakomodasi banyak pasar.
// ===================================================================================

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { hargaPanganService } from '../services/HargaPanganService';
import { analisisHargaService } from '../services/AnalisisHargaService';
import { riwayatHargaService } from '../services/RiwayatHargaService';
import { masterDataService } from '../services/MasterDataService';
import { pelacakPopularitasService } from '../services/PelacakPopularitasService';
// // Modul: Sinkronisasi Data Otomatis Anti-F5 (OOP - Publik Harga Pangan)
import { sinkronisasiRealtimeService } from '../services/SinkronisasiRealtimeService';
import ModalDetailHargaWeb from './ModalDetailHargaWeb';
import GPMWeb from './GPMWeb';
import DaftarPasarWeb from './DaftarPasarWeb';
import TentangPembuatWeb from './TentangPembuatWeb';
import './HargaPanganWeb.css';

const DAFTAR_KATEGORI = [
  { key: 'Semua', label: 'Semua Kategori' },
  { key: 'Bahan Pokok', label: 'Bahan Pokok' },
  { key: 'Hewani', label: 'Hewani' },
  { key: 'Sayuran', label: 'Sayuran' },
  { key: 'Buah', label: 'Buah' },
  { key: 'Lainnya', label: 'Lainnya' }
];

export default function HargaPanganWeb({ onBukaLogin }) {
  // Tab Navigasi Publik Aktif ('harga' | 'gpm' | 'pasar' | 'tentang')
  const [tabNavAktif, setTabNavAktif] = useState('harga');
  const [tabSebelumTentang, setTabSebelumTentang] = useState('harga');

  // Data Riil dari Basis Data (100% tanpa data dummy)
  const [daftarHargaTerbit, setDaftarHargaTerbit] = useState([]);
  const [riwayatTerbaru, setRiwayatTerbaru] = useState([]);
  const [daftarMasterKomoditas, setDaftarMasterKomoditas] = useState([]);
  const [daftarPasarLengkap, setDaftarPasarLengkap] = useState([]);
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [errorMuat, setErrorMuat] = useState('');

  // State Filter 3-Level Kategori (Kategori -> Kelompok Induk -> Jenis/Varian)
  const [kategoriAktif, setKategoriAktif] = useState('Semua');
  const [kelompokAktif, setKelompokAktif] = useState('Semua');
  const [varianAktif, setVarianAktif] = useState('Semua');

  // State Pencarian, Filter Wilayah 2-Level (Kecamatan -> Pasar), Urutan & Mode Tampilan
  const [pencarian, setPencarian] = useState('');
  const [kecamatanAktif, setKecamatanAktif] = useState('Semua');
  const [pasarTerpilih, setPasarTerpilih] = useState([]); // [] berarti Semua Pasar (dalam kecamatan aktif)
  const [cariPasarPopover, setCariPasarPopover] = useState('');
  const [popoverPasarBuka, setPopoverPasarBuka] = useState(false);
  const [urutkan, setUrutkan] = useState('termurah'); // DEFAULT: 'termurah' | 'termahal' | 'terpopuler' | 'abjad'
  const [modeTampilan, setModeTampilan] = useState('ringkasan'); // 'ringkasan' | 'matriks' | 'semua-pasar'

  const [halaman, setHalaman] = useState(1);
  const ITEM_PER_HALAMAN = 20;

  // State Modal Detail (Perbandingan Pasar & Riwayat Harga)
  const [grupDetailDipilih, setGrupDetailDipilih] = useState(null);

  const popoverRef = useRef(null);
  const matrixScrollRef = useRef(null);

  // Tutup popover multi-select pasar saat klik di luar
  useEffect(() => {
    const handleKlikLuar = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setPopoverPasarBuka(false);
      }
    };
    document.addEventListener('mousedown', handleKlikLuar);
    return () => document.removeEventListener('mousedown', handleKlikLuar);
  }, []);

  // // Modul: Pemuatan Data Publik dengan Mode Senyap Anti-Kedip & Promise.allSettled (Harga Tidak Terblokir Riwayat)
  const muatDataPublik = useCallback(async (senyap = false) => {
    if (!senyap) {
      setSedangMemuat(true);
      setErrorMuat('');
    }
    try {
      const [resHarga, resRiwayat, resMasterKom, resMasterPasar] = await Promise.allSettled([
        hargaPanganService.ambilPublikTerbit(),
        riwayatHargaService.ambilRiwayatPublikTerbaru(400),
        masterDataService.ambilDaftarKomoditas(),
        masterDataService.ambilDaftarPasarLengkap()
      ]);

      if (resHarga.status === 'fulfilled') {
        const listHarga = Array.isArray(resHarga.value) ? resHarga.value : [];
        setDaftarHargaTerbit((prev) =>
          sinkronisasiRealtimeService.apakahDataBerubah(prev, listHarga) ? listHarga : prev
        );
        if (!senyap) setErrorMuat('');
      } else if (!senyap) {
        setErrorMuat(resHarga.reason?.message || 'Gagal terhubung ke basis data harga pangan.');
        setDaftarHargaTerbit([]);
      }

      if (resRiwayat.status === 'fulfilled') {
        const listRiwayat = Array.isArray(resRiwayat.value?.data) ? resRiwayat.value.data : [];
        setRiwayatTerbaru((prev) =>
          sinkronisasiRealtimeService.apakahDataBerubah(prev, listRiwayat) ? listRiwayat : prev
        );
      }

      if (resMasterKom.status === 'fulfilled') {
        const listMasterKom = Array.isArray(resMasterKom.value) ? resMasterKom.value : [];
        setDaftarMasterKomoditas((prev) =>
          sinkronisasiRealtimeService.apakahDataBerubah(prev, listMasterKom) ? listMasterKom : prev
        );
      }

      if (resMasterPasar.status === 'fulfilled') {
        const listMasterPasar = Array.isArray(resMasterPasar.value) ? resMasterPasar.value : [];
        setDaftarPasarLengkap((prev) =>
          sinkronisasiRealtimeService.apakahDataBerubah(prev, listMasterPasar) ? listMasterPasar : prev
        );
      }
    } catch (err) {
      if (!senyap) {
        setErrorMuat(err?.message || 'Gagal terhubung ke basis data harga pangan.');
        setDaftarHargaTerbit([]);
      }
    } finally {
      if (!senyap) setSedangMemuat(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => { muatDataPublik(false); }, 0);
    const berhentiSinkron = sinkronisasiRealtimeService.mulaiSinkronisasiOtomatis({
      id: 'web-publik-harga-pangan',
      topik: ['harga', 'master'],
      intervalMs: 4000,
      onSinkron: () => muatDataPublik(true)
    });
    return () => {
      clearTimeout(id);
      berhentiSinkron();
    };
  }, [muatDataPublik]);

  // Catat interaksi popularitas nyata (klik / pilih varian / pencarian) + update optimistik state lokal
  const catatInteraksiPopuler = useCallback((namaKomoditas, jenis = 'klik_detail') => {
    const tercatat = pelacakPopularitasService.catatInteraksi(namaKomoditas, jenis);
    if (tercatat) {
      setDaftarHargaTerbit((prev) => pelacakPopularitasService.terapkanIncrementOptimistik(prev, namaKomoditas));
    }
    return tercatat;
  }, []);

  // Buka modal detail + catat interaksi klik secara langsung
  const bukaDetailKomoditas = useCallback((grup) => {
    if (!grup) return;
    const tercatat = catatInteraksiPopuler(grup.nama_komoditas, 'klik_detail');
    setGrupDetailDipilih(
      tercatat
        ? { ...grup, jumlahDicari: (Number(grup.jumlahDicari) || 0) + 1 }
        : grup
    );
  }, [catatInteraksiPopuler]);

  // Peta cepat Master Komoditas & Peta Pasar -> Kecamatan
  const petaMasterKomoditas = useMemo(
    () => analisisHargaService.buatPetaMasterKomoditas(daftarMasterKomoditas),
    [daftarMasterKomoditas]
  );

  const petaPasarKecamatan = useMemo(
    () => analisisHargaService.buatPetaPasarKeKecamatan(daftarPasarLengkap),
    [daftarPasarLengkap]
  );

  // Daftar pasar unik murni dari DB
  const daftarPasarDB = useMemo(
    () => analisisHargaService.ekstrakDaftarPasarUnik(daftarHargaTerbit),
    [daftarHargaTerbit]
  );

  // Daftar Kecamatan Aktif (Level 1 Wilayah)
  const daftarKecamatanAktif = useMemo(
    () => analisisHargaService.ekstrakDaftarKecamatanAktif(daftarHargaTerbit, daftarPasarLengkap),
    [daftarHargaTerbit, daftarPasarLengkap]
  );

  // Daftar Pasar di Kecamatan Aktif (Level 2 Wilayah — hanya pasar dalam kecamatan terpilih!)
  const daftarPasarDiKecamatan = useMemo(
    () => analisisHargaService.ekstrakPasarDiKecamatan(daftarHargaTerbit, daftarPasarLengkap, kecamatanAktif),
    [daftarHargaTerbit, daftarPasarLengkap, kecamatanAktif]
  );

  const daftarPasarPopoverTampil = useMemo(() => {
    const q = cariPasarPopover.trim().toLowerCase();
    if (!q) return daftarPasarDiKecamatan;
    return daftarPasarDiKecamatan.filter(
      (p) => p.nama_pasar.toLowerCase().includes(q) || p.kecamatan.toLowerCase().includes(q)
    );
  }, [daftarPasarDiKecamatan, cariPasarPopover]);

  // Stempel waktu pembaruan terakhir murni dari DB
  const infoPembaruanTerakhir = useMemo(
    () => analisisHargaService.ambilPembaruanTerakhir(daftarHargaTerbit),
    [daftarHargaTerbit]
  );

  // Peta delta perubahan harga riil dari riwayat_harga_pangan
  const petaDelta = useMemo(
    () => analisisHargaService.buatPetaDeltaTerbaru(riwayatTerbaru),
    [riwayatTerbaru]
  );

  // Statistik jumlah komoditas per Kategori (Level 1 Dropdown) mengikuti Kecamatan & Pasar aktif
  const statistikKategori = useMemo(
    () =>
      analisisHargaService.hitungStatistikKategori(
        daftarHargaTerbit,
        pasarTerpilih,
        modeTampilan,
        kecamatanAktif,
        petaPasarKecamatan
      ),
    [daftarHargaTerbit, pasarTerpilih, modeTampilan, kecamatanAktif, petaPasarKecamatan]
  );

  // Opsi Level 2 Dropdown: Kelompok / Komoditas Induk (terfilter otomatis oleh Kategori & Wilayah)
  const daftarKelompokInduk = useMemo(
    () =>
      analisisHargaService.ekstrakKelompokInduk(daftarHargaTerbit, {
        kategori: kategoriAktif,
        kecamatanAktif,
        pasarTerpilih,
        petaMaster: petaMasterKomoditas,
        petaPasarKecamatan
      }),
    [daftarHargaTerbit, kategoriAktif, kecamatanAktif, pasarTerpilih, petaMasterKomoditas, petaPasarKecamatan]
  );

  // Opsi Level 3 Dropdown: Jenis / Varian Komoditas (terfilter otomatis oleh Kategori, Kelompok & Wilayah)
  const daftarSubVarian = useMemo(
    () =>
      analisisHargaService.ekstrakSubVarian(daftarHargaTerbit, {
        kategori: kategoriAktif,
        kelompokAktif,
        kecamatanAktif,
        pasarTerpilih,
        petaMaster: petaMasterKomoditas,
        petaPasarKecamatan
      }),
    [daftarHargaTerbit, kategoriAktif, kelompokAktif, kecamatanAktif, pasarTerpilih, petaMasterKomoditas, petaPasarKecamatan]
  );

  // Daftar kartu mode 'ringkasan'
  const daftarRingkasanKomoditas = useMemo(
    () =>
      analisisHargaService.kelompokkanPerKomoditas(daftarHargaTerbit, {
        kategori: kategoriAktif,
        pencarian,
        kecamatanAktif,
        pasarTerpilih,
        kelompokAktif,
        varianAktif,
        urutkan,
        petaDelta,
        petaMaster: petaMasterKomoditas,
        petaPasarKecamatan
      }),
    [daftarHargaTerbit, kategoriAktif, pencarian, kecamatanAktif, pasarTerpilih, kelompokAktif, varianAktif, urutkan, petaDelta, petaMasterKomoditas, petaPasarKecamatan]
  );

  // Jaga data modal detail komoditas tetap segar otomatis jika ada pembaruan harga
  const grupDetailAktif = useMemo(() => {
    if (!grupDetailDipilih) return null;
    const namaDicari = String(grupDetailDipilih.nama_komoditas || '').toLowerCase();
    const segar = daftarRingkasanKomoditas.find(
      (g) => String(g.nama_komoditas || '').toLowerCase() === namaDicari
    );
    return segar || grupDetailDipilih;
  }, [grupDetailDipilih, daftarRingkasanKomoditas]);

  // Matriks mode 'matriks' (Scalable Tabel Perbandingan Pasar)
  const matriksPerbandingan = useMemo(
    () =>
      analisisHargaService.susunMatriksPerbandinganPasar(daftarHargaTerbit, {
        kategori: kategoriAktif,
        pencarian,
        kecamatanAktif,
        pasarTerpilih,
        kelompokAktif,
        varianAktif,
        urutkan,
        petaDelta,
        petaMaster: petaMasterKomoditas,
        petaPasarKecamatan
      }),
    [daftarHargaTerbit, kategoriAktif, pencarian, kecamatanAktif, pasarTerpilih, kelompokAktif, varianAktif, urutkan, petaDelta, petaMasterKomoditas, petaPasarKecamatan]
  );

  // Daftar kartu mode 'semua-pasar'
  const daftarSemuaPasar = useMemo(
    () =>
      analisisHargaService.susunDaftarSemuaPasar(daftarHargaTerbit, {
        kategori: kategoriAktif,
        pencarian,
        kecamatanAktif,
        pasarTerpilih,
        kelompokAktif,
        varianAktif,
        urutkan,
        petaDelta,
        petaMaster: petaMasterKomoditas,
        petaPasarKecamatan
      }),
    [daftarHargaTerbit, kategoriAktif, pencarian, kecamatanAktif, pasarTerpilih, kelompokAktif, varianAktif, urutkan, petaDelta, petaMasterKomoditas, petaPasarKecamatan]
  );

  // Catat minat pencarian kata kunci (debounced 900ms ketika hasil pencarian mengerucut 1–3 komoditas)
  useEffect(() => {
    const q = pencarian.trim();
    if (q.length < 3) return undefined;
    const timer = setTimeout(() => {
      if (daftarRingkasanKomoditas.length >= 1 && daftarRingkasanKomoditas.length <= 3) {
        catatInteraksiPopuler(daftarRingkasanKomoditas[0].nama_komoditas, 'pencarian');
      }
    }, 900);
    return () => clearTimeout(timer);
  }, [pencarian, daftarRingkasanKomoditas, catatInteraksiPopuler]);

  useEffect(() => {
    const id = setTimeout(() => { setHalaman(1); }, 0);
    return () => clearTimeout(id);
  }, [kategoriAktif, pencarian, kecamatanAktif, pasarTerpilih, kelompokAktif, varianAktif, urutkan, modeTampilan]);

  // Handler Cascading 3-Level Kategori
  const pilihKategori = (kat) => {
    setKategoriAktif(kat);
    setKelompokAktif('Semua');
    setVarianAktif('Semua');
  };

  const pilihKelompokInduk = (kelompok) => {
    setKelompokAktif(kelompok);
    setVarianAktif('Semua');
  };

  const pilihVarianKomoditas = (kunciVarian) => {
    setVarianAktif(kunciVarian);
    if (kunciVarian !== 'Semua') {
      const cocok = daftarSubVarian.find((v) => v.kunci === kunciVarian);
      if (cocok?.nama_komoditas) {
        catatInteraksiPopuler(cocok.nama_komoditas, 'pilih_varian');
      }
    }
  };

  // Handler Cascading 2-Level Wilayah (Kecamatan DULU -> Pasar)
  const pilihKecamatan = (kec) => {
    setKecamatanAktif(kec);
    setPasarTerpilih([]); // Reset pilihan pasar agar otomatis mengikuti semua pasar pada kecamatan baru
    setCariPasarPopover('');
  };

  const togglePasar = (namaPasar) => {
    setPasarTerpilih((prev) =>
      prev.includes(namaPasar) ? prev.filter((p) => p !== namaPasar) : [...prev, namaPasar]
    );
  };

  const ubahPencarian = (nilai) => {
    setPencarian(nilai);
  };

  const resetSemuaFilter = () => {
    setKategoriAktif('Semua');
    setKelompokAktif('Semua');
    setVarianAktif('Semua');
    setPencarian('');
    setKecamatanAktif('Semua');
    setPasarTerpilih([]);
    setCariPasarPopover('');
    setUrutkan('termurah');
  };

  const geserTabelMatriks = (arah) => {
    if (!matrixScrollRef.current) return;
    matrixScrollRef.current.scrollBy({ left: arah * 360, behavior: 'smooth' });
  };

  // Pintasan dari menu Daftar Pasar -> langsung tampilkan harga di pasar tsb. beserta kecamatannya
  const lihatHargaDariDaftarPasar = (namaPasar) => {
    setKategoriAktif('Semua');
    setKelompokAktif('Semua');
    setVarianAktif('Semua');
    setPencarian('');
    const kecPasar = petaPasarKecamatan.get(String(namaPasar || '').toLowerCase().trim()) || 'Semua';
    setKecamatanAktif(kecPasar);
    setPasarTerpilih(namaPasar ? [namaPasar] : []);
    setTabNavAktif('harga');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const totalTampil =
    modeTampilan === 'semua-pasar'
      ? daftarSemuaPasar.length
      : modeTampilan === 'matriks'
        ? matriksPerbandingan.daftarBarisMatriks.length
        : daftarRingkasanKomoditas.length;

  const labelTombolPasar =
    pasarTerpilih.length === 0
      ? kecamatanAktif === 'Semua'
        ? `Semua Pasar (${daftarPasarDiKecamatan.length})`
        : `Semua Pasar di Kec. ${kecamatanAktif} (${daftarPasarDiKecamatan.length})`
      : pasarTerpilih.length === 1
        ? pasarTerpilih[0]
        : `${pasarTerpilih.length} Pasar Dipilih`;

  const adaFilterAktif =
    kategoriAktif !== 'Semua' ||
    kelompokAktif !== 'Semua' ||
    varianAktif !== 'Semua' ||
    kecamatanAktif !== 'Semua' ||
    pasarTerpilih.length > 0 ||
    pencarian.trim() !== '';

  return (
    <div className="sipatokaan-page-wrapper">
      {/* HEADER NAVIGASI */}
      <header className="sipatokaan-navbar">
        <div className="navbar-left">
          <div className="brand-logo-badge">
            <img src="/logodinaspangan.png" alt="Logo SIPATOKAAN" className="brand-logo-img" />
          </div>
          <div className="brand-text">
            <h1 className="brand-title">SIPATOKAAN</h1>
            <p className="brand-subtitle">Dinas Pangan Kota Manado</p>
          </div>
        </div>

        <nav className="navbar-menu" aria-label="Navigasi publik utama">
          <button
            className={`nav-tab ${tabNavAktif === 'harga' ? 'active' : ''}`}
            onClick={() => {
              setTabNavAktif('harga');
              sinkronisasiRealtimeService.picuSinkronMenu('harga');
            }}
          >
            Harga Pangan
          </button>
          <button
            className={`nav-tab ${tabNavAktif === 'gpm' ? 'active' : ''}`}
            onClick={() => {
              setTabNavAktif('gpm');
              sinkronisasiRealtimeService.picuSinkronMenu('gpm');
            }}
          >
            Gerakan Pangan Murah
          </button>
          <button
            className={`nav-tab ${tabNavAktif === 'pasar' ? 'active' : ''}`}
            onClick={() => {
              setTabNavAktif('pasar');
              sinkronisasiRealtimeService.picuSinkronMenu('master');
            }}
          >
            Daftar Pasar
          </button>
        </nav>

        <div className="navbar-right">
          <button
            className="btn-login-petugas"
            onClick={onBukaLogin}
            title="Masuk ke Portal Petugas"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
            </svg>
            <span>Masuk Petugas</span>
          </button>
        </div>
      </header>

      {tabNavAktif === 'tentang' ? (
        <div key="tab-tentang" className="sipatokaan-route-stage">
          <TentangPembuatWeb
            onKembali={() => {
              setTabNavAktif(tabSebelumTentang || 'harga');
              if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            labelKembali={
              tabSebelumTentang === 'gpm'
                ? 'Kembali ke Gerakan Pangan Murah'
                : tabSebelumTentang === 'pasar'
                  ? 'Kembali ke Daftar Pasar'
                  : 'Kembali ke Harga Pangan'
            }
          />
        </div>
      ) : tabNavAktif === 'gpm' ? (
        <div key="tab-gpm" className="sipatokaan-route-stage">
          <GPMWeb
            onKembaliKeHarga={() => setTabNavAktif('harga')}
            onBukaLogin={onBukaLogin}
          />
        </div>
      ) : tabNavAktif === 'pasar' ? (
        <div key="tab-pasar" className="sipatokaan-route-stage">
          <DaftarPasarWeb
            daftarHargaTerbit={daftarHargaTerbit}
            onLihatHargaPasar={lihatHargaDariDaftarPasar}
          />
        </div>
      ) : (
        <div key="tab-harga" className="sipatokaan-route-stage">
          {/* HERO SECTION */}
          <section className="hero-banner-maroon">
            <div className="hero-content">
              <div className="hero-tag-badge">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 20V10M12 20V4M6 20v-6" />
                </svg>
                <span>Pemantauan Harga Pangan Terkini</span>
              </div>

              <h2 className="hero-headline">Harga Pangan Kota Manado</h2>

              <p className="hero-description">
                Bandingkan harga pangan pokok antar pasar tradisional Kota Manado, temukan pasar termurah hingga termahal, dan pantau riwayat perubahan harga resmi dari Dinas Pangan.
              </p>

              <div className="hero-meta-row">
                <div className="hero-date-badge">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                  <span>Pembaruan terakhir: <strong>{infoPembaruanTerakhir}</strong></span>
                </div>
                {daftarPasarDB.length > 0 && (
                  <div className="hero-date-badge">
                    <span>📍 {daftarPasarDB.length} Pasar Aktif ({daftarKecamatanAktif.length} Kecamatan) • {daftarHargaTerbit.length} Data Terverifikasi</span>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* KONTEN UTAMA */}
          <main className="sipatokaan-main-container">
            {/* PANEL FILTER BERTINGKAT: PENCARIAN + 3-LEVEL KATEGORI + 2-LEVEL WILAYAH + SORTIR */}
            <div className="public-controls-panel">
              {/* BARIS 1: PENCARIAN PINTAR + URUTKAN (DEFAULT: TERMURAH -> TERMAHAL) */}
              <div className="search-filter-card enhanced-filter-card">
                <div className="search-input-wrapper">
                  <span className="search-prefix-label">🔍</span>
                  <input
                    type="text"
                    className="search-input-field"
                    placeholder="Cari komoditas, varian, sinonim lokal (misal: beras, rica, goroho, bahu)..."
                    value={pencarian}
                    onChange={(e) => ubahPencarian(e.target.value)}
                  />
                  {pencarian && (
                    <button
                      type="button"
                      className="clear-search-btn"
                      onClick={() => ubahPencarian('')}
                      title="Hapus pencarian"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Dropdown Pengurutan (Default: Harga Termurah -> Termahal) */}
                <div className="sort-select-wrapper">
                  <select
                    className="category-select-dropdown"
                    aria-label="Urutkan komoditas"
                    value={urutkan}
                    onChange={(e) => setUrutkan(e.target.value)}
                  >
                    <option value="termurah">⬇️ Harga Termurah → Termahal</option>
                    <option value="termahal">⬆️ Harga Termahal → Termurah</option>
                    <option value="terpopuler">🔥 Paling Banyak Dicari</option>
                    <option value="abjad">🔤 Nama Komoditas (A–Z)</option>
                  </select>
                </div>
              </div>

              {/* BARIS 2: FILTER CASCADING 3-LEVEL KATEGORI + 2-LEVEL WILAYAH (KECAMATAN -> PASAR) */}
              <div className="cascading-filters-panel">
                {/* Grup Kiri: 3-Level Kategori -> Kelompok -> Jenis/Varian */}
                <div className="cascade-group-box">
                  <div className="cascade-group-title">
                    <span>🌾 Filter Komoditas Bertingkat</span>
                    <small>Kategori → Kelompok → Jenis / Varian</small>
                  </div>
                  <div className="cascade-3col-grid">
                    {/* Level 1: Kategori */}
                    <div className="cascade-field">
                      <label htmlFor="filter-level-1">1. Kategori</label>
                      <select
                        id="filter-level-1"
                        className="cascade-select"
                        value={kategoriAktif}
                        onChange={(e) => pilihKategori(e.target.value)}
                      >
                        {DAFTAR_KATEGORI.map((kat) => (
                          <option key={kat.key} value={kat.key}>
                            {kat.label} ({statistikKategori[kat.key] ?? 0})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Level 2: Kelompok / Komoditas Induk */}
                    <div className="cascade-field">
                      <label htmlFor="filter-level-2">2. Kelompok Pangan</label>
                      <select
                        id="filter-level-2"
                        className="cascade-select"
                        value={kelompokAktif}
                        onChange={(e) => pilihKelompokInduk(e.target.value)}
                        disabled={daftarKelompokInduk.length === 0}
                      >
                        <option value="Semua">
                          {kategoriAktif === 'Semua'
                            ? `Semua Kelompok (${daftarKelompokInduk.length})`
                            : `Semua Kelompok ${kategoriAktif} (${daftarKelompokInduk.length})`}
                        </option>
                        {daftarKelompokInduk.map((k) => (
                          <option key={k.kelompok} value={k.kelompok}>
                            {k.kelompok} ({k.jumlahVarian} jenis)
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Level 3: Jenis / Varian Komoditas */}
                    <div className="cascade-field">
                      <label htmlFor="filter-level-3">3. Jenis / Varian</label>
                      <select
                        id="filter-level-3"
                        className="cascade-select"
                        value={varianAktif}
                        onChange={(e) => pilihVarianKomoditas(e.target.value)}
                        disabled={daftarSubVarian.length === 0}
                      >
                        <option value="Semua">
                          {kelompokAktif !== 'Semua'
                            ? `Semua Jenis ${kelompokAktif} (${daftarSubVarian.length})`
                            : `Semua Jenis (${daftarSubVarian.length})`}
                        </option>
                        {daftarSubVarian.map((v) => (
                          <option key={v.kunci} value={v.kunci}>
                            {v.nama_komoditas} — mulai {analisisHargaService.formatRupiah(v.hargaMin)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Grup Kanan: 2-Level Wilayah (Kecamatan DULU -> Pasar di Kecamatan Tsb.) */}
                <div className="cascade-group-box cascade-location-box">
                  <div className="cascade-group-title">
                    <span>📍 Filter Wilayah Bertingkat</span>
                    <small>Kecamatan → Pasar di Kecamatan Tsb.</small>
                  </div>
                  <div className="cascade-2col-grid">
                    {/* Wilayah 1: Kecamatan (DULU!) */}
                    <div className="cascade-field">
                      <label htmlFor="filter-kecamatan">1. Kecamatan</label>
                      <select
                        id="filter-kecamatan"
                        className="cascade-select"
                        value={kecamatanAktif}
                        onChange={(e) => pilihKecamatan(e.target.value)}
                      >
                        <option value="Semua">🏘️ Semua Kecamatan ({daftarKecamatanAktif.length})</option>
                        {daftarKecamatanAktif.map((k) => (
                          <option key={k.kecamatan} value={k.kecamatan}>
                            Kec. {k.kecamatan} ({k.jumlahPasar} pasar)
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Wilayah 2: Pasar (Tersaring Otomatis oleh Kecamatan!) */}
                    <div className="cascade-field" ref={popoverRef}>
                      <label>2. Pasar {kecamatanAktif !== 'Semua' ? `(Kec. ${kecamatanAktif})` : ''}</label>
                      <div className="cascade-market-wrap">
                        <button
                          type="button"
                          className={`multi-market-trigger cascade-market-trigger ${pasarTerpilih.length > 0 ? 'has-selection' : ''}`}
                          onClick={() => setPopoverPasarBuka((v) => !v)}
                        >
                          <span className="trigger-text-ellipsis">🏪 {labelTombolPasar}</span>
                          <span className="chevron-icon">{popoverPasarBuka ? '▲' : '▼'}</span>
                        </button>

                        {popoverPasarBuka && (
                          <div className="multi-market-popover cascade-popover-right">
                            <div className="popover-header-row">
                              <strong>
                                {kecamatanAktif === 'Semua'
                                  ? `Pilih Pasar (${daftarPasarDiKecamatan.length})`
                                  : `Pasar di Kec. ${kecamatanAktif} (${daftarPasarDiKecamatan.length})`}
                              </strong>
                              <div className="popover-quick-btns">
                                <button
                                  type="button"
                                  onClick={() => setPasarTerpilih(daftarPasarDiKecamatan.map((p) => p.nama_pasar))}
                                >
                                  Pilih Semua
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPasarTerpilih([])}
                                >
                                  Atur Ulang
                                </button>
                              </div>
                            </div>

                            {daftarPasarDiKecamatan.length > 5 && (
                              <input
                                type="text"
                                className="popover-search-input"
                                placeholder="🔍 Cari pasar..."
                                value={cariPasarPopover}
                                onChange={(e) => setCariPasarPopover(e.target.value)}
                              />
                            )}

                            {daftarPasarPopoverTampil.length === 0 ? (
                              <p className="popover-empty-note">Tidak ada pasar pada kecamatan atau pencarian ini.</p>
                            ) : (
                              <div className="popover-checkbox-list">
                                {daftarPasarPopoverTampil.map((p) => {
                                  const dicentang = pasarTerpilih.includes(p.nama_pasar);
                                  return (
                                    <label
                                      key={p.nama_pasar}
                                      className={`popover-market-item ${dicentang ? 'checked' : ''}`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={dicentang}
                                        onChange={() => togglePasar(p.nama_pasar)}
                                      />
                                      <span className="popover-market-text">
                                        <span>{p.nama_pasar}</span>
                                        {kecamatanAktif === 'Semua' && p.kecamatan && (
                                          <small className="popover-market-kec">Kec. {p.kecamatan}</small>
                                        )}
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            )}

                            <p className="popover-footer-note">
                              💡 Centang 1 pasar untuk fokus atau 2+ pasar untuk membandingkan harga secara langsung.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Banner Penjelasan Algoritma saat mode urut "Paling Banyak Dicari" */}
              {urutkan === 'terpopuler' && (
                <div className="popularity-info-banner">
                  <span>🔥 <strong>Algoritma Paling Banyak Dicari Aktif:</strong> Peringkat dihitung otomatis dari jumlah klik kartu/rincian, pemilihan varian, &amp; pencarian masyarakat secara langsung (adil lintas jumlah pasar + bobot tren 24 jam terakhir).</span>
                </div>
              )}

              {/* Baris Ringkasan Filter Aktif + Toggle 3 Mode Tampilan */}
              <div className="subtoolbar-row">
                <div className="subtoolbar-left">
                  <span className="summary-count-text">
                    Menampilkan <strong>{totalTampil}</strong> {modeTampilan === 'semua-pasar' ? 'catatan harga' : 'komoditas'}
                    {kecamatanAktif !== 'Semua' ? ` di Kec. ${kecamatanAktif}` : ''}
                  </span>

                  {adaFilterAktif && (
                    <div className="active-market-pills">
                      {kategoriAktif !== 'Semua' && (
                        <span className="active-market-chip">
                          📂 {kategoriAktif}
                          <button type="button" onClick={() => pilihKategori('Semua')} aria-label="Hapus kategori">✕</button>
                        </span>
                      )}
                      {kelompokAktif !== 'Semua' && (
                        <span className="active-market-chip">
                          🌾 {kelompokAktif}
                          <button type="button" onClick={() => pilihKelompokInduk('Semua')} aria-label="Hapus kelompok">✕</button>
                        </span>
                      )}
                      {varianAktif !== 'Semua' && (
                        <span className="active-market-chip">
                          🏷️ {daftarSubVarian.find((v) => v.kunci === varianAktif)?.nama_komoditas || varianAktif}
                          <button type="button" onClick={() => setVarianAktif('Semua')} aria-label="Hapus varian">✕</button>
                        </span>
                      )}
                      {kecamatanAktif !== 'Semua' && (
                        <span className="active-market-chip">
                          🏘️ Kec. {kecamatanAktif}
                          <button type="button" onClick={() => pilihKecamatan('Semua')} aria-label="Hapus kecamatan">✕</button>
                        </span>
                      )}
                      {pasarTerpilih.map((p) => (
                        <span key={p} className="active-market-chip">
                          📍 {p}
                          <button type="button" onClick={() => togglePasar(p)} aria-label={`Hapus ${p}`}>✕</button>
                        </span>
                      ))}
                      <button type="button" className="btn-clear-markets" onClick={resetSemuaFilter}>
                        Atur Ulang Penyaring
                      </button>
                    </div>
                  )}
                </div>

                {/* Toggle 3 Mode: Ringkasan Komoditas | Tabel Banding Pasar | Semua Pasar */}
                <div className="view-mode-toggle" role="group" aria-label="Mode tampilan">
                  <button
                    type="button"
                    className={`mode-toggle-btn ${modeTampilan === 'ringkasan' ? 'active' : ''}`}
                    onClick={() => setModeTampilan('ringkasan')}
                  >
                    🧩 Ringkasan
                  </button>
                  <button
                    type="button"
                    className={`mode-toggle-btn ${modeTampilan === 'matriks' ? 'active' : ''}`}
                    onClick={() => setModeTampilan('matriks')}
                  >
                    📊 Tabel Pasar
                  </button>
                  <button
                    type="button"
                    className={`mode-toggle-btn ${modeTampilan === 'semua-pasar' ? 'active' : ''}`}
                    onClick={() => setModeTampilan('semua-pasar')}
                  >
                    🏪 Semua Pasar
                  </button>
                </div>
              </div>
            </div>

            {/* STATUS MEMUAT / ERROR / KOSONG / GRID KARTU / TABEL MATRIKS */}
            {sedangMemuat ? (
              <div className="loading-state-box">
                <div className="spinner-loader"></div>
                <p>Memuat data harga pangan resmi dari basis data Dinas Pangan Kota Manado...</p>
              </div>
            ) : errorMuat ? (
              <div className="empty-state-box error-state-box">
                <p>⚠️ <strong>Gagal memuat data dari server basis data:</strong> {errorMuat}</p>
                <button className="btn-reset-filter" onClick={muatDataPublik}>
                  🔄 Coba Muat Ulang
                </button>
              </div>
            ) : totalTampil === 0 ? (
              <div className="empty-state-box">
                <p>Tidak ada komoditas pangan terverifikasi yang sesuai dengan pencarian atau filter saat ini.</p>
                <button className="btn-reset-filter" onClick={resetSemuaFilter}>
                  Atur Ulang Filter
                </button>
              </div>
            ) : modeTampilan === 'matriks' ? (
              /* MODE 2: TABEL MATRIKS PERBANDINGAN PASAR (SCALABLE UNTUK 15+ PASAR) */
              <div className="matrix-comparison-card">
                <div className="matrix-legend-bar">
                  <div className="matrix-legend-items">
                    <span className="legend-market-count">
                      🏪 {matriksPerbandingan.daftarKolomPasar.length} Pasar Ditampilkan
                    </span>
                    <span className="legend-dot-cheap">🟢 Termurah</span>
                    <span className="legend-dot-expensive">🔴 Termahal</span>
                    <span>— = Belum tercatat</span>
                  </div>
                  <div className="matrix-scroll-controls">
                    <span className="matrix-scroll-hint">
                      {matriksPerbandingan.daftarKolomPasar.length > 4
                        ? 'Geser kanan/kiri untuk melihat seluruh pasar:'
                        : 'Klik komoditas untuk grafik riwayat:'}
                    </span>
                    {matriksPerbandingan.daftarKolomPasar.length > 4 && (
                      <div className="matrix-pan-btns">
                        <button type="button" className="btn-matrix-pan" onClick={() => geserTabelMatriks(-1)} title="Geser ke kiri">
                          ◀ Kiri
                        </button>
                        <button type="button" className="btn-matrix-pan" onClick={() => geserTabelMatriks(1)} title="Geser ke kanan">
                          Kanan ▶
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="matrix-table-scroll" ref={matrixScrollRef}>
                  <table className="matrix-table">
                    <thead>
                      <tr>
                        <th className="matrix-col-sticky">Komoditas / Varian</th>
                        {matriksPerbandingan.daftarKolomPasarMeta.map((pMeta) => (
                          <th key={pMeta.nama_pasar} className="matrix-col-price">
                            <div className="matrix-th-market">📍 {pMeta.nama_pasar}</div>
                            {pMeta.kecamatan && (
                              <div className="matrix-th-kec">Kec. {pMeta.kecamatan}</div>
                            )}
                          </th>
                        ))}
                        <th className="matrix-col-avg matrix-col-sticky-right">Rata-rata</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matriksPerbandingan.daftarBarisMatriks
                        .slice((halaman - 1) * ITEM_PER_HALAMAN, halaman * ITEM_PER_HALAMAN)
                        .map((baris, idxBaris) => {
                          const selisihDelta = baris.deltaTerbaru ? Number(baris.deltaTerbaru.selisih) || 0 : 0;
                          const peringkatGlobal = (halaman - 1) * ITEM_PER_HALAMAN + idxBaris + 1;
                          return (
                            <tr key={baris.kunci}>
                              <td
                                className="matrix-col-sticky"
                                onClick={() => bukaDetailKomoditas(baris)}
                                title="Klik untuk rincian pasar & grafik riwayat harga"
                              >
                                <div className="matrix-commodity-name">
                                  {urutkan === 'terpopuler' && peringkatGlobal <= 3 && (
                                    <span className="rank-pop-inline">#{peringkatGlobal}</span>
                                  )}
                                  {baris.nama_komoditas}
                                </div>
                                <div className="matrix-commodity-meta">
                                  <span>{baris.kelompok} • {baris.satuanUtama}</span>
                                  <span className="pop-count-mini" title="Jumlah klik & pencarian masyarakat">
                                    🔥 {baris.jumlahDicari}x
                                  </span>
                                  {selisihDelta > 0 ? (
                                    <span className="card-delta-pill is-up">▲ +{analisisHargaService.formatRupiah(selisihDelta)}</span>
                                  ) : selisihDelta < 0 ? (
                                    <span className="card-delta-pill is-down">▼ -{analisisHargaService.formatRupiah(Math.abs(selisihDelta))}</span>
                                  ) : null}
                                </div>
                              </td>

                              {matriksPerbandingan.daftarKolomPasar.map((pasar) => {
                                const sel = baris.selPerPasar[pasar];
                                if (!sel) {
                                  return (
                                    <td key={pasar} className="matrix-price-cell">
                                      <span className="matrix-empty-cell">—</span>
                                    </td>
                                  );
                                }
                                const kelasPosisi =
                                  sel.posisi === 'termurah'
                                    ? 'is-cheapest'
                                    : sel.posisi === 'termahal'
                                      ? 'is-expensive'
                                      : '';
                                return (
                                  <td
                                    key={pasar}
                                    className={`matrix-price-cell ${kelasPosisi}`}
                                    onClick={() => bukaDetailKomoditas(baris)}
                                    title={`${baris.nama_komoditas} di ${pasar} (${sel.satuan})`}
                                  >
                                    <div className="matrix-price-val">
                                      {analisisHargaService.formatRupiah(sel.harga)}
                                    </div>
                                    {sel.posisi === 'termurah' && (
                                      <span className="matrix-cell-tag is-cheapest">🟢 Termurah</span>
                                    )}
                                    {sel.posisi === 'termahal' && (
                                      <span className="matrix-cell-tag is-expensive">🔴 Termahal</span>
                                    )}
                                  </td>
                                );
                              })}

                              <td className="matrix-avg-cell matrix-col-sticky-right">
                                <div className="matrix-avg-val">
                                  {analisisHargaService.formatRupiah(baris.hargaRataRata)}
                                </div>
                                <button
                                  type="button"
                                  className="matrix-history-link"
                                  onClick={() => bukaDetailKomoditas(baris)}
                                >
                                  Riwayat →
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : modeTampilan === 'ringkasan' ? (
              /* MODE 1: KARTU KOMODITAS TERKELOMPOK */
              <div className="commodity-cards-grid">
                {daftarRingkasanKomoditas
                  .slice((halaman - 1) * ITEM_PER_HALAMAN, halaman * ITEM_PER_HALAMAN)
                  .map((grup, idxGrup) => {
                    const delta = grup.deltaTerbaru;
                    const selisihDelta = delta ? Number(delta.selisih) || 0 : 0;
                    const peringkatGlobal = (halaman - 1) * ITEM_PER_HALAMAN + idxGrup + 1;

                    return (
                      <article
                        key={grup.kunci}
                        className="commodity-card-item smart-commodity-card"
                        onClick={() => bukaDetailKomoditas(grup)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            bukaDetailKomoditas(grup);
                          }
                        }}
                      >
                        <div className="card-top-row">
                          <span className="satuan-badge">
                            {grup.satuanUtama} • {grup.kategori}
                          </span>
                          <div className="card-top-pills">
                            {urutkan === 'terpopuler' && peringkatGlobal <= 3 && (
                              <span className="pop-rank-badge">#{peringkatGlobal} Terpopuler</span>
                            )}
                            {selisihDelta > 0 ? (
                              <span className="card-delta-pill is-up" title="Kenaikan dari pencatatan resmi sebelumnya">
                                ▲ +{analisisHargaService.formatRupiah(selisihDelta)}
                              </span>
                            ) : selisihDelta < 0 ? (
                              <span className="card-delta-pill is-down" title="Penurunan dari pencatatan resmi sebelumnya">
                                ▼ -{analisisHargaService.formatRupiah(Math.abs(selisihDelta))}
                              </span>
                            ) : (
                              <span className="card-delta-pill is-stable">• Stabil</span>
                            )}
                          </div>
                        </div>

                        <div className="card-title-group">
                          <span className="commodity-parent-tag">{grup.kelompok}</span>
                          <h3 className="commodity-name-title">{grup.nama_komoditas}</h3>
                        </div>

                        <div className="commodity-price-amount smart-price-range">
                          {grup.adaPerbedaanHarga ? (
                            <>
                              {analisisHargaService.formatRupiah(grup.hargaMin)}
                              <span className="price-range-sep"> – </span>
                              {analisisHargaService.formatRupiah(grup.hargaMax)}
                            </>
                          ) : (
                            analisisHargaService.formatRupiah(grup.hargaMin)
                          )}
                        </div>

                        <div className="card-market-compare-box">
                          {grup.adaPerbedaanHarga ? (
                            <>
                              <div className="compare-line is-cheap">
                                <span className="compare-tag">🟢 Termurah</span>
                                <span className="compare-market" title={grup.pasarTermurah.nama_pasar}>
                                  {grup.pasarTermurah.nama_pasar}
                                </span>
                                <strong>{analisisHargaService.formatRupiah(grup.pasarTermurah.harga)}</strong>
                              </div>
                              <div className="compare-line is-expensive">
                                <span className="compare-tag">🔴 Termahal</span>
                                <span className="compare-market" title={grup.pasarTermahal.nama_pasar}>
                                  {grup.pasarTermahal.nama_pasar}
                                </span>
                                <strong>{analisisHargaService.formatRupiah(grup.pasarTermahal.harga)}</strong>
                              </div>
                            </>
                          ) : grup.jumlahPasar > 1 ? (
                            <div className="compare-single-line">
                              <span>📍 Harga seragam di <strong>{grup.jumlahPasar} pasar</strong></span>
                            </div>
                          ) : (
                            <div className="compare-single-line">
                              <span className="market-pill-badge" title={grup.pasarTermurah.nama_pasar}>
                                📍 {grup.pasarTermurah.nama_pasar}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="card-bottom-row">
                          <span className="pop-count-pill" title="Total klik & pencarian masyarakat">
                            🔥 {grup.jumlahDicari}x dicari
                          </span>
                          <span className="card-detail-cta">Bandingkan {grup.jumlahPasar} Pasar →</span>
                        </div>
                      </article>
                    );
                  })}
              </div>
            ) : (
              /* MODE 3: DAFTAR SEMUA PASAR */
              <div className="commodity-cards-grid">
                {daftarSemuaPasar
                  .slice((halaman - 1) * ITEM_PER_HALAMAN, halaman * ITEM_PER_HALAMAN)
                  .map((item) => {
                    const selisihDelta = item.delta ? Number(item.delta.selisih) || 0 : 0;
                    const kelasBorder =
                      item.posisiPasar === 'termurah'
                        ? 'card-border-cheapest'
                        : item.posisiPasar === 'termahal'
                          ? 'card-border-expensive'
                          : '';
                    return (
                      <article
                        key={item.id}
                        className={`commodity-card-item smart-commodity-card ${kelasBorder}`}
                        onClick={() => bukaDetailKomoditas(item.grupKomoditas)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            bukaDetailKomoditas(item.grupKomoditas);
                          }
                        }}
                      >
                        <div className="card-top-row">
                          <span className="satuan-badge">{item.satuan} • {item.kelompok}</span>
                          <span className="market-pill-badge" title={item.nama_pasar}>
                            {item.nama_pasar}
                          </span>
                        </div>

                        <div className="flat-title-row">
                          <h3 className="commodity-name-title">{item.nama_komoditas}</h3>
                          {item.posisiPasar === 'termurah' && (
                            <span className="card-delta-pill is-down">🏆 Termurah</span>
                          )}
                          {item.posisiPasar === 'termahal' && (
                            <span className="card-delta-pill is-up">⬆️ Termahal</span>
                          )}
                        </div>

                        <div className="commodity-price-amount">
                          {analisisHargaService.formatRupiah(item.harga)}
                        </div>

                        <div className="card-bottom-row">
                          <span className="date-set-text">
                            🔥 {item.jumlahDicari}x dicari
                            {item.kecamatanPasar ? ` • Kec. ${item.kecamatanPasar}` : ''}
                            {selisihDelta > 0
                              ? ` • ▲ +${analisisHargaService.formatRupiah(selisihDelta)}`
                              : selisihDelta < 0
                                ? ` • ▼ -${analisisHargaService.formatRupiah(Math.abs(selisihDelta))}`
                                : ''}
                          </span>
                          <span className="card-detail-cta">Riwayat →</span>
                        </div>
                      </article>
                    );
                  })}
              </div>
            )}

            {/* PAGINATION BAR */}
            {(() => {
              const totalItem =
                modeTampilan === 'matriks'
                  ? matriksPerbandingan.daftarBarisMatriks.length
                  : modeTampilan === 'semua-pasar'
                    ? daftarSemuaPasar.length
                    : daftarRingkasanKomoditas.length;
              const totalHalaman = Math.max(1, Math.ceil(totalItem / ITEM_PER_HALAMAN));
              if (totalItem <= ITEM_PER_HALAMAN) return null;
              return (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', marginTop: '24px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-reset-filter"
                    disabled={halaman <= 1}
                    onClick={() => setHalaman((h) => Math.max(1, h - 1))}
                    style={{ opacity: halaman <= 1 ? 0.5 : 1, cursor: halaman <= 1 ? 'not-allowed' : 'pointer' }}
                  >
                    ← Sebelumnya
                  </button>
                  <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#334155' }}>
                    Halaman {halaman} dari {totalHalaman} ({totalItem} data)
                  </span>
                  <button
                    type="button"
                    className="btn-reset-filter"
                    disabled={halaman >= totalHalaman}
                    onClick={() => setHalaman((h) => Math.min(totalHalaman, h + 1))}
                    style={{ opacity: halaman >= totalHalaman ? 0.5 : 1, cursor: halaman >= totalHalaman ? 'not-allowed' : 'pointer' }}
                  >
                    Berikutnya →
                  </button>
                </div>
              );
            })()}
          </main>
        </div>
      )}

      {/* IKON INFORMASI KECIL DI KANAN BAWAH (TAMPIL DI HARGA PANGAN, GPM & DAFTAR PASAR) */}
      {tabNavAktif !== 'tentang' && (
        <button
          type="button"
          className="public-info-fab-btn"
          title="Tentang Pembuat Website"
          aria-label="Tentang Pembuat Website"
          onClick={() => {
            setTabSebelumTentang(tabNavAktif);
            setTabNavAktif('tentang');
            if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
        </button>
      )}

      {/* MODAL DETAIL KOMODITAS: PERBANDINGAN ANTAR PASAR & GRAFIK RIWAYAT RIIL */}
      {grupDetailAktif && (
        <ModalDetailHargaWeb
          grupKomoditas={grupDetailAktif}
          pasarTerpilihAwal={pasarTerpilih}
          sudahCatatLihat={true}
          onTutup={() => setGrupDetailDipilih(null)}
        />
      )}
    </div>
  );
}
