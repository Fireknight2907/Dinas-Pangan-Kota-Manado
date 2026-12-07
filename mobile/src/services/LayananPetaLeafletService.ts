// Modul: Layanan Peta Leaflet Multi-Provider Anti-Blokir APK Android (OOP - Mobile)
// Mengatasi pemblokiran OpenStreetMap (HTTP 403) pada Android WebView / Capacitor http://localhost
// dengan penyedia utama CARTO Voyager CDN + fallback otomatis Esri World Street Map,
// serta ResizeObserver agar peta tidak pernah terpotong/abu-abu di dalam Ionic ion-content.

import L from 'leaflet';

export interface OpsiPetaLeaflet {
  maxZoom?: number;
}

export class LayananPetaLeafletService {
  // Penyedia utama: CARTO Voyager (CDN cepat, label jalan Indonesia tajam, ramah Android WebView/localhost)
  public readonly urlUtama = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
  public readonly subdomainUtama = 'abcd';

  // Penyedia cadangan 1 otomatis jika tile utama gagal memuat pada jaringan tertentu
  public readonly urlCadangan = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';

  // Penyedia cadangan 2 (CARTO Positron) jika Esri juga mengalami kendala
  public readonly urlCadangan2 = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';

  pasangLayerPetaAndal(map: L.Map, opsi: OpsiPetaLeaflet = {}): L.TileLayer {
    const maxZoom = opsi.maxZoom ?? 19;
    let jumlahGagalUtama = 0;
    let adaTileUtamaBerhasil = false;
    let sudahFallback1 = false;
    let sudahFallback2 = false;

    // Penting: jangan pakai crossOrigin: true karena Android WebView (http://localhost)
    // dapat menolak tile gambar bila server CDN tidak mengirim header CORS khusus.
    const layerUtama = L.tileLayer(this.urlUtama, {
      subdomains: this.subdomainUtama,
      maxZoom
    }).addTo(map);

    layerUtama.on('tileload', () => {
      adaTileUtamaBerhasil = true;
    });

    layerUtama.on('tileerror', () => {
      jumlahGagalUtama += 1;
      if (!sudahFallback1 && !adaTileUtamaBerhasil && jumlahGagalUtama >= 3) {
        sudahFallback1 = true;
        try {
          map.removeLayer(layerUtama);
        } catch {
          /* abaikan */
        }
        try {
          let jumlahGagalCadangan = 0;
          let adaTileCadanganBerhasil = false;
          const layerCadangan = L.tileLayer(this.urlCadangan, {
            maxZoom
          }).addTo(map);

          layerCadangan.on('tileload', () => {
            adaTileCadanganBerhasil = true;
          });

          layerCadangan.on('tileerror', () => {
            jumlahGagalCadangan += 1;
            if (!sudahFallback2 && !adaTileCadanganBerhasil && jumlahGagalCadangan >= 3) {
              sudahFallback2 = true;
              try {
                map.removeLayer(layerCadangan);
              } catch {
                /* abaikan */
              }
              try {
                L.tileLayer(this.urlCadangan2, {
                  subdomains: this.subdomainUtama,
                  maxZoom
                }).addTo(map);
              } catch {
                /* abaikan */
              }
            }
          });
        } catch {
          /* abaikan */
        }
      }
    });

    return layerUtama;
  }

  jadwalkanPerbaikanUkuran(map: L.Map, containerEl: HTMLElement | null): () => void {
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    const perbaiki = () => {
      try {
        map.invalidateSize({ animate: false });
      } catch {
        /* abaikan */
      }
    };

    timers.push(setTimeout(perbaiki, 120));
    timers.push(setTimeout(perbaiki, 350));
    timers.push(setTimeout(perbaiki, 800));

    let ro: ResizeObserver | null = null;
    if (containerEl && typeof ResizeObserver !== 'undefined') {
      try {
        ro = new ResizeObserver(() => {
          if (containerEl.offsetWidth > 0 && containerEl.offsetHeight > 0) {
            perbaiki();
          }
        });
        ro.observe(containerEl);
      } catch {
        ro = null;
      }
    }

    return () => {
      timers.forEach((t) => clearTimeout(t));
      try {
        ro?.disconnect();
      } catch {
        /* abaikan */
      }
    };
  }
}

export const layananPetaLeafletService = new LayananPetaLeafletService();
