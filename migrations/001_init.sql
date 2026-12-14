create table products (
  id uuid primary key,
  stage text not null,
  name text not null,
  sku text not null,
  barcode text,
  category text not null default '',
  unit text not null default 'adet',
  location text not null default '',
  min_stock numeric not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_stage_chk check (stage in ('production', 'preview')),
  constraint products_name_len check (char_length(name) between 1 and 200),
  constraint products_sku_len check (char_length(sku) between 1 and 64),
  constraint products_min_nonneg check (min_stock >= 0)
);

create unique index products_stage_sku_idx on products (stage, lower(sku));

create table movements (
  id uuid primary key,
  stage text not null,
  product_id uuid not null references products (id) on delete cascade,
  type text not null,
  quantity numeric not null,
  happened_at timestamptz not null,
  note text not null default '',
  party text not null default '',
  created_at timestamptz not null default now(),
  constraint movements_stage_chk check (stage in ('production', 'preview')),
  constraint movements_type_chk check (type in ('giris', 'cikis', 'sayim')),
  constraint movements_quantity_chk check (
    (type = 'sayim' and quantity >= 0)
    or (type in ('giris', 'cikis') and quantity > 0)
  )
);

create index movements_product_idx on movements (product_id, happened_at, created_at);
create index movements_stage_time_idx on movements (stage, happened_at desc);

insert into products (id, stage, name, sku, barcode, category, unit, location, min_stock, notes, created_at, updated_at) values
  ('11111111-1111-4111-8111-111111111101', 'production', 'Ayçiçek yağı 5 L', 'YAG-5L', '8690001000011', 'Yağlar', 'adet', 'Raf A-01', 24, '5 litrelik pet şişe', '2026-11-18 09:00:00+03', '2026-11-18 09:00:00+03'),
  ('11111111-1111-4111-8111-111111111102', 'production', 'Un 25 kg', 'UN-25', '8690001000028', 'Un ve şeker', 'çuval', 'Raf A-14', 10, '25 kg çuval', '2026-11-18 09:00:00+03', '2026-11-18 09:00:00+03'),
  ('11111111-1111-4111-8111-111111111103', 'production', 'Toz şeker 10 kg', 'SEK-10', '8690001000035', 'Un ve şeker', 'çuval', 'Raf A-15', 8, '', '2026-11-18 09:00:00+03', '2026-11-18 09:00:00+03'),
  ('11111111-1111-4111-8111-111111111104', 'production', 'Makarna spagetti 500 g', 'MKR-500', '8690001000042', 'Bakliyat ve makarna', 'koli', 'Raf B-03', 20, 'Kolide 20 paket', '2026-11-18 09:00:00+03', '2026-11-18 09:00:00+03'),
  ('11111111-1111-4111-8111-111111111105', 'production', 'Salça teneke 830 g', 'SLC-830', '8690001000059', 'Konserve', 'adet', 'Raf B-11', 40, '', '2026-11-18 09:00:00+03', '2026-11-18 09:00:00+03'),
  ('11111111-1111-4111-8111-111111111106', 'production', 'Koli bandı şeffaf 45 mm', 'BND-45', null, 'Ambalaj', 'adet', 'Raf C-02', 30, '45 mm x 100 m', '2026-11-18 09:00:00+03', '2026-11-18 09:00:00+03'),
  ('11111111-1111-4111-8111-111111111107', 'production', 'Streç film 50 cm', 'SRC-50', null, 'Ambalaj', 'rulo', 'Raf C-04', 12, '17 mikron', '2026-11-18 09:00:00+03', '2026-11-18 09:00:00+03'),
  ('11111111-1111-4111-8111-111111111108', 'production', 'Balonlu naylon 100 m', 'BLN-100', null, 'Ambalaj', 'rulo', 'Raf C-06', 6, '100 metre rulo', '2026-11-18 09:00:00+03', '2026-11-18 09:00:00+03');

insert into movements (id, stage, product_id, type, quantity, happened_at, note, party, created_at) values
  ('22222222-2222-4222-8222-222222222201', 'production', '11111111-1111-4111-8111-111111111101', 'giris', 100, '2026-11-20 10:15:00+03', 'İlk alım', 'Marmara Yağ', '2026-11-20 10:15:00+03'),
  ('22222222-2222-4222-8222-222222222202', 'production', '11111111-1111-4111-8111-111111111101', 'cikis', 30, '2026-12-02 14:20:00+03', '', 'Anadolu Market', '2026-12-02 14:20:00+03'),
  ('22222222-2222-4222-8222-222222222203', 'production', '11111111-1111-4111-8111-111111111101', 'cikis', 20, '2026-12-10 11:05:00+03', '', 'Bereket Gıda', '2026-12-10 11:05:00+03'),
  ('22222222-2222-4222-8222-222222222204', 'production', '11111111-1111-4111-8111-111111111102', 'giris', 50, '2026-11-18 09:40:00+03', '', 'Değirmen Un', '2026-11-18 09:40:00+03'),
  ('22222222-2222-4222-8222-222222222205', 'production', '11111111-1111-4111-8111-111111111102', 'cikis', 12, '2026-12-05 16:40:00+03', '', 'Anadolu Market', '2026-12-05 16:40:00+03'),
  ('22222222-2222-4222-8222-222222222206', 'production', '11111111-1111-4111-8111-111111111102', 'sayim', 36, '2026-12-12 08:30:00+03', 'Sayımda 2 çuval eksik çıktı', '', '2026-12-12 08:30:00+03'),
  ('22222222-2222-4222-8222-222222222207', 'production', '11111111-1111-4111-8111-111111111103', 'giris', 25, '2026-11-22 13:10:00+03', '', 'Pancar Şeker', '2026-11-22 13:10:00+03'),
  ('22222222-2222-4222-8222-222222222208', 'production', '11111111-1111-4111-8111-111111111103', 'cikis', 7, '2026-12-08 10:00:00+03', '', 'Bereket Gıda', '2026-12-08 10:00:00+03'),
  ('22222222-2222-4222-8222-222222222209', 'production', '11111111-1111-4111-8111-111111111104', 'giris', 80, '2026-11-25 11:45:00+03', '', 'Filiz Makarna', '2026-11-25 11:45:00+03'),
  ('22222222-2222-4222-8222-222222222210', 'production', '11111111-1111-4111-8111-111111111104', 'cikis', 22, '2026-12-06 15:15:00+03', '', 'Anadolu Market', '2026-12-06 15:15:00+03'),
  ('22222222-2222-4222-8222-222222222211', 'production', '11111111-1111-4111-8111-111111111104', 'cikis', 10, '2026-12-13 09:50:00+03', '', 'Mahalle Bakkal', '2026-12-13 09:50:00+03'),
  ('22222222-2222-4222-8222-222222222212', 'production', '11111111-1111-4111-8111-111111111105', 'giris', 120, '2026-11-28 12:00:00+03', '', 'Tat Konserve', '2026-11-28 12:00:00+03'),
  ('22222222-2222-4222-8222-222222222213', 'production', '11111111-1111-4111-8111-111111111105', 'cikis', 35, '2026-12-09 17:25:00+03', '', 'Bereket Gıda', '2026-12-09 17:25:00+03'),
  ('22222222-2222-4222-8222-222222222214', 'production', '11111111-1111-4111-8111-111111111106', 'giris', 40, '2026-12-01 09:20:00+03', '', 'Ambalaj Dünyası', '2026-12-01 09:20:00+03'),
  ('22222222-2222-4222-8222-222222222215', 'production', '11111111-1111-4111-8111-111111111106', 'cikis', 28, '2026-12-11 13:40:00+03', 'Sevkiyat masası', 'Sevkiyat', '2026-12-11 13:40:00+03'),
  ('22222222-2222-4222-8222-222222222216', 'production', '11111111-1111-4111-8111-111111111107', 'giris', 18, '2026-12-03 10:10:00+03', '', 'Ambalaj Dünyası', '2026-12-03 10:10:00+03'),
  ('22222222-2222-4222-8222-222222222217', 'production', '11111111-1111-4111-8111-111111111107', 'cikis', 6, '2026-12-13 18:05:00+03', '', 'Sevkiyat', '2026-12-13 18:05:00+03'),
  ('22222222-2222-4222-8222-222222222218', 'production', '11111111-1111-4111-8111-111111111108', 'giris', 10, '2026-12-04 11:30:00+03', '', 'Ambalaj Dünyası', '2026-12-04 11:30:00+03'),
  ('22222222-2222-4222-8222-222222222219', 'production', '11111111-1111-4111-8111-111111111108', 'sayim', 4, '2026-12-14 08:15:00+03', 'Yırtık rulolar düşüldü', '', '2026-12-14 08:15:00+03');
