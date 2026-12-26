# Vestille

Monte seu look com as roupas que você já tem. App web instalável (PWA) em Next.js.

## Rodar

```bash
npm install
npm run dev
```

Testes: `npm run validar` (motor de regras) e `npm run validar:recorte` (recorte de fotos). Identidade, convenções, armadilhas e pendências: `CLAUDE.md`.

## Modelo de dados

Cada peça tem atributos estruturados (`lib/data.ts`): categoria, `tipo_slot` (top, dress, bot, bl, shoe, bag), subcategoria, cor, padrão, estação, ocasiões e status (`no guarda-roupa` ou `a caminho`). No Supabase, com RLS por conta: `pecas`, `desejos`, `looks` (salvos), `perfis` (cidade) e `user_rules` (regras pessoais). As migrações estão em `supabase/migrations/`, menos o esquema inicial, criado direto no Supabase.

`lib/normalizar.ts` converte textos livres (planilhas, IA, dados antigos do aparelho) para esse vocabulário.

## Remoção de fundo

Feita no navegador, antes do upload (`lib/recorte.ts`). Foto com fundo claro e uniforme (catálogo, loja) usa flood-fill a partir das bordas (`lib/fundo.ts`), que não fura peças brancas, nude ou listradas. As outras usam modelos abertos do MediaPipe (Apache 2.0): "selfie multiclass" separa a roupa quando a foto é da pessoa vestida; "magic touch" recorta a peça do centro quando está no cabide ou esticada. Os arquivos WebAssembly são copiados para `public/mediapipe` no build; os modelos (~22 MB) são baixados na primeira vez que a pessoa abre a tela de adicionar.

Quantos cartões cada foto vira fica em `lib/caixas.ts`: só kits e flat-lays com peças separadas são divididos (com 14% de margem em volta de cada caixa); foto de alguém vestindo vira um cartão; peças repetidas pela IA (IoU > 0,5, mesma categoria e cor) saem. Testes: `npm run validar:recorte`.

## Cadastro sem foto

Na tela Adicionar há três abas: fotos e prints, **Escrever lista** e **Peças básicas**. A lista ("1 blazer preto, 2 camisas brancas…", digitada ou ditada) vai para `/api/analisar` com `modo: "lista"`, e o Gemini devolve cada peça com quantidade, categoria, cor e ocasiões; sem conta ou se a IA falhar, `lib/cadastroRapido.ts` lê a lista por palavras-chave no aparelho. O closet vazio mostra o checklist das 15 peças curinga (`BASICAS`).

Peças sem foto aparecem com uma ilustração editorial em SVG (`lib/ilustracao.ts`), na cor e no padrão da peça, sem custo de IA. No detalhe da peça, "Substituir por foto real" tira o fundo no aparelho e troca a ilustração pela foto.

## Clima real

O planejador semanal e o "O que vestir hoje?" usam a previsão da [Open-Meteo](https://open-meteo.com) (gratuita, sem chave), chamada direto do aparelho (`lib/clima.ts`). A cidade fica no perfil (tabela `perfis`, com cópia no aparelho; visitante guarda só no aparelho) e é escolhida pela busca de cidades da própria Open-Meteo. Temperatura e condição viram calor, ameno ou frio para o motor de looks. Sem cidade, ou se a API falhar, volta o palpite pelo mês (`climaDoMes`). A previsão fica 1 hora em cache no aparelho.

## Custo por uso

Cada peça pode ter `preco_pago` e `vezes_usada`. O botão "Usei hoje" (no card da peça, no detalhe, nos looks gerados, nos salvos e no dia de hoje do planejador) soma um uso pela função `registrar_uso` do banco; tocar de novo no mesmo dia desfaz. A aba Closet > Custo por uso (`lib/custoUso.ts`) ordena as peças mais amortizadas e as encalhadas (nunca usadas, ou acima do dobro da média por uso).

## Outros recursos

- **Desejos** (`components/Desejos.tsx`, `lib/provador.ts`): analisa uma compra contra o closet, a partir de print, link ou descrição.
- **Afiliados** (`lib/afiliados.ts`): põe o código de afiliado nos links de Mercado Livre, Shein e Shopee.
- **Métricas** (`GET /api/admin/metrics`): dados para o painel da Mercadoria Livre, com o cabeçalho `x-admin-key`.
- **Keep-alive** (`.github/workflows/supabase-keepalive.yml`): chama `/api/health` a cada 3 dias para o Supabase gratuito não pausar.

Vestille — Um produto [Mercadoria Livre](https://mercadorialivre.com.br).
