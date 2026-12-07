// ===================================================================================
// Modul Layanan Geocoding & Pencarian Titik Peta Multi-Provider (OOP - Mobile)
// Fungsi: Menyediakan reverse geocoding (klik/geser pin peta -> isi alamat & tebak
//         kecamatan otomatis), pencarian lokasi 2 arah di sekitar Kota Manado
//         (Photon Komoot ramah APK WebView + BigDataCloud + fallback Nominatim),
//         validasi koordinat, perhitungan jarak GPS (Haversine), serta tautan
//         navigasi Google Maps tanpa API key berbayar.
// ===================================================================================

export interface HasilReverseGeocode {
  sukses: boolean;
  alamat: string;
  kecamatan: string;
  displayName?: string;
  pesan?: string;
}

export interface KandidatLokasiPeta {
  id: string;
  nama: string;
  alamat: string;
  kecamatan: string;
  latitude: number;
  longitude: number;
  displayName: string;
}

export class GeocodingMobileService {
  private readonly photonUrl = 'https://photon.komoot.io';
  private readonly bigDataCloudUrl = 'https://api.bigdatacloud.net/data/reverse-geocode-client';
  private readonly nominatimUrl = 'https://nominatim.openstreetmap.org';
  public readonly pusatManado = { lat: 1.4822, lng: 124.8489 };
  private readonly viewboxManado = '124.70,1.65,125.05,1.35';

  punyaKoordinatValid(lat: any, lng: any): boolean {
    if (lat === null || lat === undefined || lat === '') return false;
    if (lng === null || lng === undefined || lng === '') return false;
    const a = Number(lat);
    const o = Number(lng);
    if (!Number.isFinite(a) || !Number.isFinite(o)) return false;
    if (a === 0 && o === 0) return false;
    return a >= -90 && a <= 90 && o >= -180 && o <= 180;
  }

  susunAlamatRapi(dataNominatim: any): string {
    if (!dataNominatim) return '';
    const addr = dataNominatim.address || {};
    const bagian: string[] = [];

    const jalan = addr.road || addr.pedestrian || addr.footway || addr.path || addr.residential;
    const tempat = addr.amenity || addr.shop || addr.building || addr.marketplace || addr.commercial;
    const kelurahan = addr.village || addr.suburb || addr.neighbourhood || addr.quarter || addr.hamlet;
    const kecamatan = addr.city_district || addr.municipality || addr.district || addr.county;
    const kota = addr.city || addr.town || 'Kota Manado';

    if (tempat && !jalan) bagian.push(tempat);
    if (jalan) bagian.push(addr.house_number ? `${jalan} No. ${addr.house_number}` : jalan);
    if (kelurahan && !bagian.some((b) => b.toLowerCase() === kelurahan.toLowerCase())) {
      bagian.push(kelurahan);
    }
    if (kecamatan && !bagian.some((b) => b.toLowerCase().includes(kecamatan.toLowerCase()))) {
      bagian.push(kecamatan);
    }
    if (kota && !bagian.some((b) => b.toLowerCase().includes('manado'))) {
      bagian.push(kota);
    }

    if (bagian.length > 0) return bagian.join(', ');

    return String(dataNominatim.display_name || '')
      .replace(/,?\s*Indonesia$/i, '')
      .replace(/,?\s*Sulawesi Utara/i, '')
      .replace(/,?\s*\d{5}\b/g, '')
      .trim();
  }

  private susunAlamatPhoton(props: any): string {
    if (!props) return '';
    const bagian: string[] = [];
    const tambah = (v: any) => {
      const s = String(v || '').trim();
      if (!s) return;
      if (!bagian.some((b) => b.toLowerCase() === s.toLowerCase())) bagian.push(s);
    };
    if (props.street) {
      tambah(props.housenumber ? `${props.street} No. ${props.housenumber}` : props.street);
    } else if (props.name) {
      tambah(props.name);
    }
    tambah(props.locality || props.district);
    tambah(props.city || props.county || 'Kota Manado');
    return bagian.join(', ');
  }

  private cocokkanKecamatanDariTeks(teksMentah: string, daftarKecamatan: string[] = []): string {
    const daftar = Array.isArray(daftarKecamatan) ? daftarKecamatan : [];
    const teks = String(teksMentah || '').toLowerCase();
    if (daftar.length === 0 || !teks) return '';
    const terurut = [...daftar].sort((a, b) => b.length - a.length);
    return terurut.find((kec) => teks.includes(String(kec).toLowerCase())) || '';
  }

  cocokkanKecamatan(dataNominatim: any, daftarKecamatan: string[] = []): string {
    if (!dataNominatim) return '';
    const addr = dataNominatim.address || {};
    const teksGabungan = [
      addr.city_district,
      addr.suburb,
      addr.municipality,
      addr.district,
      addr.village,
      dataNominatim.display_name
    ]
      .filter(Boolean)
      .join(' ');
    return this.cocokkanKecamatanDariTeks(teksGabungan, daftarKecamatan);
  }

  private async fetchJsonDenganTimeout(url: string, timeoutMs: number = 6500): Promise<any> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' }
      });
      if (!res.ok) throw new Error(`Status ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async reverseGeocode(lat: number, lng: number, daftarKecamatan: string[] = []): Promise<HasilReverseGeocode> {
    if (!this.punyaKoordinatValid(lat, lng)) {
      return { sukses: false, alamat: '', kecamatan: '', pesan: 'Koordinat tidak valid.' };
    }

    // 1. Utama: Photon Reverse (CORS ramah APK Android WebView)
    try {
      const data = await this.fetchJsonDenganTimeout(
        `${this.photonUrl}/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`,
        6000
      );
      const feat = Array.isArray(data?.features) ? data.features[0] : null;
      const props = feat?.properties;
      if (props) {
        const alamat = this.susunAlamatPhoton(props);
        const teksKec = [props.district, props.locality, props.name, props.city, props.county].filter(Boolean).join(' ');
        const kecamatan = this.cocokkanKecamatanDariTeks(teksKec, daftarKecamatan);
        if (alamat) {
          return { sukses: true, alamat, kecamatan, displayName: alamat };
        }
      }
    } catch {
      /* lanjut ke cadangan */
    }

    // 2. Cadangan 1: BigDataCloud Free Reverse Geocode (selalu cepat & ramah mobile)
    try {
      const data = await this.fetchJsonDenganTimeout(
        `${this.bigDataCloudUrl}?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&localityLanguage=id`,
        6000
      );
      if (data) {
        const bagian = [data.locality, data.city || 'Kota Manado'].filter(Boolean);
        const alamat = bagian.join(', ');
        const teksKec = [
          data.locality,
          data.city,
          ...(Array.isArray(data?.localityInfo?.administrative)
            ? data.localityInfo.administrative.map((a: any) => a?.name)
            : [])
        ]
          .filter(Boolean)
          .join(' ');
        const kecamatan = this.cocokkanKecamatanDariTeks(teksKec, daftarKecamatan);
        if (alamat) {
          return { sukses: true, alamat, kecamatan, displayName: alamat };
        }
      }
    } catch {
      /* lanjut ke cadangan */
    }

    // 3. Cadangan 2: Nominatim OSM
    try {
      const url = `${this.nominatimUrl}/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1&accept-language=id`;
      const data = await this.fetchJsonDenganTimeout(url, 6500);
      const alamat = this.susunAlamatRapi(data);
      const kecamatan = this.cocokkanKecamatan(data, daftarKecamatan);
      return {
        sukses: Boolean(alamat),
        alamat,
        kecamatan,
        displayName: data?.display_name || ''
      };
    } catch (err: any) {
      return {
        sukses: false,
        alamat: '',
        kecamatan: '',
        pesan: err?.name === 'AbortError'
          ? 'Pencarian alamat otomatis timeout — silakan ketik alamat manual.'
          : 'Alamat otomatis tidak tersedia — silakan ketik alamat secara manual.'
      };
    }
  }

  async cariLokasiDiManado(kataKunci: string, daftarKecamatan: string[] = []): Promise<KandidatLokasiPeta[]> {
    const qBersih = String(kataKunci || '').trim();
    if (qBersih.length < 2) return [];

    const queryFinal = qBersih.toLowerCase().includes('manado')
      ? qBersih
      : `${qBersih}, Manado`;

    // 1. Utama: Photon Komoot (cepat & tidak memblokir Android WebView)
    try {
      const url = `${this.photonUrl}/api?q=${encodeURIComponent(queryFinal)}&lat=${this.pusatManado.lat}&lon=${this.pusatManado.lng}&limit=6`;
      const data = await this.fetchJsonDenganTimeout(url, 7000);
      const features = Array.isArray(data?.features) ? data.features : [];
      const hasilPhoton: KandidatLokasiPeta[] = features
        .map((f: any, idx: number) => {
          const coords = f?.geometry?.coordinates || [];
          const lng = Number(coords[0]);
          const lat = Number(coords[1]);
          const p = f?.properties || {};
          const alamat = this.susunAlamatPhoton(p) || p.name || qBersih;
          const teksKec = [p.district, p.locality, p.name, p.city, p.county].filter(Boolean).join(' ');
          return {
            id: String(p.osm_id || `${lat}-${lng}-${idx}`),
            nama: p.name || p.street || qBersih,
            alamat,
            kecamatan: this.cocokkanKecamatanDariTeks(teksKec, daftarKecamatan),
            latitude: lat,
            longitude: lng,
            displayName: alamat
          };
        })
        .filter((r: KandidatLokasiPeta) => this.punyaKoordinatValid(r.latitude, r.longitude));

      if (hasilPhoton.length > 0) return hasilPhoton;
    } catch {
      /* lanjut fallback Nominatim */
    }

    // 2. Cadangan: Nominatim OSM
    try {
      const url = `${this.nominatimUrl}/search?format=jsonv2&q=${encodeURIComponent(`${queryFinal}, Sulawesi Utara`)}&countrycodes=id&viewbox=${this.viewboxManado}&limit=5&addressdetails=1&accept-language=id`;
      const rows = await this.fetchJsonDenganTimeout(url, 7500);
      if (!Array.isArray(rows)) return [];

      return rows
        .map((r: any) => ({
          id: String(r.place_id || `${r.lat}-${r.lon}`),
          nama: r.name || String(r.display_name || '').split(',')[0] || qBersih,
          alamat: this.susunAlamatRapi(r),
          kecamatan: this.cocokkanKecamatan(r, daftarKecamatan),
          latitude: Number(r.lat),
          longitude: Number(r.lon),
          displayName: r.display_name || ''
        }))
        .filter((r: KandidatLokasiPeta) => this.punyaKoordinatValid(r.latitude, r.longitude));
    } catch {
      return [];
    }
  }

  bangunUrlGoogleMaps(lat: any, lng: any, namaTempat = ''): string {
    if (this.punyaKoordinatValid(lat, lng)) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${Number(lat)},${Number(lng)}`)}`;
    }
    if (namaTempat) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${namaTempat}, Manado`)}`;
    }
    return 'https://www.google.com/maps';
  }

  hitungJarakKm(lat1: any, lng1: any, lat2: any, lng2: any): number | null {
    if (!this.punyaKoordinatValid(lat1, lng1) || !this.punyaKoordinatValid(lat2, lng2)) {
      return null;
    }
    const a1 = Number(lat1);
    const o1 = Number(lng1);
    const a2 = Number(lat2);
    const o2 = Number(lng2);
    const R = 6371;
    const dLat = ((a2 - a1) * Math.PI) / 180;
    const dLng = ((o2 - o1) * Math.PI) / 180;
    const sinLat = Math.sin(dLat / 2);
    const sinLng = Math.sin(dLng / 2);
    const h =
      sinLat * sinLat +
      Math.cos((a1 * Math.PI) / 180) * Math.cos((a2 * Math.PI) / 180) * sinLng * sinLng;
    const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
    return Math.round(R * c * 10) / 10;
  }
}

export const geocodingMobileService = new GeocodingMobileService();
