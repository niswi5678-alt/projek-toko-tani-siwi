# 🌾 Sistem Akuntansi Toko Pertanian

Web-apps akuntansi & manajemen untuk toko pertanian. Fokus pada **alur akuntansi yang jelas** (double-entry) dan dashboard admin yang lengkap.

## ✨ Fitur

- 🔐 **Auth** via Supabase (email/password)
- 📊 **Dashboard** interaktif: statistik, grafik penjualan, aksi cepat
- 📦 **Master Data**: Produk, Supplier, Pelanggan
- 🛒 **Pembelian** → otomatis jurnal (Persediaan/Kas/Utang)
- 💰 **Penjualan** → otomatis jurnal (Kas/Piutang, Penjualan, HPP, Persediaan)
- 💸 **Pengeluaran** → otomatis jurnal beban
- 📒 **Jurnal Umum** (double-entry, auto dari semua transaksi)
- 📈 **Laporan**: Neraca Saldo, Laba Rugi, Neraca
- 📉 **Stock Mutation** otomatis via trigger PostgreSQL

## 🏗️ Teknologi

- **Frontend**: HTML, CSS, Vanilla JavaScript
- **Backend**: Supabase (PostgreSQL) + Express (opsional)
- **Auth**: Supabase Auth
- **Database**: PostgreSQL dengan RLS

## 🚀 Setup

### 1. Setup Supabase
1. Buat project di [supabase.com](https://supabase.com)
2. Jalankan SQL berikut di **SQL Editor**, urut:
   - `sql/01_schema.sql`
   - `sql/02_seed_accounts.sql`
   - `sql/03_rls_policies.sql`
3. Buat user admin via **Authentication → Users → Add User**
4. Insert ke `public.users`:
   ```sql
   INSERT INTO public.users (id, email, full_name, role)
   VALUES ('<user-id-dari-auth>', 'admin@toko.com', 'Admin', 'admin');
