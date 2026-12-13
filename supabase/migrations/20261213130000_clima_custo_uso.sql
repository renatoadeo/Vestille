-- Clima real e custo por uso. Migração aditiva: colunas novas opcionais e uma tabela nova.

-- 1. Custo por uso: preço pago (opcional) e quantas vezes a peça foi usada.
alter table public.pecas
  add column if not exists preco_pago numeric(10,2),
  add column if not exists vezes_usada integer not null default 0;
alter table public.pecas drop constraint if exists pecas_preco_pago_check;
alter table public.pecas add constraint pecas_preco_pago_check check (preco_pago is null or preco_pago >= 0);
alter table public.pecas drop constraint if exists pecas_vezes_usada_check;
alter table public.pecas add constraint pecas_vezes_usada_check check (vezes_usada >= 0);

-- "Usei hoje": soma (ou desfaz) um uso em várias peças de uma vez, sem corrida entre aparelhos.
-- Roda com as permissões de quem chama, então a RLS de "pecas" continua valendo.
create or replace function public.registrar_uso(ids uuid[], delta integer default 1)
returns table (peca_id uuid, vezes integer)
language sql
security invoker
set search_path = ''
as $$
  update public.pecas p
     set vezes_usada = greatest(0, p.vezes_usada + case when delta < 0 then -1 else 1 end)
   where p.id = any(ids)
     and p.user_id = (select auth.uid())
  returning p.id, p.vezes_usada;
$$;
revoke all on function public.registrar_uso(uuid[], integer) from public, anon;
grant execute on function public.registrar_uso(uuid[], integer) to authenticated;

-- 2. Perfil da usuária: cidade usada na previsão do tempo (Open-Meteo).
create table if not exists public.perfis (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  cidade text,
  regiao text,
  latitude double precision,
  longitude double precision,
  atualizado_em timestamptz not null default now()
);
alter table public.perfis enable row level security;
drop policy if exists "dono le e edita perfil" on public.perfis;
create policy "dono le e edita perfil" on public.perfis for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
