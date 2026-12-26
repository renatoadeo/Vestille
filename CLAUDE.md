# Vestille

PWA de guarda-roupa digital e montagem de looks. No ar em https://vestille.com.br. Um produto Mercadoria Livre. Detalhes de cada recurso: `README.md`.

## Comandos

- `npm ci` e `npm run dev` (copia o MediaPipe para `public/mediapipe` antes de subir).
- `npm run lint`: só checa tipos (`tsc --noEmit`), não há ESLint.
- `npm run validar`: motor de regras (32 looks curados + vetos). Rode ao mexer em `lib/motor.ts`, `lib/data.ts` ou `lib/regrasExemplo.ts`.
- `npm run validar:recorte`: recorte e fundo. Rode ao mexer em `lib/caixas.ts`, `lib/fundo.ts` ou `lib/imagem.ts`.
- `npm run build`: rode antes de abrir PR.

## Deploy

- Merge na `main` publica em produção pela Vercel; cada PR ganha uma prévia. Não há script de deploy.
- Variáveis de ambiente: nomes em `.env.example`, valores só na Vercel. Variável nova entra nos dois lugares.

## Arquitetura

- Next.js 15 (App Router), React 19, TypeScript, CSS único em `app/globals.css`. Sem Tailwind nem biblioteca de componentes.
- `components/VestilleApp.tsx`: casca do app e abas (closet, looks, adicionar, desejos). `components/Landing.tsx`: página de quem não entrou.
- `lib/useAcervo.ts`: leitura e gravação do closet (Supabase com conta, aparelho no modo visitante).
- `lib/motor.ts`: motor de regras. Usa os atributos das peças; as regras pessoais ficam em `user_rules`.
- `app/api/`: `analisar` (fotos, prints e listas), `produto` (link de loja), `provador` (parecer de compra), `provador-look` (pausada), `admin/metrics`, `health`.
- Supabase: login, Postgres com RLS por `user_id` e bucket privado `fotos` (a primeira pasta é o uid). Gemini no plano gratuito, só no servidor (`lib/gemini.ts`). Previsão do tempo: Open-Meteo, sem chave.
- Remoção de fundo e tratamento de imagem rodam no navegador. Semana e mala ficam só no aparelho.

## Identidade

- Tokens no `:root` de `app/globals.css`: papel `#FAF9F6`, branco `#FFFFFF`, alabastro `#F3F1EC`, carvão `#141414`, texto secundário `#6B665E`, linha `#E5E0D8`, champagne `#9A7B4F` (texto pequeno: `#7A5F3A`), evite `#8B2635`. Use as variáveis, não o hexadecimal.
- Cormorant Garamond nos títulos e Plus Jakarta Sans no corpo, locais em `app/fonts` (não buscar no Google Fonts: já quebrou o build).
- Cantos retos, linhas de 1px, sem sombras, um só acento, rótulos em caixa alta espaçada. Sem modo escuro. Celular primeiro.
- Logo em `components/Thumb.tsx`. Slogan "Monte seu look". Assinatura "Um produto Mercadoria Livre", com link.

## Convenções

- Interface, comentários e commits em português.
- A interface e as mensagens de erro não dizem "IA": use "leitura automática", "análise de estilo", "curadoria". "IA" fica só no SEO (`lib/seo.ts` e metadados de `app/layout.tsx`); não remover de lá.

## Privacidade

- O repositório é público: nada de segredos, fotos ou dados que identifiquem usuárias reais, nem em testes ou exemplos.
- Foto de pessoa só no bucket privado, com URL assinada.
- `SUPABASE_SERVICE_ROLE_KEY` e `ADMIN_METRICS_KEY` só no servidor, nunca com `NEXT_PUBLIC_`. Não registrar em log a resposta de `/api/admin/metrics`.

## Armadilhas

- O esquema inicial (`pecas`, `desejos`, `looks`) não está em `supabase/migrations/`: a pasta sozinha não recria o banco.
- Merge não aplica migração. Aplique o SQL no Supabase antes de publicar o código que depende dele. Pelo MCP, a confirmação expira em 60 s; o SQL Editor é mais confiável.
- Mercado Livre, Shopee e Shein não entregam a página do produto ao servidor: o link traz em geral só o nome; foto e preço vêm do print.
- Mudou ícone ou arquivo da lista `BASICO`: suba `VERSAO` em `public/sw.js`, senão fica a cópia antiga.
- O GitHub desativa o cron do keep-alive após 60 dias sem atividade no repositório.

## Pausado ou pendente (não tratar como pronto)

- PAUSADO: geração de imagem do Provador Virtual ("VER EM MIM"), por custo. São duas travas: `GERACAO_IMAGEM_ATIVA = false` em `lib/provadorFoto.ts` e as variáveis `PROVADOR_GERAR` e `NEXT_PUBLIC_PROVADOR_GERAR`, que precisam valer `1`. Só religar a pedido do Renato.
- PENDENTE (conferido em 26/12/2026): `20261215160000_provador_foto_real.sql` não foi aplicada; `provador_modelos` e `looks_provador_fotos` não existem no banco.
- PENDENTE: remetente `noreply@vestille.com.br`. Hoje os e-mails saem de `nao-responda@vestille.com.br`.
