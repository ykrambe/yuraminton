# Motion Sports (POC)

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

## Daftar uji di HP

- [ ] Scan sampai raket bergerak kurang dari 30 detik
- [ ] Arah raket benar saat HP diputar kiri/kanan, direbahkan depan/belakang, dimiringkan
- [ ] Pengiriman 30-60 Hz
- [ ] Latency p95 (perkiraan, setengah RTT) di bawah 100 ms
- [ ] Jaringan HP dimatikan lalu dinyalakan: tersambung lagi sebagai pemain yang sama
