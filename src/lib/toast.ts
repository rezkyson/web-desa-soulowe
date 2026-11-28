import { writable } from 'svelte/store';

/**
 * Notifikasi singkat untuk panel admin.
 *
 * Kenapa toast, bukan kotak statis di atas formulir: kotak statis mendorong
 * seluruh isi halaman ke bawah saat muncul, dan tetap ada setelah operator
 * pindah perhatian. Toast muncul di tempat yang sama, tidak menggeser apa pun,
 * lalu hilang sendiri.
 *
 * Aturan yang dipegang:
 *   - satu pesan sekali tampil; menambah yang baru tidak menumpuk tak terbatas
 *   - sukses hilang sendiri, error bertahan lebih lama karena perlu dibaca
 *   - bisa ditutup manual, dan berhenti menghitung saat kursor di atasnya
 *   - aria-live mengumumkan ke pembaca layar tanpa merebut fokus
 */
export type ToastKind = 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  detail?: string;
}

const MAX_VISIBLE = 3;

export const toasts = writable<Toast[]>([]);

let nextId = 1;
/** Timer per toast, supaya bisa dihentikan saat kursor berhenti di atasnya. */
const timers = new Map<number, ReturnType<typeof setTimeout>>();

const DURATION: Record<ToastKind, number> = {
  success: 4000,
  info: 4500,
  // Error perlu waktu membaca, dan sering berisi petunjuk tindakan.
  error: 9000
};

function startTimer(id: number, kind: ToastKind) {
  timers.set(
    id,
    setTimeout(() => dismissToast(id), DURATION[kind])
  );
}

function stopTimer(id: number) {
  const timer = timers.get(id);
  if (timer) {
    clearTimeout(timer);
    timers.delete(id);
  }
}

export function dismissToast(id: number) {
  stopTimer(id);
  toasts.update(list => list.filter(item => item.id !== id));
}

export function pushToast(kind: ToastKind, title: string, detail?: string) {
  const toast: Toast = { id: nextId++, kind, title, detail };

  toasts.update(list => {
    // Yang tertua dibuang lebih dulu supaya tumpukan tidak menutupi layar.
    const next = [...list, toast];
    while (next.length > MAX_VISIBLE) {
      const dropped = next.shift();
      if (dropped) stopTimer(dropped.id);
    }
    return next;
  });

  startTimer(toast.id, kind);
  return toast.id;
}

/** Pintasan agar pemanggil tidak perlu mengingat nama jenisnya. */
export const toast = {
  success: (title: string, detail?: string) => pushToast('success', title, detail),
  error: (title: string, detail?: string) => pushToast('error', title, detail),
  info: (title: string, detail?: string) => pushToast('info', title, detail)
};

/** Kursor berhenti di atas toast: jangan hilang selagi dibaca. */
export function pauseToast(id: number) {
  stopTimer(id);
}

export function resumeToast(id: number, kind: ToastKind) {
  stopTimer(id);
  startTimer(id, kind);
}

/** Dipakai saat keluar dari panel, supaya pesan lama tidak muncul lagi. */
export function clearToasts() {
  for (const id of timers.keys()) stopTimer(id);
  toasts.set([]);
}
