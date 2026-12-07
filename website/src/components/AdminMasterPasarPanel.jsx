// ===================================================================================
// Modul Panel Admin Kelola Master Pasar & Titik Lokasi Peta Interaktif (Website)
// Fungsi: Memungkinkan Admin & Superadmin menambah, mengedit, dan menghapus pasar
//         resmi Kota Manado di tabel master_pasar lengkap dengan titik peta Leaflet
//         (klik peta / geser pin -> alamat & kecamatan terisi otomatis via
//         GeocodingService, pencarian nama tempat 2 arah di peta, serta input manual).
// ===================================================================================

import React, { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { masterDataService } from '../services/MasterDataService';
import { geocodingService } from '../services/GeocodingService';
// // Modul: Layanan Paginasi & Filter Ringkas Direktori Master Pasar (OOP)
import { paginasiAdminService } from '../services/PaginasiAdminService';
import './AdminMasterPasarPanel.css';

const ikonPinTerpilih = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [26, 42],
  iconAnchor: [13, 42],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const ikonPasarLain = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [21, 34],
  iconAnchor: [10, 34],
  popupAnchor: [1, -28],
  shadowSize: [34, 34]
});

function PenentuTitikPasar({ posisi, onPilihTitik, targetTerbang }) {
  const map = useMap();

  useEffect(() => {
    if (targetTerbang && targetTerbang.length === 2) {
      map.flyTo(targetTerbang, 16, { duration: 0.65 });
    }
  }, [targetTerbang, map]);

  useMapEvents({
    click(e) {
      onPilihTitik(e.latlng.lat, e.latlng.lng);
    }
  });

  if (!posisi) return null;

  return (
    <Marker
      position={posisi}
      icon={ikonPinTerpilih}
      draggable={true}
      eventHandlers={{
        dragend(e) {
          const latlng = e.target.getLatLng();
          onPilihTitik(latlng.lat, latlng.lng);
        }
      }}
    >
      <Popup>
        <strong>📍 Titik Lokasi Pasar</strong>
        <br />
        Lat: {posisi[0].toFixed(6)}
        <br />
        Lng: {posisi[1].toFixed(6)}
        <br />
        <small>Geser penanda atau klik titik lain di peta untuk ubah</small>
      </Popup>
    </Marker>
  );
}

const FORM_AWAL = {
  nama_pasar: '',
  kecamatan: '',
  alamat: '',
  latitude: '',
  longitude: ''
};

export default function AdminMasterPasarPanel({
  daftarPasarLengkap = [],
  daftarKecamatan = [],
  onDataBerubah,
  onPesanSukses
}) {
  const [modeEditPasar, setModeEditPasar] = useState(null); // objek pasar lama atau null
  const [form, setForm] = useState(FORM_AWAL);
  const [sedangSimpan, setSedangSimpan] = useState(false);
  const [pesanError, setPesanError] = useState('');
  const [cariDaftarPasar, setCariDaftarPasar] = useState('');
  const [filterKecPasar, setFilterKecPasar] = useState('Semua');
  const [filterStatusPeta, setFilterStatusPeta] = useState('semua');
  const [halamanPasar, setHalamanPasar] = useState(1);

  // State Reverse Geocode & Pencarian 2 Arah di Peta
  const [sedangAutoAlamat, setSedangAutoAlamat] = useState(false);
  const [infoGeocode, setInfoGeocode] = useState('');
  const [kataCariPeta, setKataCariPeta] = useState('');
  const [sedangCariPeta, setSedangCariPeta] = useState(false);
  const [hasilCariPeta, setHasilCariPeta] = useState([]);
  const [targetTerbang, setTargetTerbang] = useState(null);

  const posisiPin = useMemo(() => {
    if (geocodingService.punyaKoordinatValid(form.latitude, form.longitude)) {
      return [Number(form.latitude), Number(form.longitude)];
    }
    return null;
  }, [form.latitude, form.longitude]);

  const pasarLainBertitik = useMemo(() => {
    return (Array.isArray(daftarPasarLengkap) ? daftarPasarLengkap : []).filter((p) => {
      if (!p.punyaKoordinat) return false;
      if (modeEditPasar && (String(p.id) === String(modeEditPasar.id) || p.nama_pasar === modeEditPasar.nama_pasar)) {
        return false;
      }
      return true;
    });
  }, [daftarPasarLengkap, modeEditPasar]);

  const resetForm = () => {
    setModeEditPasar(null);
    setForm(FORM_AWAL);
    setPesanError('');
    setInfoGeocode('');
    setHasilCariPeta([]);
    setKataCariPeta('');
  };

  // Saat Admin klik titik atau menggeser pin di peta -> isi koordinat & auto-isi alamat + kecamatan
  const handlePilihTitikPeta = async (lat, lng) => {
    const latStr = Number(lat).toFixed(6);
    const lngStr = Number(lng).toFixed(6);
    setForm((prev) => ({
      ...prev,
      latitude: latStr,
      longitude: lngStr
    }));
    setHasilCariPeta([]);
    setSedangAutoAlamat(true);
    setInfoGeocode('⏳ Mengambil alamat otomatis dari peta...');

    const res = await geocodingService.reverseGeocode(lat, lng, daftarKecamatan);
    setSedangAutoAlamat(false);
    if (res.sukses) {
      setForm((prev) => ({
        ...prev,
        alamat: res.alamat || prev.alamat,
        kecamatan: res.kecamatan || prev.kecamatan
      }));
      setInfoGeocode('✅ Alamat otomatis terisi (tetap dapat Anda sunting manual jika perlu).');
    } else {
      setInfoGeocode(`ℹ️ ${res.pesan || 'Silakan lengkapi alamat secara manual.'}`);
    }
  };

  // Pencarian 2 arah: ketik nama pasar/jalan -> peta loncat & auto-isi alamat
  const handleCariDiPeta = async (e) => {
    if (e) e.preventDefault();
    const q = kataCariPeta.trim() || form.nama_pasar.trim();
    if (q.length < 2) {
      setInfoGeocode('Masukkan minimal 2 huruf nama pasar atau jalan untuk dicari di peta.');
      return;
    }
    setSedangCariPeta(true);
    setInfoGeocode('🔍 Mencari titik lokasi di sekitar Kota Manado...');
    const kandidat = await geocodingService.cariLokasiDiManado(q, daftarKecamatan);
    setSedangCariPeta(false);
    setHasilCariPeta(kandidat);
    if (kandidat.length === 0) {
      setInfoGeocode('Lokasi tidak ditemukan di OpenStreetMap — silakan klik langsung titik pasar di peta.');
    } else {
      setInfoGeocode(`Ditemukan ${kandidat.length} lokasi — klik salah satu hasil untuk pasang penanda.`);
    }
  };

  const terapkanHasilCariPeta = (item) => {
    setForm((prev) => ({
      ...prev,
      alamat: item.alamat || prev.alamat,
      kecamatan: item.kecamatan || prev.kecamatan,
      latitude: Number(item.latitude).toFixed(6),
      longitude: Number(item.longitude).toFixed(6)
    }));
    setTargetTerbang([item.latitude, item.longitude]);
    setHasilCariPeta([]);
    setInfoGeocode(`✅ Titik dipindahkan ke "${item.nama}" & alamat otomatis terisi.`);
  };

  const gunakanGpsAdmin = () => {
    if (!navigator.geolocation) {
      alert('Peramban Anda tidak mendukung GPS.');
      return;
    }
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      setInfoGeocode('⚠️ GPS browser diblokir pada alamat HTTP non-localhost. Buka lewat HTTPS atau localhost.');
      return;
    }
    setInfoGeocode('📡 Mengambil koordinat GPS perangkat...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setTargetTerbang([pos.coords.latitude, pos.coords.longitude]);
        handlePilihTitikPeta(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        const pesan = err?.code === 1
          ? 'Izin lokasi ditolak di peramban. Klik ikon gembok/info di bilah alamat untuk mengizinkan Lokasi.'
          : err?.code === 3
            ? 'Waktu pencarian GPS habis. Coba lagi atau ketuk langsung pada peta.'
            : (err?.message || 'Pastikan izin lokasi aktif.');
        setInfoGeocode('Gagal mengambil GPS: ' + pesan);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  };

  const mulaiEditPasar = (pasar) => {
    setModeEditPasar(pasar);
    setForm({
      nama_pasar: pasar.nama_pasar || '',
      kecamatan: pasar.kecamatan || '',
      alamat: pasar.alamat || '',
      latitude: pasar.punyaKoordinat ? String(pasar.latitude) : '',
      longitude: pasar.punyaKoordinat ? String(pasar.longitude) : ''
    });
    setPesanError('');
    setHasilCariPeta([]);
    setKataCariPeta(pasar.nama_pasar || '');
    if (pasar.punyaKoordinat) {
      setTargetTerbang([pasar.latitude, pasar.longitude]);
      setInfoGeocode(`✏️ Mode Ubah "${pasar.nama_pasar}". Geser penanda atau klik peta untuk ubah titik.`);
    } else {
      setInfoGeocode(`✏️ Mode Ubah "${pasar.nama_pasar}". Belum ada titik peta — klik peta atau tombol Cari Lokasi untuk menentukan titik.`);
    }
  };

  const handleSimpanPasar = async (e) => {
    e.preventDefault();
    setPesanError('');
    const nama = form.nama_pasar.trim();
    if (!nama) {
      setPesanError('Nama pasar wajib diisi.');
      return;
    }

    const adaLat = String(form.latitude).trim() !== '';
    const adaLng = String(form.longitude).trim() !== '';
    if (adaLat !== adaLng) {
      setPesanError('Garis Lintang dan Garis Bujur harus diisi berpasangan (atau kosongkan keduanya).');
      return;
    }
    if (adaLat && adaLng && !geocodingService.punyaKoordinatValid(form.latitude, form.longitude)) {
      setPesanError('Format koordinat Lintang / Bujur tidak valid.');
      return;
    }

    setSedangSimpan(true);
    try {
      const payload = {
        nama_pasar: nama,
        kecamatan: form.kecamatan.trim(),
        alamat: form.alamat.trim(),
        latitude: adaLat ? Number(form.latitude) : null,
        longitude: adaLng ? Number(form.longitude) : null
      };

      let terbaru;
      if (modeEditPasar) {
        terbaru = await masterDataService.perbaruiPasar(
          modeEditPasar.id || modeEditPasar.nama_pasar,
          payload,
          modeEditPasar.nama_pasar
        );
        if (onPesanSukses) onPesanSukses(`✅ Pasar "${nama}" beserta titik lokasinya berhasil diperbarui & tampil di publik.`);
      } else {
        terbaru = await masterDataService.tambahPasar(payload);
        if (onPesanSukses) onPesanSukses(`✅ Pasar "${nama}" berhasil disimpan & langsung tampil di menu publik Daftar Pasar.`);
      }

      if (onDataBerubah) onDataBerubah(terbaru);
      resetForm();
    } catch (err) {
      setPesanError(err?.message || 'Gagal menyimpan data pasar ke basis data.');
    } finally {
      setSedangSimpan(false);
    }
  };

  const handleHapusPasar = async (pasar) => {
    if (!window.confirm(`Hapus pasar "${pasar.nama_pasar}" dari Master Pasar & peta publik?`)) return;
    try {
      const terbaru = await masterDataService.hapusPasar(pasar.id || pasar.nama_pasar);
      if (modeEditPasar && (modeEditPasar.id === pasar.id || modeEditPasar.nama_pasar === pasar.nama_pasar)) {
        resetForm();
      }
      if (onDataBerubah) onDataBerubah(terbaru);
      if (onPesanSukses) onPesanSukses(`🗑️ Pasar "${pasar.nama_pasar}" berhasil dihapus dari Master Pasar.`);
    } catch (err) {
      alert(err?.message || 'Gagal menghapus pasar.');
    }
  };

  const jumlahBertitik = daftarPasarLengkap.filter((p) => p.punyaKoordinat).length;

  const daftarPasarTerfilter = useMemo(() => {
    const q = cariDaftarPasar.trim().toLowerCase();
    return (daftarPasarLengkap || []).filter((p) => {
      if (filterKecPasar !== 'Semua' && String(p.kecamatan || '').toLowerCase() !== filterKecPasar.toLowerCase()) {
        return false;
      }
      if (filterStatusPeta === 'bertitik' && !p.punyaKoordinat) return false;
      if (filterStatusPeta === 'belum' && p.punyaKoordinat) return false;
      if (q && !`${p.nama_pasar || ''} ${p.kecamatan || ''} ${p.alamat || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [daftarPasarLengkap, cariDaftarPasar, filterKecPasar, filterStatusPeta]);

  const hasilPaginasiPasar = useMemo(
    () => paginasiAdminService.paginasi(daftarPasarTerfilter, halamanPasar, 6),
    [daftarPasarTerfilter, halamanPasar]
  );

  const nomorHalamanPasar = useMemo(
    () => paginasiAdminService.buatNomorHalaman(hasilPaginasiPasar.halamanAman, hasilPaginasiPasar.totalHalaman),
    [hasilPaginasiPasar.halamanAman, hasilPaginasiPasar.totalHalaman]
  );

  return (
    <div className="amp-panel-card">
      <div className="amp-panel-header">
        <div>
          <h3>🏪 Master Daftar Pasar &amp; Titik Lokasi Peta ({daftarPasarLengkap.length})</h3>
          <p>
            Admin &amp; Superadmin dapat menambah atau mengedit pasar beserta titik lokasinya. Klik titik di peta agar alamat &amp; kecamatan terisi otomatis — begitu disimpan, pasar langsung muncul di menu publik <strong>Daftar Pasar</strong>.
          </p>
        </div>
        <div className="amp-header-stats">
          <span className="amp-stat-chip ok">📍 {jumlahBertitik} Bertitik Peta</span>
          {daftarPasarLengkap.length - jumlahBertitik > 0 && (
            <span className="amp-stat-chip warn">
              ⚠️ {daftarPasarLengkap.length - jumlahBertitik} Belum Ditandai
            </span>
          )}
        </div>
      </div>

      <div className="amp-workspace-grid">
        {/* KIRI: FORM TAMBAH / EDIT + PENCARIAN PETA */}
        <div className="amp-form-col">
          <div className="amp-mode-banner">
            <strong>{modeEditPasar ? `✏️ Mengubah Pasar: ${modeEditPasar.nama_pasar}` : '➕ Tambah Pasar Baru ke Peta Publik'}</strong>
            {modeEditPasar && (
              <button type="button" className="amp-btn-cancel-edit" onClick={resetForm}>
                Batal Ubah
              </button>
            )}
          </div>

          {pesanError && <div className="amp-error-box">⚠️ {pesanError}</div>}

          <form onSubmit={handleSimpanPasar} className="amp-form">
            <div className="amp-field">
              <label>Nama Pasar Resmi <span className="req">*</span></label>
              <input
                type="text"
                required
                placeholder="Contoh: Pasar Bersehati Karombasan"
                className="field-input-box"
                value={form.nama_pasar}
                onChange={(e) => setForm((prev) => ({ ...prev, nama_pasar: e.target.value }))}
              />
            </div>

            <div className="amp-field">
              <label>Kecamatan di Kota Manado</label>
              <select
                className="field-input-box"
                value={form.kecamatan}
                onChange={(e) => setForm((prev) => ({ ...prev, kecamatan: e.target.value }))}
              >
                <option value="">-- Otomatis dari Peta / Pilih Kecamatan --</option>
                {daftarKecamatan.map((kec) => (
                  <option key={kec} value={kec}>
                    Kecamatan {kec}
                  </option>
                ))}
              </select>
            </div>

            <div className="amp-field">
              <label>
                Alamat Lokasi Pasar{' '}
                {sedangAutoAlamat && <span className="amp-loading-tag">⏳ Mengisi otomatis...</span>}
              </label>
              <textarea
                rows="2"
                className="field-input-box amp-textarea"
                placeholder="Klik titik di peta untuk isi otomatis, atau ketik alamat secara manual..."
                value={form.alamat}
                onChange={(e) => setForm((prev) => ({ ...prev, alamat: e.target.value }))}
              />
            </div>

            <div className="amp-coord-row">
              <div className="amp-field">
                <label>Garis Lintang</label>
                <input
                  type="number"
                  step="0.000001"
                  className="field-input-box"
                  placeholder="1.482200"
                  value={form.latitude}
                  onChange={(e) => setForm((prev) => ({ ...prev, latitude: e.target.value }))}
                />
              </div>
              <div className="amp-field">
                <label>Garis Bujur</label>
                <input
                  type="number"
                  step="0.000001"
                  className="field-input-box"
                  placeholder="124.848900"
                  value={form.longitude}
                  onChange={(e) => setForm((prev) => ({ ...prev, longitude: e.target.value }))}
                />
              </div>
            </div>

            <div className="amp-coord-tools">
              <button type="button" className="amp-btn-tool" onClick={gunakanGpsAdmin}>
                📡 Pakai GPS Saya
              </button>
              {posisiPin && (
                <button
                  type="button"
                  className="amp-btn-tool danger"
                  onClick={() => setForm((prev) => ({ ...prev, latitude: '', longitude: '' }))}
                >
                  ✖ Kosongkan Titik
                </button>
              )}
            </div>

            <button type="submit" className="amp-btn-submit" disabled={sedangSimpan}>
              {sedangSimpan
                ? 'Menyimpan ke basis data...'
                : modeEditPasar
                  ? '💾 Simpan Perubahan Pasar & Titik Peta'
                  : '💾 Simpan Pasar Baru ke Peta Publik'}
            </button>
          </form>
        </div>

        {/* KANAN: PETA INTERAKTIF LEAFLET + CARI NAMA LOKASI */}
        <div className="amp-map-col">
          <div className="amp-map-search-row">
            <input
              type="text"
              className="field-input-box"
              placeholder="Cari nama pasar / jalan di Manado (misal: Pasar Bahu)..."
              value={kataCariPeta}
              onChange={(e) => setKataCariPeta(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleCariDiPeta();
                }
              }}
            />
            <button
              type="button"
              className="amp-btn-search-map"
              disabled={sedangCariPeta}
              onClick={handleCariDiPeta}
            >
              {sedangCariPeta ? '...' : '🔍 Cari di Peta'}
            </button>
          </div>

          {hasilCariPeta.length > 0 && (
            <div className="amp-search-results">
              {hasilCariPeta.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="amp-search-result-item"
                  onClick={() => terapkanHasilCariPeta(item)}
                >
                  <strong>📍 {item.nama}</strong>
                  <span>{item.alamat || item.displayName}</span>
                </button>
              ))}
            </div>
          )}

          {infoGeocode && <div className="amp-geocode-status">{infoGeocode}</div>}

          <div className="amp-leaflet-wrap">
            <MapContainer
              center={[geocodingService.pusatManado.lat, geocodingService.pusatManado.lng]}
              zoom={13}
              scrollWheelZoom={true}
              style={{ width: '100%', height: '100%' }}
            >
              <TileLayer
                attribution='&copy; OpenStreetMap &copy; CARTO'
                subdomains="abcd"
                url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
              />
              <PenentuTitikPasar
                posisi={posisiPin}
                onPilihTitik={handlePilihTitikPeta}
                targetTerbang={targetTerbang}
              />

              {/* Tampilkan pin biru pasar lain yang sudah terdaftar sebagai referensi */}
              {pasarLainBertitik.map((p) => (
                <Marker key={p.id || p.nama_pasar} position={[p.latitude, p.longitude]} icon={ikonPasarLain}>
                  <Popup>
                    <strong>🏪 {p.nama_pasar}</strong>
                    <br />
                    <small>{p.alamat || 'Pasar terdaftar'}</small>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
          <p className="amp-map-caption">
            💡 <strong>Klik di mana saja pada peta</strong> (atau geser penanda merah) untuk memasang titik pasar dan mengisi alamat otomatis. Penanda biru adalah pasar lain yang sudah tersimpan.
          </p>
        </div>
      </div>

      {/* DAFTAR SELURUH PASAR TERDAFTAR DI SUPABASE (RINGKAS + FILTER + PAGINASI) */}
      <div className="amp-list-section">
        <div className="amp-list-header-row">
          <h4>
            Daftar Pasar Terdaftar ({daftarPasarTerfilter.length}
            {daftarPasarTerfilter.length !== daftarPasarLengkap.length ? ` dari ${daftarPasarLengkap.length}` : ''})
          </h4>
          <div className="amp-list-filter-controls">
            <input
              type="text"
              className="amp-list-search-input"
              placeholder="🔍 Cari pasar atau alamat..."
              value={cariDaftarPasar}
              onChange={(e) => {
                setCariDaftarPasar(e.target.value);
                setHalamanPasar(1);
              }}
            />
            <select
              className="amp-list-select"
              value={filterKecPasar}
              onChange={(e) => {
                setFilterKecPasar(e.target.value);
                setHalamanPasar(1);
              }}
            >
              <option value="Semua">📍 Semua Kecamatan</option>
              {daftarKecamatan.map((kec) => (
                <option key={kec} value={kec}>Kec. {kec}</option>
              ))}
            </select>
            <select
              className="amp-list-select"
              value={filterStatusPeta}
              onChange={(e) => {
                setFilterStatusPeta(e.target.value);
                setHalamanPasar(1);
              }}
            >
              <option value="semua">🗺️ Semua Status</option>
              <option value="bertitik">📍 Bertitik Peta ({jumlahBertitik})</option>
              <option value="belum">⚠️ Belum Bertitik ({daftarPasarLengkap.length - jumlahBertitik})</option>
            </select>
          </div>
        </div>

        {daftarPasarTerfilter.length === 0 ? (
          <div className="amp-empty-list">
            {daftarPasarLengkap.length === 0
              ? 'Belum ada pasar di tabel master_pasar. Gunakan formulir di atas untuk menambahkan pasar pertama.'
              : 'Tidak ada pasar yang cocok dengan filter pencarian saat ini.'}
          </div>
        ) : (
          <>
            <div className="amp-market-cards">
              {hasilPaginasiPasar.items.map((p) => {
                const sedangDiedit =
                  modeEditPasar &&
                  (String(modeEditPasar.id) === String(p.id) || modeEditPasar.nama_pasar === p.nama_pasar);
                return (
                  <div key={p.id || p.nama_pasar} className={`amp-market-row ${sedangDiedit ? 'editing' : ''}`}>
                    <div className="amp-market-info">
                      <div className="amp-market-title-line">
                        <strong>🏪 {p.nama_pasar}</strong>
                        {p.kecamatan && <span className="amp-kec-tag">Kec. {p.kecamatan}</span>}
                        {p.punyaKoordinat ? (
                          <span className="amp-pin-ok">📍 Peta</span>
                        ) : (
                          <span className="amp-pin-warn">⚠️ Tanpa Pin</span>
                        )}
                      </div>
                      <div className="amp-market-sub">
                        {p.alamat ? p.alamat : 'Alamat belum diisi — klik Ubah untuk mengatur di peta.'}
                      </div>
                      {p.punyaKoordinat && (
                        <div className="amp-market-coord">
                          {p.latitude.toFixed(5)}, {p.longitude.toFixed(5)}
                        </div>
                      )}
                    </div>

                    <div className="amp-market-actions">
                      <button
                        type="button"
                        className="amp-btn-edit"
                        onClick={() => mulaiEditPasar(p)}
                      >
                        ✏️ {p.punyaKoordinat ? 'Ubah' : 'Peta'}
                      </button>
                      <button
                        type="button"
                        className="amp-btn-del"
                        onClick={() => handleHapusPasar(p)}
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {hasilPaginasiPasar.totalHalaman > 1 && (
              <div className="admin-pagination-bar">
                <span className="admin-pagination-info">
                  Menampilkan {hasilPaginasiPasar.indeksMulai}–{hasilPaginasiPasar.indeksAkhir} dari {hasilPaginasiPasar.totalItem} pasar
                </span>
                <div className="admin-pagination-controls">
                  <button
                    type="button"
                    className="admin-page-btn"
                    disabled={hasilPaginasiPasar.halamanAman <= 1}
                    onClick={() => setHalamanPasar((h) => Math.max(1, h - 1))}
                  >
                    ←
                  </button>
                  {nomorHalamanPasar.map((num) => (
                    <button
                      key={num}
                      type="button"
                      className={`admin-page-btn ${hasilPaginasiPasar.halamanAman === num ? 'active' : ''}`}
                      onClick={() => setHalamanPasar(num)}
                    >
                      {num}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="admin-page-btn"
                    disabled={hasilPaginasiPasar.halamanAman >= hasilPaginasiPasar.totalHalaman}
                    onClick={() => setHalamanPasar((h) => Math.min(hasilPaginasiPasar.totalHalaman, h + 1))}
                  >
                    →
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
