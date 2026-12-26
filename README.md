<div align="center">

# 📸 Live Photo Gesture

**Photobooth online dengan tiga bilik: foto pakai gerakan tangan, foto bareng idol, dan foto bareng pasangan yang jauh.**

Pose ✋, kepal ✊, hitung mundur 3-2-1, *cekrek!* Pilih bingkai, atur tata letak, lalu download atau share hasilnya.

[![Live Demo](https://img.shields.io/badge/▶_Coba_Sekarang-live--photo--gesture.vercel.app-1a1a1a?style=for-the-badge)](https://live-photo-gesture.vercel.app/)

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![MediaPipe](https://img.shields.io/badge/Google_MediaPipe-0097A7?style=flat-square&logo=google&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)

<img src="screenshots/home.jpg" alt="Beranda Live Photo Gesture: tiga bilik foto bertirai merah" width="720">

</div>

---

## ✨ Ada apa saja?

Beranda berbentuk deretan bilik photobooth. Pilih bilik, tirainya menutup, lalu terbuka lagi di halaman tujuan.

| | Bilik | Isinya |
|---|---|---|
| 🖐️ | **Photobooth Gesture** | Kamera membaca gerakan tangan & ekspresi wajah. Efek dan suara berubah sesuai pose, dan foto diambil cukup dengan gesture. |
| 💜 | **Foto Bareng Idol** | Bikin photo strip bareng member idol favorit. Atur member & pose tiap foto, pilih desain strip, langsung download. |
| 💞 | **Foto LDR** | Foto bareng orang yang jauh. Satu orang buat room, kirim link, lalu kalian berdua masuk ke strip yang sama secara live. |

Di setiap halaman ada menu **Beranda · Photobooth Gesture · Foto Bareng Idol · Foto LDR** untuk pindah bilik.

---

## 🖐️ Photobooth Gesture

<img src="screenshots/gesture.jpg" alt="Halaman Photobooth Gesture: kamera dan pemandu pose di kiri, pilihan bingkai di kanan" width="100%">

Di laptop, kamera ada di kiri dan **pilihan bingkai di kanan**, jadi bingkai bisa diganti tanpa scroll. Di HP, bingkai ada di bawah kamera.

### Mulai
Popup awal cukup satu langkah: ✋ buka telapak → ✊ kepalkan → 📸 foto jadi, lalu tekan **Nyalakan kamera**. Popup ini hanya muncul sekali per sesi. Kalau kamu balik dari bilik lain, kamera langsung menyala.

### 🧭 Pemandu pose
Di bawah kamera ada pemandu yang mengajak kamu mencoba **9 pose** satu per satu:

- Instruksi dan tipsnya berganti otomatis begitu pose terbaca. Kalau yang terbaca pose lain, pemandu memberi saran perbaikan.
- Tekan gambar pose untuk melihat caranya, atau **Lewati** untuk pindah ke pose berikutnya.
- Progres "x dari 9 pose sudah dicoba" tersimpan di browser, jadi tidak mulai dari nol saat halaman dibuka lagi.

### Gesture tangan
Setiap pose punya suara dan hujan emoji sendiri.

| Pose | Caranya | Efek |
|------|---------|------|
| ✋ Telapak | Kelima jari lurus | Normal |
| ✊ Ambil foto | Dari ✋ lalu kepalkan | Hitung mundur 3-2-1, layar bergetar 🔥 |
| ✌️ Dua jari | Telunjuk & jari tengah | Gambar jadi blur |
| ☝️ Telunjuk | Telunjuk saja | Mode telunjuk |
| 🤟 Metal | Telunjuk & kelingking | Layar bergetar |
| ❤️ Hati | Ujung jempol & telunjuk ditempel | Hujan hati, layar bergetar |

### Ekspresi wajah
| Pose | Caranya | Efek |
|------|---------|------|
| 😲 Mangap | Buka mulut lebar | Mode mangap |
| 😡 Cemberut | Ujung bibir ditekuk ke bawah | Layar bergetar |
| 🤭 Tutup mulut | Tutup mulut pakai tangan | Mode rahasia |

### 📷 Cara ambil foto
Tunjukkan **✋ lalu ubah ke ✊**, hitung mundur 3-2-1 muncul, dan foto masuk ke album. Untuk bingkai dengan banyak foto, hitung mundurnya otomatis berulang sampai semua kotak terisi.

### 🖼️ Bingkai: tema × tata letak
Bingkai dibuat dari dua bagian yang bisa dicampur bebas:

- **6 tata letak**: 1 Foto, 2 Foto, Strip 3, 2×2, 3×3, Strip Ganda
- **8 tema**: Polos, Polaroid, Sketsa, Film Strip, Vintage (sepia), Sarangheyo, Hitam Putih, Pixel Joy
- **4 template gambar** siap pakai: Strawberry, Cherry Diary, Kamera Film, Kamera Pink

Artinya ada **48 kombinasi** bingkai + 4 template, lengkap dengan pratinjau langsung.

<img src="screenshots/frames.jpg" alt="Contoh tema, tata letak, dan template bingkai" width="100%">

### Fitur lain
- 📒 **Album foto**: Save, Share, Hapus, atau Download Semua
- 🎨 **Warna tombol**: 10 preset, 6 gradient, atau pilih warna sendiri (tersimpan otomatis)
- ☁️ **Upload otomatis ke Supabase** (opsional, kalau `config.js` diisi)

---

## 💜 Foto Bareng Idol

Mode khusus fans. Pilih grup, lalu foto bareng member-nya dalam satu photo strip.

<div align="center">
<img src="screenshots/idol-groups.jpg" alt="Pilih grup idol, dengan tab K-Pop dan J-Pop" width="49%">
<img src="screenshots/idol-booth.jpg" alt="Halaman Foto Bareng Idol" width="49%">
</div>

**Langkahnya:**
1. **Pilih grup**: ada tab **K-Pop** dan **J-Pop**, lalu dibagi Boy Group & Girl Group.
   - Sudah bisa dipakai: **CORTIS** (5 member, 44 pose) dan **Stray Kids** (Bang Chan & Felix, 14 pose)
   - Segera hadir: BTS, Hearts2Hearts, ILLIT. Tab J-Pop belum ada grupnya.
2. **Pilih bingkai**: 16 desain strip, 3 atau 4 foto, tulisan bawah bisa diganti.
3. **Atur & ambil foto**:
   - Tiap shot bisa diisi member & pose berbeda, tanpa member, atau foto member upload sendiri
   - Filter **Natural · B&W · Film · Warm · Cool · Soft**
   - Member di **kiri, kanan, atau dua sisi**, plus atur ukuran & posisi per shot
   - **Acak pose**, **mirror kamera**, kamera on/off
   - Ambil per shot (atau tekan `Spasi`), atau **Foto semua otomatis** dengan hitung mundur
4. **Simpan**: download gambar 1200px atau share langsung.

Pratinjau di kiri bergerak *live*: wajahmu langsung muncul di kotak yang aktif, di sebelah member pilihanmu.

### Desain strip
**Klasik**: Hijau · Biru · Hitam · Film · Pink · Krem

**Desain khusus**: Film 35mm · Majalah · Blush · Kertas Kusut · Lavender · Magic School · Galaxy · Fan Week · Little House · Night Diary

<img src="screenshots/idol-strips.jpg" alt="Contoh desain strip: Hijau, Film 35mm, Majalah, Blush, Kertas Kusut, Lavender" width="100%">
<img src="screenshots/idol-strips-2.jpg" alt="Contoh desain strip: Magic School, Galaxy, Fan Week, Little House, Night Diary" width="100%">

---

## 💞 Foto LDR

Buat yang lagi LDR: foto bareng walau beda kota. Tiap kotak di strip dibagi dua, pembuat room di kiri dan yang gabung di kanan.

<div align="center">
<img src="screenshots/ldr-lobby.jpg" alt="Lobby Foto LDR: buat room atau gabung dengan kode" width="49%">
<img src="screenshots/ldr-booth.jpg" alt="Booth Foto LDR: strip berdua dan pengaturan room" width="49%">
</div>

1. Isi nama (boleh dikosongkan), lalu satu orang tekan **Buat room** dan kirim link atau kode 6 huruf ke pasangannya
2. Pasangan buka link itu dan tekan **Gabung**. Video tersambung, dan suara juga kalau mic diizinkan (ada tombol untuk mematikan mic)
3. Siapa pun boleh menekan **Ambil shot**: hitung mundur 3-2-1 muncul di dua layar sekaligus. Bisa juga **Foto semua otomatis** atau tombol `Spasi`
4. Warna strip (6 pilihan), jumlah foto (3 atau 4), filter, dan tulisan bawah ikut berubah di layar pasangan
5. Setelah semua shot terisi, dua-duanya bisa download strip yang sama

Tiap orang memotret kameranya sendiri lalu mengirim fotonya ke pasangan, jadi hasilnya tetap tajam walau video call-nya sedang patah-patah. Room hanya untuk dua orang. Kalau koneksi putus, pasangan bisa **Sambung lagi** ke room yang sama.

> [!NOTE]
> Koneksinya pakai [PeerJS](https://peerjs.com) (WebRTC) dengan server penghubung gratis milik PeerJS, jadi tidak perlu backend sendiri. Foto dan video dikirim langsung antar-browser, tidak disimpan di server mana pun. Di jaringan yang ketat (Wi-Fi kantor/kampus, VPN) video kadang tidak bisa tersambung; ganti jaringan biasanya beres.

---

## 🚀 Jalankan di komputer sendiri

```bash
git clone https://github.com/willsyh/live-photo-gesture.git
cd live-photo-gesture

# jalankan lewat server lokal (pilih salah satu)
npx serve .
# atau
python -m http.server 8000
```

Lalu buka `http://localhost:8000` (atau alamat yang muncul di terminal). Halaman pertama yang muncul adalah beranda.

> [!IMPORTANT]
> Buka lewat **server lokal** (atau ekstensi *Live Server* di VS Code), **jangan** klik dua kali file HTML-nya.
> Kamera butuh `localhost`/HTTPS, dan foto dengan template gambar atau idol tidak bisa disimpan dari `file://`.

### Supabase (opsional)
Tanpa Supabase semua fitur tetap jalan. Supabase hanya dipakai untuk menyimpan salinan foto ke cloud.

1. Buat project di [Supabase](https://supabase.com) dengan bucket publik `photo-assets`
2. Salin `config.example.js` menjadi `config.js`, lalu isi:

```javascript
const CONFIG = {
    SUPABASE_URL: 'https://your-project.supabase.co',
    SUPABASE_ANON_KEY: 'your-anon-key-here',
    AUDIO_BUCKET: 'audio-assets',
    PHOTO_BUCKET: 'photo-assets'
};
```

`config.js` sudah masuk `.gitignore`, jadi kuncinya tidak ikut ter-upload ke GitHub.

---

## 🧩 Menambah konten sendiri

| Mau menambah | Caranya |
|---|---|
| **Tata letak** | Tambah satu baris di `LAYOUTS` (`frames.js`), contoh `{ id: '4x1', name: 'Strip 4', cols: 1, rows: 4, gridWidth: 500 }` |
| **Tema bingkai** | Tambah satu objek di `THEMES` (`frames.js`) |
| **Template gambar** | Taruh gambar di `frames/`, lalu daftarkan posisi kotak fotonya di `TEMPLATES` (`frames.js`) |
| **Pose di pemandu** | Tambah satu objek di `POSES` (`pose-guide.js`). `id`-nya harus sama dengan mode di `updateState()` (`script.js`) |
| **Grup / member idol** | Tambah di `IDOL_GROUPS` (`idols.js`), lalu taruh PNG transparan di `idols/<grup>/<member>-1.png`, `-2.png`, ... Panduan lengkap di [`idols/README.md`](idols/README.md) |
| **Desain strip idol** | Tambah gaya di `STRIP_STYLES` (`idol-booth.js`); untuk desain dengan susunan sendiri, tambah di `STRIP_KINDS` |
| **Warna strip LDR** | Tambah satu objek di `STRIP_STYLES` (`ldr-booth.js`) |

---

## 📁 Struktur project

```
live-photo-gesture/
├── index.html          # beranda: pilih salah satu dari tiga bilik
├── gesture.html        # Photobooth Gesture
├── script.js           # deteksi gesture, kamera, album, pemilih bingkai
├── pose-guide.js       # daftar pose & pemandu pose di bawah kamera
├── frames.js           # tema, tata letak, template & cara menggambar bingkai
├── page-transition.js  # animasi tirai saat pindah halaman
├── idol.html           # Foto Bareng Idol
├── idol-booth.js       # logika & desain strip Foto Bareng Idol
├── idols.js            # daftar grup & member idol
├── ldr.html            # Foto LDR
├── ldr-booth.js        # koneksi PeerJS & strip Foto LDR
├── style.css           # semua tampilan (gaya sketsa)
├── frames/             # gambar template bingkai
├── idols/              # foto member & logo grup (PNG transparan)
├── screenshots/        # gambar untuk README
├── config.example.js   # contoh konfigurasi Supabase
└── config.js           # konfigurasi Supabase kamu (tidak di-commit)
```

---

## 🛠️ Teknologi

- **HTML, CSS, JavaScript murni**: tanpa framework dan tanpa build step
- **[Google MediaPipe](https://developers.google.com/mediapipe)**: Hands (21 titik tangan) & Face Mesh (468 titik wajah)
- **Canvas API**: semua bingkai, strip, filter, dan tirai perpindahan halaman digambar langsung di browser
- **[PeerJS](https://peerjs.com) / WebRTC**: video call & kirim foto antar-browser di Foto LDR
- **Supabase Storage** (opsional) & **Vercel** untuk hosting

---

## ⚠️ Catatan

Ini adalah **proyek fan-made non-komersial**. Foto member dan logo grup idol adalah milik agensi masing-masing, dan dipakai di sini hanya untuk hiburan. Kalau project ini mau dipakai untuk usaha, ganti dulu semua foto, logo, dan gambar template dengan aset yang memang boleh dipakai.

---

<div align="center">

Dibuat dengan ☕ oleh **Will**
[GitHub @willsyh](https://github.com/willsyh) · [Instagram @willsyah_](https://www.instagram.com/willsyah_)

Kalau suka, kasih ⭐ ya!

</div>
