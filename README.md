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

## Remoção de fundo

Feita no navegador, antes do upload (`lib/recorte.ts`). Foto com fundo claro e uniforme (catálogo, loja) usa flood-fill a partir das bordas (`lib/fundo.ts`), que não fura peças brancas, nude ou listradas. As outras usam modelos abertos do MediaPipe (Apache 2.0): "selfie multiclass" separa a roupa quando a foto é da pessoa vestida; "magic touch" recorta a peça do centro quando está no cabide ou esticada. Os arquivos WebAssembly são copiados para `public/mediapipe` no build; os modelos (~22 MB) são baixados na primeira vez que a pessoa abre a tela de adicionar.

Quantos cartões cada foto vira fica em `lib/caixas.ts`: só kits e flat-lays com peças separadas são divididos (com 14% de margem em volta de cada caixa); foto de alguém vestindo vira um cartão; peças repetidas pela IA (IoU > 0,5, mesma categoria e cor) saem. Testes: `npm run validar:recorte`.

## Próximos passos

- Motor de regras generalizado (regras universais + `user_rules`), validado com os 32 looks do protótipo.
- Palco do look com 4 slots, "Looks com esta peça" e peças vetadas esmaecidas.
- Cadastro por foto/print com IA.

Vestille — Um produto [Mercadoria Livre](https://mercadorialivre.com.br).
