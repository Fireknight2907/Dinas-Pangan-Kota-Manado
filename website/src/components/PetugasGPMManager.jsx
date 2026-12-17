// ===================================================================================
// KOMPONEN PENGELOLAAN GPM OLEH PETUGAS - WEBSITE
// Bidang: Cadangan dan Distribusi Pangan - Dinas Pangan Kota Manado
// Modul: 
// 1. Menu Tambah Jadwal & Titik Lokasi Peta GPM (Interaktif Klik Titik Maps)
// 2. Menu Scan QR Code (Menampilkan Data Masyarakat & Nomor Antrean)
// 3. Menu Monitoring Jumlah Antrean & Data Orang yang Mendaftar
// 4. Pengelolaan Master Kecamatan (Khusus Kepala Bagian / Admin)
// ===================================================================================

import React, { useState, useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { gpmService } from '../services/GPMService';
import { jadwalGPMService } from '../services/JadwalGPMService';
import { masterDataService } from '../services/MasterDataService';
// // Modul: Sinkronisasi Data Otomatis Anti-F5 (OOP - Manajemen GPM Petugas)
import { sinkronisasiRealtimeService } from '../services/SinkronisasiRealtimeService';
// // Modul: Paginasi Ringkas Daftar Acara, Riwayat & Antrean GPM (OOP)
import { paginasiAdminService } from '../services/PaginasiAdminService';
import BarPaginasiRingkas from './BarPaginasiRingkas';
import './PetugasGPMManager.css';

// Ikon Pin Peta Petugas Leaflet
const ikonGPMPetugas = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

// Komponen Pembantu Pemilih Titik Peta (Klik Langsung di Peta untuk Menentukan Lokasi)
function PenentuTitikPeta({ posisi, onPilihTitik }) {
  useMapEvents({
    click(e) {
      onPilihTitik(e.latlng.lat, e.latlng.lng);
    }
  });

  return posisi ? (
    <Marker position={posisi} icon={ikonGPMPetugas}>
      <Popup>
        <strong>Titik Lokasi Acara GPM Terpilih</strong><br />
        Lat: {posisi[0].toFixed(5)}<br />
        Lng: {posisi[1].toFixed(5)}
      </Popup>
    </Marker>
  ) : null;
}

export default function PetugasGPMManager({ token: _token, pengguna, subTabAwal = 'daftar', penandatanganKabid = null }) {
  // // Modul: Penandatangan Resmi Kabid (Dari Tabel pejabat_penandatangan, Bukan Username Login)
  const infoPenandatanganResmi = penandatanganKabid || {
    nama: '',
    nip: '',
    jabatan: 'Kepala Bidang Cadangan dan Distribusi Pangan'
  };
  const [komoditasAcaraTerbukaMap, setKomoditasAcaraTerbukaMap] = useState({});
  const [halamanAcaraAktif, setHalamanAcaraAktif] = useState(1);
  const [halamanRiwayatGpm, setHalamanRiwayatGpm] = useState(1);
  const [halamanAntreanWarga, setHalamanAntreanWarga] = useState(1);
  // ─────────────────────────────────────────────
  // 1. STATE MANAGEMENT (MASTER-DETAIL EVENT WORKSPACE)
  // ─────────────────────────────────────────────
  const [modeTampilan, setModeTampilan] = useState(
    subTabAwal === 'buat-gpm' ? 'buat-gpm' : 'daftar'
  ); // 'daftar' | 'kelola-acara' | 'buat-gpm'
  const [tabDaftar, setTabDaftar] = useState(subTabAwal === 'riwayat' ? 'riwayat' : 'aktif'); // 'aktif' | 'riwayat'
  const [tabAcara, setTabAcara] = useState(subTabAwal === 'antrean' ? 'antrean' : 'scan'); // 'scan' | 'antrean'

  useEffect(() => {
    const id = setTimeout(() => {
      if (subTabAwal === 'buat-gpm') {
        setModeTampilan('buat-gpm');
      } else if (subTabAwal === 'riwayat') {
        setModeTampilan('daftar');
        setTabDaftar('riwayat');
      } else {
        setModeTampilan('daftar');
        setTabDaftar('aktif');
      }
    }, 0);
    return () => clearTimeout(id);
  }, [subTabAwal]);
  
  // Data Acara & Pendaftar
  const [daftarAcara, setDaftarAcara] = useState([]);
  const [acaraTerpilihId, setAcaraTerpilihId] = useState('');
  const acaraTerpilihIdRef = useRef('');
  const pemuatSinkronGpmRef = useRef(null);
  const [daftarPendaftar, setDaftarPendaftar] = useState([]);

  useEffect(() => {
    acaraTerpilihIdRef.current = acaraTerpilihId;
  }, [acaraTerpilihId]);

  // State Fitur Scan QR Code
  const [inputQRCode, setInputQRCode] = useState('');
  const [sedangScan, setSedangScan] = useState(false);
  const [pesanScanError, setPesanScanError] = useState('');
  const [hasilScanPendaftar, setHasilScanPendaftar] = useState(null);
  const [_statusVerifikasiSukses, setStatusVerifikasiSukses] = useState(false);
  const [kameraAktif, setKameraAktif] = useState(false);
  const html5QrCodeRef = useRef(null);

  // Master Data Kecamatan
  const [daftarKecamatan, setDaftarKecamatan] = useState([]);
  const [tambahKecamatanBaruInput, setTambahKecamatanBaruInput] = useState('');
  const [tampilkanFormKecamatan, setTampilkanFormKecamatan] = useState(false);

  // Form Tambah Acara GPM Baru
  const [formGPM, setFormGPM] = useState({
    nama_acara: '',
    lokasi: '',
    kecamatan: '',
    tanggal: new Date().toISOString().split('T')[0],
    jam_mulai: '08:00',
    jam_selesai: '15:00',
    batas_hadir: '14:00',
    latitude: 1.4883,
    longitude: 124.8436,
    kuota_maksimal: 100,
    komoditas_tersedia: '',
    deskripsi: '',
    mode_pendaftaran: 'keduanya',
    mode_penerima: 'individu'
  });
  const [batasHadirManual, setBatasHadirManual] = useState(false);
  const [sedangAlihkanHangus, setSedangAlihkanHangus] = useState(false);
  const [sedangSimpanAcara, setSedangSimpanAcara] = useState(false);
  const [notifSukses, setNotifSukses] = useState('');
  const [filterCariTabel, setFilterCariTabel] = useState('');

  // Identifikasi Hak Akses Peran Petugas (OOP RBAC)
  const peranUser = (pengguna?.peran || '').toLowerCase();
  const isKabid = peranUser === 'kabid' || peranUser === 'kepala bidang' || peranUser === 'kepala bagian' || peranUser === 'admin' || peranUser === 'superadmin';
  const bisaKelolaMaster = isKabid;

  // Modal Tambah Pendaftar Manual (Walk-In / Di Tempat saat Pelaksanaan GPM)
  const [modalTambahManual, setModalTambahManual] = useState({
    buka: false,
    acaraId: '',
    nama: '',
    nik: '',
    telepon: '',
    no_kk: '',
    jumlah_anggota: 1,
    langsungHadir: true,
    sedangKirim: false,
    pesanError: ''
  });

  // // Modul: Modal Atur Kuota, Batas Hadir Daring & Mode Pendaftaran Acara GPM (Khusus Kepala Bidang & Superadmin)
  const [modalUbahKuota, setModalUbahKuota] = useState({
    buka: false,
    acara: null,
    kuotaBaru: '',
    batasHadirBaru: '',
    modePendaftaranBaru: 'keduanya',
    sedangSimpan: false,
    pesanError: ''
  });

  // State Riwayat Kegiatan GPM & Ekspor Rekapitulasi (Semua / Rentang Waktu)
  const [daftarRiwayat, setDaftarRiwayat] = useState([]);
  const [filterRiwayatMulai, setFilterRiwayatMulai] = useState('');
  const [filterRiwayatAkhir, setFilterRiwayatAkhir] = useState('');
  const [presetRiwayat, setPresetRiwayat] = useState('semua'); // 'semua' | '7hari' | '30hari' | 'bulan_ini' | 'kustom'
  const [sedangEksporBanyakRiwayat, setSedangEksporBanyakRiwayat] = useState(false);
  const [modalRiwayatDetail, setModalRiwayatDetail] = useState({
    buka: false,
    acara: null,
    pendaftar: [],
    loading: false
  });
  const [sedangSelesaikanAcara, setSedangSelesaikanAcara] = useState(false);

  // // Modul: Master Komoditas Terstruktur untuk Pemilih Komoditas Form GPM (Kategori + Pencarian)
  const [daftarKomoditasMaster, setDaftarKomoditasMaster] = useState([]);
  const [cariKomoditasGPM, setCariKomoditasGPM] = useState('');
  const [kategoriKomoditasGPM, setKategoriKomoditasGPM] = useState('Semua');
  const daftarModePendaftaran = jadwalGPMService.ambilDaftarModePendaftaran();

  // ─────────────────────────────────────────────
  // 2. LIFECYCLE & LOAD DATA (DENGAN AUTO-SYNC ANTI-F5)
  // ─────────────────────────────────────────────
  useEffect(() => {
    const id = setTimeout(() => {
      muatDataAwal(false);
      muatKecamatan();
      muatMasterKomoditas();
    }, 0);

    const berhentiSinkron = sinkronisasiRealtimeService.mulaiSinkronisasiOtomatis({
      id: 'web-petugas-gpm-manager',
      topik: ['gpm', 'master'],
      intervalMs: 4500,
      onSinkron: async (meta) => {
        if (typeof pemuatSinkronGpmRef.current === 'function') {
          await pemuatSinkronGpmRef.current(meta);
        }
      }
    });

    return () => {
      clearTimeout(id);
      berhentiSinkron();
    };
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const muatMasterKomoditas = async () => {
    try {
      const listMaster = await masterDataService.ambilDaftarKomoditas();
      const petaUnik = new Map();
      (Array.isArray(listMaster) ? listMaster : []).forEach((k) => {
        const nama = String(k?.nama_komoditas || '').trim();
        if (!nama) return;
        const satuan = String(k?.satuan_bawaan || '1 KG').trim();
        const label = `${nama} (${satuan})`;
        const key = label.toLowerCase();
        if (!petaUnik.has(key)) {
          petaUnik.set(key, {
            label,
            nama,
            satuan,
            kategori: String(k?.kategori || 'Bahan Pokok').trim() || 'Bahan Pokok',
            kelompok: String(k?.kelompok_komoditas || '').trim()
          });
        }
      });
      const daftarBaru = Array.from(petaUnik.values());
      setDaftarKomoditasMaster((prev) =>
        sinkronisasiRealtimeService.apakahDataBerubah(prev, daftarBaru) ? daftarBaru : prev
      );
    } catch (e) {
      console.warn('[PetugasGPM] Gagal memuat master komoditas:', e);
    }
  };

  const daftarKomoditasTerpilih = formGPM.komoditas_tersedia
    ? formGPM.komoditas_tersedia.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  const daftarKategoriKomoditasGPM = [
    'Semua',
    ...Array.from(new Set(daftarKomoditasMaster.map((k) => k.kategori).filter(Boolean)))
  ];

  const daftarKomoditasTersaring = daftarKomoditasMaster.filter((item) => {
    if (kategoriKomoditasGPM !== 'Semua' && item.kategori !== kategoriKomoditasGPM) return false;
    const q = cariKomoditasGPM.trim().toLowerCase();
    if (!q) return true;
    return `${item.nama} ${item.satuan} ${item.kategori} ${item.kelompok}`.toLowerCase().includes(q);
  });

  const handleToggleKomoditas = (itemLabel) => {
    const list = [...daftarKomoditasTerpilih];
    const idx = list.indexOf(itemLabel);
    if (idx > -1) {
      list.splice(idx, 1);
    } else {
      list.push(itemLabel);
    }
    setFormGPM((prev) => ({ ...prev, komoditas_tersedia: list.join(', ') }));
  };

  const handlePilihBahanPokokKomoditas = () => {
    const pokok = daftarKomoditasMaster
      .filter((k) => k.kategori.toLowerCase() === 'bahan pokok')
      .map((k) => k.label);
    const gabungan = Array.from(new Set([...daftarKomoditasTerpilih, ...pokok]));
    setFormGPM((prev) => ({ ...prev, komoditas_tersedia: gabungan.join(', ') }));
  };

  const handlePilihSemuaKomoditas = () => {
    const sumber = daftarKomoditasTersaring.length > 0 ? daftarKomoditasTersaring : daftarKomoditasMaster;
    const gabungan = Array.from(new Set([...daftarKomoditasTerpilih, ...sumber.map((k) => k.label)]));
    setFormGPM((prev) => ({ ...prev, komoditas_tersedia: gabungan.join(', ') }));
  };

  const handleKosongkanKomoditas = () => {
    setFormGPM((prev) => ({ ...prev, komoditas_tersedia: '' }));
  };

  const muatKecamatan = async () => {
    try {
      const list = await masterDataService.ambilDaftarKecamatan();
      const daftarBaru = Array.isArray(list) ? list : [];
      setDaftarKecamatan((prev) =>
        sinkronisasiRealtimeService.apakahDataBerubah(prev, daftarBaru) ? daftarBaru : prev
      );
      if (daftarBaru.length > 0) {
        setFormGPM((prev) => (prev.kecamatan ? prev : { ...prev, kecamatan: daftarBaru[0] }));
      }
    } catch (e) {
      console.warn('[PetugasGPM] Gagal memuat master kecamatan:', e);
    }
  };

  const muatDataAwal = async (senyap = false) => {
    try {
      const semuaAcara = await gpmService.ambilSemuaAcara('Semua');
      const acaraAktif = jadwalGPMService.urutkanAcaraAktif(semuaAcara);
      const riwayat = jadwalGPMService.urutkanRiwayatSelesai(semuaAcara);
      setDaftarAcara((prev) =>
        sinkronisasiRealtimeService.apakahDataBerubah(prev, acaraAktif) ? acaraAktif : prev
      );
      setDaftarRiwayat((prev) =>
        sinkronisasiRealtimeService.apakahDataBerubah(prev, riwayat) ? riwayat : prev
      );

      const idAktifSaatIni = acaraTerpilihIdRef.current || acaraTerpilihId;
      const targetId = idAktifSaatIni && acaraAktif.some(a => a.id === idAktifSaatIni)
        ? idAktifSaatIni
        : (acaraAktif.length > 0 ? acaraAktif[0].id : '');

      if (targetId !== idAktifSaatIni) {
        setAcaraTerpilihId(targetId);
      }
      if (targetId) {
        await muatPendaftar(targetId);
      } else {
        setDaftarPendaftar((prev) => (prev.length === 0 ? prev : []));
      }
    } catch (err) {
      if (!senyap) console.error('[PetugasGPM] Error muat data:', err);
    }
  };

  pemuatSinkronGpmRef.current = async (meta) => {
    const topik = String(meta?.topik || 'semua').toLowerCase();
    await muatDataAwal(true);
    if (topik === 'semua' || topik === 'master') {
      await Promise.all([muatKecamatan(), muatMasterKomoditas()]);
    }
  };

  // // Modul: Kabid & Superadmin — Ubah Kuota, Batas Hadir Daring & Mode Pendaftaran Acara Aktif
  const handleBukaModalUbahKuota = (acara) => {
    if (!isKabid || !acara) return;
    const st = acara.statusOperasional || jadwalGPMService.hitungStatusOperasional(acara);
    setModalUbahKuota({
      buka: true,
      acara,
      kuotaBaru: String(acara.kuota_maksimal || 250),
      batasHadirBaru: acara.batas_hadir || st.batasHadir || acara.jam_selesai || '14:00',
      modePendaftaranBaru: String(acara.mode_pendaftaran || 'keduanya').toLowerCase(),
      sedangSimpan: false,
      pesanError: ''
    });
  };

  const handleSimpanUbahKuota = async (e) => {
    e.preventDefault();
    const { acara, kuotaBaru, batasHadirBaru, modePendaftaranBaru } = modalUbahKuota;
    if (!acara) return;
    const angka = parseInt(String(kuotaBaru || '').replace(/[^0-9]/g, ''), 10);
    const terisi = Number(acara.antrean_terisi) || 0;
    if (!angka || angka < 1) {
      setModalUbahKuota(prev => ({ ...prev, pesanError: 'Kuota maksimal harus berupa angka minimal 1.' }));
      return;
    }
    if (angka < terisi) {
      setModalUbahKuota(prev => ({ ...prev, pesanError: `Kuota baru (${angka}) tidak boleh lebih kecil dari warga yang sudah terdaftar (${terisi}).` }));
      return;
    }

    setModalUbahKuota(prev => ({ ...prev, sedangSimpan: true, pesanError: '' }));
    try {
      await gpmService.perbaruiPengaturanAcara(acara.id, {
        kuota_maksimal: angka,
        batas_hadir: modePendaftaranBaru === 'langsung' ? null : batasHadirBaru,
        mode_pendaftaran: modePendaftaranBaru
      });
      setModalUbahKuota({
        buka: false,
        acara: null,
        kuotaBaru: '',
        batasHadirBaru: '',
        modePendaftaranBaru: 'keduanya',
        sedangSimpan: false,
        pesanError: ''
      });
      const infoBatas = modePendaftaranBaru === 'langsung' ? 'Mode Langsung' : `Batas Daring ${batasHadirBaru || acara.jam_selesai} WITA`;
      setNotifSukses(`✅ Pengaturan "${acara.nama_acara}" diperbarui: Kuota ${angka} • ${infoBatas}!`);
      setTimeout(() => setNotifSukses(''), 4500);
      await muatDataAwal();
    } catch (err) {
      setModalUbahKuota(prev => ({ ...prev, sedangSimpan: false, pesanError: err?.message || 'Gagal memperbarui pengaturan acara.' }));
    }
  };

  // Selesaikan Kegiatan GPM (Hanya Kepala Bidang & Admin)
  const handleSelesaikanAcara = async (acaraId) => {
    if (!isKabid) {
      alert('Hanya Kepala Bidang yang memiliki wewenang menyelesaikan kegiatan GPM.');
      return;
    }
    const acara = daftarAcara.find(a => a.id === acaraId);
    if (!acara) return;

    const konfirmasi = window.confirm(
      `Konfirmasi Selesaikan Kegiatan GPM:\n\nApakah Anda yakin ingin menyelesaikan dan mengunci kegiatan "${acara.nama_acara}"?\n\n- Kegiatan ini akan diarsipkan ke menu Riwayat GPM.\n- Pendaftaran tiket daring untuk masyarakat otomatis ditutup.\n- Data antrean dan rekapitulasi akan dikunci untuk pelaporan.`
    );
    if (!konfirmasi) return;

    setSedangSelesaikanAcara(true);
    try {
      await gpmService.selesaikanAcara(acaraId);
      setNotifSukses(`✅ Kegiatan "${acara.nama_acara}" resmi diselesaikan dan diarsipkan ke menu Riwayat GPM.`);
      await muatDataAwal();
      setModeTampilan('daftar');
      setTabDaftar('riwayat');
    } catch (err) {
      alert('Gagal menyelesaikan kegiatan: ' + (err.message || 'Terjadi kesalahan sistem'));
    } finally {
      setSedangSelesaikanAcara(false);
    }
  };

  // Hapus Riwayat Kegiatan GPM (Hanya Kepala Bidang & Admin)
  const handleHapusRiwayat = async (acaraId) => {
    if (!isKabid) {
      alert('Hanya Kepala Bidang yang berhak menghapus riwayat kegiatan GPM.');
      return;
    }
    const acara = daftarRiwayat.find(a => a.id === acaraId);
    if (!acara) return;

    const konfirmasi = window.confirm(
      `Hapus Riwayat Kegiatan GPM:\n\nApakah Anda yakin ingin menghapus data riwayat "${acara.nama_acara}" beserta seluruh rekaman antrean warga terkait?\n\nTindakan ini tidak dapat dibatalkan.`
    );
    if (!konfirmasi) return;

    try {
      await gpmService.hapusAcara(acaraId);
      setNotifSukses(`🗑️ Riwayat kegiatan "${acara.nama_acara}" berhasil dihapus.`);
      await muatDataAwal();
    } catch (err) {
      alert('Gagal menghapus riwayat: ' + (err.message || 'Terjadi kesalahan'));
    }
  };

  // Buka Modal Detail Rekap Antrean Riwayat
  const handleBukaDetailRiwayat = async (acara) => {
    setModalRiwayatDetail({ buka: true, acara, pendaftar: [], loading: true });
    try {
      const res = await gpmService.ambilPendaftarAcara(acara.id);
      setModalRiwayatDetail({ buka: true, acara, pendaftar: res.data || [], loading: false });
    } catch {
      setModalRiwayatDetail(prev => ({ ...prev, loading: false }));
    }
  };

  // Ekspor Rekapitulasi Data Pendaftar ke Excel Resmi (.xlsx) — 1 Acara
  const handleEksporLangsungRiwayat = async (acara) => {
    try {
      const res = await gpmService.ambilPendaftarAcara(acara.id);
      gpmService.eksporKeExcel(acara, res.data || [], infoPenandatanganResmi);
    } catch (err) {
      alert('Gagal mengunduh berkas rekap Excel: ' + err.message);
    }
  };

  // Preset & Filter Rentang Tanggal Riwayat GPM
  const handlePilihPresetRiwayat = (preset) => {
    setPresetRiwayat(preset);
    const { tanggalMulai, tanggalAkhir } = gpmService.hitungRentangPresetWITA(preset);
    setFilterRiwayatMulai(tanggalMulai);
    setFilterRiwayatAkhir(tanggalAkhir);
    setHalamanRiwayatGpm(1);
  };

  const riwayatTerfilter = gpmService.saringAcaraRentangTanggal(
    daftarRiwayat,
    filterRiwayatMulai,
    filterRiwayatAkhir
  );

  // Ekspor Massal / Rentang Waktu Seluruh Riwayat GPM Terfilter ke 1 File Excel (.xlsx) Multi-Sheet
  const handleEksporBanyakRiwayat = async () => {
    if (riwayatTerfilter.length === 0) {
      alert('Tidak ada data riwayat kegiatan GPM pada rentang waktu yang dipilih untuk diunduh.');
      return;
    }
    setSedangEksporBanyakRiwayat(true);
    try {
      const petaPendaftar = {};
      await Promise.all(
        riwayatTerfilter.map(async (acara) => {
          try {
            const res = await gpmService.ambilPendaftarAcara(acara.id);
            petaPendaftar[String(acara.id)] = Array.isArray(res?.data) ? res.data : [];
          } catch {
            petaPendaftar[String(acara.id)] = [];
          }
        })
      );
      gpmService.eksporBanyakAcaraKeExcel(riwayatTerfilter, petaPendaftar, {
        penandatangan: infoPenandatanganResmi,
        tanggalMulai: filterRiwayatMulai,
        tanggalAkhir: filterRiwayatAkhir,
        judulDokumen: 'REKAPITULASI RIWAYAT KEGIATAN GERAKAN PANGAN MURAH (GPM)'
      });
    } catch (err) {
      alert('Gagal mengunduh rekap Excel massal: ' + (err?.message || 'Terjadi kesalahan'));
    } finally {
      setSedangEksporBanyakRiwayat(false);
    }
  };

  const muatPendaftar = async (acaraId) => {
    try {
      const res = await gpmService.ambilPendaftarAcara(acaraId);
      const daftarBaru = Array.isArray(res?.data) ? res.data : [];
      setDaftarPendaftar((prev) =>
        sinkronisasiRealtimeService.apakahDataBerubah(prev, daftarBaru) ? daftarBaru : prev
      );
    } catch (err) {
      console.error('[PetugasGPM] Error muat pendaftar:', err);
    }
  };

  // ─────────────────────────────────────────────
  // 3. FITUR SCAN QR CODE PETUGAS
  // ─────────────────────────────────────────────
  // ─────────────────────────────────────────────
  // 3. FITUR SCAN QR CODE & KAMERA LIVE
  // ─────────────────────────────────────────────
  const handleMulaiScanKamera = async () => {
    setKameraAktif(true);
    setPesanScanError('');
    setTimeout(async () => {
      try {
        const el = document.getElementById('webQrReader');
        if (!el) return;
        const html5QrCode = new Html5Qrcode("webQrReader");
        html5QrCodeRef.current = html5QrCode;
        await html5QrCode.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 240, height: 240 }
          },
          (decodedText) => {
            handleHentikanScanKamera();
            setInputQRCode(decodedText);
            handleEksekusiScan(null, decodedText);
          },
          () => {}
        );
      } catch (err) {
        setPesanScanError("Gagal membuka kamera: " + (err.message || 'Pastikan izin akses kamera diberikan pada peramban.'));
        setKameraAktif(false);
      }
    }, 300);
  };

  const handleHentikanScanKamera = async () => {
    if (html5QrCodeRef.current) {
      try {
        await html5QrCodeRef.current.stop();
        html5QrCodeRef.current.clear();
      } catch { /* abaikan */ }
      html5QrCodeRef.current = null;
    }
    setKameraAktif(false);
  };

  useEffect(() => {
    return () => {
      if (html5QrCodeRef.current) {
        try { html5QrCodeRef.current.stop(); } catch { /* abaikan */ }
      }
    };
  }, []);

  const handleEksekusiScan = async (e, qrOverride = null) => {
    if (e) e.preventDefault();
    const qrCode = qrOverride || inputQRCode;

    if (!qrCode.trim()) {
      setPesanScanError('Silakan masukkan atau pindai kode QR tiket antrean!');
      return;
    }

    setSedangScan(true);
    setPesanScanError('');
    setHasilScanPendaftar(null);
    setStatusVerifikasiSukses(false);

    try {
      const data = await gpmService.scanBarcode(qrCode);
      setHasilScanPendaftar(data);
    } catch (err) {
      setPesanScanError(err.message || 'Data pendaftar antrean tidak ditemukan di sistem.');
    } finally {
      setSedangScan(false);
    }
  };

  const handleBukaKelolaAcara = (acara, tabTarget = 'scan') => {
    if (!acara) return;
    handleHentikanScanKamera();
    setAcaraTerpilihId(acara.id);
    setHasilScanPendaftar(null);
    setPesanScanError('');
    setInputQRCode('');
    setFilterCariTabel('');
    setTabAcara(tabTarget);
    setModeTampilan('kelola-acara');
    muatPendaftar(acara.id);
  };

  const handleKembaliKeDaftar = (tabTujuan = null) => {
    handleHentikanScanKamera();
    setHasilScanPendaftar(null);
    setPesanScanError('');
    if (tabTujuan) setTabDaftar(tabTujuan);
    setModeTampilan('daftar');
  };

  // Konfirmasi Kehadiran / Layani Pendaftar (terkunci ke acara yang sedang dibuka)
  const handleKonfirmasiKehadiran = async () => {
    if (!hasilScanPendaftar) return;
    const idAcaraScan = hasilScanPendaftar.acara_id || hasilScanPendaftar.acara?.id || '';
    if (modeTampilan === 'kelola-acara' && acaraTerpilihId && idAcaraScan && String(idAcaraScan) !== String(acaraTerpilihId)) {
      alert('Tiket ini milik kegiatan GPM lain! Silakan buka kegiatan GPM yang sesuai terlebih dahulu.');
      return;
    }
    try {
      await gpmService.verifikasiKehadiran(hasilScanPendaftar.kode_barcode, 'Hadir', pengguna?.id || null);
      setStatusVerifikasiSukses(true);
      setHasilScanPendaftar(prev => ({ ...prev, status_kehadiran: 'Hadir' }));
      
      // Refresh statistik dan daftar
      muatDataAwal();
      if (acaraTerpilihId) muatPendaftar(acaraTerpilihId);
    } catch (err) {
      alert('Gagal verifikasi: ' + err.message);
    }
  };

  // Konfirmasi Pengambilan Bahan Pangan (Via Layanan OOP GPMService -> RPC / PATCH aman)
  const handleKonfirmasiPengambilan = async (pendaftarId, dariHasilScan = false) => {
    if (!pendaftarId) return;
    try {
      await gpmService.konfirmasiPengambilanPangan(pendaftarId, pengguna?.id || null);
      if (dariHasilScan) {
        setHasilScanPendaftar((prev) => (prev ? { ...prev, status_pengambilan: 'Sudah Diambil', waktu_pengambilan: new Date().toISOString() } : prev));
      }
      setNotifSukses('📦 Pengambilan bahan pangan oleh warga berhasil dikonfirmasi!');
      setTimeout(() => setNotifSukses(''), 4000);
      if (acaraTerpilihId) await muatPendaftar(acaraTerpilihId);
      await muatDataAwal();
    } catch (err) {
      alert('Gagal konfirmasi pengambilan: ' + (err?.message || 'Terjadi kesalahan sistem'));
    }
  };

  // Buka Modal Tambah Pendaftar Manual (Walk-In / Di Tempat saat Pelaksanaan)
  const handleBukaModalManual = (acaraOverrideId = null) => {
    if (daftarAcara.length === 0) {
      alert('Belum ada kegiatan GPM yang aktif. Silakan jadwalkan acara GPM terlebih dahulu.');
      return;
    }
    setModalTambahManual({
      buka: true,
      acaraId: acaraOverrideId || acaraTerpilihId || (daftarAcara[0] ? daftarAcara[0].id : ''),
      nama: '',
      nik: '',
      telepon: '',
      no_kk: '',
      jumlah_anggota: 1,
      langsungHadir: true,
      sedangKirim: false,
      pesanError: ''
    });
  };

  // Simpan Pendaftar Manual oleh Staf atau Kabid (mendukung mode Individu 1 NIK & Keluarga 1 KK)
  const handleSimpanPendaftarManual = async (e) => {
    e.preventDefault();
    const { acaraId, nama, nik, telepon, no_kk, jumlah_anggota, langsungHadir } = modalTambahManual;
    if (!acaraId) {
      setModalTambahManual(prev => ({ ...prev, pesanError: 'Silakan pilih kegiatan GPM!' }));
      return;
    }
    const nikBersih = (nik || '').replace(/[^0-9]/g, '').trim();
    if (!nikBersih) {
      setModalTambahManual(prev => ({ ...prev, pesanError: 'Nomor Induk Kependudukan (NIK) wajib diisi!' }));
      return;
    }
    if (nikBersih.length !== 16) {
      setModalTambahManual(prev => ({ ...prev, pesanError: `NIK harus tepat 16 digit angka! (Saat ini: ${nikBersih.length} digit)` }));
      return;
    }
    const namaBersih = (nama || '').trim();
    if (!namaBersih || namaBersih.length < 3) {
      setModalTambahManual(prev => ({ ...prev, pesanError: 'Nama lengkap wajib diisi minimal 3 karakter!' }));
      return;
    }
    const regexNama = /^[a-zA-Z\s'.]+$/;
    if (!regexNama.test(namaBersih)) {
      setModalTambahManual(prev => ({ ...prev, pesanError: 'Nama hanya boleh berupa huruf dan spasi!' }));
      return;
    }
    const telpBersih = (telepon || '').trim();
    if (telpBersih) {
      if (!/^[0-9]+$/.test(telpBersih) || telpBersih.length < 10 || telpBersih.length > 15) {
        setModalTambahManual(prev => ({ ...prev, pesanError: 'Nomor telepon harus antara 10-15 digit angka jika diisi!' }));
        return;
      }
    }
    const acaraTarget = daftarAcara.find((a) => String(a.id) === String(acaraId));
    const isModeKeluarga = String(acaraTarget?.mode_penerima || 'individu').toLowerCase() === 'keluarga';
    const noKkBersih = (no_kk || '').replace(/[^0-9]/g, '').trim();
    if (isModeKeluarga && noKkBersih && noKkBersih.length !== 16) {
      setModalTambahManual(prev => ({ ...prev, pesanError: `Nomor Kartu Keluarga (KK) harus tepat 16 digit angka! (Saat ini: ${noKkBersih.length} digit)` }));
      return;
    }

    setModalTambahManual(prev => ({ ...prev, sedangKirim: true, pesanError: '' }));
    try {
      const opsiKeluarga = isModeKeluarga
        ? {
            no_kk: noKkBersih || null,
            nama_kepala_keluarga: namaBersih,
            jumlah_anggota: Math.max(1, parseInt(String(jumlah_anggota), 10) || 1)
          }
        : null;
      const res = await gpmService.tambahPendaftarManual(
        acaraId,
        namaBersih,
        telpBersih || '-',
        nikBersih,
        langsungHadir,
        opsiKeluarga
      );
      setModalTambahManual({
        buka: false,
        acaraId: '',
        nama: '',
        nik: '',
        telepon: '',
        no_kk: '',
        jumlah_anggota: 1,
        langsungHadir: true,
        sedangKirim: false,
        pesanError: ''
      });
      setNotifSukses(`✅ Warga "${namaBersih}" berhasil didaftarkan langsung (Nomor Antrean #${res.tiket.nomor_antrean})${langsungHadir ? ' dan otomatis diverifikasi Hadir!' : '!'}`);
      setTimeout(() => setNotifSukses(''), 4500);
      muatDataAwal();
      if (acaraId === acaraTerpilihId) {
        muatPendaftar(acaraId);
      }
    } catch (err) {
      setModalTambahManual(prev => ({ ...prev, sedangKirim: false, pesanError: err.message || 'Gagal mendaftarkan warga secara manual.' }));
    }
  };

  // 4. TAMBAH KECAMATAN OLEH KEPALA BAGIAN (SINKRON SUPABASE)
  const handleTambahKecamatan = async (e) => {
    e.preventDefault();
    if (!tambahKecamatanBaruInput.trim()) return;
    try {
      const nama = tambahKecamatanBaruInput.trim();
      const updated = await masterDataService.tambahKecamatan(nama);
      setDaftarKecamatan(updated);
      setFormGPM(prev => ({ ...prev, kecamatan: nama }));
      setTambahKecamatanBaruInput('');
      setTampilkanFormKecamatan(false);
      alert(`✅ Kecamatan baru "${nama}" berhasil disimpan ke basis data Master Kecamatan!`);
    } catch (err) {
      alert(err.message);
    }
  };

  // 5. FITUR TAMBAH ACARA GPM BARU (TERVALIDASI WITA & AUTO-CLOSE)
  const handleSimpanAcaraGPM = async (e) => {
    e.preventDefault();
    setSedangSimpanAcara(true);
    try {
      jadwalGPMService.validasiFormAcaraBaru(formGPM);
      await gpmService.tambahAcara(formGPM);
      setNotifSukses('✅ Acara Gerakan Pangan Murah (GPM) baru berhasil dijadwalkan dan otomatis akan berakhir tepat sesuai jam selesai WITA!');
      setTimeout(() => setNotifSukses(''), 4500);

      setFormGPM({
        nama_acara: '',
        lokasi: '',
        kecamatan: daftarKecamatan[0] || '',
        tanggal: new Date().toISOString().split('T')[0],
        jam_mulai: '08:00',
        jam_selesai: '15:00',
        batas_hadir: '14:00',
        latitude: 1.4883,
        longitude: 124.8436,
        kuota_maksimal: 250,
        komoditas_tersedia: '',
        deskripsi: '',
        mode_pendaftaran: 'keduanya',
        mode_penerima: 'individu'
      });
      setBatasHadirManual(false);
      setCariKomoditasGPM('');
      setKategoriKomoditasGPM('Semua');

      await muatDataAwal();
      setModeTampilan('daftar');
      setTabDaftar('aktif');
    } catch (err) {
      alert('Gagal menambah acara GPM: ' + err.message);
    } finally {
      setSedangSimpanAcara(false);
    }
  };

  // Toggle kehadiran di tabel (FIX: tombol Batalkan benar-benar mengembalikan status ke 'Menunggu' + terkunci jika lewat jam / Hangus)
  const handleToggleKehadiranTabel = async (pendaftar) => {
    if (String(pendaftar.status_kehadiran || '').toLowerCase() === 'hangus') {
      alert('Tiket ini sudah Hangus karena melewati batas hadir daring. Kuotanya telah dialihkan untuk warga lokal di lokasi.');
      return;
    }
    const statusTarget = String(pendaftar.status_kehadiran || '').toLowerCase() === 'hadir' ? 'Menunggu' : 'Hadir';
    try {
      await gpmService.verifikasiKehadiran(pendaftar.kode_barcode, statusTarget, pengguna?.id || null);
      await muatPendaftar(acaraTerpilihId);
      await muatDataAwal();
    } catch (err) {
      alert(err.message || 'Gagal mengubah status kehadiran.');
    }
  };

  // Sinkron & Alihkan Kuota Tiket Daring yang Melewati Batas Hadir (Opsi A)
  const handleAlihkanKuotaHangus = async (acaraId) => {
    if (!acaraId || sedangAlihkanHangus) return;
    setSedangAlihkanHangus(true);
    try {
      const jumlahDialihkan = await gpmService.alihkanKuotaHangus(acaraId);
      const jml = Number(jumlahDialihkan || 0);
      setNotifSukses(
        jml > 0
          ? `🔄 Berhasil mengalihkan ${jml} tiket daring yang melewati batas hadir menjadi Hangus. Kuota tersebut kini terbuka untuk warga lokal di lokasi!`
          : 'ℹ️ Sinkronisasi selesai: seluruh tiket daring yang melewati batas hadir sudah berstatus Hangus/teralihkan.'
      );
      setTimeout(() => setNotifSukses(''), 5000);
      await muatDataAwal();
      if (acaraId === acaraTerpilihId) {
        await muatPendaftar(acaraId);
      }
    } catch (err) {
      alert(err?.message || 'Gagal mengalihkan kuota hangus.');
    } finally {
      setSedangAlihkanHangus(false);
    }
  };

  // Filter daftar pendaftar
  const pendaftarTerfilter = daftarPendaftar.filter((item) => {
    if (!filterCariTabel) return true;
    const cari = filterCariTabel.toLowerCase();
    return (
      (item.nama_pendaftar && item.nama_pendaftar.toLowerCase().includes(cari)) ||
      (item.nik && String(item.nik).toLowerCase().includes(cari)) ||
      (item.nomor_telepon && item.nomor_telepon.includes(cari)) ||
      (item.kode_barcode && item.kode_barcode.toLowerCase().includes(cari)) ||
      String(item.nomor_antrean).includes(cari)
    );
  });

  const acaraSedangDikelola = daftarAcara.find((a) => String(a.id) === String(acaraTerpilihId)) || null;

  return (
    <div className="petugas-gpm-wrap">
      {notifSukses && (
        <div style={{ background: '#dcfce7', color: '#166534', padding: '14px 18px', borderRadius: '10px', border: '1px solid #bbf7d0', fontWeight: 600 }}>
          {notifSukses}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          MODE 1: HALAMAN UTAMA DAFTAR GPM (AKTIF/DIJADWALKAN + RIWAYAT)
          ═══════════════════════════════════════════════════════════════════ */}
      {modeTampilan === 'daftar' && (
        <>
          <div className="gpm-workspace-top-bar">
            <div className="gpm-list-tabs">
              <button
                type="button"
                className={`gpm-list-tab-btn ${tabDaftar === 'aktif' ? 'active' : ''}`}
                onClick={() => setTabDaftar('aktif')}
              >
                🎟️ GPM Aktif / Dijadwalkan ({daftarAcara.length})
              </button>
              <button
                type="button"
                className={`gpm-list-tab-btn ${tabDaftar === 'riwayat' ? 'active' : ''}`}
                onClick={() => setTabDaftar('riwayat')}
              >
                📜 Riwayat Selesai ({daftarRiwayat.length})
              </button>
            </div>

            <button
              type="button"
              className="gpm-btn-schedule-new"
              onClick={() => setModeTampilan('buat-gpm')}
            >
              ➕ Jadwalkan GPM Baru
            </button>
          </div>

          {/* TAB 1A: DAFTAR GPM AKTIF / DIJADWALKAN */}
          {tabDaftar === 'aktif' && (
            <div className="gpm-history-panel">
              <div className="history-header-bar">
                <div>
                  <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: '0 0 4px 0' }}>
                    🎟️ Daftar GPM Aktif &amp; Dijadwalkan
                  </h2>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
                    Pilih salah satu acara GPM di bawah untuk membuka ruang kerja (Pindai QR Tiket, Rekap Antrean, dan Pendaftaran Manual).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={muatDataAwal}
                  style={{ padding: '8px 14px', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '0.84rem' }}
                >
                  🔄 Segarkan
                </button>
              </div>

              {daftarAcara.length === 0 ? (
                <div className="empty-history-box">
                  <span style={{ fontSize: '2.6rem', display: 'block', marginBottom: '10px' }}>📭</span>
                  <h4 style={{ margin: '0 0 6px 0', color: '#0f172a', fontSize: '1.08rem' }}>
                    Belum Ada Kegiatan GPM yang Dijadwalkan
                  </h4>
                  <p style={{ margin: '0 auto 18px auto', maxWidth: '460px', fontSize: '0.86rem', color: '#64748b', lineHeight: 1.5 }}>
                    Jadwalkan acara GPM terlebih dahulu agar muncul di sini dan siap menerima pendaftaran warga, pemindaian QR tiket, maupun pendaftaran manual di lokasi.
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="gpm-btn-schedule-new"
                      onClick={() => setModeTampilan('buat-gpm')}
                    >
                      ➕ Jadwalkan GPM Pertama
                    </button>
                    {daftarRiwayat.length > 0 && (
                      <button
                        type="button"
                        className="btn-action-view"
                        style={{ padding: '10px 16px', fontSize: '0.86rem' }}
                        onClick={() => setTabDaftar('riwayat')}
                      >
                        📜 Lihat {daftarRiwayat.length} Riwayat GPM Selesai
                      </button>
                    )}
                  </div>
                </div>
              ) : (() => {
                const pagAcaraAktif = paginasiAdminService.paginasi(daftarAcara, halamanAcaraAktif, 6);
                return (
                  <>
                    <div className="gpm-active-cards-grid">
                      {pagAcaraAktif.items.map((acara) => {
                    const st = acara.statusOperasional;
                    const menungguCount = Math.max(0, (st.terisi || 0) - (st.totalHadir || 0));
                    const satuan = String(acara.mode_penerima || 'individu').toLowerCase() === 'keluarga' ? 'KK' : 'Warga';
                    return (
                      <div key={acara.id} className="gpm-active-event-card">
                        <div className="gpm-aec-top">
                          <span className={`gpm-aec-status-pill ${st.kuotaPenuh ? 'is-full' : 'is-open'}`}>
                            {st.label}
                          </span>
                          <span className="gpm-aec-mode-pill">
                            {st.infoModePendaftaran?.labelRingkas || '🔄 Hybrid'} · {satuan === 'KK' ? '1 KK' : '1 NIK'}
                          </span>
                        </div>

                        <h3 className="gpm-aec-title">{acara.nama_acara}</h3>
                        <p className="gpm-aec-sub">📍 {acara.lokasi} (Kec. {acara.kecamatan})</p>
                        <p className="gpm-aec-sub">
                          📅 {jadwalGPMService.formatTanggalID(acara.tanggal)} · ⏰ {acara.jam_mulai}–{acara.jam_selesai} WITA
                          {acara.mode_pendaftaran !== 'langsung' && (
                            <span style={{ color: st.lewatBatasHadir ? '#b45309' : '#991b1b', fontWeight: 700 }}>
                              {' '}· ⏱️ Batas Daring {st.batasHadir} WITA
                            </span>
                          )}
                        </p>

                        <div className="gpm-aec-metrics">
                          <div className="gpm-aec-m">
                            <span>Kuota</span>
                            <strong>{st.kuotaMaks}</strong>
                          </div>
                          <div className="gpm-aec-m">
                            <span>Aktif</span>
                            <strong style={{ color: '#1d4ed8' }}>{st.terisi}</strong>
                          </div>
                          <div className="gpm-aec-m">
                            <span>Hadir</span>
                            <strong style={{ color: '#15803d' }}>{st.totalHadir}</strong>
                          </div>
                          <div className="gpm-aec-m">
                            <span>Menunggu</span>
                            <strong style={{ color: '#b45309' }}>{menungguCount}</strong>
                          </div>
                        </div>

                        {st.totalHangus > 0 && (
                          <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#991b1b', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '5px 10px' }}>
                            🔄 {st.totalHangus} tiket daring Hangus — kuota dialihkan ke jalur Langsung
                          </div>
                        )}

                        <div className="gpm-aec-progress">
                          <div className="gpm-aec-progress-fill" style={{ width: `${st.persenTerisi}%` }} />
                        </div>

                        {/* // Modul: Ringkasan Chip Komoditas Rapi & Expandable pada Kartu GPM Aktif */}
                        {acara.komoditas_tersedia && (() => {
                          const listKom = jadwalGPMService.uraiDaftarKomoditas(acara.komoditas_tersedia);
                          if (listKom.length === 0) return null;
                          const terbuka = Boolean(komoditasAcaraTerbukaMap[acara.id]);
                          const tampil = terbuka ? listKom : listKom.slice(0, 5);
                          const sisa = Math.max(0, listKom.length - 5);
                          return (
                            <div className="gpm-aec-komoditas-chips">
                              {tampil.map((k, idxK) => (
                                <span key={idxK} className="gpm-aec-kom-tag">
                                  {k.nama}
                                  {k.satuan ? <small className="gpm-aec-kom-unit"> ({k.satuan})</small> : null}
                                </span>
                              ))}
                              {sisa > 0 && (
                                <button
                                  type="button"
                                  className="gpm-aec-kom-more"
                                  onClick={() =>
                                    setKomoditasAcaraTerbukaMap((prev) => ({
                                      ...prev,
                                      [acara.id]: !prev[acara.id]
                                    }))
                                  }
                                >
                                  {terbuka ? '▲ Ringkas' : `+${sisa} lainnya ▾`}
                                </button>
                              )}
                            </div>
                          );
                        })()}

                        <button
                          type="button"
                          className="gpm-aec-open-btn"
                          onClick={() => handleBukaKelolaAcara(acara, 'scan')}
                        >
                          📂 Kelola Acara (Pindai QR &amp; Antrean) →
                        </button>

                        <div className="gpm-aec-secondary-row">
                          <button
                            type="button"
                            className="btn-action-view"
                            style={{ flex: 1 }}
                            disabled={!st.bisaDaftarLangsung}
                            onClick={() => handleBukaModalManual(acara.id)}
                          >
                            ➕ Manual
                          </button>
                          {isKabid && (
                            <button
                              type="button"
                              className="btn-action-view"
                              style={{ flex: 1, color: '#1d4ed8', background: '#eff6ff', borderColor: '#bfdbfe' }}
                              onClick={() => handleBukaModalUbahKuota(acara)}
                              title="Atur Kuota, Batas Hadir Daring & Mode Pendaftaran"
                            >
                              🔧 Atur
                            </button>
                          )}
                          {isKabid && (
                            <button
                              type="button"
                              className="btn-action-delete"
                              style={{ marginLeft: 0, flex: 1 }}
                              disabled={sedangSelesaikanAcara}
                              onClick={() => handleSelesaikanAcara(acara.id)}
                            >
                              🔒 Selesai
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                    </div>
                    <BarPaginasiRingkas
                      hasilPaginasi={pagAcaraAktif}
                      onGantiHalaman={setHalamanAcaraAktif}
                      labelSatuan="agenda aktif"
                    />
                  </>
                );
              })()}
            </div>
          )}

          {/* TAB 1B: RIWAYAT GPM SELESAI */}
          {tabDaftar === 'riwayat' && (
            <div className="gpm-history-panel">
              <div className="history-header-bar">
                <div>
                  <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: '0 0 4px 0' }}>
                    📜 Riwayat Kegiatan Gerakan Pangan Murah (GPM)
                  </h2>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
                    Arsip kegiatan GPM yang telah diselesaikan atau melewati jam tutup WITA. {isKabid ? 'Kepala Bidang dapat mengunduh Excel (satuan, semua, maupun rentang waktu) dan menghapus arsip.' : 'Staf dapat meninjau antrean dan mengunduh Excel (satuan, semua, maupun rentang waktu).'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={muatDataAwal}
                  style={{ padding: '8px 14px', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '0.84rem' }}
                >
                  🔄 Segarkan
                </button>
              </div>

              {/* // Modul: Bar Filter Rentang Waktu & Unduh Excel Semua / Rentang Riwayat GPM */}
              {daftarRiwayat.length > 0 && (
                <div className="gpm-riwayat-filter-bar">
                  <div className="gpm-riwayat-filter-left">
                    <div className="gpm-riwayat-presets">
                      {[
                        { key: 'semua', label: 'Semua' },
                        { key: '7hari', label: '7 Hari' },
                        { key: '30hari', label: '30 Hari' },
                        { key: 'bulan_ini', label: 'Bulan Ini' }
                      ].map((p) => (
                        <button
                          key={p.key}
                          type="button"
                          className={`gpm-riwayat-preset-btn ${presetRiwayat === p.key ? 'active' : ''}`}
                          onClick={() => handlePilihPresetRiwayat(p.key)}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>

                    <div className="gpm-riwayat-dates">
                      <label className="gpm-riwayat-date-field">
                        <span>Dari</span>
                        <input
                          type="date"
                          value={filterRiwayatMulai}
                          onChange={(e) => {
                            setFilterRiwayatMulai(e.target.value);
                            setPresetRiwayat('kustom');
                            setHalamanRiwayatGpm(1);
                          }}
                        />
                      </label>
                      <span className="gpm-riwayat-date-sep">–</span>
                      <label className="gpm-riwayat-date-field">
                        <span>Sampai</span>
                        <input
                          type="date"
                          value={filterRiwayatAkhir}
                          onChange={(e) => {
                            setFilterRiwayatAkhir(e.target.value);
                            setPresetRiwayat('kustom');
                            setHalamanRiwayatGpm(1);
                          }}
                        />
                      </label>
                      {(filterRiwayatMulai || filterRiwayatAkhir) && (
                        <button
                          type="button"
                          className="gpm-riwayat-reset-btn"
                          onClick={() => handlePilihPresetRiwayat('semua')}
                        >
                          ✕ Reset
                        </button>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="gpm-riwayat-batch-excel-btn"
                    disabled={sedangEksporBanyakRiwayat || riwayatTerfilter.length === 0}
                    onClick={handleEksporBanyakRiwayat}
                    title="Unduh rekapitulasi ringkasan & daftar hadir seluruh kegiatan GPM sesuai filter ke 1 file Excel (.xlsx)"
                  >
                    {sedangEksporBanyakRiwayat
                      ? '⏳ Menyiapkan Excel...'
                      : (filterRiwayatMulai || filterRiwayatAkhir)
                        ? `📥 Unduh Rentang Excel (.xlsx) (${riwayatTerfilter.length})`
                        : `📥 Unduh Semua Excel (.xlsx) (${riwayatTerfilter.length})`}
                  </button>
                </div>
              )}

              {daftarRiwayat.length === 0 ? (
                <div className="empty-history-box">
                  <span style={{ fontSize: '2.5rem', display: 'block', marginBottom: '8px' }}>📭</span>
                  <h4 style={{ margin: '0 0 6px 0', color: '#1e293b' }}>Belum Ada Riwayat Kegiatan GPM</h4>
                  <p style={{ margin: 0, fontSize: '0.86rem', color: '#64748b' }}>
                    Kegiatan GPM yang telah diselesaikan akan otomatis terarsip di sini.
                  </p>
                </div>
              ) : riwayatTerfilter.length === 0 ? (
                <div className="empty-history-box">
                  <span style={{ fontSize: '2.3rem', display: 'block', marginBottom: '8px' }}>📅</span>
                  <h4 style={{ margin: '0 0 6px 0', color: '#1e293b' }}>Tidak Ada Riwayat pada Rentang Waktu Ini</h4>
                  <p style={{ margin: '0 0 14px 0', fontSize: '0.86rem', color: '#64748b' }}>
                    Ubah rentang tanggal atau tampilkan kembali seluruh arsip kegiatan GPM ({daftarRiwayat.length} kegiatan).
                  </p>
                  <button
                    type="button"
                    className="gpm-riwayat-preset-btn active"
                    onClick={() => handlePilihPresetRiwayat('semua')}
                  >
                    Tampilkan Semua Riwayat ({daftarRiwayat.length})
                  </button>
                </div>
              ) : (() => {
                const pagRiwayatGpm = paginasiAdminService.paginasi(riwayatTerfilter, halamanRiwayatGpm, 6);
                return (
                  <>
                    <div className="history-cards-grid">
                      {pagRiwayatGpm.items.map((acara) => (
                    <div key={acara.id} className="history-card-item">
                      <div className="history-card-head">
                        <div>
                          <span className="badge-closed-tag">✓ Kegiatan Selesai</span>
                          <h3 className="history-item-title">{acara.nama_acara}</h3>
                          <p className="history-item-sub">📍 {acara.lokasi} (Kec. {acara.kecamatan})</p>
                        </div>
                      </div>

                      <div className="history-card-meta">
                        <div className="meta-col">
                          <span className="meta-lbl">Pelaksanaan</span>
                          <span className="meta-val">📅 {acara.tanggal} ({acara.jam_mulai} - {acara.jam_selesai} WITA)</span>
                        </div>
                        <div className="meta-stats-row meta-stats-row-3">
                          <div className="stat-pill">
                            <span className="stat-pill-num">{acara.kuota_maksimal || 0}</span>
                            <span className="stat-pill-label">Kuota</span>
                          </div>
                          <div className="stat-pill">
                            <span className="stat-pill-num" style={{ color: '#1d4ed8' }}>{acara.antrean_terisi || 0}</span>
                            <span className="stat-pill-label">Daftar</span>
                          </div>
                          <div className="stat-pill">
                            <span className="stat-pill-num" style={{ color: '#15803d' }}>{acara.total_hadir || 0}</span>
                            <span className="stat-pill-label">Hadir</span>
                          </div>
                        </div>
                      </div>

                      <div className="history-card-actions">
                        <button
                          type="button"
                          className="btn-action-view"
                          onClick={() => handleBukaDetailRiwayat(acara)}
                        >
                          👁️ Lihat Antrean
                        </button>
                        <button
                          type="button"
                          className="btn-action-download"
                          onClick={() => handleEksporLangsungRiwayat(acara)}
                        >
                          📊 Excel (.xlsx)
                        </button>
                        {isKabid && (
                          <button
                            type="button"
                            className="btn-action-delete"
                            onClick={() => handleHapusRiwayat(acara.id)}
                            title="Hapus riwayat kegiatan ini (Khusus Kepala Bidang)"
                          >
                            🗑️ Hapus
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                    </div>
                    <BarPaginasiRingkas
                      hasilPaginasi={pagRiwayatGpm}
                      onGantiHalaman={setHalamanRiwayatGpm}
                      labelSatuan="riwayat GPM"
                    />
                  </>
                );
              })()}
            </div>
          )}
        </>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          MODE 2: RUANG KERJA ACARA (EVENT WORKSPACE — TERKUNCI KE 1 ACARA)
          ═══════════════════════════════════════════════════════════════════ */}
      {modeTampilan === 'kelola-acara' && (() => {
        if (!acaraSedangDikelola) {
          return (
            <div className="gpm-history-panel">
              <div className="empty-history-box">
                <h4 style={{ margin: '0 0 8px 0', color: '#0f172a' }}>Acara GPM Sudah Selesai atau Tidak Aktif</h4>
                <p style={{ margin: '0 0 14px 0', fontSize: '0.86rem', color: '#64748b' }}>
                  Acara ini sudah berpindah ke Riwayat atau belum dipilih.
                </p>
                <button type="button" className="gpm-btn-schedule-new" onClick={() => handleKembaliKeDaftar('aktif')}>
                  ← Kembali ke Daftar GPM
                </button>
              </div>
            </div>
          );
        }
        const stAcara = acaraSedangDikelola.statusOperasional;
        const hadirRiil = Math.max(
          daftarPendaftar.filter((p) => String(p.status_kehadiran || '').toLowerCase() === 'hadir').length,
          stAcara.totalHadir || 0
        );
        const hangusRiil = Math.max(
          daftarPendaftar.filter((p) => String(p.status_kehadiran || '').toLowerCase() === 'hangus').length,
          stAcara.totalHangus || 0
        );
        const daftarAktifTabel = daftarPendaftar.filter(
          (p) => String(p.status_kehadiran || '').toLowerCase() !== 'hangus'
        ).length;
        const daftarRiil = daftarPendaftar.length > 0 ? daftarAktifTabel : (stAcara.terisi || 0);
        const menungguRiil = Math.max(0, daftarRiil - hadirRiil);
        const sisaRiil = Math.max(0, (stAcara.kuotaMaks || 0) - daftarRiil);
        const penuhAtauSelesai = Boolean(!stAcara.bisaDaftarLangsung || sisaRiil <= 0);

        return (
          <>
            {/* HEADER KONTEKS ACARA YANG SEDANG DIKELOLA */}
            <div className="gpm-event-workspace-banner">
              <div className="gpm-ewb-top">
                <button type="button" className="gpm-btn-back-list" onClick={() => handleKembaliKeDaftar()}>
                  ← Kembali ke Daftar GPM
                </button>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className={`gpm-aec-status-pill ${stAcara.kuotaPenuh ? 'is-full' : 'is-open'}`}>
                    {stAcara.label}
                  </span>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b' }}>
                    ⏰ Tutup otomatis {acaraSedangDikelola.jam_selesai} WITA
                  </span>
                </div>
              </div>

              <div className="gpm-ewb-info">
                <h2>{acaraSedangDikelola.nama_acara}</h2>
                <p>
                  📍 {acaraSedangDikelola.lokasi} (Kec. {acaraSedangDikelola.kecamatan}) · 📅 {jadwalGPMService.formatTanggalID(acaraSedangDikelola.tanggal)} ({acaraSedangDikelola.jam_mulai}–{acaraSedangDikelola.jam_selesai} WITA)
                </p>
              </div>

              {acaraSedangDikelola.mode_pendaftaran !== 'langsung' && (
                <div className={`gpm-batas-banner ${stAcara.lewatBatasHadir ? 'is-reallocated' : 'is-protected'}`}>
                  <div>
                    {stAcara.lewatBatasHadir ? (
                      <>
                        🔄 <strong>Batas Hadir Daring ({stAcara.batasHadir} WITA) Terlewati:</strong> Pendaftaran daring otomatis ditutup. {hangusRiil} tiket daring ditandai <strong>Hangus</strong> &amp; kuota sisa (<strong>{sisaRiil}</strong>) kini terbuka untuk warga lokal jalur Langsung di lokasi.
                      </>
                    ) : (
                      <>
                        🛡️ <strong>Batas Hadir Daring: {stAcara.batasHadir} WITA.</strong> Kuota pendaftar daring dilindungi sampai pukul {stAcara.batasHadir} WITA. Lewat jam tersebut, tiket daring yang belum hadir otomatis Hangus &amp; dialihkan ke warga lokal di lokasi.
                      </>
                    )}
                  </div>
                  {stAcara.lewatBatasHadir && (
                    <button
                      type="button"
                      className="gpm-btn-alihkan-hangus"
                      disabled={sedangAlihkanHangus}
                      onClick={() => handleAlihkanKuotaHangus(acaraSedangDikelola.id)}
                    >
                      {sedangAlihkanHangus ? '⏳ Menyinkronkan...' : '🔄 Sinkron & Alihkan Hangus'}
                    </button>
                  )}
                </div>
              )}

              <div className="gpm-event-kpi-strip">
                <div className="gpm-ekpi">
                  <span>Kuota Acara</span>
                  <strong>{stAcara.kuotaMaks}</strong>
                </div>
                <div className="gpm-ekpi">
                  <span>Antrean Aktif</span>
                  <strong style={{ color: '#1d4ed8' }}>{daftarRiil} <small>(Sisa {sisaRiil})</small></strong>
                </div>
                <div className="gpm-ekpi">
                  <span>Sudah Hadir</span>
                  <strong style={{ color: '#15803d' }}>{hadirRiil}</strong>
                </div>
                <div className="gpm-ekpi">
                  <span>Menunggu Pindai</span>
                  <strong style={{ color: '#b45309' }}>{menungguRiil}</strong>
                </div>
                <div className="gpm-ekpi">
                  <span>Hangus (Dialihkan)</span>
                  <strong style={{ color: '#991b1b' }}>{hangusRiil}</strong>
                </div>
              </div>

              <div className="gpm-ewb-actions">
                <button
                  type="button"
                  className="btn-tambah-manual"
                  disabled={penuhAtauSelesai}
                  style={penuhAtauSelesai ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                  onClick={() => handleBukaModalManual(acaraSedangDikelola.id)}
                >
                  {sisaRiil <= 0 ? '🚫 Kuota Penuh' : '➕ Daftar Manual (Di Tempat)'}
                </button>

                <button
                  type="button"
                  className="btn-export-csv"
                  onClick={() => gpmService.eksporKeExcel(acaraSedangDikelola, daftarPendaftar, infoPenandatanganResmi)}
                >
                  📊 Excel (.xlsx)
                </button>

                {isKabid && (
                  <button
                    type="button"
                    className="btn-action-view"
                    style={{ padding: '10px 14px', color: '#1d4ed8', background: '#eff6ff', borderColor: '#93c5fd' }}
                    onClick={() => handleBukaModalUbahKuota(acaraSedangDikelola)}
                  >
                    🔧 Atur Kuota &amp; Batas Daring
                  </button>
                )}

                {isKabid && (
                  <button
                    type="button"
                    className="btn-selesaikan-gpm"
                    disabled={sedangSelesaikanAcara}
                    onClick={() => handleSelesaikanAcara(acaraSedangDikelola.id)}
                  >
                    {sedangSelesaikanAcara ? 'Memproses...' : '🔒 Selesaikan Acara'}
                  </button>
                )}
              </div>
            </div>

            {/* 2 SUB-TAB FOKUS DI DALAM ACARA: PINDAI QR & REKAP ANTREAN */}
            <div className="gpm-officer-subnav gpm-inner-two-tabs">
              <button
                type="button"
                className={`subnav-btn ${tabAcara === 'scan' ? 'active' : ''}`}
                onClick={() => setTabAcara('scan')}
              >
                📷 Pindai QR Tiket
              </button>
              <button
                type="button"
                className={`subnav-btn ${tabAcara === 'antrean' ? 'active' : ''}`}
                onClick={() => {
                  handleHentikanScanKamera();
                  setTabAcara('antrean');
                }}
              >
                👥 Rekap Antrean &amp; Pendaftar ({daftarPendaftar.length})
              </button>
            </div>

            {/* SUB-TAB A: PINDAI QR TIKET (TERKUNCI KE ACARA INI) */}
            {tabAcara === 'scan' && (
              <div className="scan-panel-card">
                <div className="scan-box-header">
                  <div className="scan-box-icon">📷</div>
                  <h2 className="scan-box-title">Pindai QR Tiket — {acaraSedangDikelola.nama_acara}</h2>
                  <p className="scan-box-desc">
                    Cocokkan Nomor Antrean, Nama, dan NIK warga dengan KTP fisik. Tiket dari acara GPM lain akan otomatis ditolak.
                  </p>
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '18px' }}>
                  {!kameraAktif ? (
                    <button
                      type="button"
                      onClick={handleMulaiScanKamera}
                      style={{
                        background: '#8b1e1e',
                        color: '#ffffff',
                        border: 'none',
                        padding: '12px 24px',
                        borderRadius: '10px',
                        fontWeight: 700,
                        fontSize: '0.94rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        boxShadow: '0 4px 14px rgba(139, 30, 30, 0.28)'
                      }}
                    >
                      📷 Buka Kamera Pemindai QR
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleHentikanScanKamera}
                      style={{
                        background: '#475569',
                        color: '#ffffff',
                        border: 'none',
                        padding: '10px 22px',
                        borderRadius: '10px',
                        fontWeight: 700,
                        fontSize: '0.9rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}
                    >
                      ✕ Tutup Kamera
                    </button>
                  )}
                </div>

                {kameraAktif && (
                  <div style={{ maxWidth: '380px', margin: '0 auto 22px auto', background: '#0f172a', borderRadius: '14px', overflow: 'hidden', padding: '10px', boxShadow: '0 6px 20px rgba(0,0,0,0.25)' }}>
                    <div id="webQrReader" style={{ width: '100%', borderRadius: '10px', overflow: 'hidden' }}></div>
                    <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '0.8rem', margin: '8px 0 2px 0' }}>
                      Arahkan kamera ke layar ponsel warga atau gambar tiket QR
                    </p>
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', margin: '18px auto', maxWidth: '620px' }}>
                  <div style={{ flex: 1, height: '1px', background: '#e2e8f0' }}></div>
                  <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Atau Masukkan Kode Tiket Manual</span>
                  <div style={{ flex: 1, height: '1px', background: '#e2e8f0' }}></div>
                </div>

                <form onSubmit={handleEksekusiScan} className="scan-input-row">
                  <input
                    type="text"
                    className="scan-input-text"
                    placeholder="Masukan kode QR tiket (Contoh: GPM-TIKA-001-A9F2)"
                    value={inputQRCode}
                    onChange={(e) => setInputQRCode(e.target.value)}
                  />
                  <button type="submit" className="btn-exec-scan" disabled={sedangScan}>
                    <span>{sedangScan ? 'Memindai...' : '🔍 Pindai & Verifikasi'}</span>
                  </button>
                </form>

                {pesanScanError && (
                  <div style={{ background: '#fef2f2', color: '#991b1b', border: '1px solid #fecaca', padding: '14px 18px', borderRadius: '10px', margin: '18px auto 0 auto', maxWidth: '620px' }}>
                    ⚠️ {pesanScanError}
                  </div>
                )}

                {/* KARTU HASIL SCAN (RINGKAS: NOMOR ANTREAN, NAMA, NIK + TOLAK SALAH ACARA / TIKET HANGUS) */}
                {hasilScanPendaftar && (() => {
                  const parsedScan = gpmService.parseDataPendaftar(hasilScanPendaftar);
                  const idAcaraScan = parsedScan.acara_id || parsedScan.acara?.id || '';
                  const salahLokasi = Boolean(
                    idAcaraScan && String(idAcaraScan) !== String(acaraSedangDikelola.id)
                  );
                  const isHangus = String(parsedScan.status_kehadiran || '').toLowerCase() === 'hangus';
                  const isHadir = String(parsedScan.status_kehadiran || '').toLowerCase() === 'hadir';
                  const batasHadirTiket = parsedScan.acara?.batas_hadir || stAcara.batasHadir;
                  const kartuDitolak = salahLokasi || isHangus;

                  return (
                    <div className="scan-result-profile-card" style={kartuDitolak ? { borderColor: '#dc2626' } : undefined}>
                      <div className="result-card-banner" style={kartuDitolak ? { background: 'linear-gradient(135deg, #dc2626, #991b1b)' } : undefined}>
                        <span className="result-banner-title">
                          <span>{salahLokasi ? '⚠️' : isHangus ? '⛔' : '✓'}</span>{' '}
                          {salahLokasi
                            ? 'TIKET BUKAN UNTUK ACARA INI'
                            : isHangus
                              ? 'TIKET HANGUS (MELEWATI BATAS HADIR)'
                              : 'DATA PENDAFTAR VALID'}
                        </span>
                        <span className={`badge-status-attend ${isHadir ? 'hadir' : isHangus ? 'hangus' : 'menunggu'}`}>
                          {isHadir ? '✓ Sudah Hadir' : isHangus ? '✕ Hangus' : '⏳ Menunggu Verifikasi'}
                        </span>
                      </div>

                      <div className="result-card-body">
                        {salahLokasi && (
                          <div style={{ background: '#fef2f2', color: '#991b1b', border: '1.5px solid #fca5a5', padding: '11px 14px', borderRadius: '10px', fontSize: '0.84rem', fontWeight: 700, marginBottom: '14px' }}>
                            🚫 Tiket ini terdaftar untuk acara lain: <strong>{parsedScan.acara?.nama_acara || 'kegiatan GPM lain'}</strong>
                            {parsedScan.acara?.lokasi ? ` (${parsedScan.acara.lokasi})` : ''}. Verifikasi dikunci agar tidak salah lokasi.
                          </div>
                        )}

                        {!salahLokasi && isHangus && (
                          <div style={{ background: '#fef2f2', color: '#991b1b', border: '1.5px solid #fca5a5', padding: '12px 14px', borderRadius: '10px', fontSize: '0.85rem', fontWeight: 700, marginBottom: '14px', lineHeight: 1.5 }}>
                            ⛔ Tiket antrean daring ini sudah <strong>HANGUS</strong> karena melewati batas hadir (<strong>{batasHadirTiket} WITA</strong>). Kuotanya telah dialihkan untuk antrean langsung warga lokal di lokasi.
                          </div>
                        )}

                        <div className="result-data-grid" style={{ width: '100%' }}>
                          <div className="data-item-col">
                            <span className="data-item-lbl">Nomor Antrean</span>
                            <span className="data-item-val big-queue">
                              #{String(parsedScan.nomor_antrean || 1).padStart(3, '0')}
                            </span>
                          </div>

                          <div className="data-item-col">
                            <span className="data-item-lbl">Nama Lengkap</span>
                            <span className="data-item-val" style={{ fontSize: '1.08rem', fontWeight: 800 }}>
                              {parsedScan.nama_bersih}
                            </span>
                          </div>

                          <div className="data-item-col" style={{ gridColumn: parsedScan.no_kk ? undefined : '1 / -1' }}>
                            <span className="data-item-lbl">NIK (16 Digit — Cocokkan dengan KTP)</span>
                            <span className="data-item-val" style={{ fontFamily: 'monospace', fontSize: '1.12rem', fontWeight: 800, letterSpacing: '1px', color: '#0f172a' }}>
                              {parsedScan.nik || '-'}
                            </span>
                          </div>

                          {parsedScan.no_kk && (
                            <div className="data-item-col">
                              <span className="data-item-lbl">No. Kartu Keluarga (Opsional)</span>
                              <span className="data-item-val" style={{ fontFamily: 'monospace', fontWeight: 700, letterSpacing: '0.6px' }}>
                                {parsedScan.no_kk}
                              </span>
                            </div>
                          )}
                        </div>

                        {salahLokasi || isHangus ? null : parsedScan.acara?.terkunci_waktu || String(parsedScan.acara?.status || '').toLowerCase() === 'selesai' ? (
                          <div style={{ background: '#fef2f2', color: '#991b1b', border: '1.5px solid #fca5a5', padding: '12px 16px', borderRadius: '10px', fontWeight: 700, fontSize: '0.88rem', marginTop: '14px' }}>
                            🔒 Verifikasi QR Dikunci: Jadwal kegiatan GPM ini telah berakhir ({parsedScan.acara?.jam_selesai || '-'} WITA / Selesai).
                          </div>
                        ) : isHadir ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '14px' }}>
                            <div className="badge-verified-done">
                              ✅ Warga ini telah diverifikasi hadir ({parsedScan.status_pengambilan === 'Sudah Diambil' ? '📦 Pangan Sudah Diambil' : '⏳ Belum Mengambil Pangan'}).
                            </div>
                            {parsedScan.status_pengambilan !== 'Sudah Diambil' && (
                              <button
                                type="button"
                                className="btn-verify-success"
                                style={{ background: '#0369a1' }}
                                onClick={() => handleKonfirmasiPengambilan(parsedScan.id, true)}
                              >
                                📦 Konfirmasi Pengambilan Bahan Pangan
                              </button>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn-verify-success"
                            style={{ marginTop: '14px' }}
                            onClick={handleKonfirmasiKehadiran}
                          >
                            <span>✓</span> Konfirmasi Kehadiran &amp; Layani Antrean #{parsedScan.nomor_antrean}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* SUB-TAB B: REKAP ANTREAN & PENDAFTAR (KHUSUS ACARA INI) */}
            {tabAcara === 'antrean' && (
              <div className="gpm-table-panel">
                <div className="table-filter-bar">
                  <div style={{ flex: 1, minWidth: '220px' }}>
                    <input
                      type="text"
                      placeholder="🔍 Cari nama warga, NIK, no. HP, atau kode QR..."
                      className="filter-search-box"
                      style={{ width: '100%' }}
                      value={filterCariTabel}
                      onChange={(e) => setFilterCariTabel(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn-action-view"
                    style={{ padding: '10px 14px' }}
                    onClick={() => muatPendaftar(acaraSedangDikelola.id)}
                  >
                    🔄 Segarkan Antrean
                  </button>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table className="pendaftar-data-table">
                    <thead>
                      <tr>
                        <th style={{ width: '80px' }}>No. Urut</th>
                        <th>Nama Lengkap &amp; NIK</th>
                        <th>Jalur</th>
                        <th>No. Telepon</th>
                        <th>Kode QR</th>
                        <th>Waktu Daftar</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'center' }}>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendaftarTerfilter.length === 0 ? (
                        <tr>
                          <td colSpan="8" style={{ textAlign: 'center', padding: '30px', color: '#888' }}>
                            Belum ada pendaftar untuk acara ini atau tidak cocok dengan filter pencarian.
                          </td>
                        </tr>
                      ) : (
                        paginasiAdminService.paginasi(pendaftarTerfilter, halamanAntreanWarga, 10).items.map((item) => {
                          const parsed = gpmService.parseDataPendaftar(item);
                          const isHadir = String(parsed.status_kehadiran || '').toLowerCase() === 'hadir';
                          const isHangus = String(parsed.status_kehadiran || '').toLowerCase() === 'hangus';
                          return (
                            <tr key={item.id} style={isHangus ? { background: '#fff5f5', opacity: 0.8 } : undefined}>
                              <td style={{ fontWeight: 800, color: isHangus ? '#94a3b8' : '#8b1e1e' }}>
                                #{String(parsed.nomor_antrean || 1).padStart(3, '0')}
                              </td>
                              <td>
                                <div style={{ fontWeight: 700, color: '#1e293b', textDecoration: isHangus ? 'line-through' : 'none' }}>{parsed.nama_bersih}</div>
                                <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '2px', fontFamily: 'monospace' }}>
                                  NIK: {parsed.nik && parsed.nik !== '-' ? parsed.nik : <span style={{ fontStyle: 'italic', color: '#94a3b8' }}>Tidak tercatat</span>}
                                </div>
                              </td>
                              <td>
                                <span className={parsed.jalur_pendaftaran === 'Langsung' ? 'badge-jalur-langsung' : 'badge-jalur-daring'}>
                                  {parsed.jalur_pendaftaran === 'Langsung' ? '📍 Langsung' : '🌐 Daring'}
                                </span>
                              </td>
                              <td>{parsed.nomor_telepon || '-'}</td>
                              <td>
                                <span style={{ fontFamily: 'monospace', fontWeight: 700, background: '#f1f5f9', padding: '3px 6px', borderRadius: '4px' }}>
                                  {parsed.kode_barcode}
                                </span>
                              </td>
                              <td style={{ fontSize: '0.82rem', color: '#666' }}>
                                {parsed.waktu_mendaftar ? new Date(parsed.waktu_mendaftar).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WITA' : '-'}
                              </td>
                              <td>
                                <span className={`badge-status-attend ${isHadir ? 'hadir' : isHangus ? 'hangus' : 'menunggu'}`}>
                                  {isHadir ? '✓ Hadir' : isHangus ? '✕ Hangus' : 'Menunggu'}
                                </span>
                                {isHangus && (
                                  <div style={{ marginTop: '4px', fontSize: '0.72rem', fontWeight: 700, color: '#991b1b' }}>
                                    🔄 Dialihkan ke lokasi
                                  </div>
                                )}
                                {isHadir && (
                                  <div style={{ marginTop: '4px', fontSize: '0.72rem', fontWeight: 700, color: item.status_pengambilan === 'Sudah Diambil' ? '#15803d' : '#b45309' }}>
                                    {item.status_pengambilan === 'Sudah Diambil' ? '📦 Sudah Diambil' : '⏳ Belum Diambil'}
                                  </div>
                                )}
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                {isHangus ? (
                                  <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#991b1b' }}>
                                    🔒 Terkunci
                                  </span>
                                ) : (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center' }}>
                                    <button
                                      type="button"
                                      className={isHadir ? 'btn-cancel-attend' : 'btn-mark-attend'}
                                      onClick={() => handleToggleKehadiranTabel(item)}
                                    >
                                      {isHadir ? 'Batalkan' : '✓ Tandai Hadir'}
                                    </button>
                                    {isHadir && item.status_pengambilan !== 'Sudah Diambil' && (
                                      <button
                                        type="button"
                                        className="btn-mark-attend"
                                        style={{ background: '#0369a1', fontSize: '0.72rem', padding: '4px 8px' }}
                                        onClick={() => handleKonfirmasiPengambilan(item.id, false)}
                                      >
                                        📦 Ambil Pangan
                                      </button>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                <BarPaginasiRingkas
                  hasilPaginasi={paginasiAdminService.paginasi(pendaftarTerfilter, halamanAntreanWarga, 10)}
                  onGantiHalaman={setHalamanAntreanWarga}
                  labelSatuan="pendaftar"
                />
              </div>
            )}
          </>
        );
      })()}

      {/* ═══════════════════════════════════════════════════════════════════
          MODE 3: FORM JADWALKAN ACARA GPM BARU & TITIK PETA INTERAKTIF
          ═══════════════════════════════════════════════════════════════════ */}
      {modeTampilan === 'buat-gpm' && (
        <div className="scan-panel-card">
          <div style={{ marginBottom: '20px', borderBottom: '2px solid #f1f3f5', paddingBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', color: '#1a1a1a', fontWeight: 800 }}>
                📍 Jadwalkan Acara GPM &amp; Titik Peta Baru
              </h2>
              <p style={{ margin: '4px 0 0 0', color: '#6c757d', fontSize: '0.88rem' }}>
                Isi jadwal pelaksanaan dan <strong>klik titik langsung di peta</strong> untuk menentukan lokasi acara GPM.
              </p>
            </div>
            <button type="button" className="gpm-btn-back-list" onClick={() => handleKembaliKeDaftar()}>
              ← Kembali ke Daftar GPM
            </button>
          </div>

          <form onSubmit={handleSimpanAcaraGPM} className="gpm-add-event-form">
            <div className="form-field-full">
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>
                Nama Acara Gerakan Pangan Murah
              </label>
              <input
                type="text"
                required
                placeholder="Contoh: Gerakan Pangan Murah Lapangan Sparta Tikala"
                className="event-input-box"
                value={formGPM.nama_acara}
                onChange={(e) => setFormGPM({ ...formGPM, nama_acara: e.target.value })}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>
                Lokasi / Alamat Lengkap
              </label>
              <input
                type="text"
                required
                placeholder="Contoh: Halaman Kantor Kecamatan Tuminting"
                className="event-input-box"
                value={formGPM.lokasi}
                onChange={(e) => setFormGPM({ ...formGPM, lokasi: e.target.value })}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: 700 }}>
                  Kecamatan (Kota Manado)
                </label>
                {bisaKelolaMaster && (
                  <button
                    type="button"
                    onClick={() => setTampilkanFormKecamatan(!tampilkanFormKecamatan)}
                    style={{ background: 'none', border: 'none', color: '#8b1e1e', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer', padding: 0 }}
                  >
                    {tampilkanFormKecamatan ? 'Tutup Formulir' : '+ Tambah Kecamatan'}
                  </button>
                )}
              </div>

              {/* Form Tambah Kecamatan oleh Kepala Bagian */}
              {tampilkanFormKecamatan && bisaKelolaMaster && (
                <div style={{ background: '#fdf2f2', border: '1px solid #fecaca', padding: '10px', borderRadius: '6px', marginBottom: '10px' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#991b1b', marginBottom: '6px' }}>
                    👑 Tambah Master Kecamatan Baru:
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      placeholder="Nama kecamatan baru..."
                      className="event-input-box"
                      style={{ height: '36px', fontSize: '0.85rem' }}
                      value={tambahKecamatanBaruInput}
                      onChange={(e) => setTambahKecamatanBaruInput(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={handleTambahKecamatan}
                      style={{ background: '#8b1e1e', color: '#fff', border: 'none', padding: '0 14px', borderRadius: '6px', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                    >
                      Simpan
                    </button>
                  </div>
                </div>
              )}

              {/* Dropdown Kecamatan - Staf Hanya Memilih Dari Pilihan Yang Tersedia */}
              <select
                className="event-input-box"
                value={formGPM.kecamatan}
                onChange={(e) => setFormGPM({ ...formGPM, kecamatan: e.target.value })}
              >
                {daftarKecamatan.map((kec, idx) => (
                  <option key={idx} value={kec}>{kec}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>
                Tanggal Pelaksanaan
              </label>
              <input
                type="date"
                required
                className="event-input-box"
                value={formGPM.tanggal}
                onChange={(e) => setFormGPM({ ...formGPM, tanggal: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: '130px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>
                  Jam Mulai (WITA)
                </label>
                <input
                  type="time"
                  required
                  className="event-input-box"
                  value={formGPM.jam_mulai}
                  onChange={(e) => {
                    const jamMulaiBaru = e.target.value;
                    setFormGPM((prev) => ({
                      ...prev,
                      jam_mulai: jamMulaiBaru,
                      batas_hadir: batasHadirManual
                        ? prev.batas_hadir
                        : jadwalGPMService.saranBatasHadirForm(jamMulaiBaru, prev.jam_selesai, 60)
                    }));
                  }}
                />
              </div>
              <div style={{ flex: 1, minWidth: '130px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>
                  Jam Selesai (Tutup Otomatis WITA)
                </label>
                <input
                  type="time"
                  required
                  className="event-input-box"
                  value={formGPM.jam_selesai}
                  onChange={(e) => {
                    const jamSelesaiBaru = e.target.value;
                    setFormGPM((prev) => {
                      const batasSaatIni = prev.batas_hadir;
                      const masihValid = batasHadirManual && batasSaatIni && batasSaatIni > prev.jam_mulai && batasSaatIni <= jamSelesaiBaru;
                      return {
                        ...prev,
                        jam_selesai: jamSelesaiBaru,
                        batas_hadir: masihValid
                          ? batasSaatIni
                          : jadwalGPMService.saranBatasHadirForm(prev.jam_mulai, jamSelesaiBaru, 60)
                      };
                    });
                  }}
                />
              </div>
            </div>

            {/* // Modul: Pengaturan Batas Hadir Tiket Daring (100% Mengikuti Input Manual Petugas) */}
            {formGPM.mode_pendaftaran !== 'langsung' && (
              <div className="form-field-full gpm-batas-config-card">
                <div className="gpm-batas-config-top">
                  <div className="gpm-batas-config-copy">
                    <label htmlFor="input-batas-hadir-web" className="gpm-batas-config-label">
                      ⏱️ Batas Hadir &amp; Tutup Pendaftaran Daring (WITA)
                    </label>
                    <p className="gpm-batas-config-desc">
                      Sistem <strong>100% mengikuti jam manual yang Anda atur di sini</strong>; sebelum jam ini, warga bebas mendaftar daring &amp; tiket QR dilindungi, dan lewat jam ini pendaftaran daring ditutup serta tiket yang belum hadir dialihkan ke warga lokal di lokasi.
                    </p>
                  </div>
                  <div className="gpm-batas-config-input-wrap">
                    <input
                      id="input-batas-hadir-web"
                      type="time"
                      required
                      className="event-input-box"
                      value={formGPM.batas_hadir || ''}
                      onChange={(e) => {
                        setBatasHadirManual(true);
                        setFormGPM((prev) => ({ ...prev, batas_hadir: e.target.value }));
                      }}
                    />
                  </div>
                </div>
                <div className="gpm-batas-quick-presets">
                  <span>Pilih cepat:</span>
                  <button
                    type="button"
                    className="gpm-batas-preset-btn"
                    onClick={() => {
                      setBatasHadirManual(true);
                      setFormGPM((prev) => ({
                        ...prev,
                        batas_hadir: jadwalGPMService.saranBatasHadirForm(prev.jam_mulai, prev.jam_selesai, 60)
                      }));
                    }}
                  >
                    1 Jam Sebelum Tutup ({jadwalGPMService.saranBatasHadirForm(formGPM.jam_mulai, formGPM.jam_selesai, 60)})
                  </button>
                  <button
                    type="button"
                    className="gpm-batas-preset-btn"
                    onClick={() => {
                      setBatasHadirManual(true);
                      setFormGPM((prev) => ({
                        ...prev,
                        batas_hadir: jadwalGPMService.saranBatasHadirForm(prev.jam_mulai, prev.jam_selesai, 120)
                      }));
                    }}
                  >
                    2 Jam Sebelum Tutup ({jadwalGPMService.saranBatasHadirForm(formGPM.jam_mulai, formGPM.jam_selesai, 120)})
                  </button>
                  <button
                    type="button"
                    className="gpm-batas-preset-btn"
                    onClick={() => {
                      setBatasHadirManual(true);
                      setFormGPM((prev) => ({
                        ...prev,
                        batas_hadir: jadwalGPMService.normalisasiJam(prev.jam_selesai, '15:00')
                      }));
                    }}
                  >
                    Sampai Acara Selesai ({jadwalGPMService.normalisasiJam(formGPM.jam_selesai, '15:00')})
                  </button>
                </div>
              </div>
            )}

            {/* PETA PENENTU TITIK LOKASI INTERAKTIF (KLIK LANGSUNG DI PETA — TANPA PRESET PASAR) */}
            <div className="form-field-full">
              <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 800, color: '#8b1e1e', marginBottom: '4px' }}>
                🗺️ Titik Lokasi Peta Acara GPM (Klik Langsung di Peta):
              </label>
              <p style={{ margin: '0 0 10px 0', fontSize: '0.82rem', color: '#555' }}>
                Klik titik lokasi pelaksanaan GPM (kantor kelurahan/kecamatan, lapangan, atau ruang publik) langsung pada peta Kota Manado di bawah ini.
              </p>

              <div style={{ height: '300px', width: '100%', borderRadius: '10px', overflow: 'hidden', border: '2px solid #8b1e1e', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
                <MapContainer
                  center={[formGPM.latitude || 1.4883, formGPM.longitude || 124.8436]}
                  zoom={13}
                  style={{ height: '100%', width: '100%' }}
                >
                  <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; OpenStreetMap'
                  />
                  <PenentuTitikPeta
                    posisi={[formGPM.latitude, formGPM.longitude]}
                    onPilihTitik={(lat, lng) => {
                      setFormGPM(prev => ({ ...prev, latitude: lat, longitude: lng }));
                    }}
                  />
                </MapContainer>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginTop: '8px', fontSize: '0.82rem', color: '#555' }}>
                <span>
                  📍 Titik Terpilih: <strong>{formGPM.latitude.toFixed(5)}, {formGPM.longitude.toFixed(5)}</strong>
                </span>
                <span style={{ color: '#8b1e1e', fontWeight: 600 }}>
                  ✓ Titik koordinat tersimpan otomatis saat peta diklik
                </span>
              </div>
            </div>

            {/* // Modul: Baris Pengaturan Kuota, Mode Pendaftaran & Mekanisme Penerima (Grid Responsif) */}
            <div className="form-field-full gpm-config-three-grid">
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>
                  Kuota Maksimal Antrean Warga
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  className="event-input-box"
                  value={formGPM.kuota_maksimal}
                  onChange={(e) => setFormGPM({ ...formGPM, kuota_maksimal: parseInt(e.target.value, 10) || 0 })}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>
                  Mode Pendaftaran Warga
                </label>
                <select
                  className="event-input-box"
                  value={formGPM.mode_pendaftaran}
                  onChange={(e) => {
                    const modeBaru = e.target.value;
                    setFormGPM((prev) => ({
                      ...prev,
                      mode_pendaftaran: modeBaru,
                      batas_hadir:
                        modeBaru === 'langsung'
                          ? ''
                          : (prev.batas_hadir || jadwalGPMService.saranBatasHadirForm(prev.jam_mulai, prev.jam_selesai, 60))
                    }));
                  }}
                >
                  {daftarModePendaftaran.map((m) => (
                    <option key={m.kode} value={m.kode}>{m.label}</option>
                  ))}
                </select>
                <small className="gpm-mode-helper-note">
                  {jadwalGPMService.ambilInfoModePendaftaran(formGPM.mode_pendaftaran).deskripsi}
                </small>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>
                  Mekanisme Hitungan Penerima
                </label>
                <select
                  className="event-input-box"
                  value={formGPM.mode_penerima}
                  onChange={(e) => setFormGPM({ ...formGPM, mode_penerima: e.target.value })}
                >
                  <option value="individu">👤 Per Individu (1 NIK = 1 Antrean)</option>
                  <option value="keluarga">👨‍👩‍👧‍👦 Per Keluarga (1 KK = 1 Antrean)</option>
                </select>
              </div>
            </div>

            {/* // Modul: Pemilih Komoditas Pangan GPM Terstruktur, Berkategori & Responsif (Full Width) */}
            <div className="form-field-full">
              <div className="gpm-kom-picker-card">
                <div className="gpm-kom-picker-header">
                  <div>
                    <label className="gpm-kom-picker-title">
                      🌾 Komoditas Pangan yang Disediakan
                    </label>
                    <p className="gpm-kom-picker-sub">
                      Pilih komoditas dari Master Data Harga Pangan. Gunakan pencarian atau tab kategori agar lebih cepat.
                    </p>
                  </div>
                  <div className="gpm-kom-picker-actions">
                    <span className="gpm-kom-count-pill">
                      {daftarKomoditasTerpilih.length} / {daftarKomoditasMaster.length} dipilih
                    </span>
                    <button
                      type="button"
                      className="gpm-kom-act-btn is-staple"
                      onClick={handlePilihBahanPokokKomoditas}
                    >
                      ⭐ Bahan Pokok
                    </button>
                    <button
                      type="button"
                      className="gpm-kom-act-btn is-all"
                      onClick={handlePilihSemuaKomoditas}
                    >
                      ✓ Pilih Semua
                    </button>
                    {daftarKomoditasTerpilih.length > 0 && (
                      <button
                        type="button"
                        className="gpm-kom-act-btn is-clear"
                        onClick={handleKosongkanKomoditas}
                      >
                        ✕ Kosongkan
                      </button>
                    )}
                  </div>
                </div>

                {/* Ringkasan Chip Terpilih (Ringkas & Ber-scroll, Tidak Merusak Tata Letak) */}
                {daftarKomoditasTerpilih.length > 0 && (
                  <div className="gpm-kom-selected-strip">
                    {daftarKomoditasTerpilih.map((k, idx) => (
                      <span key={idx} className="gpm-kom-selected-chip">
                        <span>✓ {k}</span>
                        <button
                          type="button"
                          onClick={() => handleToggleKomoditas(k)}
                          aria-label={`Hapus ${k}`}
                          title="Hapus komoditas"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Pencarian + Tab Filter Kategori */}
                <div className="gpm-kom-toolbar">
                  <div className="gpm-kom-search-wrap">
                    <input
                      type="text"
                      className="gpm-kom-search-input"
                      placeholder="🔍 Cari komoditas (misal: Beras SPHP, Minyakita, Telur, Cabai)..."
                      value={cariKomoditasGPM}
                      onChange={(e) => setCariKomoditasGPM(e.target.value)}
                    />
                    {cariKomoditasGPM && (
                      <button
                        type="button"
                        className="gpm-kom-search-clear"
                        onClick={() => setCariKomoditasGPM('')}
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  <div className="gpm-kom-cat-pills">
                    {daftarKategoriKomoditasGPM.map((kat) => (
                      <button
                        key={kat}
                        type="button"
                        className={`gpm-kom-cat-pill ${kategoriKomoditasGPM === kat ? 'active' : ''}`}
                        onClick={() => setKategoriKomoditasGPM(kat)}
                      >
                        {kat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Grid Checklist Komoditas Responsif */}
                {daftarKomoditasTersaring.length === 0 ? (
                  <div className="gpm-kom-empty">
                    Tidak ada komoditas yang cocok dengan pencarian &ldquo;{cariKomoditasGPM}&rdquo;.
                  </div>
                ) : (
                  <div className="gpm-kom-checklist-grid">
                    {daftarKomoditasTersaring.map((item) => {
                      const isChecked = daftarKomoditasTerpilih.includes(item.label);
                      return (
                        <label
                          key={item.label}
                          className={`gpm-kom-check-item ${isChecked ? 'is-checked' : ''}`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleKomoditas(item.label)}
                          />
                          <div className="gpm-kom-check-text">
                            <span className="gpm-kom-check-name">{item.nama}</span>
                            <span className="gpm-kom-check-meta">
                              {item.satuan} · {item.kategori}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="form-field-full">
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>
                Deskripsi / Keterangan Acara
              </label>
              <textarea
                rows="3"
                placeholder="Catatan pelaksanaan, petunjuk bagi warga, dsb..."
                className="event-input-box"
                value={formGPM.deskripsi}
                onChange={(e) => setFormGPM({ ...formGPM, deskripsi: e.target.value })}
              />
            </div>

            <div className="form-field-full">
              <button
                type="submit"
                style={{
                  background: '#8b1e1e',
                  color: '#ffffff',
                  border: 'none',
                  padding: '14px 24px',
                  borderRadius: '8px',
                  fontWeight: 800,
                  fontSize: '1rem',
                  cursor: 'pointer'
                }}
                disabled={sedangSimpanAcara}
              >
                {sedangSimpanAcara ? 'Menyimpan...' : '📍 Terbitkan Lokasi & Jadwal GPM ke Peta Publik'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL LIHAT DETAIL & ANTREAN RIWAYAT GPM */}
      {modalRiwayatDetail.buka && modalRiwayatDetail.acara && (
        <div className="modal-overlay-backdrop" onClick={() => setModalRiwayatDetail({ buka: false, acara: null, pendaftar: [] })}>
          <div className="modal-history-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-history-header">
              <div>
                <span className="badge-closed-tag" style={{ marginBottom: '4px' }}>Arsip Selesai</span>
                <h3 style={{ margin: '4px 0', fontSize: '1.2rem', color: '#0f172a' }}>
                  {modalRiwayatDetail.acara.nama_acara}
                </h3>
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b' }}>
                  📍 {modalRiwayatDetail.acara.lokasi} · 📅 {modalRiwayatDetail.acara.tanggal}
                </p>
              </div>
              <button
                type="button"
                className="btn-close-modal"
                onClick={() => setModalRiwayatDetail({ buka: false, acara: null, pendaftar: [] })}
              >
                ✕
              </button>
            </div>

            <div className="modal-history-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#334155' }}>
                  Daftar Pendaftar Warga ({modalRiwayatDetail.pendaftar.length} orang)
                </span>
                <button
                  type="button"
                  className="btn-export-csv"
                  onClick={() => gpmService.eksporKeExcel(modalRiwayatDetail.acara, modalRiwayatDetail.pendaftar, infoPenandatanganResmi)}
                >
                  📊 Unduh Excel (.xlsx)
                </button>
              </div>

              <div style={{ maxHeight: '360px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                <table className="pendaftar-data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '70px' }}>No.</th>
                      <th>Nama Warga & NIK</th>
                      <th>Jalur</th>
                      <th>No. WhatsApp</th>
                      <th>Kode Tiket</th>
                      <th>Status Kehadiran</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modalRiwayatDetail.pendaftar.length === 0 ? (
                      <tr>
                        <td colSpan="6" style={{ textAlign: 'center', padding: '24px', color: '#94a3b8' }}>
                          Tidak ada rekaman pendaftar pada acara ini.
                        </td>
                      </tr>
                    ) : (
                      modalRiwayatDetail.pendaftar.map((p, idx) => {
                        const parsed = gpmService.parseDataPendaftar(p);
                        const isHadir = String(parsed.status_kehadiran || '').toLowerCase() === 'hadir';
                        const isHangus = String(parsed.status_kehadiran || '').toLowerCase() === 'hangus';
                        return (
                          <tr key={p.id || idx} style={isHangus ? { background: '#fff5f5', opacity: 0.8 } : undefined}>
                            <td style={{ fontWeight: 700, color: isHangus ? '#94a3b8' : '#8b1e1e' }}>
                              #{String(parsed.nomor_antrean || idx + 1).padStart(3, '0')}
                            </td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{parsed.nama_bersih}</div>
                              <div style={{ fontSize: '0.78rem', color: '#64748b' }}>NIK: {parsed.nik || '-'}</div>
                            </td>
                            <td>
                              <span className={parsed.jalur_pendaftaran === 'Langsung' ? 'badge-jalur-langsung' : 'badge-jalur-daring'}>
                                {parsed.jalur_pendaftaran}
                              </span>
                            </td>
                            <td>{parsed.nomor_telepon || '-'}</td>
                            <td><code>{parsed.kode_barcode}</code></td>
                            <td>
                              <span className={`badge-status-attend ${isHadir ? 'hadir' : isHangus ? 'hangus' : 'menunggu'}`}>
                                {isHadir ? '✓ Hadir' : isHangus ? '✕ Hangus' : 'Menunggu'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="modal-history-footer">
              <button
                type="button"
                className="btn-close-secondary"
                onClick={() => setModalRiwayatDetail({ buka: false, acara: null, pendaftar: [] })}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH PENDAFTAR MANUAL (DI TEMPAT / WALK-IN TANPA HP) */}
      {modalTambahManual.buka && (
        <div className="modal-overlay-backdrop" onClick={() => setModalTambahManual(prev => ({ ...prev, buka: false }))}>
          <div className="modal-history-content" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-history-header">
              <div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#1e293b' }}>
                  ➕ Pendaftaran Manual di Lokasi GPM
                </h3>
                <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: '#64748b' }}>
                  Layanan petugas untuk warga yang hadir di tempat tanpa membawa ponsel
                </p>
              </div>
              <button
                type="button"
                className="btn-close-modal"
                onClick={() => setModalTambahManual(prev => ({ ...prev, buka: false }))}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSimpanPendaftarManual}>
              <div className="modal-history-body" style={{ padding: '20px' }}>
                {modalTambahManual.pesanError && (
                  <div style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.88rem' }}>
                    ⚠️ {modalTambahManual.pesanError}
                  </div>
                )}

                <div style={{ marginBottom: '14px' }}>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '0.85rem', marginBottom: '6px', color: '#334155' }}>
                    Lokasi Kegiatan GPM <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  {modeTampilan === 'kelola-acara' && acaraSedangDikelola ? (
                    <div style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '0.88rem', fontWeight: 700, color: '#0f172a' }}>
                      🔒 {acaraSedangDikelola.nama_acara} ({acaraSedangDikelola.lokasi})
                    </div>
                  ) : (
                    <select
                      style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                      value={modalTambahManual.acaraId}
                      onChange={(e) => setModalTambahManual(prev => ({ ...prev, acaraId: e.target.value }))}
                      required
                    >
                      {daftarAcara.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.nama_acara} ({a.lokasi})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div style={{ marginBottom: '14px' }}>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '0.85rem', marginBottom: '6px', color: '#334155' }}>
                    Nomor Induk Kependudukan (NIK) <span style={{ color: '#ef4444' }}>* (Wajib 16 Digit)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={16}
                    required
                    placeholder="Contoh: 7171012345678901"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                    value={modalTambahManual.nik}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9]/g, '').slice(0, 16);
                      setModalTambahManual(prev => ({ ...prev, nik: val }));
                    }}
                  />
                  <small style={{ color: modalTambahManual.nik.length === 16 ? '#16a34a' : '#64748b', fontSize: '0.78rem', display: 'block', marginTop: '4px' }}>
                    {modalTambahManual.nik.length}/16 digit {modalTambahManual.nik.length > 0 && modalTambahManual.nik.length < 16 && `(Kurang ${16 - modalTambahManual.nik.length} digit)`}
                  </small>
                </div>

                <div style={{ marginBottom: '14px' }}>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '0.85rem', marginBottom: '6px', color: '#334155' }}>
                    Nama Lengkap Warga <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Masukkan nama lengkap warga"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                    value={modalTambahManual.nama}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^a-zA-Z\s'.]/g, '');
                      setModalTambahManual(prev => ({ ...prev, nama: val }));
                    }}
                  />
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '0.85rem', marginBottom: '6px', color: '#334155' }}>
                    Nomor Telepon / WhatsApp <span style={{ color: '#64748b', fontWeight: 400 }}>(Opsional)</span>
                  </label>
                  <input
                    type="tel"
                    placeholder="Contoh: 081234567890 (Boleh kosong)"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                    value={modalTambahManual.telepon}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9]/g, '').slice(0, 15);
                      setModalTambahManual(prev => ({ ...prev, telepon: val }));
                    }}
                  />
                </div>

                {(() => {
                  const acaraDipilihModal = daftarAcara.find((a) => String(a.id) === String(modalTambahManual.acaraId));
                  if (String(acaraDipilihModal?.mode_penerima || 'individu').toLowerCase() !== 'keluarga') return null;
                  return (
                    <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', padding: '12px', marginBottom: '16px' }}>
                      <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#1e40af', marginBottom: '10px' }}>
                        👨‍👩‍👧‍👦 Acara GPM Berbasis Keluarga (1 KK = 1 Antrean)
                      </div>
                      <div style={{ marginBottom: '10px' }}>
                        <label style={{ display: 'block', fontWeight: 700, fontSize: '0.82rem', marginBottom: '4px', color: '#1e3a8a' }}>
                          Nomor Kartu Keluarga (KK - 16 Digit) <span style={{ fontWeight: 400, color: '#475569' }}>(Opsional di lokasi, jika diisi wajib 16 digit)</span>
                        </label>
                        <input
                          type="text"
                          maxLength={16}
                          placeholder="16 digit Nomor KK"
                          style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #93c5fd', fontSize: '0.88rem', background: '#ffffff' }}
                          value={modalTambahManual.no_kk}
                          onChange={(e) => {
                            const val = e.target.value.replace(/[^0-9]/g, '').slice(0, 16);
                            setModalTambahManual(prev => ({ ...prev, no_kk: val }));
                          }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontWeight: 700, fontSize: '0.82rem', marginBottom: '4px', color: '#1e3a8a' }}>
                          Jumlah Anggota Keluarga
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #93c5fd', fontSize: '0.88rem', background: '#ffffff' }}
                          value={modalTambahManual.jumlah_anggota}
                          onChange={(e) => setModalTambahManual(prev => ({ ...prev, jumlah_anggota: Math.max(1, parseInt(e.target.value, 10) || 1) }))}
                        />
                      </div>
                    </div>
                  );
                })()}

                <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600, color: '#334155' }}>
                    <input
                      type="checkbox"
                      checked={modalTambahManual.langsungHadir}
                      onChange={(e) => setModalTambahManual(prev => ({ ...prev, langsungHadir: e.target.checked }))}
                    />
                    <span>Langsung Tandai Hadir & Verifikasi (Siap Terima Pangan)</span>
                  </label>
                </div>
              </div>

              <div className="modal-history-footer">
                <button
                  type="button"
                  className="btn-close-secondary"
                  onClick={() => setModalTambahManual(prev => ({ ...prev, buka: false }))}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn-tambah-manual"
                  disabled={modalTambahManual.sedangKirim}
                >
                  {modalTambahManual.sedangKirim ? 'Menyimpan...' : '💾 Simpan & Daftarkan Warga'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* // Modul: Modal Atur Kuota, Batas Hadir Daring & Mode Pendaftaran (Khusus Kepala Bidang & Superadmin) */}
      {modalUbahKuota.buka && modalUbahKuota.acara && (
        <div
          className="modal-overlay-backdrop"
          onClick={() => setModalUbahKuota({ buka: false, acara: null, kuotaBaru: '', batasHadirBaru: '', modePendaftaranBaru: 'keduanya', sedangSimpan: false, pesanError: '' })}
        >
          <div className="modal-history-content" style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-history-header">
              <div>
                <h3 style={{ margin: 0, fontSize: '1.12rem', color: '#1e293b' }}>🔧 Atur Kuota &amp; Jadwal Daring GPM</h3>
                <p style={{ margin: '4px 0 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                  {modalUbahKuota.acara.nama_acara} ({modalUbahKuota.acara.jam_mulai}–{modalUbahKuota.acara.jam_selesai} WITA)
                </p>
              </div>
              <button
                type="button"
                className="btn-close-modal"
                onClick={() => setModalUbahKuota({ buka: false, acara: null, kuotaBaru: '', batasHadirBaru: '', modePendaftaranBaru: 'keduanya', sedangSimpan: false, pesanError: '' })}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSimpanUbahKuota}>
              <div className="modal-history-body" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.84rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                  <div>Warga terdaftar: <strong>{modalUbahKuota.acara.antrean_terisi || 0}</strong></div>
                  <div>Kuota saat ini: <strong>{modalUbahKuota.acara.kuota_maksimal}</strong></div>
                  <div>Jam Acara: <strong>{modalUbahKuota.acara.jam_mulai}–{modalUbahKuota.acara.jam_selesai}</strong></div>
                  <div>Batas Daring: <strong>{modalUbahKuota.acara.batas_hadir || modalUbahKuota.acara.jam_selesai} WITA</strong></div>
                </div>

                {modalUbahKuota.pesanError && (
                  <div style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', padding: '10px 12px', borderRadius: '8px', fontSize: '0.84rem' }}>
                    ⚠️ {modalUbahKuota.pesanError}
                  </div>
                )}

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '6px', color: '#334155' }}>
                    Kuota Maksimal Baru (Min. {Math.max(1, modalUbahKuota.acara.antrean_terisi || 0)})
                  </label>
                  <input
                    type="number"
                    min={Math.max(1, modalUbahKuota.acara.antrean_terisi || 0)}
                    required
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '1rem', fontWeight: 700, boxSizing: 'border-box' }}
                    value={modalUbahKuota.kuotaBaru}
                    onChange={(e) => setModalUbahKuota(prev => ({ ...prev, kuotaBaru: e.target.value }))}
                  />

                  <div style={{ display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
                    {[25, 50, 100].map((tambah) => (
                      <button
                        key={tambah}
                        type="button"
                        onClick={() =>
                          setModalUbahKuota((prev) => ({
                            ...prev,
                            kuotaBaru: String((parseInt(prev.kuotaBaru, 10) || prev.acara.kuota_maksimal || 0) + tambah)
                          }))
                        }
                        style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '5px 10px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
                      >
                        +{tambah} Kuota
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '0.84rem', marginBottom: '6px', color: '#334155' }}>
                    Mode Pendaftaran Warga
                  </label>
                  <select
                    className="event-input-box"
                    value={modalUbahKuota.modePendaftaranBaru}
                    onChange={(e) => setModalUbahKuota((prev) => ({ ...prev, modePendaftaranBaru: e.target.value }))}
                  >
                    {daftarModePendaftaran.map((m) => (
                      <option key={m.kode} value={m.kode}>{m.label}</option>
                    ))}
                  </select>
                </div>

                {modalUbahKuota.modePendaftaranBaru !== 'langsung' && (
                  <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: '12px', borderRadius: '8px' }}>
                    <label style={{ display: 'block', fontWeight: 800, fontSize: '0.84rem', marginBottom: '6px', color: '#92400e' }}>
                      ⏱️ Batas Hadir &amp; Tutup Pendaftaran Daring (WITA)
                    </label>
                    <input
                      type="time"
                      required
                      className="event-input-box"
                      value={modalUbahKuota.batasHadirBaru || ''}
                      onChange={(e) => setModalUbahKuota((prev) => ({ ...prev, batasHadirBaru: e.target.value }))}
                    />
                    <small style={{ display: 'block', marginTop: '6px', fontSize: '0.75rem', color: '#78350f' }}>
                      Isi antara <strong>{modalUbahKuota.acara.jam_mulai}</strong> sampai maksimal <strong>{modalUbahKuota.acara.jam_selesai} WITA</strong>.
                    </small>
                  </div>
                )}
              </div>

              <div className="modal-history-footer">
                <button
                  type="button"
                  className="btn-close-secondary"
                  onClick={() => setModalUbahKuota({ buka: false, acara: null, kuotaBaru: '', batasHadirBaru: '', modePendaftaranBaru: 'keduanya', sedangSimpan: false, pesanError: '' })}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn-tambah-manual"
                  disabled={modalUbahKuota.sedangSimpan}
                  style={{ background: '#1d4ed8' }}
                >
                  {modalUbahKuota.sedangSimpan ? 'Menyimpan...' : '💾 Simpan Pengaturan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
