# Motion Sports v1.0.0

HP Android sebagai raket, laptop sebagai layar. Konsep: [konsep-game-motion-sports.md](konsep-game-motion-sports.md).

## Menjalankan

```sh
npm install
npm start           # terminal 1: build lalu server di port 3000
ngrok http 3000     # terminal 2
```

1. Buka `http://localhost:3000` di laptop (bukan URL ngrok; room hanya bisa dibuat dari laptop).
2. Scan QR dengan HP. Jika muncul halaman peringatan ngrok, tekan **Visit Site**.
3. Isi nama, tekan **Aktifkan sensor**.
4. Pegang HP tegak seperti gagang raket, layar menghadap Anda, tekan **Kalibrasi**.

`npm test` dan `npm run typecheck` untuk pemeriksaan.

## Bermain melawan bot

Pilih tingkat, tekan **Mulai**, ayunkan HP untuk servis. Saat lingkaran di lapangan menutup dan berubah hijau, pukul. Lebih cepat dari itu mengarah silang, lebih lambat searah; smash yang terlambat menyangkut net. Sampai 7 poin. Aturan dan angka bot ada di `src/game/badminton.ts`.

## Merekam sampel ayunan

Di laptop, buka **Alat uji**, pilih jenisnya, tekan **Rekam**, tunggu hitungan mundur, ayunkan sekitar 10 kali dengan jeda 1-2 detik, lalu tekan **Stop**. File tersimpan di `recordings/`. Jenis `bukan` diisi sekitar 1 menit gerakan yang bukan pukulan (memindahkan HP, mengobrol, jalan).

## Deteksi ayunan

Setiap ayunan yang terdeteksi tampil di laptop (jenis dan kekuatan 0-100) dan HP bergetar. Ambang ada di `src/shared/swing.ts` (`TUNING`) dan diuji dengan memutar ulang file di `recordings/`. Arah untuk tangan kiri dicerminkan dari tangan kanan dan belum diuji.

## Daftar uji di HP

- [ ] Scan sampai raket bergerak kurang dari 30 detik
- [ ] Arah raket benar saat HP diputar kiri/kanan, direbahkan depan/belakang, dimiringkan
- [ ] Pengiriman 30-60 Hz
- [ ] Latency p95 (perkiraan, setengah RTT) di bawah 100 ms
- [ ] Jaringan HP dimatikan lalu dinyalakan: tersambung lagi sebagai pemain yang sama
