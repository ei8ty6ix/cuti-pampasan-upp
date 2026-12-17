# Panduan Pemasangan Sistem Cuti Pampasan UPP

Sistem ini mempunyai dua bahagian:

| Bahagian | Di mana | Fungsi |
|---|---|---|
| Halaman web (`index.html`) | GitHub Pages | Paparan admin dan staf, borang PDF |
| Pangkalan data | Google Sheet + Apps Script | Simpan rekod, semak kata laluan, kawal data setiap staf |

Halaman di GitHub Pages tidak menyimpan sebarang data. Semua rekod disimpan dalam Google Sheet anda. Apps Script menyemak kata laluan dan hanya menghantar rekod staf itu sendiri kepada staf yang log masuk.

Anggaran masa: 15 hingga 20 minit.

---

## Bahagian 0: Letak fail dalam GitHub

1. Log masuk ke [github.com](https://github.com) dan klik **New repository** ([github.com/new](https://github.com/new)).
2. Nama repo: **cuti-pampasan-upp**. Pilih **Public** (GitHub Pages percuma memerlukan repo awam). Klik **Create repository**.
3. Klik pautan **uploading an existing file**. Buka zip `cuti-pampasan-upp.zip`, kemudian seret `index.html`, `README.md`, `PANDUAN.md` dan folder `apps-script` ke halaman itu. Klik **Commit changes**.

Repo ini hanya mengandungi kod. Tiada rekod atau kata laluan disimpan dalam repo.

## Bahagian A: Sediakan Google Sheet dan Apps Script

1. Buka [sheets.new](https://sheets.new) menggunakan akaun Google unit (contoh: akaun Gmail unit). Namakan Sheet, contohnya **Cuti Pampasan UPP**.
2. Di menu atas, pilih **Sambungan (Extensions) > Apps Script**.
3. Padam semua kod dalam fail `Code.gs` yang terbuka. Salin seluruh kandungan fail [`apps-script/Code.gs`](apps-script/Code.gs) dari repo ini dan tampal di situ. Tekan ikon **Simpan** (disket).
4. (Pilihan) Klik ikon gear **Tetapan projek** dan tandakan *Show "appsscript.json" manifest file*. Buka `appsscript.json` dan gantikan dengan kandungan [`apps-script/appsscript.json`](apps-script/appsscript.json). Ini menetapkan zon masa Malaysia.
5. Kembali ke tab Google Sheet dan **muat semula (refresh)** halaman. Menu baharu **Cuti Pampasan** akan muncul di sebelah kanan menu Bantuan.
6. Pilih **Cuti Pampasan > 1. Sediakan sistem**.
   - Kali pertama, Google akan meminta kebenaran. Pilih akaun anda > **Advanced / Lanjutan** > **Go to ... (unsafe)** > **Allow**. Amaran ini biasa untuk skrip yang anda tulis sendiri.
   - Tiga tab akan dibuat: **Rekod**, **Staf** (16 staf sudah dimasukkan) dan **Tetapan** (9 jam = 1 hari, sah 6 bulan).
7. Pilih **Cuti Pampasan > 2. Tetapkan kata laluan admin**. Masukkan kata laluan admin, sekurang-kurangnya 8 aksara. Kata laluan ini untuk Kerani Cuti log masuk sebagai Admin.
8. Pilih **Cuti Pampasan > 3. Tetapkan kata laluan staf**. Masukkan `13` (Zuhairi), kemudian `1234`. Staf lain boleh ditetapkan kemudian dari halaman Admin, menu **Akaun Staf**.

## Bahagian B: Terbitkan Apps Script sebagai Web App

1. Dalam Apps Script, klik **Deploy > New deployment**.
2. Klik ikon gear di sebelah *Select type* dan pilih **Web app**.
3. Isi seperti berikut:
   - **Description:** Cuti Pampasan
   - **Execute as:** Me (akaun anda)
   - **Who has access:** Anyone
4. Klik **Deploy**, kemudian salin **Web app URL**. URL itu bermula dengan `https://script.google.com/macros/s/` dan berakhir dengan `/exec`.

"Anyone" diperlukan supaya halaman GitHub Pages boleh berhubung dengan skrip. Tiada sesiapa boleh membaca rekod tanpa kata laluan, kerana setiap permintaan disemak oleh skrip.

## Bahagian C: Sambungkan halaman kepada Web App

Pilih salah satu cara:

- **Cara 1 (disyorkan):** Di GitHub, buka fail `index.html` dan klik ikon pensel (Edit). Cari baris:
  ```
  const API_TETAP='';
  ```
  Tampal URL di antara tanda petik, contohnya `const API_TETAP='https://script.google.com/macros/s/AKfy.../exec';`. Klik **Commit changes**. Semua staf akan terus bersambung.
- **Cara 2:** Buka halaman sistem. Jika URL belum ditetapkan, halaman akan meminta URL. Tampal URL dan tekan **Sambung**. Cara ini hanya tersimpan dalam pelayar itu sahaja, jadi setiap staf perlu melakukannya sendiri.

## Bahagian D: Aktifkan GitHub Pages

1. Pastikan repo ialah **Public**. Jika tidak, buka **Settings > General**, di bahagian bawah pilih **Change visibility > Make public**.
2. Buka **Settings > Pages**. Di *Build and deployment*, pilih **Source: Deploy from a branch**, **Branch: main**, folder **/ (root)**. Klik **Save**.
3. Selepas satu atau dua minit, alamat sistem akan dipaparkan, contohnya `https://ei8ty6ix.github.io/cuti-pampasan-upp/`.

## Bahagian E: Cuba sistem

1. Buka alamat GitHub Pages. Pilih tab **Admin** dan log masuk dengan kata laluan admin.
2. Di **Rekod Pampasan**, tambah satu rekod kerja lebih masa untuk Zuhairi.
3. Log keluar. Pilih tab **Staf**, pilih **13 · Zuhairi**, kata laluan **1234**.
4. Isi **Maklumat saya** (alamat tetap, no. telefon, jawatan, alamat semasa cuti) dan simpan.
5. Tekan **+ Permohonan cuti gantian**, isi tarikh dan masa, tekan **Hantar permohonan**. Borang PDF akan dimuat turun secara automatik dan rekod terus masuk ke Sheet **Rekod** dengan status *Menunggu*.
6. Log masuk semula sebagai Admin untuk meluluskan atau tidak meluluskan permohonan.

---

## Mengemas kini skrip pada masa hadapan

Jika `Code.gs` diubah, tampal kod baharu, kemudian pilih **Deploy > Manage deployments > (pensel) Edit > Version: New version > Deploy**. URL kekal sama.

## Keselamatan: perkara yang perlu diketahui

- Kata laluan disimpan sebagai hash bergaram dalam Sheet **Staf** (lajur *kataLaluan*). Kata laluan asal tidak disimpan.
- Selepas 5 cubaan salah, nama itu dikunci selama 10 minit.
- Sesi log masuk tamat selepas 12 jam.
- Kata laluan 4 digit seperti 1234 mudah diteka. Minta staf menukar kata laluan selepas log masuk kali pertama (bahagian **Tukar kata laluan** dalam paparan staf).
- Sesiapa yang mempunyai akses edit kepada Google Sheet boleh melihat dan mengubah semua rekod. Hadkan perkongsian Sheet kepada Kerani Cuti sahaja.
- Untuk menarik balik akses seorang staf, padam isi sel *kataLaluan* staf itu dalam Sheet **Staf**.

## Perkara yang PERLU PENGESAHAN

Nilai berikut ialah tetapan awal dan perlu disahkan dengan pekeliling semasa. Nilai boleh diubah dalam halaman Admin (*Tetapan pengiraan*) atau dalam Sheet **Tetapan**:

- 9 jam = 1 hari cuti gantian
- Tempoh sah jam kerja lebih masa: 6 bulan dari tarikh bertugas
- Permohonan yang masih menunggu keputusan ditolak dari baki dahulu

Sistem ini tidak disambungkan kepada e-Cuti atau sistem rasmi USM.
