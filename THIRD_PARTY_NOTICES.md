# Sumber, inspirasi, dan hak pihak ketiga

Lisensi proyek untuk karya asli tidak mengubah hak atas materi pihak ketiga.
Daftar ini mencatat sumber yang diketahui; ini bukan bukti izin redistribusi.

| Materi                                | Asal dan ketentuan                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inspirasi peta kurikulum              | [course.csui.dev](https://course.csui.dev/). Dikreditkan sebagai inspirasi konsep; kode dan aset visual situs tidak disalin. Atribusi ini tidak menyatakan kerja sama atau pengesahan.                                                                                                                                                               |
| Gaya dan token desain turunan AlignUI | Lihat [notice MIT AlignUI](#lisensi-alignui).                                                                                                                                                                                                                                                                                                        |
| Arsip ujian Himakom UGM               | Nama mata kuliah dan metadata berkas bersumber dari [arsip Himakom UGM](https://himakom.ugm.ac.id/exam/) beserta folder Drive yang ditautkan. Pengelompokan dinormalisasi menjadi mata kuliah dan tahun. PDF tetap di Drive sumber; hak atas isi berkas tetap milik pemiliknya dan tidak dilisensikan ulang oleh proyek ini.                         |
| Dokumen UGM dan ekstraksi             | Sumber ada di `docs/curriculum/sources/`; page manifests dan audit terstruktur ada di `docs/curriculum/data/`; hasil ekstraksi per kurikulum di `docs/curriculum/<id>/` menyimpan sumber dan provenance baris. Tidak ada pemberian lisensi ulang atas isi dokumen UGM. Izin redistribusi PDF, snapshot, dan teks ekstraksi masih perlu dikonfirmasi. |
| Logo HIMAKOM UGM                      | `apps/web/public/brand/himakom-*.png`; aset resmi dari [HIMAKOM UGM](https://himakom.ugm.ac.id/), sumber dicatat di [asal aset](apps/web/public/brand/README.md). Berkas tidak dimodifikasi. Hak logo tetap milik pemiliknya dan tidak dilisensikan ulang oleh proyek ini.                                                                           |
| Logo OmahTI                           | `apps/web/public/brand/`; [asal aset](apps/web/public/brand/README.md). Hak merek dan logo tetap milik pemiliknya. Pemakaian dalam aplikasi bukan izin penggunaan ulang oleh fork. Izin penggunaan/redistribusi perlu dikonfirmasi.                                                                                                                  |
| Ikon perusahaan                       | Sumber, lisensi, dan perubahan setiap aset dicatat di [company-logos/README.md](apps/web/public/company-logos/README.md). Merek tetap milik pemilik masing-masing; lisensi aset tidak memberikan hak merek.                                                                                                                                          |
| GIF Sonic                             | `apps/web/public/theme/sonic-dancing.gif`; [asal aset](apps/web/public/theme/README.md). Sumber Tenor dan referensi portfolio-magic tidak membuktikan lisensi terbuka. Konfirmasi izin atau ganti dengan aset orisinal/berlisensi jelas sebelum mempromosikan paket aset sebagai bebas digunakan ulang.                                              |
| Dependensi dan font                   | Lisensi masing-masing paket tetap berlaku; periksa notice di paket yang didistribusikan. `bun.lock` mengunci versi dependensi.                                                                                                                                                                                                                       |
| Skill agent ui-sdk                    | `.agents/skills/ui-sdk/` disalin dari [vercel-labs/ui](https://github.com/vercel-labs/ui) pada commit `855bc7fd`, tercatat di `skills-lock.json`. Paket `@ui-sdk/core` dan `@ui-sdk/react` berlisensi Apache-2.0.                                                                                                                                    |
| Skill agent gestures                  | `.agents/skills/gestures/` disalin dari [emilkowalski/skills](https://github.com/emilkowalski/skills) pada commit `64eb3deb`, tercatat di `skills-lock.json`, berlisensi MIT.                                                                                                                                                                        |
| Font Geist                            | [Geist oleh Vercel](https://github.com/vercel/geist-font), didistribusikan melalui `@fontsource-variable/geist` dengan lisensi SIL Open Font License 1.1. Web menggunakan subset bernama internal G13GeistSubset; lisensi disalin ke `apps/web/src/fonts/geist-LICENSE.txt`.                                                                         |
| Ikon aplikasi & favicon (`☕`)        | `apps/web/public/favicon.svg` (serta turunan PNG `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` dengan padding/latar putih pada Apple Touch Icon) berasal dari [Twemoji `2615.svg` v15.1.0](https://github.com/jdecked/twemoji) oleh Twitter / jdecked, berlisensi [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).                |

Kontributor harus menyertakan URL asal, pemilik, lisensi, serta modifikasi untuk
materi pihak ketiga baru. Atribusi saja tidak menggantikan izin pemakaian.

Font Inter untuk web berasal dari [Inter Project](https://github.com/rsms/inter) melalui `@fontsource-variable/inter`, berlisensi SIL OFL 1.1. Subset memakai nama internal G13InterSubset; lisensi tersedia di `apps/web/src/fonts/inter-LICENSE.txt`.

## Lisensi AlignUI

Sebagian gaya komponen dan token desain diadaptasi dari [AlignUI Next.js TypeScript starter, commit f37bd913](https://github.com/alignui/alignui-nextjs-typescript-starter/tree/f37bd913a058ceca39d5bfc2369ec420018e5716).

MIT License

Copyright (c) 2024 Doğukan Çavuş

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
