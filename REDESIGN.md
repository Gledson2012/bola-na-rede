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

## Estilo premium azul-marinho + dourado (dez/2026)

Segunda versão visual, a pedido do usuário (não gostou do verde de
gramado). Troca só a aparência — rotas, componentes, endpoints e lógica
de dados continuam iguais.

- **Paleta:** fundo azul-marinho bem escuro (`222 47% 7%`), superfícies
  azul-petróleo (`222 40% 11%`), texto claro. Cor primária/destaque é o
  dourado `#C9A227` / `#E5B84B` (`--primary: 45 76% 55%` no escuro, texto
  azul-marinho sobre ele; no claro, dourado mais escuro `43 72% 36%` com
  texto branco). Dourado usado em: botões (ex.: "Ligas"), abas ativas e
  item ativo da BottomNav, links "Ver todos", selo do hero, logo do
  Header (gradiente âmbar → dourado), brilho do `.hero-pitch` e sombras
  `glow`. `tailwind.config.ts`: paleta `futebol` (verde) virou tons de
  azul-marinho; `success` virou azul (não há mais verde primário).
- **Hero (`.hero-pitch`):** gradiente azul-marinho (`#1e40af` →
  `#0b1530` → `#050914`) com brilho dourado no canto, borda dourada
  sutil. Sem verde.
- **"Ao vivo" continua vermelho** (`--live`, selo e barra lateral do
  MatchCard) para não confundir com o dourado.
- **Mais intuitivo:** seção "Ao vivo agora" logo após o hero (antes
  ficava depois dos totais), com selo vermelho com o contador de jogos
  ao vivo; botão "Ver todos" maior, em pílula dourada; links "Ver todos"
  / "Ver tabela" maiores (11px, `font-black`); títulos de seção 11px;
  atalhos da Home maiores (ícone 36px, rótulo 10.5px); BottomNav com
  rótulos 10px e área de toque maior.

## Animações (dez/2026 — só animações, sem mudar cores)

- **Entrada da Home (`.anim-fade-up`, `fade-up` 0.45s):** hero, "Ao vivo",
  totais, "Próximos jogos", "Últimos resultados", "Destaques", atalhos e
  "Ligas em destaque" entram em cascata (atraso de 60ms entre seções, até
  420ms). Só `transform` + `opacidade`, animados na GPU.
- **Brilho do hero (`.hero-shine`, `hero-shine` 7s):** faixa dourada que
  atravessa o hero de tempos em tempos, abaixo do conteúdo (z-10).
- **"Ao vivo" pulsante:** `.live-dot` e `.live-ring` já existiam (1.8s) e
  foram mantidos — ponto e anel vermelhos pulsando no selo e no minuto.
- **Placar ao vivo (`.anim-score-flash`, `score-flash` 0.9s):** flash
  dourado no número do placar quando o gol sai — o `key={score}` no
  `MatchCard` remonta o placar e re-dispara a animação a cada mudança.
- **Cards com vida:** `MatchCard` já levantava no hover; ganhou
  `active:scale-[0.99]` no toque. Atalhos já tinham `surface-hover` +
  `press`.
- **Troca de abas (`.anim-tab-panel`, `tab-fade` 0.25s):** painéis
  Lances / Números / Prob. / Tabela do detalhe da partida entram com
  fade + subida leve a cada troca (montam/desmontam por aba).
- **Acessibilidade:** o bloco `prefers-reduced-motion: reduce` já
  existente em `globals.css` zera a duração das animações para quem
  pediu menos movimento no sistema.

## Análise: dicas em linguagem simples (dez/2026)

- **Palpite em frase simples (novo `components/analise/model-tip.ts`):**
  cada card de partida (`MatchAnalysisCard`) ganha no topo uma caixa
  dourada com "Palpite do modelo: vitória do X, 45% — placar mais
  provável 1 x 1", usando só dados já existentes (`probabilities`,
  `topScores`, `expectedGoals`). Abaixo, "Por quê:" explica em linguagem
  simples a partir dos gols esperados e da amostra (jogos na tabela);
  amostra pequena ganha o aviso "a estimativa é menos firme".
- **Top 3 dicas do dia (novo `components/analise/TopTips.tsx`):** seção
  logo após o resumo da página, só com partidas com dados suficientes e
  ainda não encerradas, ordenadas pela maior probabilidade do palpite
  (desempate pela confiança); mostra palpite, probabilidade e placar
  mais provável, com link para o detalhe da partida.
- **Sem dados suficientes:** o card sem palpite agora diz claramente que
  o modelo não tem dados suficientes e fica só na média (33% para cada
  resultado), sem parecer certeza; o motivo original (`reason`) continua
  logo abaixo. O aviso de estimativa estatística (não recomendação de
  aposta) foi mantido no "Bilhete do modelo" e no rodapé do Top 3.
- **Modelo intocado:** nenhuma mudança em `lib/prediction.ts` nem nos
  cálculos — só apresentação. Sem odds reais: a API não fornece odds de
  casas de apostas, só a odd justa do modelo.

## Acontecendo agora (dez/2026, inspirado no Zunoscore)

- **Nova seção na Home (novo `components/futebol/HappeningNow.tsx` +
  `components/futebol/happening-now.ts`):** reúne os lances mais recentes
  do dia em frases curtas em pt-BR — ex.: "Gol do Pedro!", "Cartão
  amarelo para João (SAN)", "Entra Neymar no FLA" — com minuto, ícone do
  tipo de lance e o placar atual da partida ao lado.
- **Fonte só de eventos reais:** com jogo ao vivo, busca o detalhe de até
  6 partidas em andamento (`/matches/{id}`, atualiza a cada 15 s) e usa
  os eventos da API (gol, cartão, substituição, pênalti perdido/defendido,
  VAR). Sem jogo ao vivo, usa os últimos resultados do dia e sinaliza:
  "Lances de jogos já encerrados hoje — não é ao vivo."
- **Sem nada inventado:** a API não envia o placar no minuto do lance,
  então o placar exibido é o placar atual da partida, nunca fabricado.
  Marcadores como "Início do jogo" e "Intervalo" ficam fora do feed.
  Sem xG ao vivo, escalações ou H2H — a API não fornece.
- **Visual:** estilo azul-marinho + dourado mantido; gol ganha destaque
  dourado e o ponto pulsante vermelho marca os jogos ao vivo. Testes
  unitários em `components/futebol/happening-now.test.ts`.

## Stories no topo da Home (dez/2026, inspirado no Zunoscore)

- **Carrossel no topo da Home (novo `components/futebol/Stories.tsx` +
  `components/futebol/stories.ts`):** bolhas tocáveis com anel dourado,
  logo após o hero e antes de "Ao vivo agora", montadas só com dados
  que a Home já busca — sem endpoint novo, exceto a Análise
  (`/api/analise`, mesmo hook da tela de Análise, para a dica do
  modelo). Ordem: notícia em destaque (`/news`), partida ao vivo
  (senão, a próxima do dia, via `/matches/live` e `/matches/today`),
  artilheiro do Brasileirão (`/standings/bra.1/top-scorers`, top 1) e
  dica mais forte do modelo (`topTips`, só quando há dados suficientes).
- **Só stories com conteúdo real:** sem jogo ao vivo nem próximo jogo,
  não há story de partida; sem notícia, sem artilheiro ou sem dica, o
  story some — nunca aparece bolha vazia.
- **Visualizador em tela cheia estilo story:** ao tocar, abre com barra
  de progresso por story, avanço automático a cada 6 s, toque nas zonas
  esquerda/direita para voltar/avançar, teclado (Esc fecha, setas
  navegam), botão fechar e link para o conteúdo original ("Ler matéria"
  abre a URL da notícia em nova aba; partida → `/jogos/{id}`;
  artilheiro → `/classificacao`; dica → `/analise`). Com
  `prefers-reduced-motion`, o avanço automático é desligado e a barra
  fica cheia. A rolagem da página é travada enquanto o visualizador
  está aberto.
- **Visual:** estilo azul-marinho + dourado mantido (anel dourado nas
  bolhas, `.hero-pitch` como fundo quando o story não tem imagem);
  animação `.story-progress` (6 s) em `app/globals.css`. Testes em
  `components/futebol/stories.test.ts` (ordem, omissão de vazios, ao
  vivo antes da próxima partida, notícia sem imagem/URL).

## Avatares de jogador (dez/2026)

- **Avatar compartilhado (novo `components/futebol/PlayerAvatar.tsx`):**
  foto real maior (44 px na Artilharia) com anel dourado quando a API
  envia `photo`; sem foto, a inicial do nome sobre gradiente
  azul-marinho com anel dourado, no estilo premium do app — nenhuma
  foto é buscada em outra fonte nem inventada. O número da camisa, quando
  a fonte informa, vira selo dourado no canto do avatar (antes era um
  círculo separado na linha). Se a foto falhar ao carregar, volta para
  a inicial.
- **Artilharia (`components/futebol/TopScorers.tsx`):** usa o avatar
  compartilhado; o clube continua como texto ao lado do nome — o dado
  do artilheiro (`TopScorer`) só traz o nome do clube, sem escudo ou
  id, então não há escudo real a mostrar.
- **Lances da partida (`app/jogos/[id]/MatchDetailClient.tsx`):** o
  jogador de cada lance agora aparece com o mesmo avatar (22 px, só
  inicial em gradiente — o evento `MatchEvent` não traz foto nem
  número). O feed "Acontecendo agora" não ganhou avatar: os lances lá
  são frases curtas, sem espaço por jogador.
- Testes em `components/futebol/PlayerAvatar.test.tsx` (inicial sem
  foto, selo da camisa, foto real, volta para a inicial se a foto
  falhar).

## Pendente (não feito aqui)

- Nenhum commit ou push foi feito: as mudanças estão prontas no clone
  local, em dia com `origin/main` (`445f2a7`, CI Node 24).
- `npm run lint`, `npx tsc --noEmit`, `npm test` e `npm run build` foram
  rodados localmente com Node 24 nesta etapa (ver relatório da tarefa).
