# Plants vs. Zombies Web

Game Plants vs. Zombies berbasis web menggunakan HTML, CSS, dan JavaScript murni tanpa framework atau proses build.

## Fitur Utama

- 10 stage bertingkat dengan latar siang dan malam serta progres tersimpan otomatis di browser.
- 9 tanaman: Sunflower, Peashooter, Wall-nut, Snow Pea, Potato Mine, Chomper, Repeater, Cherry Bomb, dan Jalapeno.
- 4 jenis zombie: Zombie Biasa, Zombie Bendera, Zombie Kerucut, dan Zombie Ember.
- Dukungan klik dan seret untuk menanam benih maupun memakai sekop.
- Panduan Kebun berisi daftar tanaman, zombie, dan cara bermain.
- Pengaturan suara, kecepatan 1x atau 2x, layar penuh, serta ganti nama pemain.

## Kontrol

- Klik atau seret kartu benih ke petak rumput untuk menanam.
- Klik atau seret sekop untuk mencabut tanaman.
- Klik matahari untuk mengumpulkan energi.
- Angka 1 sampai 9 untuk memilih benih cepat.
- Tombol S untuk sekop, F untuk layar penuh, Spasi atau P untuk jeda, dan Escape atau klik kanan untuk batal.

## Cara Menjalankan

Buka langsung file `index.html` di browser, atau jalankan server lokal dari folder project:

```powershell
python -m http.server 8765
```

Lalu buka `http://localhost:8765` di browser.

## Struktur Folder

- `index.html` : halaman utama game.
- `css/style.css` : tampilan antarmuka dan tata letak.
- `js/` : konfigurasi stage, mesin game, entitas, renderer kanvas, audio, dan manajer aset.
- `assets/` : gambar latar, kartu benih, antarmuka, frame animasi PNG, dan efek suara WAV.
