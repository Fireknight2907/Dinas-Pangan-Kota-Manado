// Modul: Layanan GPS Native Android & Peramban Web (OOP - Mobile)
// Menyatukan pengambilan koordinat GPS di APK Android (via SipatokaanAndroid native bridge
// lengkap dengan popup izin lokasi resmi) dan fallback aman ke navigator.geolocation di peramban.

export interface HasilKoordinatGps {
  latitude: number;
  longitude: number;
  accuracy?: number;
  sumber: 'android-native' | 'web-geolocation';
}

interface PayloadCallbackGpsNative {
  callbackId: string;
  ok: boolean;
  latitude: number;
  longitude: number;
  accuracy?: number;
  error?: string;
}

interface PayloadCallbackKameraNative {
  callbackId: string;
  granted: boolean;
  error?: string;
}

declare global {
  interface Window {
    SipatokaanAndroid?: {
      isNativeReady?: () => boolean;
      requestLocation?: (callbackId: string) => void;
      requestCameraPermission?: (callbackId: string) => void;
      printHtml?: (jobName: string, htmlContent: string) => void;
      saveAndShareFile?: (fileName: string, mimeType: string, base64Data: string) => void;
    };
    __sipatokaanGpsCallback?: (payload: PayloadCallbackGpsNative) => void;
    __sipatokaanCamCallback?: (payload: PayloadCallbackKameraNative) => void;
  }
}

export class LayananGpsMobileService {
  private antrean = new Map<
    string,
    {
      resolve: (val: HasilKoordinatGps) => void;
      reject: (err: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();

  private antreanKamera = new Map<
    string,
    {
      resolve: (granted: boolean) => void;
      reject: (err: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();

  constructor() {
    this.pasangListenerNative();
  }

  private pasangListenerNative() {
    if (typeof window === 'undefined') return;
    window.__sipatokaanCamCallback = (payload: PayloadCallbackKameraNative) => {
      if (!payload || !payload.callbackId) return;
      const entri = this.antreanKamera.get(payload.callbackId);
      if (!entri) return;
      clearTimeout(entri.timer);
      this.antreanKamera.delete(payload.callbackId);
      if (payload.granted) {
        entri.resolve(true);
      } else {
        entri.reject(new Error(payload.error || 'Izin kamera ditolak. Aktifkan izin Kamera di Pengaturan HP.'));
      }
    };
    window.__sipatokaanGpsCallback = (payload: PayloadCallbackGpsNative) => {
      if (!payload || !payload.callbackId) return;
      const entri = this.antrean.get(payload.callbackId);
      if (!entri) return;
      clearTimeout(entri.timer);
      this.antrean.delete(payload.callbackId);

      if (payload.ok && Number.isFinite(payload.latitude) && Number.isFinite(payload.longitude)) {
        entri.resolve({
          latitude: Number(payload.latitude),
          longitude: Number(payload.longitude),
          accuracy: Number(payload.accuracy) || undefined,
          sumber: 'android-native'
        });
      } else {
        entri.reject(
          new Error(payload.error || 'Gagal membaca lokasi GPS perangkat. Pastikan GPS & izin lokasi aktif.')
        );
      }
    };
  }

  private apakahBridgeAndroidTersedia(): boolean {
    return typeof window !== 'undefined' && typeof window.SipatokaanAndroid?.requestLocation === 'function';
  }

  private formatPesanErrorWeb(err: GeolocationPositionError | any): string {
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      return 'GPS peramban memerlukan koneksi aman (HTTPS atau localhost). Gunakan HTTPS/localhost atau APK Android.';
    }
    const kode = Number(err?.code);
    if (kode === 1) {
      return 'Izin lokasi ditolak. Aktifkan izin lokasi di peramban/pengaturan HP lalu coba lagi.';
    }
    if (kode === 2) {
      return 'Posisi GPS tidak tersedia saat ini. Pastikan layanan Lokasi (GPS) aktif.';
    }
    if (kode === 3) {
      return 'Waktu pencarian GPS habis. Coba lagi di area dengan sinyal lebih baik.';
    }
    return err?.message || 'Gagal mengambil koordinat GPS. Pastikan izin lokasi aktif.';
  }

  mintaIzinKameraAndroid(timeoutMs: number = 15000): Promise<boolean> {
    if (typeof window === 'undefined' || typeof window.SipatokaanAndroid?.requestCameraPermission !== 'function') {
      return Promise.resolve(true);
    }
    this.pasangListenerNative();
    return new Promise((resolve, reject) => {
      const callbackId = `cam-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const timer = setTimeout(() => {
        if (this.antreanKamera.has(callbackId)) {
          this.antreanKamera.delete(callbackId);
          resolve(true);
        }
      }, timeoutMs);
      this.antreanKamera.set(callbackId, { resolve, reject, timer });
      try {
        window.SipatokaanAndroid?.requestCameraPermission?.(callbackId);
      } catch (err: any) {
        clearTimeout(timer);
        this.antreanKamera.delete(callbackId);
        reject(new Error(err?.message || 'Gagal meminta izin kamera Android.'));
      }
    });
  }

  ambilPosisiSaatIni(timeoutMs: number = 14000): Promise<HasilKoordinatGps> {
    // 1. Jalur Utama APK Android: Bridge Native LocationManager + Runtime Permission
    if (this.apakahBridgeAndroidTersedia()) {
      this.pasangListenerNative();
      return new Promise((resolve, reject) => {
        const callbackId = `gps-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const timer = setTimeout(() => {
          if (this.antrean.has(callbackId)) {
            this.antrean.delete(callbackId);
            reject(new Error('Waktu pencarian GPS habis. Pastikan GPS HP aktif lalu coba lagi.'));
          }
        }, timeoutMs);

        this.antrean.set(callbackId, { resolve, reject, timer });
        try {
          window.SipatokaanAndroid?.requestLocation?.(callbackId);
        } catch (err: any) {
          clearTimeout(timer);
          this.antrean.delete(callbackId);
          reject(new Error(err?.message || 'Gagal memanggil layanan GPS Android.'));
        }
      });
    }

    // 2. Fallback Peramban Web (Desktop / Mobile Browser)
    return new Promise((resolve, reject) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        reject(new Error('Perangkat atau peramban ini tidak mendukung layanan GPS.'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            sumber: 'web-geolocation'
          });
        },
        (err) => {
          reject(new Error(this.formatPesanErrorWeb(err)));
        },
        { enableHighAccuracy: true, timeout: Math.min(timeoutMs, 12000), maximumAge: 60000 }
      );
    });
  }
}

export const layananGpsMobileService = new LayananGpsMobileService();
