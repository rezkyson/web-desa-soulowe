import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Menghapus media yang sudah tidak dipakai konten mana pun.
 *
 * Dipanggil setelah konten dihapus atau fotonya diganti. Hanya media yang
 * benar-benar menjadi yatim yang dihapus: kalau foto yang sama masih dipakai
 * konten lain, file-nya tetap ada dan konten itu tidak terganggu.
 *
 * Media bawaan aplikasi (`is_dummy`) tidak pernah disentuh, karena file-nya
 * ada di folder `static/`, bukan di Storage.
 */

/** Semua tempat yang bisa merujuk sebuah media. */
const RELATIONS = [
  { table: 'news', column: 'cover_media_id' },
  { table: 'gallery_albums', column: 'cover_media_id' },
  { table: 'news_images', column: 'media_id' },
  { table: 'gallery_images', column: 'media_id' },
  { table: 'village_officials', column: 'photo_media_id' },
  { table: 'bpd_members', column: 'photo_media_id' },
  { table: 'facilities', column: 'photo_media_id' },
  { table: 'principal_profile', column: 'photo_media_id' }
] as const;

/** Berapa konten yang masih memakai media ini. */
async function usageCount(supabase: SupabaseClient, mediaId: string): Promise<number> {
  const results = await Promise.all(
    RELATIONS.map(relation =>
      supabase
        .from(relation.table)
        .select('id', { count: 'exact', head: true })
        .eq(relation.column, mediaId)
    )
  );

  // Kalau salah satu pemeriksaan gagal, anggap masih dipakai. Lebih baik
  // menyisakan file daripada menghapus file yang ternyata dibutuhkan.
  if (results.some(result => result.error)) return 1;

  return results.reduce((total, result) => total + (result.count ?? 0), 0);
}

/**
 * Menghapus media dari daftar kandidat yang sudah tidak dipakai.
 * Mengembalikan jumlah yang benar-benar dihapus.
 */
export async function removeUnusedMedia(
  supabase: SupabaseClient,
  candidates: (string | null | undefined)[]
): Promise<number> {
  const ids = [...new Set(candidates.filter((id): id is string => Boolean(id)))];
  let removed = 0;

  for (const id of ids) {
    const { data: asset, error } = await supabase
      .from('media_assets')
      .select('id, storage_path, is_dummy')
      .eq('id', id)
      .maybeSingle();

    if (error || !asset) continue;
    if (asset.is_dummy) continue;
    if ((await usageCount(supabase, id)) > 0) continue;

    // File dulu, baru baris. Kalau penghapusan file gagal, barisnya tetap
    // tercatat sehingga media masih bisa dilihat dan dihapus ulang.
    const { error: storageError } = await supabase.storage.from('media').remove([asset.storage_path]);
    if (storageError) continue;

    const { error: rowError } = await supabase.from('media_assets').delete().eq('id', id);
    if (!rowError) removed++;
  }

  return removed;
}

/**
 * Membersihkan SEMUA media yatim, termasuk sisa percobaan sebelumnya.
 * Dipakai tombol "Bersihkan foto tidak terpakai" di halaman Media.
 */
export async function removeAllOrphanMedia(supabase: SupabaseClient): Promise<number> {
  const { data: assets, error } = await supabase
    .from('media_assets')
    .select('id')
    .eq('is_dummy', false);

  if (error || !assets) return 0;

  return removeUnusedMedia(supabase, assets.map(asset => asset.id));
}
