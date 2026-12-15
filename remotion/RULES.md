# Channel Production Rules — International 3D YouTube Shorts

Dokumen ini adalah standar wajib untuk setiap konten video YouTube Shorts yang diproduksi di repository ini.

---

## 1. Spesifikasi Teknis Output (YouTube Shorts)
- **Resolusi:** `1080 x 1920` (9:16 Vertical Full HD)
- **Frame Rate:** `60 fps`
- **Durasi Target:** Menyesuaikan durasi aktual audio narasi hasil cloning (`Math.ceil(durationSec * 60)`).
- **Safe Zone UI YouTube Shorts:**
  - Hindari menaruh teks penting di **15% area atas** (`0–288px`), **20% area bawah** (`1536–1920px`), dan **15% sisi kanan bawah** (tombol Like/Comment/Share).
  - Judul/headline editorial ditempatkan di **upper-third (`y ≈ 18%–33%`)**, hero visual 3D/2.5D di **center (`y ≈ 44%–68%`)**, dan kinetic captions di area aman bawah (`y ≈ 72%–79%`).

---

## 2. Identitas & Value Khas Channel ("Warm Editorial 2.5D/3D")
Mengacu pada gaya motion graphic editorial modern yang bersih, hangat, dan *tactile*:

- **Palet Warna Konsisten:**
  - **Primary Background:** Warm Peach / Blush / Cream radial gradient (`#F7D9C8` → `#F3E7E3` → `#FAF3EE`).
  - **Contrast Beat Background (1 babak klimaks per video):** Deep Moody Navy-to-Dark-Teal radial gradient (`#17456B` → `#0A1922`) untuk momen *mind-blown* / kontras visual.
  - **Aksen Utama:** Warm Amber / Ochre Gold (`#D98A2B` / `#E09132`) untuk angka kunci, highlight, dan handle UI.
  - **Teks Utama:** Charcoal / Slate Gray (`#3D3835` / `#5A5552`) di background terang, dan Crisp Off-White (`#F8FAFC`) di babak kontras gelap.
- **Elemen Ciri Khas (Brand Stamp):**
  1. **Mixed Editorial Typography:** Kombinasi **Bold Geometric Sans-Serif** + **Italic Serif** dalam satu kalimat (contoh: `you've never` + *`actually`* + `touched anything`), masuk dengan animasi **Gaussian blur-to-sharp**.
  2. **Shadowed Cream Pill Badge + Odometer Counter:** Badge kapsul berwarna krem/putih dengan *soft drop shadow* dan angka yang bergulir vertikal (*slot-machine/odometer roll*).
  3. **Subtle Radial Square Grid & Sweeping Ribbons:** Grid kotak tipis yang memudar di tepi + pita lengkung *apricot/peach* di belakang objek 3D.
  4. **Interactive Bounding Box & Dashed Callout Lines:** Motif kotak seleksi tipis dengan 4 *corner handles* berwarna amber + kursor animasi, serta garis putus-putus lengkung (*leader lines*) yang menunjuk ke objek 3D.
  5. **Shallow DoF Foreground Framing:** Elemen *out-of-focus* di sudut layar dengan parallax halus untuk kedalaman ruang.

---

## 3. Aturan Animasi 3D & Pacing
- **Studio-Lit 3D Objects:** Gunakan `@remotion/three` dengan pencahayaan studio lembut, material *tactile* (matte/ceramic/glass), dan refleksi/bayangan lantai yang halus (bukan wireframe cyberpunk murahan).
- **Snappy Scene Beats:** Setiap 2.5–4.5 detik harus ada transisi babak yang jelas (pan vertikal halus, perubahan state 3D, atau pergantian skala).
- **Anti-AI-Slop Policy:** Dilarang menumpuk emoji acak, background gameplay, atau subtitle paragraf panjang. Caption maksimal 2–4 kata per beat dan **wajib sinkron dengan timestamp audio**.

---

## 4. Pipeline Audio & Voice Cloning (Python)
- **Base Voice Sample:** `public/component/base_voice_eng.mp3`
- **Voice Cloning Script:** `scripts/clone_voice.py` (menggunakan `f5-tts-mlx` di Apple Silicon + `mlx-whisper` untuk auto-transcribe referensi dan menghasilkan *word-level timestamps*).
- **Output Audio & Manifest:** Audio narasi hasil cloning disimpan di `public/audio/` dan timestamp kata/scene disimpan di `src/Shorts/data/narrationManifest.json` agar caption dan transisi scene selalu sinkron 100%.


---

## 5. Aturan Fleksibilitas Durasi & Storytelling PlainSight (`@PlainSight`)
Bobot cerita menentukan durasi (tidak dikunci kaku di 30 detik):

### A. Matriks Format & Durasi
| Format | Durasi | Kapan Digunakan |
| :--- | :--- | :--- |
| **Quick Hit** | `25–35 detik` | 1 fakta tunggal yang langsung *mind-blowing* tanpa butuh banyak konteks. |
| **Mini-Story** | `45–60 detik` | Topik yang punya misteri, paradoks, konflik logika, atau eksperimen/sejarah singkat. |
| **Mini-Doc Short** | `60–90 detik` | Topik berlapis dengan lebih dari satu *plot twist* sebelum kesimpulan akhir. |

### B. 6 Pilar Storytelling PlainSight
1. **Niche (`Science Hidden in Plain Sight`):** Geser sudut pandang dari sekadar "fakta unik" menjadi **misteri tersembunyi di balik benda/pengalaman sehari-hari**.
2. **Topic (Friksi & Kontradiksi):** Pilih hal yang dianggap wajar oleh semua orang, lalu benturkan dengan realitas sains yang terasa mustahil.
3. **Script (Aturan *But* / *Therefore* + *Open Loop*):**
   - Hindari struktur daftar fakta (*Fakta A, lalu B, lalu C*). Gunakan jembatan sebab-akibat **Tetapi (*But*)** dan **Maka (*Therefore*)** antar-kalimat.
   - Wajib tanamkan **Open Loop** (pertanyaan/misteri) di **3 detik pertama** yang jawabannya baru dibuka di akhir.
4. **Structures (Alur 4 Babak untuk 45–60 Detik):**
   - **0–4 dtk (*The Anomaly*):** Mulai dari benda/pengalaman harian yang tiba-tiba dibuat terasa aneh.
   - **5–18 dtk (*The Setup & Conflict*):** Bangun ketegangan—jelaskan kenapa hal itu seharusnya tidak masuk akal secara logika awam.
   - **19–40 dtk (*The Shift & Escalation*):** Masuk ke *"Tapi ternyata..."* — momen transisi visual dari **peach ke navy** khas PlainSight untuk membedah mekanisme sainsnya secara bertahap.
   - **41–55 dtk (*The Payoff & Reframe*):** Jawab misteri dari detik pertama, lalu tutup dengan satu kalimat reflektif yang mengubah cara penonton memandang benda tersebut selamanya.
5. **Stats (Kompas Evaluasi YouTube Studio):** Pantau **Viewed vs. Swiped Away** (menguji kekuatan Hook 3 detik pertama) dan **titik drop-off grafik retensi** (mendeteksi babak mana yang melambat).
6. **Yours (Identitas PlainSight):** Pertahankan palet **peach-to-navy**, aset 3D minimalis yang bersih, tipografi **serif italic oranye/amber**, dan tone narasi yang tenang namun menghantam.
