-- Passo 1: novo modelo de peças (atributos estruturados) e regras por usuária.
-- Migração aditiva: a coluna antiga "tipo" fica opcional até a versão nova estar no ar.

-- Peças do guarda-roupa
alter table public.pecas drop constraint if exists pecas_tipo_check;
alter table public.pecas alter column tipo drop not null;
alter table public.pecas
  add column if not exists categoria text check (categoria in ('parte de cima','vestido','parte de baixo','blazer','sapato')),
  add column if not exists tipo_slot text check (tipo_slot in ('top','dress','bot','bl','shoe')),
  add column if not exists subcategoria text,
  add column if not exists padrao text not null default 'liso' check (padrao in ('liso','listrado','xadrez','poá','estampado')),
  add column if not exists estacao text not null default 'todas' check (estacao in ('todas','calor','meia-estação','frio')),
  add column if not exists status text not null default 'no guarda-roupa' check (status in ('no guarda-roupa','a caminho')),
  add column if not exists observacoes text;

-- Lista de desejos: mesmos atributos
alter table public.desejos alter column tipo drop not null;
alter table public.desejos
  add column if not exists categoria text check (categoria in ('parte de cima','vestido','parte de baixo','blazer','sapato')),
  add column if not exists tipo_slot text check (tipo_slot in ('top','dress','bot','bl','shoe')),
  add column if not exists subcategoria text,
  add column if not exists padrao text not null default 'liso' check (padrao in ('liso','listrado','xadrez','poá','estampado')),
  add column if not exists estacao text not null default 'todas' check (estacao in ('todas','calor','meia-estação','frio'));

-- Regras personalizadas por usuária
create table if not exists public.user_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ocasiao text not null,
  acao text not null check (acao in ('exigir','vetar')),
  alvo jsonb not null,
  mensagem text,
  ativa boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.user_rules enable row level security;
drop policy if exists "dono le e edita regras" on public.user_rules;
create policy "dono le e edita regras" on public.user_rules for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create index if not exists user_rules_user_id_idx on public.user_rules (user_id);
