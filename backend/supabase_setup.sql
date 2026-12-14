-- ============================================================
-- Dead Floors — Ücretsiz Supabase Global Liderlik Tablosu Kurulumu
-- ============================================================
-- 1. https://supabase.com adresinde ücretsiz proje oluştur.
-- 2. SQL Editor'da bu dosyanın tamamını çalıştır.
-- 3. Settings -> API altındaki Project URL ve anon public key'i
--    src/leaderboard-config.js dosyasına yapıştır.

create table if not exists public.fastest_finishers (
    id bigint generated always as identity primary key,
    name text not null check (char_length(name) between 1 and 24),
    duration_ms integer not null check (duration_ms >= 10000 and duration_ms <= 86400000),
    score integer not null default 0 check (score >= 0),
    kills integer not null default 0 check (kills >= 0),
    mode text not null default 'normal',
    created_at timestamptz not null default now()
);

create index if not exists idx_fastest_duration on public.fastest_finishers (duration_ms asc);

alter table public.fastest_finishers enable row level security;

-- Herkes en hızlı bitirenleri okuyabilir
create policy "Public read fastest_finishers"
    on public.fastest_finishers for select
    using (true);

-- Herkes geçerli bir bitiriş kaydı ekleyebilir
create policy "Public insert fastest_finishers"
    on public.fastest_finishers for insert
    with check (char_length(name) between 1 and 24 and duration_ms >= 10000);
