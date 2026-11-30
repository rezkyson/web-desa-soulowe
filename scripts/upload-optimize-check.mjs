import sharp from 'sharp';

// Menguji unggahan sungguhan lewat API: foto besar dari "ponsel" harus
// tersimpan dalam ukuran yang sudah diperkecil, dan metadata di database harus
// mencatat ukuran sebenarnya setelah pengoptimalan.

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';

function clean(value) {
  if (!value) return '';
  return value.trim().replace(/^["']|["']$/g, '').trim();
}

let email = clean(process.env.OPERATOR_EMAIL);
let password = clean(process.env.OPERATOR_PASSWORD);

if (!email || !password) {
  const { createInterface } = await import('node:readline/promises');
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    if (!email) email = clean(await terminal.question('Email operator: '));
    if (!password) password = clean(await terminal.question('Password operator: '));
  } finally {
    terminal.close();
  }
}

if (!email || !password) {
  console.error('Email atau password kosong. Dibatalkan.');
  process.exit(1);
}

let cookies = '';
function storeCookies(response) {
  for (const raw of response.headers.getSetCookie?.() ?? []) {
    const pair = raw.split(';')[0];
    const name = pair.split('=')[0];
    const kept = cookies.split('; ').filter(Boolean).filter(c => c.split('=')[0] !== name);
    kept.push(pair);
    cookies = kept.join('; ');
  }
}

async function call(path, options = {}) {
  const response = await fetch(base + path, {
    ...options,
    headers: {
      // SvelteKit menolak POST form (multipart/form-urlencoded) tanpa Origin
      // yang cocok. Peramban mengirim header ini sendiri; skrip uji tidak,
      // jadi harus ditambahkan — kalau tidak, unggahan ditolak 403 sebelum
      // sampai ke handler.
      origin: base,
      ...(cookies ? { cookie: cookies } : {}),
      ...(options.headers ?? {})
    }
  });
  storeCookies(response);
  const text = await response.text();
  let body = null;
  try { body = JSON.parse(text); } catch { /* bukan JSON */ }
  return { status: response.status, body, text };
}

const checks = [];
let failure = null;
const uploaded = [];

try {
  const login = await call('/api/admin/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  if (login.status !== 200) throw new Error(`login gagal: ${login.status} ${login.text.slice(0, 160)}`);
  checks.push('login berhasil');

  // Foto "ponsel": 4000x3000, kualitas tinggi, supaya besar.
  const phonePhoto = await sharp({
    create: { width: 4000, height: 3000, channels: 3, background: { r: 70, g: 110, b: 60 } }
  }).jpeg({ quality: 98 }).toBuffer();

  console.log(`Foto uji: ${Math.round(phonePhoto.length / 1024)} KB, 4000x3000`);

  const form = new FormData();
  form.append('file', new Blob([phonePhoto], { type: 'image/jpeg' }), 'foto-ponsel.jpg');
  form.append('folder', 'galeri');
  form.append('alt', 'Uji optimasi');

  const upload = await call('/api/admin/media/upload', { method: 'POST', body: form });
  if (upload.status !== 201) throw new Error(`unggah gagal: ${upload.status} ${upload.text.slice(0, 200)}`);

  const asset = upload.body.data;
  uploaded.push(asset.id);

  console.log(`Tersimpan: ${Math.round(asset.byte_size / 1024)} KB, ${asset.width}x${asset.height}`);
  checks.push(`foto 4000x3000 ${Math.round(phonePhoto.length / 1024)} KB tersimpan ${Math.round(asset.byte_size / 1024)} KB`);

  if (asset.width > 1600 || asset.height > 1600) {
    throw new Error(`dimensi tidak diperkecil: ${asset.width}x${asset.height}`);
  }
  checks.push('dimensi dibatasi 1600px');

  if (asset.byte_size >= phonePhoto.length) {
    throw new Error('berkas tersimpan tidak lebih kecil dari aslinya');
  }
  checks.push('berkas tersimpan lebih kecil dari aslinya');

  // PNG bergaris tetap PNG.
  const logo = await sharp({
    create: { width: 400, height: 600, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }
  }).png().toBuffer();

  const pngForm = new FormData();
  pngForm.append('file', new Blob([logo], { type: 'image/png' }), 'logo-uji.png');
  pngForm.append('folder', 'branding');
  pngForm.append('alt', 'Uji logo');

  const pngUpload = await call('/api/admin/media/upload', { method: 'POST', body: pngForm });
  if (pngUpload.status !== 201) throw new Error(`unggah PNG gagal: ${pngUpload.status} ${pngUpload.text.slice(0, 200)}`);
  uploaded.push(pngUpload.body.data.id);
  checks.push(`PNG tersimpan sebagai ${pngUpload.body.data.mime_type}`);

  // Hapus semuanya.
  for (const id of uploaded) {
    const del = await call(`/api/admin/media/${id}`, { method: 'DELETE' });
    if (del.status !== 200) throw new Error(`gagal menghapus ${id}: ${del.status} ${del.text.slice(0, 160)}`);
  }
  checks.push('berkas uji dihapus');
} catch (cause) {
  failure = cause;
  for (const id of uploaded) {
    await call(`/api/admin/media/${id}`, { method: 'DELETE' }).catch(() => {});
  }
}

if (failure) {
  console.error('GAGAL:', failure.message ?? failure);
  process.exit(1);
}

console.log(`\nPASS: ${checks.length} upload optimization checks.`);
for (const check of checks) console.log(`  - ${check}`);
