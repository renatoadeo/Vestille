# Vestille

Monte seu look com as roupas que você já tem. App web instalável (PWA) em Next.js.

## Rodar

```bash
npm install
npm run dev
```

## Modelo de dados

Cada peça tem atributos estruturados (`lib/data.ts`): categoria, `tipo_slot` (top, dress, bot, bl, shoe), subcategoria, cor, padrão, estação, ocasiões e status (`no guarda-roupa` ou `a caminho`). Regras personalizadas ficam na tabela `user_rules`. As migrações do banco estão em `supabase/migrations/`.

`lib/normalizar.ts` converte textos livres (planilhas, IA, dados antigos do aparelho) para esse vocabulário.

## Próximos passos

- Motor de regras generalizado (regras universais + `user_rules`), validado com os 32 looks do protótipo.
- Palco do look com 4 slots, "Looks com esta peça" e peças vetadas esmaecidas.
- Remoção de fundo no navegador e cadastro por foto/print com IA.

Vestille — Um produto [Mercadoria Livre](https://mercadorialivre.com.br).
