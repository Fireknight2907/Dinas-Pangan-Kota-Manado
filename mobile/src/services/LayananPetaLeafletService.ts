// Modul: Layanan Peta Leaflet OpenStreetMap Standar & ResizeObserver (OOP - Mobile)
// Menggunakan tile OpenStreetMap standar tanpa API key (sama seperti versi awal yang stabil
// di Daftar Pasar & Website) serta ResizeObserver agar peta tidak pernah terpotong/kosong
// saat perpindahan tab Ionic ion-content.

import L from 'leaflet';

export interface OpsiPetaLeaflet {
  maxZoom?: number;
}

export class LayananPetaLeafletService {
  // Tile OpenStreetMap standar gratis tanpa API key
  public readonly urlUtama = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

  pasangLayerPetaAndal(map: L.Map, opsi: OpsiPetaLeaflet = {}): L.TileLayer {
    const maxZoom = opsi.maxZoom ?? 19;
    return L.tileLayer(this.urlUtama, {
      maxZoom
    }).addTo(map);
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
    timers.push(setTimeout(perbaiki, 1400));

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
