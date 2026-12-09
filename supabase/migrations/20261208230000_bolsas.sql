-- Bolsas entram no closet e no palco do look: nova categoria "bolsa" e novo lugar "bag".
-- Migração aditiva: só amplia os valores aceitos.
alter table public.pecas drop constraint if exists pecas_categoria_check;
alter table public.pecas add constraint pecas_categoria_check
  check (categoria in ('parte de cima','vestido','parte de baixo','blazer','sapato','bolsa'));
alter table public.pecas drop constraint if exists pecas_tipo_slot_check;
alter table public.pecas add constraint pecas_tipo_slot_check
  check (tipo_slot in ('top','dress','bot','bl','shoe','bag'));

alter table public.desejos drop constraint if exists desejos_categoria_check;
alter table public.desejos add constraint desejos_categoria_check
  check (categoria in ('parte de cima','vestido','parte de baixo','blazer','sapato','bolsa'));
alter table public.desejos drop constraint if exists desejos_tipo_slot_check;
alter table public.desejos add constraint desejos_tipo_slot_check
  check (tipo_slot in ('top','dress','bot','bl','shoe','bag'));
