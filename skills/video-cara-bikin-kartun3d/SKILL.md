---
name: video-cara-bikin-kartun3d
description: Membuat video Shorts/Reels edukasi "Kenapa X? Gali…, pasang…" gaya Brilliant Idea, dengan karakter kartun kepala bulat di dunia 3D. Alurnya dari judul, naskah, voice over, storyboard, sampai MP4 dan caption upload.
---

# Video "Cara Bikin" Kartun 3D (gaya Brilliant Idea)

Skill ini membuat video vertikal 9:16 (1080×1920, 30 fps) berdurasi ±60–75 detik. Formatnya: penonton ("kamu") membangun sesuatu tahap demi tahap, misalnya menara air, irigasi sawah, kincir air, septic tank, atau sumur bor. Karakternya kartun 2D berkepala bulat putih yang hidup di dunia 3D bergaya diorama dengan potongan tanah. Semua komunikasi dengan user memakai Bahasa Indonesia yang santai ("gua/lo" jika user memakainya).

## Isi folder
- `scripts/chars.py`: generator karakter SVG→PNG (6 tokoh, 6 ekspresi, 5 pose).
- `scripts/setup_whisper.sh` + `scripts/transcribe.py`: transkrip VO per kata.
- `scripts/captions.py`: membetulkan ejaan dan membuat `captions.json` (1–2 kata per tampilan).
- `scripts/render.mjs`: renderer Three.js lewat Chrome headless → frame JPG / MP4.
- `scripts/sheet.py`: menggabungkan frame menjadi lembar storyboard.
- `templates/`: tiga proyek jadi yang dipakai sebagai titik awal (masing-masing berisi `main.js`, `data.js`, `sfx.py`), plus `index.html` bersama:
  - `menara-air/`: tanah datar + potongan, pondasi, tiang/balok tumbuh, toren transparan, pipa tumbuh, pompa ON/OFF, siang→senja.
  - `irigasi-sawah/`: lereng yang berubah jadi terasering (`dbox`/`shape`), sungai + bendung, saluran digali, pintu air, air turun berantai antar petak, hujan, erosi, kemarau.
  - `kincir-air/`: sungai dengan potongan, roda bambu yang dirakit dan berputar, sudu, tabung bambu yang menyendok dan menuang, talang, dataran sawah tinggi, siang→terik→malam.

  Pilih template yang paling mirip topik baru, lalu ubah dunia di `main.js` dan waktu/shot di `data.js`.

## Alur kerja

User biasanya ingin cepat. Setelah VO dikirim, **langsung buat videonya**: periksa storyboard sendiri (Tahap 6), lalu render. Storyboard baru dikirim untuk persetujuan jika user memintanya, atau jika user pernah mengeluh hasilnya kurang rapi. Tahap judul, naskah, dan VO tetap menunggu pilihan atau kiriman dari user.

### Tahap 1: Riset referensi (opsional)
Jika user mengirim video referensi:
1. Siapkan model sekali saja dengan `bash scripts/setup_whisper.sh ~/wm`. HuggingFace biasanya diblokir, jadi model diambil dari npm.
2. Ambil audionya dengan `ffmpeg -i video.mp4 -ar 16000 -ac 1 a.wav`, lalu jalankan `python3 -I scripts/transcribe.py ~/wm/m a.wav words_raw.json`.
3. Tampilkan transkrip yang sudah dirapikan, lalu jelaskan rumus narasinya.

### Tahap 2: 10 judul
- Format: **"Kenapa X? [aksi 1], [aksi 2], [aksi 3], sampai [hasil]."**
- Topiknya bangunan, alat, atau sistem sederhana yang prosesnya bisa digambar: ada galian, potongan tanah, air, pipa, tiang, roda, atau mesin.
- Jangan ulangi topik yang sudah pernah dibuat di percakapan.
- Tandai 3–4 judul terkuat. Ciri judul kuat: ada potongan tanah, ada klimaks pengujian (hujan, kemarau, listrik padam, banjir, malam), atau ada angka.
- User memilih satu nomor, atau mengetik judul sendiri.

### Tahap 3: Naskah narasi
Rumus narasi yang wajib dipakai:
1. Sudut pandang **"kamu"**. Kalimat pembuka adalah kondisi awal yang gagal.
2. Pola **"Tapi [masalah]. Jadi kamu [aksi]."** diulang 5–7 kali. Kalimatnya pendek, dengan kata kerja konkret.
3. Gunakan 2–3 kali **"Ini namanya [istilah teknis]."** Istilah ini nanti menjadi label di layar.
4. Masukkan angka nyata (meter, liter, ton).
5. Klimaksnya pengujian: "Saat itu [kejadian buruk]… Tapi [tetap berhasil]."
6. Penutupnya berurutan: "Selamat, kamu udah bikin [X]." → satu kalimat filosofis → "Habis ini kamu mau bikin apa? Tulis di komentar."

Panjangnya ±170–200 kata, cukup untuk 65–72 detik. Sajikan dalam **satu paragraf di dalam code block** supaya user bisa langsung copy. Setelah itu sebutkan jumlah "Tapi… Jadi…", istilah yang akan jadi label, dan klimaksnya dalam 3 poin singkat.

### Tahap 4: Voice over
- User membuat VO sendiri (biasanya ElevenLabs suara "Finn – Expressive Ads Indonesian") lalu mengirim .mp3.
- Transkrip VO dengan `transcribe.py`.
- Buat `fix.json` untuk salah dengar Whisper. Contohnya `{"rodah":"roda","tancar":"tancap","kesawah.":"ke|sawah.","corbeton.":"cor|beton."}`. Tanda `|` dipakai untuk memecah satu kata menjadi dua.
- Jalankan `python3 scripts/captions.py words_raw.json fix.json`. Periksa sisa salah ejaan di caption (misalnya kata ulang yang terpecah), lalu tambal langsung di `captions.json`.
- Daftar kata beserta waktunya yang tercetak di layar menjadi dasar `E` (waktu kejadian) dan `SHOTS`. Batas shot ditaruh di awal kalimat.

### Tahap 5: Karakter
Gaya default ada di `scripts/chars.py`: kepala bulat putih dengan outline hitam, badan kapsul berwarna, tangan dan kaki berupa garis hitam.
- Tokoh bawaan:
  - **Raka**: tukang utama, helm kuning, rompi oranye.
  - **Pak Darto**: mandor, helm putih, kumis, ekspresi sombong.
  - **Ucup**: bandana merah, overall.
  - **Bu Lastri**: hijab.
  - **Pak Tejo**: petani, caping, kumis.
  - **Kiki**: anak kecil, skala 0.72.
- Ekspresi: `smile`, `grin`, `shock`, `smug`, `worry`, `blink`. Pose: `hip`, `point`, `wave`, `cheer`, `down`.
- Ekspor tekstur dengan `python3 scripts/chars.py <proyek>/tex`. Untuk pratinjau, pakai `python3 scripts/chars.py <out> sheet`.
- Tokoh baru cukup ditambahkan di `CHARS`. Aksesori baru dibuat mengikuti pola `hardhat()` atau `caping()`.
- Pilih tokoh sesuai topik: urusan sawah atau desa pakai Pak Tejo; urusan bangunan pakai Raka, Darto, dan Ucup. Bu Lastri dan Kiki biasanya muncul di adegan selebrasi.

### Tahap 6: Dunia 3D + storyboard
1. Siapkan proyek:
   - `mkdir <proyek>/web`, lalu salin `templates/index.html` dan template terpilih (`main.js`, `data.js`) ke `web/`, serta `sfx.py` ke root proyek.
   - Buat symlink `node_modules` (three@0.170.0; jika belum ada, jalankan `npm i three@0.170.0`).
   - Salin font ke `web/Montserrat.ttf`. Lokasinya: `/usr/share/fonts/truetype/google-fonts/ofl/montserrat/Montserrat[wght].ttf`.
   - Taruh `captions.json` dan `tex/` di root proyek.
2. Ubah `data.js`:
   - `E` berisi waktu tiap kejadian dunia, disinkronkan ke kata di VO.
   - `SHOTS` berisi 20–24 shot. Tiap shot mengikuti satu kalimat (1,5–5 detik) dan punya `keys` (posisi kamera `p` dan target `l`) yang terus bergerak. Pakai `cut:true` hanya untuk selebrasi.
   - `CHARS` berisi track karakter `[t0, t1, x, y, z, ekspresi, pose]`. Nilai `y` adalah tinggi tanah tempat karakter berdiri.
   - `LABELS` berisi istilah "Ini namanya…", angka penting, dan kata klimaks (misalnya KEMARAU, TANPA LISTRIK).
3. Ubah `main.js` untuk dunia topik baru. Pola yang bisa dipakai ulang:
   - **Material:** `MeshToonMaterial` dengan gradient 3 tingkat dan `RoundedBoxGeometry`.
   - **Tanah:** potongan depan di `z = CUT (1.5)` dengan tekstur berlapis, plus tanah dalam sampai `y = -12` supaya tidak ada langit di bawah potongan.
   - **`dbox()` + `shape(m, x0,x1, z0,z1, yb, yl, yr)`:** kotak dengan atas miring/datar dan UV koordinat dunia. Dipakai untuk lereng→teras, air yang naik, saluran yang tumbuh, dan talang.
   - **Pertumbuhan objek:** `scale` 0→1 (tiang, galian), pop-in `backOut`, pipa tumbuh lewat `setDrawRange`, torus `arc` untuk roda yang dirakit.
   - **Air:** material transparan dengan `stripeTex` yang offset-nya bergerak (arus), plane air terjun bertekstur, dan partikel instanced untuk tetes, percikan, hujan, lumpur, konfeti, serta titik aliran di jalur `CatmullRomCurve3`.
   - **Benda berisi air** (toren, ember) dibuat transparan saat close-up supaya isinya kelihatan.
   - **Klimaks:** ubah warna langit, matahari, rumput, dan daun (kemarau/terik/senja/malam dengan bintang, bulan, dan lampu). Kembalikan ke siang pada shot selebrasi.
   - **Karakter:** billboard dengan `alphaTest` dan `customDepthMaterial` (berbayangan), ditambah bob, kedip, squash, dan lompatan saat `cheer`.
   - **Overlay 2D:** label pill di atas (`y≈300`) dan caption 1–2 kata (`y≈1400`, Montserrat 800 88px, putih dengan stroke hitam), ditambah vignette tipis.
4. Render frame storyboard dengan `node scripts/render.mjs frames sb <f1,f2,...>` (jalankan dengan `ROOT=<proyek>`). Ambil frame tengah tiap shot plus 10–12 momen kunci. Gabungkan dengan `python3 scripts/sheet.py sb storyboard.jpg 9`, lalu **lihat gambarnya sendiri**.
5. **Checklist kerapian.** Perbaiki dan render ulang frame yang bermasalah sampai semua lolos:
   - Karakter tidak terpotong di pinggir layar, tidak berupa wajah raksasa, dan tidak ada objek yang melintang di depan wajah.
   - Karakter tidak berdiri di dalam lubang, sungai, atau di balik roda/tiang dari sudut kamera.
   - Objek utama terlihat. Kamera tidak menembus tanah, dinding, atau tebing, dan tidak ada pohon yang menutupi aksi.
   - Proses yang disebut narasi benar-benar terlihat dan terbaca pada detik itu.
   - Caption tidak menutupi wajah. Tidak ada langit atau kekosongan di bawah potongan tanah.

   **Cara cepat:** cek apakah karakter masuk frame dengan menghitung sudut. Setengah FOV horizontal ≈ `atan(tan(fov/2) × 0.5625)`. Jika terlalu dekat atau terpotong, pindahkan karakter ke sepanjang garis pandang kamera.

### Tahap 7: Render final + audio
1. Render video dengan `node render.mjs video video_noaudio.mp4 0 <ceil(durasi×30)>` di background. Prosesnya ±0,4–0,7 detik per frame, jadi sekitar 15–25 menit. Cek progres tiap ±9 menit dan tunggu sampai selesai sebelum membalas user.
2. Sambil menunggu, siapkan audio:
   - Sesuaikan daftar kejadian di `sfx.py`. Efek suara dibuat secara sintetis: whoosh per transisi, pop per label, klik, tetes, gemericik, gedebuk, dengung, chime.
   - Normalisasi VO ke -14 LUFS, lalu campur VO dan SFX dengan `amix normalize=0,alimiter`.
   - Jika user mengirim musik atau SFX sendiri, pakai file itu. Musik diletakkan 20–24 dB di bawah VO. Ingatkan soal lisensi: CC0 aman, CC BY wajib mencantumkan kredit.
3. Gabungkan video dan audio (`-c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart`). Verifikasi dengan `ffprobe`, lalu periksa 8–10 frame acak secara visual.
4. Kirim MP4 dengan nama judul (misalnya `Kincir_Air.mp4`). Ringkas alur video dalam poin pendek, lalu tawarkan revisi per detik dan caption upload.

### Tahap 8: Revisi
User menyebut detik tertentu. Ubah `data.js` atau `main.js` saja, render ulang frame detik itu untuk dicek, lalu render ulang videonya.

### Tahap 9: Caption upload (Facebook/TikTok/Reels)
Berikan caption dalam code block siap copy:
- Judul pertanyaan plus emoji.
- Satu paragraf proses dengan angka penting, plus klimaksnya.
- Kalimat filosofis dari naskah.
- "Habis ini kamu mau bikin apa? Tulis di komentar 👇".
- 12–15 tagar Indonesia (topik, #faktaunik, #tahukahkamu, #edukasi, #caramembuat, #animasi, #fyp, #reelsfacebook).

Tambahkan juga versi pendek satu baris.

## Catatan teknis
- Chrome headless lewat Playwright di `/opt/npm-tools/node_modules/playwright` dengan flag `--use-angle=swiftshader --enable-unsafe-swiftshader`. Sesuaikan import di `render.mjs` jika path berbeda. `ROOT` diambil dari env `ROOT` atau folder kerja.
- `index.html` memakai importmap `"three"` → `/node_modules/three/build/three.module.min.js`, yang dibutuhkan oleh addons `RoundedBoxGeometry` dan `BufferGeometryUtils`.
- Render bersifat deterministik: `t = frame/30`, semua acakan memakai `rng(seed)`, dan output JPEG di-pipe ke FFmpeg (libx264 crf 17, yuv420p).
- Tone mapping `NeutralToneMapping`. Karakter dan teks memakai `toneMapped:false`.
- Font canvas memakai `@font-face` Montserrat. Tunggu `document.fonts.load` selesai sebelum membuat tekstur teks.
- Tekstur karakter berukuran 480×600 dengan kaki di y=560. Tinggi karakter di dunia 1,8 m × skala.
- Situs seperti freesound.org tidak bisa diakses dari workspace. Minta user mengunduh sendiri lalu mengirim filenya.
