# Sistem Cuti Pampasan · Unit Pengambilan Pelajar

Sistem ringkas untuk merekod jam kerja lebih masa dan permohonan cuti gantian staf, dengan baki dalam jam dan minit.

- **Halaman:** `index.html` (dihoskan di GitHub Pages)
- **Pangkalan data:** Google Sheet melalui Google Apps Script (`apps-script/Code.gs`)
- **Panduan pemasangan:** [PANDUAN.md](PANDUAN.md)

## Ciri utama

- Log masuk **Admin** (Kerani Cuti) dan **Staf** dengan nama dan kata laluan
- Staf hanya melihat rekod sendiri, menghantar permohonan dan mengemas kini maklumat diri
- Permohonan staf terus masuk ke Rekod Pampasan dengan status *Menunggu*
- Borang PDF permohonan cuti gantian dijana secara automatik semasa staf menekan Hantar
- Baki ditolak mengikut jam paling awal luput dahulu (FIFO)
- Eksport CSV dan Excel untuk admin

Sistem ini tidak disambungkan kepada e-Cuti atau sistem rasmi USM.
