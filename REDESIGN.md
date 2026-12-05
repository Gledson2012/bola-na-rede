# Redesign — Bola na Rede (dez/2026)

Visual moderno, modo escuro como base, sem mudar rotas, nomes de
componentes ou a lógica de dados. Nenhum dado novo foi inventado: sem
escalações, sem H2H detalhado, sem xG e sem odds reais.

## Sistema visual

- **Tema escuro de verdade (correção de bug):** as variáveis escuras só
  existiam no `@media (prefers-color-scheme: dark)` do `globals.css`, então
  escolher "Escuro" no Header com o sistema em claro não mudava nada.
  Agora existe o seletor `.dark` com as mesmas variáveis, e o tema padrão
  em `lib/store.ts` passou de `"system"` para `"dark"` (o usuário continua
  podendo trocar para claro/sistema no Header).
- **Novas classes em `app/globals.css`:** `.surface-strong` (card com
  sombra de elevação), `.section-title` (título de seção padronizado),
  `.live-badge` (selo ao vivo, sempre igual), `.hero-pitch` (gradiente de
  gramado do hero/placar) e `.live-ring` (anel pulsante do minuto ao vivo).
- **Tokens:** `--radius` 0.875rem → 1rem; `surface` agora é `rounded-3xl`;
  `tailwind.config.ts` ganhou sombras `card` / `lift` / `glow`.

## Por tela

- **Home (`app/HomeClient.tsx`):** hero com `.hero-pitch`; tiles de totais
  maiores; "Ao vivo agora" com `.section-title`; **novo: "Próximos jogos"**
  (`/matches/today`, próximos 4 agendados); **novo: "Destaques"** com
  artilharia do Brasileirão (`/standings/bra.1/top-scorers`, top 5) e a
  notícia mais recente (`/news`, card em destaque); atalhos em 5 colunas.
  Endpoints já usados na Home: `/dashboard/summary`, `/matches/live`
  (via summary), `/matches/recent`, `/matches/today`, `/standings/{id}/top-scorers`, `/news`.
- **Jogos:** busca maior (`h-11`, `rounded-3xl`, sombra), resumo do dia
  redesenhado (`JogosStatsSummary`, tile ao vivo em destaque), rodapé com
  selo de atualização automática. Filtros por situação/liga/busca e
  ordenação mantidos (`/matches/global`).
- **MatchCard:** placar grande (16px, em bloco com fundo), barra lateral
  em gradiente ao vivo, selo de minuto com anel pulsante, hover com
  elevação. Mesmas props (`match`, `compact`, `showCompetition`) e mesma
  lógica de fixados/favoritos.
- **Detalhe da partida:** placar 3xl/4xl → 5xl, selo ao vivo com
  `.live-badge` + `.live-ring`, hero com `.hero-pitch`, barra de abas
  fixa (`sticky`) com vidro. Abas Lances / Números / Prob. / Tabela
  continuam aparecendo só quando há dados (`/matches/{id}`,
  `/matches/{id}/stats`, `/matches/{id}/probabilities`,
  `/competitions/{id}/table`).
- **Classificação:** abas Tabela/Artilharia com o mesmo visual da barra de
  abas do detalhe; busca maior. Endpoints: `/competitions/{id}/table`,
  `/standings/{id}/top-scorers`, `/competitions`.
- **Times:** busca maior; `TeamCard` com `rounded-3xl` e elevação no hover.
  Endpoints: `/teams`, `/teams/{id}/form`, `/teams/{id}/next`,
  `/teams/{id}/last`, `/teams/{id}/stats`, `/competitions/{id}/table`,
  `/matches/today`, `/matches/live`.
- **Análise:** resumo em tiles maiores e "Bilhete do modelo" com
  `.surface-strong`. Lógica de Poisson/backtest intocada (`/api/analise`,
  `/api/analise/backtest`).
- **Notícias:** busca maior; `NewsCard` e `TopScorers` herdam o novo
  `.surface` (`rounded-3xl`). Endpoints: `/news`, `/news/categories`,
  `/api/noticias`.

## Header / BottomNav

- **Header:** logo maior com gradiente, selo ao vivo com o contador,
  botão "Ligas" agora em destaque (fundo primário) e botão de tema com
  borda. Sheet de ligas e busca global sem alteração.
- **BottomNav:** ícones maiores, item ativo com indicador, selo de jogos
  ao vivo com anel pulsante, vidro + sombra de elevação.

## Pendente (não feito aqui)

- `npm run lint`, `npx tsc --noEmit`, `npm test` e `npm run build` **não
  foram rodados** — rodar no computador antes de commitar.
- O clone local estava em `396232f`, anterior ao commit `73265f7`
  (remoção do cron do `vercel.json`) e ao `.npmrc`: antes de commitar,
  dar `git pull --rebase` para não perder essas mudanças.
- Nenhum commit ou push foi feito.
