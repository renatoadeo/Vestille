-- Provador Virtual com foto real ("VER EM MIM"). Migração aditiva: só tabelas novas.
-- As imagens ficam no bucket privado "fotos", na pasta da própria pessoa (uid/provador/...),
-- já protegido pela política "dono gerencia suas fotos". Aqui guardamos só os caminhos.

-- Foto base de corpo inteiro (uma por pessoa). foto_modelo_url guarda o caminho no bucket, não uma URL pública.
create table if not exists public.provador_modelos (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  foto_modelo_url text not null,
  updated_at timestamptz not null default now()
);

-- Prévias já geradas, uma por combinação de peças (assinatura = ids ordenados), para não gerar de novo.
create table if not exists public.looks_provador_fotos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  assinatura_pecas text not null,
  imagem_url text not null,
  created_at timestamptz not null default now(),
  unique (user_id, assinatura_pecas)
);

alter table public.provador_modelos enable row level security;
alter table public.looks_provador_fotos enable row level security;

drop policy if exists "dono gerencia sua foto base" on public.provador_modelos;
create policy "dono gerencia sua foto base" on public.provador_modelos for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "dono gerencia suas previas" on public.looks_provador_fotos;
create policy "dono gerencia suas previas" on public.looks_provador_fotos for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
