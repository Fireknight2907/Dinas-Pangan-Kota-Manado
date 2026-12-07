<template>
  <!-- ===================================================================================
       Modul: Tampilan Publik Daftar Pasar & Peta Sebaran Pasar Kota Manado (Mobile - OOP)
       Fungsi: Menampilkan seluruh pasar resmi dari tabel master_pasar (100% data riil
               Supabase, tanpa dummy) dengan tipografi modern, hero gradien marun,
               sinkronisasi otomatis anti-F5, peta interaktif Leaflet/OSM anti-kedip,
               filter kecamatan, GPS terdekat, rute Google Maps, dan pintasan cek harga.
       =================================================================================== -->
  <div class="m-dp-wrap">
    <!-- Hero Direktori Pasar Resmi (Self-Contained Scoped Styles + Tipografi Modern) -->
    <section class="m-dp-hero">
      <div class="m-dp-hero-top">
        <span class="m-dp-eyebrow">
          <span class="m-dp-live-dot" aria-hidden="true"></span>
          <span>DIREKTORI PASAR RESMI MANADO</span>
        </span>
      </div>

      <h2 class="m-dp-hero-title">Daftar Pasar Kota Manado</h2>
      <p class="m-dp-hero-desc">
        Jelajahi sebaran pasar tradisional resmi binaan Dinas Pangan Kota Manado pada peta interaktif dan pantau harga pangan terkini di setiap pasar.
      </p>

      <div class="m-dp-hero-stats">
        <div class="m-dp-stat-tile">
          <span class="m-dp-stat-num">{{ ringkasanDirektori.totalPasar }}</span>
          <span class="m-dp-stat-lbl">Pasar Resmi</span>
        </div>
        <div class="m-dp-stat-tile">
          <span class="m-dp-stat-num">{{ ringkasanDirektori.totalBertitik }}</span>
          <span class="m-dp-stat-lbl">Bertitik Peta</span>
        </div>
        <div class="m-dp-stat-tile">
          <span class="m-dp-stat-num">{{ ringkasanDirektori.totalKomoditasTerpantau }}</span>
          <span class="m-dp-stat-lbl">Harga Terbit</span>
        </div>
      </div>
    </section>

    <!-- Bar Filter Pencarian, Kecamatan & GPS Terdekat -->
    <section class="m-dp-filter-card" aria-label="Penyaring Daftar Pasar">
      <div class="m-dp-search-row">
        <svg class="m-dp-search-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
          <circle cx="11" cy="11" r="7.5" />
          <path d="M20 20l-3.6-3.6" stroke-linecap="round" />
        </svg>
        <input
          type="text"
          v-model="pencarian"
          placeholder="Cari nama pasar, alamat, atau kecamatan..."
        />
        <button v-if="pencarian" type="button" class="m-dp-clear" aria-label="Hapus pencarian" @click="pencarian = ''">✕</button>
      </div>

      <div class="m-dp-filter-row2">
        <select v-model="kecamatanFilter" class="m-dp-select" aria-label="Filter Kecamatan">
          <option value="Semua">Semua Kecamatan ({{ daftarKecamatanUnik.length }})</option>
          <option v-for="kec in daftarKecamatanUnik" :key="kec" :value="kec">Kec. {{ kec }}</option>
        </select>

        <button
          type="button"
          :class="['m-dp-gps-btn', posisiUser ? 'active' : '']"
          :disabled="sedangCariGPS"
          @click="cariLokasiGPS"
        >
          {{ sedangCariGPS ? '📡 Melacak...' : (posisiUser ? '📍 Terdekat Aktif' : '📍 Urut Terdekat') }}
        </button>
      </div>
    </section>

    <!-- Loading / Error / Kosong / Peta + Daftar -->
    <div v-if="sedangMemuat" class="m-dp-state-box">
      <div class="m-dp-state-icon">⏳</div>
      <strong class="m-dp-state-title">Memuat Direktori Pasar Resmi</strong>
      <p class="m-dp-state-sub">Menarik titik lokasi &amp; data pasar terkini dari basis data...</p>
    </div>

    <div v-else-if="errorMuat" class="m-dp-error-box">
      <p class="m-dp-error-text">⚠️ {{ errorMuat }}</p>
      <button type="button" class="m-dp-retry-btn" @click="muatData(false)">🔄 Muat Ulang</button>
    </div>

    <div v-else-if="daftarPasar.length === 0" class="m-dp-state-box">
      <div class="m-dp-state-icon">🏪</div>
      <strong class="m-dp-state-title">Belum Ada Data Pasar Terdaftar</strong>
      <p class="m-dp-state-sub">
        Pasar yang ditambahkan &amp; disimpan Administrator akan otomatis muncul di sini lengkap dengan titik petanya.
      </p>
    </div>

    <template v-else>
      <!-- Peta Leaflet Interaktif -->
      <section class="m-dp-map-card">
        <div class="m-dp-map-head">
          <div class="m-dp-map-head-left">
            <span class="m-dp-map-title">🗺️ Peta Sebaran Pasar</span>
            <span class="m-dp-map-sub">Ketuk kartu pasar di bawah untuk fokus ke lokasi</span>
          </div>
          <span class="m-dp-map-tag">{{ pasarBertitikPeta.length }}/{{ daftarPasarTampil.length }} Titik</span>
        </div>

        <div id="petaDaftarPasarMobile" class="m-dp-leaflet-box"></div>

        <div v-if="pasarBertitikPeta.length === 0" class="m-dp-map-note">
          ℹ️ Belum ada titik koordinat pada pasar di penyaring ini. Penanda peta akan muncul otomatis setelah Administrator mengatur lokasi di Master Pasar.
        </div>
      </section>

      <!-- Header Ringkas Hasil Daftar Pasar -->
      <div class="m-dp-section-bar">
        <span class="m-dp-section-heading">
          Menampilkan <strong>{{ daftarPasarTampil.length }}</strong> Pasar
        </span>
        <span class="m-dp-section-meta">
          {{ posisiUser ? 'Urut jarak terdekat' : 'Urut abjad A–Z' }}
        </span>
      </div>

      <!-- Daftar Kartu Pasar -->
      <div v-if="daftarPasarTampil.length === 0" class="m-dp-state-box">
        <div class="m-dp-state-icon">🔎</div>
        <strong class="m-dp-state-title">Pasar Tidak Ditemukan</strong>
        <p class="m-dp-state-sub">Tidak ada pasar yang cocok dengan kata kunci "{{ pencarian }}".</p>
      </div>

      <div v-else class="m-dp-cards-stack">
        <article
          v-for="pasar in hasilPaginasiPasar.items"
          :key="pasar.id || pasar.nama_pasar"
          :class="['m-dp-card', pasarTerpilihId === (pasar.id || pasar.nama_pasar) ? 'active' : '']"
          @click="pilihPasar(pasar)"
        >
          <!-- Baris Atas: Monogram + Judul Pasar + Lencana Jarak / Status -->
          <div class="m-dp-card-head">
            <div class="m-dp-avatar" :class="{ active: pasarTerpilihId === (pasar.id || pasar.nama_pasar) }">
              {{ pasar.monogram }}
            </div>

            <div class="m-dp-title-col">
              <h3 class="m-dp-card-title">{{ pasar.nama_pasar }}</h3>
              <div class="m-dp-subtitle-row">
                <span v-if="pasar.kecamatan" class="m-dp-kec-chip">Kec. {{ pasar.kecamatan }}</span>
                <span v-else class="m-dp-kec-chip muted">Kota Manado</span>
                <span v-if="pasar.teksJarak" class="m-dp-dist-chip">🧭 {{ pasar.teksJarak }}</span>
              </div>
            </div>
          </div>

          <!-- Blok Alamat Terstruktur -->
          <div :class="['m-dp-addr-box', pasar.infoAlamat.tersedia ? '' : 'is-fallback']">
            <span class="m-dp-addr-pin" aria-hidden="true">📍</span>
            <p class="m-dp-addr-text">{{ pasar.infoAlamat.teks }}</p>
          </div>

          <!-- Strip Metadata: Koordinat Tabular + Jumlah Komoditas Terpantau -->
          <div class="m-dp-meta-strip">
            <span v-if="pasar.punyaKoordinat" class="m-dp-meta-pill is-coord">
              ✓ {{ pasar.teksKoordinat }}
            </span>
            <span v-else class="m-dp-meta-pill is-warn">
              ⚠️ Titik peta belum diatur
            </span>

            <span :class="['m-dp-meta-pill', pasar.jumlahKomoditas > 0 ? 'is-price' : 'is-empty']">
              🏷️ {{ pasar.jumlahKomoditas > 0 ? `${pasar.jumlahKomoditas} Komoditas` : 'Belum ada harga' }}
            </span>
          </div>

          <!-- Bar Tombol Aksi -->
          <div class="m-dp-actions" @click.stop>
            <a
              :href="geocodingMobileService.bangunUrlGoogleMaps(pasar.latitude, pasar.longitude, pasar.nama_pasar)"
              target="_blank"
              rel="noopener noreferrer"
              class="m-dp-btn-gmaps"
            >
              <span>🧭</span>
              <span>Rute Maps</span>
            </a>
            <button
              type="button"
              class="m-dp-btn-harga"
              @click="emit('lihat-harga-pasar', pasar.nama_pasar)"
            >
              <span>🛒</span>
              <span>Cek Harga ({{ pasar.jumlahKomoditas }})</span>
            </button>
          </div>
        </article>

        <BarPaginasiMobile
          :hasil-paginasi="hasilPaginasiPasar"
          label-satuan="pasar"
          @ganti-halaman="halamanPasarPublik = $event"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
// ===================================================================================
// LOGIKA KOMPONEN DAFTAR PASAR PUBLIK (MOBILE - VUE 3 + LEAFLET + OOP SERVICE)
// ===================================================================================
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';
import L from 'leaflet';
import { masterDataMobileService, type ItemMasterPasar } from '../services/MasterDataService';
import { geocodingMobileService } from '../services/GeocodingService';
import type { ItemHargaPangan } from '../services/HargaPanganService';
// // Modul: Layanan Sinkronisasi Realtime Anti-F5, Format Direktori & Paginasi Pasar (OOP - Mobile)
import { sinkronisasiRealtimeService } from '../services/SinkronisasiRealtimeService';
import { formatDaftarPasarService } from '../services/FormatDaftarPasarService';
import { paginasiAdminMobileService } from '../services/PaginasiAdminService';
import { layananGpsMobileService } from '../services/LayananGpsMobileService';
import { layananPetaLeafletService } from '../services/LayananPetaLeafletService';
import BarPaginasiMobile from './BarPaginasiMobile.vue';

const props = defineProps<{
  daftarHargaTerbit: ItemHargaPangan[];
}>();

const emit = defineEmits<{
  (e: 'lihat-harga-pasar', namaPasar: string): void;
}>();

const daftarPasar = ref<ItemMasterPasar[]>([]);
const sedangMemuat = ref(true);
const errorMuat = ref('');
const pencarian = ref('');
const kecamatanFilter = ref('Semua');
const posisiUser = ref<{ lat: number; lng: number } | null>(null);
const sedangCariGPS = ref(false);
const pasarTerpilihId = ref<string | null>(null);
const halamanPasarPublik = ref(1);

let mapPasar: L.Map | null = null;
let bersihkanResizePetaPasar: (() => void) | null = null;
let sidikPetaTerakhir = '';
let berhentiSinkronPasar: (() => void) | null = null;

// // Modul: Pemuatan Daftar Pasar Mode Senyap & Anti-Kedip Peta (OOP)
const muatData = async (senyap: boolean = false) => {
  if (!senyap) {
    sedangMemuat.value = true;
    errorMuat.value = '';
  }
  try {
    const rows = await masterDataMobileService.ambilDaftarPasarLengkap();
    const listBaru = Array.isArray(rows) ? rows : [];
    if (sinkronisasiRealtimeService.apakahDataBerubah(daftarPasar.value, listBaru)) {
      daftarPasar.value = listBaru;
    }
    if (!senyap) errorMuat.value = '';
  } catch (err: any) {
    if (!senyap) {
      errorMuat.value = err?.message || 'Gagal memuat daftar pasar dari basis data.';
      daftarPasar.value = [];
    }
  } finally {
    if (!senyap) sedangMemuat.value = false;
  }
};

const petaJumlahKomoditas = computed(() => {
  const peta = new Map<string, number>();
  (props.daftarHargaTerbit || []).forEach((item) => {
    const k = String(item?.nama_pasar || '').toLowerCase().trim();
    if (k) peta.set(k, (peta.get(k) || 0) + 1);
  });
  return peta;
});

const ringkasanDirektori = computed(() =>
  formatDaftarPasarService.hitungRingkasanDirektori(daftarPasar.value, petaJumlahKomoditas.value)
);

const daftarKecamatanUnik = computed(() => {
  const set = new Set<string>();
  daftarPasar.value.forEach((p) => {
    if (p.kecamatan) set.add(p.kecamatan);
  });
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'id-ID'));
});

const daftarPasarTampil = computed(() => {
  const q = pencarian.value.trim().toLowerCase();
  const kec = kecamatanFilter.value.toLowerCase();

  const list = daftarPasar.value
    .map((p) => {
      const jarakKm =
        posisiUser.value && p.punyaKoordinat
          ? geocodingMobileService.hitungJarakKm(posisiUser.value.lat, posisiUser.value.lng, p.latitude, p.longitude)
          : null;
      const jumlahKomoditas = petaJumlahKomoditas.value.get(p.nama_pasar.toLowerCase().trim()) || 0;
      return {
        ...p,
        jarakKm,
        jumlahKomoditas,
        monogram: formatDaftarPasarService.susunMonogramPasar(p.nama_pasar),
        infoAlamat: formatDaftarPasarService.formatAlamat(p.alamat, p.kecamatan),
        teksKoordinat: formatDaftarPasarService.formatKoordinatRingkas(p.latitude, p.longitude),
        teksJarak: formatDaftarPasarService.formatJarak(jarakKm)
      };
    })
    .filter((p) => {
      if (kec !== 'semua' && String(p.kecamatan || '').toLowerCase() !== kec) return false;
      if (q) {
        const teks = `${p.nama_pasar} ${p.alamat} ${p.kecamatan}`.toLowerCase();
        if (!teks.includes(q)) return false;
      }
      return true;
    });

  if (posisiUser.value) {
    list.sort((a, b) => {
      if (a.jarakKm !== null && b.jarakKm !== null && a.jarakKm !== b.jarakKm) return a.jarakKm - b.jarakKm;
      if (a.jarakKm !== null) return -1;
      if (b.jarakKm !== null) return 1;
      return a.nama_pasar.localeCompare(b.nama_pasar, 'id-ID');
    });
  }

  return list;
});

const pasarBertitikPeta = computed(() => daftarPasarTampil.value.filter((p) => p.punyaKoordinat));

const hasilPaginasiPasar = computed(() =>
  paginasiAdminMobileService.paginasi(daftarPasarTampil.value, halamanPasarPublik.value, 6)
);

watch([pencarian, kecamatanFilter], () => {
  halamanPasarPublik.value = 1;
});

const renderPetaPasar = (paksaRender: boolean = false) => {
  const sidikBaru = formatDaftarPasarService.buatSidikPeta(pasarBertitikPeta.value, pasarTerpilihId.value);
  if (!paksaRender && mapPasar && sidikBaru === sidikPetaTerakhir) {
    return;
  }
  sidikPetaTerakhir = sidikBaru;

  nextTick(() => {
    const el = document.getElementById('petaDaftarPasarMobile');
    if (!el) return;

    if (bersihkanResizePetaPasar) {
      bersihkanResizePetaPasar();
      bersihkanResizePetaPasar = null;
    }
    if (mapPasar) {
      try { mapPasar.remove(); } catch { /* abaikan */ }
      mapPasar = null;
    }
    if ((el as any)._leaflet_id) {
      delete (el as any)._leaflet_id;
    }

    try {
      const targetDipilih = pasarBertitikPeta.value.find(
        (p) => (p.id || p.nama_pasar) === pasarTerpilihId.value
      );
      const pusat: [number, number] = targetDipilih
        ? [targetDipilih.latitude!, targetDipilih.longitude!]
        : pasarBertitikPeta.value.length > 0
          ? [pasarBertitikPeta.value[0].latitude!, pasarBertitikPeta.value[0].longitude!]
          : [geocodingMobileService.pusatManado.lat, geocodingMobileService.pusatManado.lng];

      mapPasar = L.map(el, {
        zoomControl: true,
        scrollWheelZoom: false,
        attributionControl: false
      }).setView(pusat, targetDipilih ? 15 : 13);

      layananPetaLeafletService.pasangLayerPetaAndal(mapPasar, { maxZoom: 19 });

      pasarBertitikPeta.value.forEach((pasar) => {
        const keyId = pasar.id || pasar.nama_pasar;
        const aktif = pasarTerpilihId.value === keyId;
        const bg = aktif ? '#15803d' : '#8b1e1e';
        const label = pasar.nama_pasar.replace(/^Pasar\s+/i, '').slice(0, 18);

        const icon = L.divIcon({
          className: 'm-dp-pin',
          html: `<div style="background:${bg};color:#ffffff;border-radius:18px;padding:4px 9px;font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:700;letter-spacing:-0.01em;box-shadow:0 3px 8px rgba(0,0,0,0.28);border:2px solid #ffffff;white-space:nowrap;">🏪 ${label}</div>`,
          iconSize: [140, 28],
          iconAnchor: [70, 14]
        });

        const marker = L.marker([pasar.latitude!, pasar.longitude!], { icon }).addTo(mapPasar!);
        marker.bindPopup(
          `<div style="font-family:'Plus Jakarta Sans',sans-serif;line-height:1.4;">` +
          `<strong style="color:#0f172a;font-size:12.5px;">🏪 ${pasar.nama_pasar}</strong>` +
          (pasar.kecamatan ? `<div style="color:#991b1b;font-size:11px;font-weight:600;margin-top:2px;">Kec. ${pasar.kecamatan}</div>` : '') +
          `<div style="color:#475569;font-size:11px;margin-top:3px;">${pasar.infoAlamat.teks}</div>` +
          `</div>`
        );
        marker.on('click', () => {
          pasarTerpilihId.value = keyId;
        });
      });

      bersihkanResizePetaPasar = layananPetaLeafletService.jadwalkanPerbaikanUkuran(mapPasar, el);
    } catch (err) {
      console.warn('Gagal memuat peta Daftar Pasar Mobile:', err);
    }
  });
};

const pilihPasar = (pasar: ItemMasterPasar) => {
  pasarTerpilihId.value = pasar.id || pasar.nama_pasar;
  if (pasar.punyaKoordinat && mapPasar) {
    try {
      mapPasar.setView([pasar.latitude!, pasar.longitude!], 16, { animate: true });
    } catch { /* abaikan */ }
  }
};

const cariLokasiGPS = async () => {
  if (sedangCariGPS.value) return;
  sedangCariGPS.value = true;
  try {
    const pos = await layananGpsMobileService.ambilPosisiSaatIni(14000);
    posisiUser.value = { lat: pos.latitude, lng: pos.longitude };
  } catch (err: any) {
    alert('Gagal mendeteksi lokasi GPS: ' + (err?.message || 'Pastikan GPS & izin lokasi aktif.'));
  } finally {
    sedangCariGPS.value = false;
  }
};

watch([pasarBertitikPeta, sedangMemuat], () => {
  if (!sedangMemuat.value && daftarPasar.value.length > 0) {
    renderPetaPasar(false);
  }
});

onMounted(async () => {
  await muatData(false);
  if (daftarPasar.value.length > 0) {
    renderPetaPasar(true);
  }

  // // Modul: Auto-Sync Anti-F5 Direktori Pasar Mobile (Mutasi Admin + Lintas-Tab + Resume APK + Polling 10 Detik)
  berhentiSinkronPasar = sinkronisasiRealtimeService.mulaiSinkronisasiOtomatis({
    id: 'mobile-publik-daftar-pasar',
    topik: ['master', 'harga'],
    intervalMs: 10000,
    onSinkron: async () => {
      await muatData(true);
    }
  });
});

onUnmounted(() => {
  if (berhentiSinkronPasar) {
    berhentiSinkronPasar();
    berhentiSinkronPasar = null;
  }
  if (bersihkanResizePetaPasar) {
    bersihkanResizePetaPasar();
    bersihkanResizePetaPasar = null;
  }
  if (mapPasar) {
    try { mapPasar.remove(); } catch { /* abaikan */ }
    mapPasar = null;
  }
});

defineExpose({ muatData });
</script>

<style scoped>
/* Modul: Tipografi & Desain Visual Modern Daftar Pasar Mobile */
.m-dp-wrap {
  font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  padding: 12px 14px 28px 14px;
  color: #0f172a;
  -webkit-font-smoothing: antialiased;
}

/* 1. HERO CARD MARUN MODERN */
.m-dp-hero {
  position: relative;
  overflow: hidden;
  background: linear-gradient(135deg, #741515 0%, #8f1d1d 52%, #b02828 100%);
  color: #ffffff;
  border-radius: 16px;
  padding: 18px 16px 16px 16px;
  margin-bottom: 14px;
  box-shadow: 0 10px 24px rgba(124, 22, 22, 0.22);
}

.m-dp-hero::after {
  content: '';
  position: absolute;
  top: -42px;
  right: -36px;
  width: 140px;
  height: 140px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0) 70%);
  pointer-events: none;
}

.m-dp-hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.m-dp-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(6px);
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: #fff5f5;
}

.m-dp-live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #4ade80;
  box-shadow: 0 0 0 3px rgba(74, 222, 128, 0.28);
  flex-shrink: 0;
}

.m-dp-hero-title {
  margin: 0 0 6px 0;
  font-size: 1.42rem;
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.2;
  color: #ffffff;
}

.m-dp-hero-desc {
  margin: 0 0 15px 0;
  font-size: 0.82rem;
  font-weight: 400;
  line-height: 1.55;
  color: rgba(255, 255, 255, 0.88);
}

.m-dp-hero-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.m-dp-stat-tile {
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 11px;
  padding: 9px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 2px;
}

.m-dp-stat-num {
  font-size: 1.12rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
  color: #ffffff;
}

.m-dp-stat-lbl {
  font-size: 0.65rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: rgba(255, 255, 255, 0.86);
}

/* 2. KARTU PENCARIAN & FILTER */
.m-dp-filter-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 12px;
  margin-bottom: 14px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
}

.m-dp-search-row {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #f8fafc;
  border: 1.5px solid #e2e8f0;
  border-radius: 10px;
  padding: 9px 11px;
  transition: border-color 0.18s ease, background-color 0.18s ease;
}

.m-dp-search-row:focus-within {
  border-color: #991b1b;
  background: #ffffff;
}

.m-dp-search-ico {
  color: #64748b;
  flex-shrink: 0;
}

.m-dp-search-row input {
  border: none;
  outline: none;
  background: transparent;
  width: 100%;
  font-family: inherit;
  font-size: 0.84rem;
  font-weight: 500;
  color: #0f172a;
}

.m-dp-search-row input::placeholder {
  color: #94a3b8;
  font-weight: 400;
}

.m-dp-clear {
  background: #e2e8f0;
  border: none;
  color: #475569;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  font-size: 0.72rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.m-dp-filter-row2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
}

.m-dp-select {
  min-width: 0;
  padding: 9px 11px;
  border-radius: 10px;
  border: 1.5px solid #e2e8f0;
  background: #ffffff;
  font-family: inherit;
  font-size: 0.79rem;
  font-weight: 700;
  color: #1e293b;
}

.m-dp-gps-btn {
  padding: 9px 12px;
  border-radius: 10px;
  border: 1.5px solid #cbd5e1;
  background: #f8fafc;
  color: #334155;
  font-family: inherit;
  font-size: 0.77rem;
  font-weight: 700;
  white-space: nowrap;
}

.m-dp-gps-btn.active {
  background: #eff6ff;
  border-color: #2563eb;
  color: #1d4ed8;
}

/* 3. STATUS LOADING / ERROR / KOSONG */
.m-dp-state-box {
  background: #ffffff;
  border: 1.5px dashed #cbd5e1;
  border-radius: 14px;
  padding: 26px 18px;
  text-align: center;
}

.m-dp-state-icon {
  font-size: 1.9rem;
  margin-bottom: 8px;
}

.m-dp-state-title {
  display: block;
  font-size: 0.92rem;
  font-weight: 800;
  color: #0f172a;
  letter-spacing: -0.01em;
}

.m-dp-state-sub {
  margin: 5px 0 0 0;
  font-size: 0.79rem;
  line-height: 1.5;
  color: #64748b;
}

.m-dp-error-box {
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 14px;
  padding: 16px;
  text-align: center;
  color: #991b1b;
}

.m-dp-error-text {
  margin: 0;
  font-size: 0.82rem;
  font-weight: 600;
  line-height: 1.45;
}

.m-dp-retry-btn {
  margin-top: 10px;
  background: #8b1e1e;
  color: #ffffff;
  border: none;
  padding: 8px 16px;
  border-radius: 9px;
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 700;
}

/* 4. PETA INTERAKTIF */
.m-dp-map-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  overflow: hidden;
  margin-bottom: 14px;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
}

.m-dp-map-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 11px 13px;
  background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
  border-bottom: 1px solid #e2e8f0;
}

.m-dp-map-head-left {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.m-dp-map-title {
  font-size: 0.86rem;
  font-weight: 800;
  letter-spacing: -0.015em;
  color: #0f172a;
}

.m-dp-map-sub {
  font-size: 0.7rem;
  font-weight: 500;
  color: #64748b;
}

.m-dp-map-tag {
  background: #fef2f2;
  color: #991b1b;
  border: 1px solid #fecaca;
  font-size: 0.69rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  padding: 4px 9px;
  border-radius: 999px;
  white-space: nowrap;
}

.m-dp-leaflet-box {
  width: 100%;
  height: 248px;
  position: relative;
  z-index: 1;
}

.m-dp-map-note {
  padding: 9px 12px;
  background: #fffbeb;
  border-top: 1px solid #fde68a;
  color: #92400e;
  font-size: 0.73rem;
  font-weight: 500;
  line-height: 1.45;
}

/* 5. HEADER DAFTAR KARTU */
.m-dp-section-bar {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
  padding: 0 2px;
  margin-bottom: 9px;
}

.m-dp-section-heading {
  font-size: 0.82rem;
  font-weight: 600;
  color: #334155;
}

.m-dp-section-heading strong {
  color: #0f172a;
  font-weight: 800;
}

.m-dp-section-meta {
  font-size: 0.71rem;
  font-weight: 600;
  color: #64748b;
}

/* 6. KARTU PASAR EDITORIAL MODERN */
.m-dp-cards-stack {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.m-dp-card {
  background: #ffffff;
  border: 1.5px solid #e2e8f0;
  border-radius: 15px;
  padding: 14px;
  box-shadow: 0 3px 10px rgba(15, 23, 42, 0.04);
  transition: border-color 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
}

.m-dp-card.active {
  border-color: #15803d;
  background: linear-gradient(180deg, #f0fdf4 0%, #ffffff 60%);
  box-shadow: 0 6px 18px rgba(21, 128, 61, 0.12);
}

.m-dp-card-head {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  margin-bottom: 10px;
}

.m-dp-avatar {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%);
  border: 1px solid #fecaca;
  color: #991b1b;
  font-size: 0.84rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.m-dp-avatar.active {
  background: linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%);
  border-color: #86efac;
  color: #166534;
}

.m-dp-title-col {
  flex: 1;
  min-width: 0;
}

.m-dp-card-title {
  margin: 0 0 5px 0;
  font-size: 0.98rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.25;
  color: #0f172a;
  word-break: break-word;
}

.m-dp-subtitle-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.m-dp-kec-chip {
  display: inline-flex;
  align-items: center;
  background: #fef2f2;
  color: #991b1b;
  border: 1px solid #fecaca;
  font-size: 0.69rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  letter-spacing: 0.01em;
}

.m-dp-kec-chip.muted {
  background: #f1f5f9;
  color: #475569;
  border-color: #e2e8f0;
}

.m-dp-dist-chip {
  display: inline-flex;
  align-items: center;
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
  font-size: 0.69rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  padding: 2px 8px;
  border-radius: 999px;
}

.m-dp-addr-box {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  background: #f8fafc;
  border: 1px solid #edf2f7;
  border-radius: 10px;
  padding: 9px 10px;
  margin-bottom: 9px;
}

.m-dp-addr-box.is-fallback {
  background: #fffbeb;
  border-color: #fef3c7;
}

.m-dp-addr-pin {
  font-size: 0.82rem;
  line-height: 1.4;
  flex-shrink: 0;
}

.m-dp-addr-text {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 500;
  color: #334155;
  line-height: 1.48;
}

.m-dp-addr-box.is-fallback .m-dp-addr-text {
  color: #92400e;
  font-style: italic;
}

.m-dp-meta-strip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 11px;
}

.m-dp-meta-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.7rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  padding: 3px 8px;
  border-radius: 7px;
  letter-spacing: 0.01em;
}

.m-dp-meta-pill.is-coord {
  background: #ecfdf5;
  color: #065f46;
  border: 1px solid #a7f3d0;
}

.m-dp-meta-pill.is-warn {
  background: #fffbeb;
  color: #92400e;
  border: 1px solid #fde68a;
}

.m-dp-meta-pill.is-price {
  background: #f1f5f9;
  color: #1e293b;
  border: 1px solid #cbd5e1;
}

.m-dp-meta-pill.is-empty {
  background: #f8fafc;
  color: #64748b;
  border: 1px solid #e2e8f0;
}

.m-dp-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  padding-top: 10px;
  border-top: 1px dashed #e2e8f0;
}

.m-dp-btn-gmaps,
.m-dp-btn-harga {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 9px 8px;
  border-radius: 10px;
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  text-decoration: none;
  text-align: center;
  white-space: nowrap;
}

.m-dp-btn-gmaps {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1.5px solid #bfdbfe;
}

.m-dp-btn-harga {
  background: linear-gradient(135deg, #8b1e1e 0%, #a52424 100%);
  color: #ffffff;
  border: 1.5px solid #8b1e1e;
  box-shadow: 0 3px 8px rgba(139, 30, 30, 0.2);
}

@media (max-width: 370px) {
  .m-dp-hero-title {
    font-size: 1.26rem;
  }
  .m-dp-filter-row2 {
    grid-template-columns: 1fr;
  }
  .m-dp-actions {
    grid-template-columns: 1fr;
  }
}

/* Modul: Penyelarasan Ruang Navigasi Bawah & Glassmorphism Daftar Pasar Mobile */
.m-dp-wrap {
  padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px));
}

.m-dp-filter-card,
.m-dp-map-card,
.m-dp-card {
  background: rgba(255, 255, 255, 0.92);
  border-radius: 18px;
  box-shadow: 0 8px 24px -10px rgba(15, 23, 42, 0.09), 0 1px 3px rgba(15, 23, 42, 0.04);
}
</style>
