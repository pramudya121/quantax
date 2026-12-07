# Rencana: Perbarui Kontrak QuantaX di QMS Testnet

## Tujuan
Ganti alamat kontrak dan ABI lama dengan data di file yang dikirim, sambil mempertahankan WQMS dan jaringan QMS Testnet.

## Perubahan
- Ganti alamat Factory, Router, Library, Multicall, dan MultiPoolFarm sesuai file.
- Pertahankan WQMS `0x9AA510295aC664A3d5A3182a3eFe959DE2B12c34`.
- Perbarui alamat token QTX, BNB, ETH, MON, dan HYPE sesuai daftar baru.
- Sinkronkan ABI Factory, Router, Multicall, dan Farming; alamat Library dicatat tanpa ABI karena file memberikan ABI kosong.
- Pastikan Swap, Liquidity, Pools, Portfolio, Analytics, dan Farming memakai konfigurasi bersama, bukan alamat lama yang tersisa.
- Pertahankan Chain ID 19480 dan RPC QMS yang ada karena file tidak memberikan pengganti jaringan.

## Verifikasi
- Tambahkan tes regresi untuk alamat kontrak dan token yang diberikan, termasuk WQMS yang tidak berubah.
- Jalankan tes relevan dan periksa semua pemakaian alamat lama.
- Konfirmasi hasil build dari log preview. Pemeriksaan RPC baca-saja mengembalikan HTTP 403, jadi transaksi on-chain tidak akan dikirim dan validasi jaringan langsung tetap belum dapat dipastikan.

## Teknis
Semua perubahan tetap di frontend; tidak ada kontrak yang di-deploy dan tidak ada transaksi yang akan ditandatangani. ABI sumber dipertahankan sesuai file upload; tidak menambah fungsi yang tidak tercantum di sana.
