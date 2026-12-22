# Motion Sports: pekerjaan lanjutan (Phase 4 dan seterusnya)

Tempel dokumen ini di awal sesi baru, lalu tulis fase yang mau dikerjakan, misalnya: "Kerjakan Phase 4".

## Konteks

- Game badminton berbasis web: HP Android jadi raket, laptop jadi layar.
- Folder `C:\myproject\yuragames`, repo https://github.com/ykrambe/yuraminton (branch `master`).
- Versi `v1.0.0` selesai: Phase 1 (pairing), Phase 2 (deteksi ayunan), Phase 3 (lawan bot).
- Konsep lengkap: `konsep-game-motion-sports.md`. Cara menjalankan: `README.md`.
- Tujuan: proyek pribadi untuk dimainkan bersama teman dan keluarga. Tanpa akun dan database.

## Cara kerja yang dipakai selama ini

- Tanyakan keputusan yang belum ada, beri rekomendasi, baru kerjakan.
- Tes dulu untuk logika, lalu `npm test`, `npm run typecheck`, `npm run build`.
- Satu package (belum npm workspaces). Kode sesederhana mungkin.
- Commit dan push hanya kalau diminta.

## Peta kode

| File | Isi |
|---|---|
| `server/index.ts` | Socket.IO: room, relay sensor, rekaman, umpan balik getar |
| `server/rooms.ts` | Join, slot pemain, reconnect (`MAX_PLAYERS = 1`) |
| `server/recording.ts` | Menyimpan sampel ayunan ke `recordings/` |
| `src/controller/Controller.tsx` | Halaman HP |
| `src/host/Host.tsx` | Lobby, HUD, sambungan ayunan ke game |
| `src/host/Court.tsx`, `Racket.tsx` | Adegan 3D |
| `src/game/badminton.ts` | Aturan, lintasan, timing, bot (`WINDOW`, `LEVELS`) |
| `src/shared/swing.ts` | Deteksi ayunan (`TUNING`) |

## Keputusan yang sudah berlaku

- HP dipegang tegak seperti gagang raket, layar menghadap pemain; tombol Kalibrasi.
- Koneksi lewat ngrok; latency p95 terukur 55 ms di HP asli.
- Karakter bergerak otomatis. Visual low-poly dari kode, tanpa file model.
- Pukulan: biasa (forehand/backhand), smash, lob. Tangan dominan dipilih di HP.
- Arah dari timing: cepat = silang, tepat = tengah (lebih cepat), lambat = searah.
- Sampai 7 poin tanpa selisih 2; pemenang rally servis.
- Bot 3 tingkat. Kamera di belakang pemain.

## Phase 4: dua HP, 1 lawan 1

### Diputuskan dulu

1. **Tampilan:** satu kamera bersama dari samping atau agak tinggi (rekomendasi: coba ini dulu), atau layar terbagi dengan kamera di belakang tiap pemain.
2. **Lawan bot:** tetap ada sebagai mode satu pemain (rekomendasi: ya).
3. **Mulai pertandingan:** tombol di laptop setelah dua HP tersambung, atau tiap pemain menekan Ready di HP (konsep menyebut Ready).
4. **Skor di HP:** perlu tampil atau tidak (konsep: event `game:state`, `game:result`).

### Pekerjaan

- [ ] `MAX_PLAYERS = 2`; perbarui tes di `server/rooms.test.ts`.
- [ ] `Host.tsx` masih menyimpan satu `feed`, satu detektor dan satu penghitung ayunan, dan mengosongkannya tiap `playerId` berganti. Pisahkan per pemain.
- [ ] `badminton.ts` memakai sisi `'you' | 'bot'`. Ubah jadi dua sisi yang masing-masing bisa manusia atau bot; `swing()` harus tahu siapa yang memukul. Arah silang/searah dicerminkan untuk sisi seberang.
- [ ] `Court.tsx`: karakter lawan memakai raket HP kedua, bukan animasi bot. Lingkaran penanda per pemain dengan warna berbeda.
- [ ] Jeda kalau **salah satu** HP terputus (sekarang hanya kalau semuanya terputus).
- [ ] `record:start` memakai `players[0]`; tambahkan pilihan pemain atau biarkan pemain 1.
- [ ] Uji latency dan stabilitas dengan dua HP.

### Lulus kalau

- Dua pemain menyelesaikan satu pertandingan tanpa identitas controller tertukar.
- HP yang terputus bisa tersambung lagi tanpa merusak skor.
- Latency p95 tiap HP di bawah 100 ms.

## Phase 5: polish dan ekspansi

Urutan yang disarankan:

1. **Suara:** pukulan, poin, sorak. Aset CC0 (misalnya Kenney.nl) atau bunyi sintetis Web Audio.
2. **Animasi dan efek:** ayunan karakter, jejak shuttlecock, kilatan saat PERFECT.
3. **Tutorial singkat** di layar dan menu utama (Play, Settings, How to Play).
4. **Olahraga lain** (tenis, bowling, golf). Pecah jadi npm workspaces saat olahraga kedua benar-benar dimulai.
5. **Opsional:** akun, leaderboard, online multiplayer. Jika dihosting publik, tambahkan rate limiting.

## Utang dan hal yang belum teruji

- Ambang deteksi ditala pada rekaman yang sama dengan yang dipakai tes, jadi angkanya optimistis: terdeteksi 43/45, jenis benar 40/43, salah deteksi 6 kali dalam sekitar 2,5 menit gerakan biasa. Perbaiki dengan rekaman baru, idealnya dari orang lain juga (penting untuk dua pemain).
- Mode kidal hanya cerminan dari tangan kanan, belum diuji.
- iPhone belum diuji.
- Jeda HP ke laptop di game dipatok 60 ms (`LATENCY` di `Host.tsx`), tidak mengikuti angka terukur per HP.
- Arah raket dari orientasi HP bisa bergeser lama-lama; tombol Kalibrasi mengatasinya.
- Bundel halaman laptop sekitar 950 KB (Three.js); belum jadi masalah di localhost.
