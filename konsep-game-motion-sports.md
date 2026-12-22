# Motion Sports — Game Design Document

> Versi 0.1 | Konsep awal | Nama sementara: Motion Sports

## 1. Ringkasan konsep

Motion Sports adalah game olahraga berbasis motion control yang dijalankan di laptop atau PC. Smartphone Android atau iOS berfungsi sebagai controller nirkabel. Pemain mengayunkan HP seperti raket untuk melakukan pukulan di dalam game, terinspirasi oleh Nintendo Switch Sports.

Game berbasis web, sehingga pemain tidak perlu menginstal aplikasi tambahan selama browser dan perangkat mendukung sensor yang diperlukan.

## 2. Tujuan dan target pemain

- Menyediakan pengalaman olahraga interaktif tanpa membeli controller khusus.
- Mendukung permainan kasual bersama teman dan keluarga.
- Membuat motion controller engine yang dapat digunakan kembali untuk berbagai olahraga.
- Memulai dengan badminton sebagai MVP (Minimum Viable Product: produk awal dengan fitur inti yang dapat dimainkan).

## 3. Gameplay utama: Badminton

Pemain mengontrol pukulan raket menggunakan gerakan HP. Karakter bergerak otomatis menuju area jatuh shuttlecock agar pemain fokus pada timing, arah dan kekuatan pukulan.

### Core gameplay loop

1. Pemain melakukan servis dengan ayunan HP.
2. Lawan mengembalikan shuttlecock.
3. Pemain menunggu shuttlecock memasuki area pukulan.
4. Pemain mengayunkan HP untuk mengembalikan shuttlecock.
5. Game menghitung hasil pukulan berdasarkan timing, jenis ayunan dan kekuatan relatif.
6. Rally berakhir ketika shuttlecock jatuh, keluar lapangan atau gagal dikembalikan.
7. Skor diperbarui dan rally berikutnya dimulai.

### Kontrol

| Gerakan | Aksi |
|---|---|
| Ayunan menyamping | Forehand atau backhand, sesuai tangan dominan dan kalibrasi |
| Ayunan dari atas ke bawah | Smash |
| Ayunan dari bawah ke atas | Lob |
| Ayunan pendek | Pukulan ringan |
| Ayunan cepat | Pukulan lebih kuat |
| Memiringkan HP | Membantu menentukan arah raket |
| Tombol pada layar HP | Pause, ready, kalibrasi ulang |

Pemetaan tersebut merupakan hipotesis awal dan perlu diuji pada perangkat nyata. Tidak semua gerakan dapat dibedakan secara andal hanya dengan sensor HP.

### Aturan pertandingan MVP

- Single player melawan bot dan local multiplayer 1 vs 1.
- Pertandingan arcade hingga 7 poin; pemain pertama mencapai 7 menang.
- Setiap rally menghasilkan satu poin.
- Shuttlecock keluar atau gagal melewati net menghasilkan poin bagi lawan.
- Aturan resmi badminton dapat ditambahkan sebagai mode terpisah.

### Sistem pukulan

- Timing: Early, Perfect, Late, Miss.
- Power: nilai relatif 0–100 berdasarkan intensitas gerakan, bukan pengukuran gaya fisik sebenarnya.
- Direction: kiri, tengah, kanan berdasarkan orientasi relatif saat pukulan.
- Cooldown: mencegah satu ayunan terhitung beberapa kali.
- Bot: mengatur waktu reaksi, akurasi dan kemungkinan kesalahan sesuai tingkat kesulitan.

## 4. User flow

```mermaid
flowchart TD
    A[Buka game di laptop] --> B[Buat room]
    B --> C[Tampilkan QR Code dan kode room]
    C --> D[Scan QR menggunakan HP]
    D --> E[Masukkan nama dan izinkan sensor]
    E --> F[Kalibrasi controller]
    F --> G[Ready di lobby]
    G --> H[Mulai pertandingan]
    H --> I[Hasil pertandingan]
    I --> G
```

### Tampilan laptop

- Main menu: Play, Settings, How to Play.
- Lobby: QR Code, kode room, status koneksi dan daftar pemain.
- Calibration: raket virtual mengikuti orientasi HP.
- Game: arena, karakter, shuttlecock, skor dan indikator timing.
- Result: pemenang, skor akhir, rematch.

### Tampilan HP

- Join room dan nama pemain.
- Enable Motion: tombol untuk meminta izin sensor.
- Pilihan tangan dominan dan kalibrasi posisi netral.
- Ready, status koneksi, pause dan recalibrate.
- Tampilan sederhana agar pemain tidak perlu melihat HP saat bermain.

## 5. Arsitektur sistem

```mermaid
flowchart LR
    A[HP Player 1] <-->|HTTPS / Socket.IO| S[Node.js Room Server]
    B[HP Player 2] <-->|HTTPS / Socket.IO| S
    S <-->|Socket.IO| G[Game Host di Laptop]
    G --> R[Game Engine dan Rendering]
```

Laptop menjalankan server dan game host. HP dan laptop berada pada jaringan Wi-Fi yang sama. QR Code memuat alamat controller dan token room sementara. Server memvalidasi keanggotaan room dan meneruskan input ke game host. Game host menjadi sumber kebenaran untuk simulasi dan skor pada MVP lokal.

### Tech stack yang diusulkan

| Komponen | Teknologi |
|---|---|
| UI | React, TypeScript, Vite |
| Game engine | Three.js + React Three Fiber |
| Simulasi awal | Custom arcade physics sederhana |
| Backend | Node.js, Express |
| Komunikasi | Socket.IO |
| Sensor | DeviceMotion API, DeviceOrientation API |
| Pairing | QR Code + token room |
| Penyimpanan MVP | In-memory |
| Pengujian | Vitest, pengujian perangkat nyata |

Database dan akun tidak diperlukan untuk MVP. Laravel dan PostgreSQL dapat dipertimbangkan untuk akun, leaderboard dan riwayat pertandingan di tahap berikutnya.

## 6. Motion controller engine

### Pipeline pemrosesan

```mermaid
flowchart LR
    A[Raw sensor data] --> B[Normalize axes]
    B --> C[Calibration]
    C --> D[Smoothing]
    D --> E[Gesture detection]
    E --> F[Game action]
```

- Accelerometer: membaca percepatan gerakan.
- Gyroscope: membaca kecepatan rotasi.
- DeviceOrientation: membaca orientasi perangkat; konversi ke quaternion untuk representasi rotasi internal.
- Calibration: menyimpan orientasi netral pemain.
- Smoothing: mengurangi noise tanpa menambah delay berlebihan.
- Gesture detection: mengenali ayunan melalui ambang intensitas, arah rotasi dan pola gerakan dalam jendela waktu pendek.
- State machine: IDLE → SWING_START → SWING_PEAK → SWING_END → COOLDOWN → IDLE.

Mulai dengan algoritma berbasis aturan, bukan machine learning. Simpan sampel sensor untuk evaluasi dan penyetelan threshold. Hindari mengintegrasikan percepatan untuk menghitung posisi absolut tangan karena drift akan terakumulasi.

### Contoh payload sensor

```json
{
  "seq": 123,
  "timestampMs": 12540,
  "acceleration": { "x": 2.5, "y": 8.2, "z": 1.3 },
  "rotationRate": { "alpha": 45, "beta": 120, "gamma": 10 },
  "orientation": { "alpha": 30, "beta": 15, "gamma": -5 }
}
```

Percepatan dalam m/s², rotationRate dalam derajat/detik, orientation dalam derajat. Timestamp relatif terhadap sesi perangkat; jangan langsung membandingkannya dengan jam perangkat lain tanpa sinkronisasi. Nilai sensor yang tidak tersedia harus ditangani sebagai null. Identitas pemain ditentukan server dari sesi socket, bukan dipercaya dari payload.

### Socket events

| Event | Arah | Fungsi |
|---|---|---|
| room:create | Host → Server | Membuat room |
| room:join | HP → Server | Pairing menggunakan token |
| room:state | Server → Host/HP | Status room dan pemain |
| player:ready | HP → Server | Status kesiapan |
| controller:motion | HP → Server → Host | Data sensor |
| controller:calibrate | HP → Server → Host | Kalibrasi ulang |
| game:start | Host → Server | Memulai pertandingan |
| game:state | Host → Server → HP | Status pertandingan |
| game:result | Host → Server → HP | Hasil pertandingan |

## 7. Struktur project

```text
motion-sports/
├── apps/
│   ├── game-host/       # UI laptop dan game engine
│   ├── controller/      # UI smartphone dan sensor
│   └── server/          # Room, pairing, socket gateway
├── packages/
│   ├── motion-engine/   # Kalibrasi, filter, gesture detection
│   ├── game-core/       # Aturan, simulasi, scoring
│   └── shared/          # TypeScript types dan event contracts
├── tests/
├── docs/
└── README.md
```

Gunakan npm workspaces untuk berbagi tipe dan modul antar aplikasi. Pisahkan motion engine dari aturan badminton agar dapat digunakan untuk game lain.

## 8. Roadmap implementasi

### Phase 1 — Proof of Concept (POC)

- [ ] Server lokal dan QR pairing satu HP.
- [ ] Izin sensor dan deteksi kemampuan perangkat.
- [ ] Dashboard data sensor real-time.
- [ ] Raket 3D mengikuti orientasi HP.
- [ ] Kalibrasi dan reconnect.

### Phase 2 — Motion engine

- [ ] Normalisasi sumbu dan smoothing.
- [ ] Deteksi ayunan dan kekuatan relatif.
- [ ] Rekam dan replay sampel sensor untuk pengujian.
- [ ] Uji forehand, backhand, smash dan lob pada perangkat nyata.

### Phase 3 — Badminton MVP

- [ ] Arena sederhana, shuttlecock dan karakter placeholder.
- [ ] Simulasi rally, hit window dan scoring.
- [ ] Bot dengan tingkat kesulitan dasar.
- [ ] Menu, tutorial, hasil dan rematch.

### Phase 4 — Local multiplayer

- [ ] Dua HP dalam satu room.
- [ ] Identitas controller dan slot pemain terpisah.
- [ ] Pause saat controller terputus dan pemulihan sesi.
- [ ] Pengujian latency dan stabilitas.

### Phase 5 — Polish dan ekspansi

- [ ] Animasi, audio original atau berlisensi, visual feedback.
- [ ] Tenis, bowling, golf dan olahraga lain.
- [ ] Akun, leaderboard dan online multiplayer (opsional).

## 9. Kriteria keberhasilan awal

Target berikut merupakan sasaran pengujian, bukan hasil yang sudah terukur.

- Pairing HP berhasil dalam waktu kurang dari 30 detik setelah halaman dibuka dan izin tersedia.
- Pengiriman sensor ditargetkan 30–60 Hz, sesuai kemampuan perangkat.
- Rendering laptop ditargetkan 60 FPS.
- Latency sensor-ke-visual p95 ditargetkan di bawah 100 ms pada Wi-Fi lokal; ukur menggunakan metode yang memperhitungkan perbedaan jam perangkat.
- Minimal 90% ayunan dasar terdeteksi dalam skenario pengujian terkontrol, dengan false positive diukur terpisah.
- Satu ayunan tidak menghasilkan lebih dari satu pukulan.
- Dua pemain dapat menyelesaikan pertandingan tanpa pertukaran identitas controller.
- Controller yang terputus dapat terhubung kembali tanpa merusak skor.

## 10. Risiko dan mitigasi

| Risiko | Mitigasi |
|---|---|
| Browser memblokir sensor | HTTPS dengan sertifikat dipercaya HP, permission melalui tombol |
| HP tidak memiliki gyroscope | Feature detection dan pesan perangkat tidak didukung |
| Jaringan Wi-Fi mengisolasi perangkat | Gunakan jaringan yang mengizinkan komunikasi antarperangkat; cek firewall laptop |
| Delay dan data menumpuk | Batasi frekuensi, buang sampel usang, gunakan volatile events untuk sensor |
| Orientasi berbeda antarperangkat | Normalisasi sumbu, kalibrasi, pengujian portrait/landscape |
| Gesture sulit dibedakan | Sederhanakan jenis pukulan, kumpulkan sampel, tuning threshold |
| Pairing tidak sah | Token acak berumur pendek, validasi room dan rate limiting |
| HP terlempar atau mengenai orang | Gunakan strap pengaman, area bermain kosong dan ayunan terkendali |

Catatan HTTPS: membuka http://IP-LAPTOP dari HP umumnya tidak memenuhi secure context untuk sensor. Gunakan HTTPS dengan sertifikat yang dipercaya perangkat atau tunnel HTTPS yang sesuai untuk pengujian. Jangan menonaktifkan keamanan browser sebagai solusi produksi.

## 11. Batasan dan keputusan awal

- Badminton, visual 3D sederhana, aturan arcade 7 poin, dan gerakan karakter otomatis dipilih sebagai usulan awal; belum merupakan keputusan final pengguna.
- Sensor HP tidak memberikan pelacakan posisi tangan absolut yang andal seperti sistem optical tracking.
- Dukungan Android/iOS bergantung pada hardware, browser dan izin sensor.
- Konsep belum diimplementasikan atau diuji pada perangkat nyata.
- Gunakan nama, aset, karakter dan audio original; jangan menyalin aset Nintendo Switch Sports.

## 12. Referensi teknis

- [MDN — DeviceMotionEvent](https://developer.mozilla.org/en-US/docs/Web/API/DeviceMotionEvent)
- [MDN — DeviceOrientationEvent](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent)
- [Socket.IO Documentation](https://socket.io/docs/v4/)
- [Three.js Documentation](https://threejs.org/docs/)
- [React Three Fiber](https://r3f.docs.pmnd.rs/)

## 13. Langkah berikutnya

Prioritas pertama adalah membuktikan bahwa HP dapat terhubung ke laptop dan mengendalikan raket virtual secara responsif. Jangan membangun arena atau karakter kompleks sebelum motion controller stabil. Setelah POC lolos pengujian, lanjutkan ke mini game badminton dan multiplayer.
