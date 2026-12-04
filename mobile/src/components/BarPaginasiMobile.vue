<!--
  ===================================================================================
  Modul: Komponen Bar Paginasi Ringkas & Ramah Jempol (Mobile - Vue 3 + OOP)
  Mencegah daftar data memanjang tanpa batas ke bawah di seluruh halaman Publik dan
  5 Peran Petugas Mobile, tanpa mengubah data riil maupun sinkronisasi realtime.
  ===================================================================================
-->
<template>
  <div v-if="hasilPaginasi && hasilPaginasi.totalHalaman > 1" class="m-pager-bar">
    <button
      type="button"
      class="m-pager-btn"
      :disabled="hasilPaginasi.halamanAman <= 1"
      @click="emit('ganti-halaman', Math.max(1, hasilPaginasi.halamanAman - 1))"
    >
      ← Prev
    </button>
    <span class="m-pager-info">
      {{ hasilPaginasi.indeksMulai }}–{{ hasilPaginasi.indeksAkhir }} / {{ hasilPaginasi.totalItem }}
      <template v-if="labelSatuan"> {{ labelSatuan }}</template>
    </span>
    <button
      type="button"
      class="m-pager-btn"
      :disabled="hasilPaginasi.halamanAman >= hasilPaginasi.totalHalaman"
      @click="emit('ganti-halaman', Math.min(hasilPaginasi.totalHalaman, hasilPaginasi.halamanAman + 1))"
    >
      Next →
    </button>
  </div>
</template>

<script setup lang="ts">
import type { HasilPaginasi } from '../services/PaginasiAdminService';

defineProps<{
  hasilPaginasi: HasilPaginasi<any>;
  labelSatuan?: string;
}>();

const emit = defineEmits<{
  (e: 'ganti-halaman', halaman: number): void;
}>();
</script>

<style scoped>
.m-pager-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 13px;
  background: rgba(248, 250, 252, 0.94);
  border: 1px solid #e2e8f0;
}

.m-pager-info {
  font-size: 0.73rem;
  font-weight: 700;
  color: #475569;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.m-pager-btn {
  padding: 7px 12px;
  min-height: 36px;
  border-radius: 9px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #8b1e1e;
  font-size: 0.74rem;
  font-weight: 800;
  transition: transform 0.14s ease, background 0.16s ease;
}

.m-pager-btn:active:not(:disabled) {
  transform: scale(0.95);
}

.m-pager-btn:disabled {
  opacity: 0.42;
}
</style>
