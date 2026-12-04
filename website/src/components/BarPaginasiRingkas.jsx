// ===================================================================================
// Modul: Komponen Bar Paginasi Ringkas & Responsif (Website - Berbasis OOP)
// Digunakan seragam di seluruh panel Beranda, Kelola Pengguna, Pengajuan/Verifikasi
// Harga, Laporan Bidang/Kadis, Kelola GPM, dan Portal Publik agar tidak ada daftar
// yang memanjang ke bawah secara berlebihan saat data bertambah.
// ===================================================================================

import React from 'react';
import { paginasiAdminService } from '../services/PaginasiAdminService';

export default function BarPaginasiRingkas({
  hasilPaginasi,
  onGantiHalaman,
  labelSatuan = 'data',
  ringkas = false
}) {
  if (!hasilPaginasi || hasilPaginasi.totalHalaman <= 1) return null;

  const { halamanAman, totalHalaman, totalItem, indeksMulai, indeksAkhir } = hasilPaginasi;
  const daftarNomor = paginasiAdminService.buatNomorHalaman(halamanAman, totalHalaman);

  return (
    <div className={`admin-pagination-bar ${ringkas ? 'is-compact' : ''}`}>
      <span className="admin-pagination-info">
        {ringkas
          ? `${indeksMulai}–${indeksAkhir} / ${totalItem} ${labelSatuan}`
          : `Menampilkan ${indeksMulai}–${indeksAkhir} dari ${totalItem} ${labelSatuan}`}
      </span>
      <div className="admin-pagination-controls">
        <button
          type="button"
          className="admin-page-btn"
          disabled={halamanAman <= 1}
          onClick={() => onGantiHalaman(Math.max(1, halamanAman - 1))}
          aria-label="Halaman sebelumnya"
        >
          ←
        </button>
        {!ringkas &&
          daftarNomor.map((num) => (
            <button
              key={num}
              type="button"
              className={`admin-page-btn ${halamanAman === num ? 'active' : ''}`}
              onClick={() => onGantiHalaman(num)}
            >
              {num}
            </button>
          ))}
        {ringkas && (
          <span className="admin-page-compact-label">
            {halamanAman}/{totalHalaman}
          </span>
        )}
        <button
          type="button"
          className="admin-page-btn"
          disabled={halamanAman >= totalHalaman}
          onClick={() => onGantiHalaman(Math.min(totalHalaman, halamanAman + 1))}
          aria-label="Halaman berikutnya"
        >
          →
        </button>
      </div>
    </div>
  );
}
