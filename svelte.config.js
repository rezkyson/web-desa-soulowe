import adapter from '@sveltejs/adapter-vercel';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
export default {
  preprocess: vitePreprocess(),
  kit: {
    // Vercel, bukan adapter-auto: adapter-auto menebak platform saat build dan
    // hanya bekerja kalau deteksinya tepat. Adapter eksplisit membuat keluaran
    // build lokal dan Vercel sama.
    //
    // Runtime Node (bukan Edge) wajib karena `sharp` butuh Node API.
    //
    // Versinya dipatok ke 22 karena dua alasan: Node lokal di mesin ini v24 dan
    // adapter menolak build lokal dengan versi di luar 18/20/22, dan Node 22
    // adalah versi LTS yang tersedia di Vercel. Mematoknya membuat build lokal
    // dan build Vercel memakai runtime yang sama.
    adapter: adapter({ runtime: 'nodejs22.x' })
  }
};
