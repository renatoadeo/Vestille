-- Lista de desejos (provador de compras): foto guardada no bucket "fotos" (pasta = uid, subpasta desejos/),
-- link do produto e situação. Migração aditiva: colunas novas opcionais.
alter table public.desejos
  add column if not exists foto_path text,
  add column if not exists observacoes text;
