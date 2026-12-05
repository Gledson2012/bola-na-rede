# ⚽ Bola na Rede

Aplicativo mobile de futebol desenvolvido com **Next.js 16 (App Router, Turbopack)**, **TypeScript**, **Tailwind CSS** e empacotado para Android com **Capacitor**.

## 🚀 Tecnologias

- [Next.js 16](https://nextjs.org/) — App Router com Turbopack
- [React 19](https://react.dev/) — biblioteca de interface
- [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/) — estilização utility-first
- [TanStack Query](https://tanstack.com/query) — cache e atualização automática dos dados
- [Zustand](https://zustand-demo.pmnd.rs/) — favoritos, partidas fixadas e lembretes (persistidos)
- [Lucide React](https://lucide.dev/) — ícones
- [Capacitor 7](https://capacitorjs.com/) — empacotamento Android
- [Vitest](https://vitest.dev/) — testes unitários das regras de domínio
- Mobile-first, áreas seguras (notch) e PWA (manifest + ícones PNG/maskable)

## 📱 Telas

- **Início** — resumo do dia (`/dashboard/summary`): totais de jogos, ao vivo,
  encerrados e agendados, partidas em andamento e últimos resultados
- **Jogos** — agenda do dia com filtros (situação, liga, busca), fixados e
  ordenação
- **Detalhe da partida** — lances, estatísticas do confronto (posse, finalizações,
  cartões…), probabilidade 1X2 e classificação da liga
- **Análise** — modelo de Poisson com odd justa, confiança, filtros e backtest
  retrospectivo de 14 dias
- **Times** — busca, favoritos e detalhe do clube com estatísticas da temporada
  (V/E/D, aproveitamento, gols, casa e fora), forma, próximo e último jogo
- **Tabela** — classificação oficial por liga (com resumo e filtro de clube) e
  artilharia quando a fonte publica
- **Notícias** — busca, categorias, leitor e vínculo com partidas
- **Favoritos** — jogos do dia dos clubes salvos, times, partidas fixadas e
  lembretes

## 📦 Estrutura

```
app/
├── layout.tsx              # Layout raiz com Header e BottomNav
├── page.tsx                # Home (dashboard do dia, renderizada no servidor)
├── HomeClient.tsx          # Totais, jogos ao vivo, últimos resultados e atalhos
├── error.tsx               # Erro global da aplicação
├── loading.tsx             # Loading global
├── not-found.tsx           # Página 404
├── manifest.ts             # Manifest PWA
├── icon.svg                # Ícone / favicon
├── analise/page.tsx        # Estimativas estatísticas das partidas
├── api/
│   ├── analise/             # Estimativas e backtest
│   ├── live-monitor/        # Monitor protegido por segredo de cron
│   └── push/                # Configuração e inscrições Web Push
├── jogos/page.tsx          # Lista de jogos com filtros
├── jogos/[id]/page.tsx     # Detalhe da partida (lances, números, probabilidades e classificação)
├── times/page.tsx          # Times
├── times/[id]/page.tsx     # Detalhe do time (com estatísticas da temporada)
├── classificacao/page.tsx  # Tabela e artilharia (dados no servidor)
├── classificacao/ClassificacaoClient.tsx  # Seletor de liga, tabela e artilharia
└── noticias/page.tsx       # Notícias
components/
├── analise/                # Painel de análise e backtest
├── futebol/                # MatchCard, TeamCard, LeagueTable, NewsCard,
│                           # MatchStatsPanel, WinProbabilityPanel, TopScorers
├── layout/                 # Header, BottomNav
├── live/                   # Controle de alertas de partidas
├── providers/              # React Query + reidratação do Zustand
├── ui/                     # Button
├── ErrorBoundary.tsx
├── ServiceWorkerRegistration.tsx
└── Skeleton.tsx
lib/
├── api.ts                  # Cliente da API (com timeout) + mapeadores
├── backtest-cache.ts       # Cache compartilhado (Redis) do backtest
├── backtest.ts             # Avaliação retrospectiva das probabilidades
├── cache-strategies.ts     # Políticas de refetch/stale por tipo de dado
├── competitions.ts         # Metadados das competições
├── concurrency.ts          # Execução paralela com limite
├── dates.ts                # Datas de calendário no fuso do app (America/Sao_Paulo)
├── events.ts               # Classificação única dos lances (gol, pênalti, expulsão)
├── history.ts              # Forma recente e classificação a partir de resultados
├── live-monitor-events.ts  # Snapshot e deduplicação de entregas por assinatura
├── live-monitor-storage.ts # Redis REST e deduplicação/lock
├── news-matching.ts        # Vinculação entre notícias e partidas
├── pt-br.ts                # Tradução de competições, países e lances
├── prediction.ts           # Modelo de Poisson
├── queries.ts              # Hooks de dados (React Query)
├── query-persistence.ts    # Seleção do cache restaurado offline
├── rate-limit.ts           # Rate limit por IP no Redis (push)
├── store.ts                # Estado persistido com versão e limite de itens
├── upstream.ts             # Cache/retry das chamadas à API de futebol
├── utils.ts                # cn, formatadores e utilitários
├── web-push.ts             # Inscrições e envio de notificações
└── *.test.ts               # Testes das regras de domínio (Vitest)
types/index.ts              # Tipos globais (Team, Match, Standing, News, MatchStat…)
public/                     # Ícones PWA, página offline e service worker
.github/workflows/          # CI e agendamento do monitor a cada 5 minutos
```

## 🔌 Fonte de dados

As chamadas do app vão para `/api/proxy/*`, reescritas no `next.config.js` para
`https://futebol-api-one.vercel.app`. O proxy depende do host do Next (Vercel ou
`next dev`); não funciona em exportação estática.

A tela `/analise` estima probabilidades usando um modelo de Poisson, tabelas da
competição e forma recente quando há resultados anteriores disponíveis. Sem forma
recente válida, usa os dados da tabela. A tela também permite executar um backtest
retrospectivo de 14 dias, comparando o Brier score do modelo com a frequência de
resultados dos 45 dias anteriores, sem usar resultados posteriores a cada partida.
Dias sem histórico disponível são excluídos e informados. O teste é exploratório e
não garante desempenho futuro. São estimativas, não recomendações de aposta; a
fonte não fornece odds ou xG.

### Alertas ao vivo com resumo de IA

A tela `/analise` permite assinar notificações push para gols, pênaltis e cartões
vermelhos. O workflow do GitHub consulta partidas ao vivo a cada cinco minutos,
deduplica eventos com Redis e envia as notificações pelo Web Push. Quando a chave
OpenRouter está configurada, `openrouter/free` resume os eventos observados; se o
modelo estiver indisponível, o alerta usa um texto factual gerado pelas regras do
servidor. Resumos de IA não acrescentam dados além dos eventos da API.

Cada assinatura tem o seu próprio registro de entrega: se um aparelho falha, só
ele é tentado de novo nas próximas execuções (até três tentativas), sem repetir o
lance para quem já recebeu. As assinaturas expiram no Redis em 90 dias e são
renovadas quando o app é aberto; inscrições e cancelamentos têm rate limit por IP.

Para habilitar em produção:

1. Crie uma base Redis REST no Upstash e configure `UPSTASH_REDIS_REST_URL` e
   `UPSTASH_REDIS_REST_TOKEN` nas variáveis de ambiente do servidor.
2. Configure `OPENROUTER_API_KEY` no servidor para permitir o roteador de modelos
   gratuitos. Crie a chave na conta OpenRouter; o identificador `openrouter/free`
   seleciona modelos gratuitos disponíveis, sujeitos a limites e disponibilidade.
3. Gere um par VAPID com `npx web-push generate-vapid-keys`. Configure
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` no servidor. A chave
   privada nunca deve ser exposta ao navegador.
4. Gere um segredo para autenticar o monitor, por exemplo `openssl rand -hex 32`.
   Configure `MONITOR_CRON_SECRET` no servidor e como secret de repositório no
   GitHub com o mesmo valor.
5. Configure a variável de repositório `LIVE_MONITOR_URL` com a origem pública do
   app (por exemplo `https://seu-app.vercel.app`) e habilite GitHub Actions. O
   workflow roda a cada cinco minutos e também pode ser iniciado manualmente.
6. Configure `APP_PUBLIC_URL` com a origem pública do app e redeploy após
   definir as variáveis do servidor.

Use `.env.example` como referência para os nomes das variáveis. Não coloque
tokens, chaves VAPID privadas ou segredos no código, no navegador ou neste arquivo.
As notificações exigem navegador com suporte a Service Worker/Push API e permissão
do usuário. A execução agendada pode atrasar e o provedor gratuito de IA tem
limites; por isso, nenhum alerta deve ser tratado como instantâneo ou garantido.

> Limitações conhecidas da API: ela pode informar apenas o horário do jogo
> (sem data) — nesse caso a data fica fabricada com "hoje" e marcada como tal
> (`Match.dateIsReal === false`), e nada pode ser ordenado por ela; o histórico
> (`/matches?date=`) continua sendo a fonte do dia real. Também reporta o
> minuto da partida em **segundos** (convertido em `lib/api.ts`). Não fornece
> escalações nem histórico de confronto detalhado.
>
> A fonte **fornece** estatísticas de partida (`/matches/{id}/stats`), a
> probabilidade 1X2 (`/matches/{id}/probabilities`), a artilharia
> (`/standings/{id}/top-scorers`), o resumo agregado do dia
> (`/dashboard/summary`), os últimos resultados (`/matches/recent`) e as
> estatísticas de temporada do clube (`/teams/{id}/stats`). A API responde com
> envelope `{ code, message, data, count }` em parte das rotas e com o valor
> puro nas demais — `lib/api-envelope.ts` normaliza os dois formatos.
>
> Nem toda partida tem estatísticas ou probabilidade publicadas (a fonte pode
> devolver lista vazia ou `404`); a UI trata esses casos como "sem dados" e
> esconde a aba correspondente em vez de mostrar zeros fabricados.

## ▶️ Como rodar

```bash
# 1. Instale as dependências
npm install

# 2. Rode em modo desenvolvimento
npm run dev

# 3. Acesse http://localhost:3000
```

Verificações:

```bash
npm run lint        # ESLint 9 (flat config, next/core-web-vitals)
npx tsc --noEmit    # Checagem de tipos
npm test            # Testes unitários (Vitest)
npm run build       # build de produção
```

O workflow `.github/workflows/ci.yml` executa essas etapas em cada push e pull
request.

## 🛡️ Qualidade e segurança

- Headers de segurança (HSTS, `nosniff`, `X-Frame-Options`, Permissions-Policy e
  um subconjunto conservador de CSP) aplicados a todas as rotas.
- As telas `/`, `/jogos`, `/noticias` e `/classificacao` renderizam a lista
  inicial no servidor (ISR) e o cliente revalida em seguida: o primeiro paint
  mostra conteúdo, não skeleton.
- `/api/analise` e `/api/noticias` são respostas globais cacheadas na CDN
  (`revalidate` + `s-maxage`), reduzindo execuções do modelo por visitante.
- O backtest é guardado por 30 min no Redis (com fallback em memória por
  instância), para não repetir a varredura de ~59 dias a cada clique.
- O service worker guarda assets imutáveis (`/_next/static/*`) e mostra
  `public/offline.html` quando a navegação falha por falta de rede. Ele é
  registrado automaticamente apenas no build de produção.
- O cache de leitura do React Query é persistido em `localStorage` por 24 h:
  ao abrir sem rede, as telas mostram os últimos dados salvos, com um aviso
  visível de que podem estar desatualizados.
- O otimizador de imagens do Next está desligado (`images.unoptimized`), pois as
  imagens vêm de hosts variados; isso fecha o endpoint `/_next/image`.
- Requisições do cliente têm timeout com mensagem amigável em caso de rede ruim.
- O estado persistido tem versão, migração e teto por lista para não estourar o
  `localStorage`.
- Listas longas usam `content-visibility: auto` para não calcular layout do que
  está fora da tela.
- Toda a interface está em pt-BR, inclusive nomes de competições e países que a
  API entrega em inglês e os lances da partida (`lib/pt-br.ts`). Nomes próprios
  (times, jogadores e estádios) são mantidos como na fonte.
- O detalhe da partida também é renderizado no servidor: os lances já aparecem
  no primeiro paint e o placar ao vivo continua atualizando no cliente.

## 📱 Android (Capacitor)

O app Android está em `android/` e, atualmente, carrega o site publicado via
`server.url` em `capacitor.config.ts` (WebView). Para gerar o APK:

```bash
# Pré-requisitos: Android SDK (ANDROID_HOME) e JDK 17–21 (JAVA_HOME).
# O Gradle 9.x rejeita JDK ≥ 23 — use, por exemplo, `mise install java@21`.
npx cap sync android
cd android && ./gradlew assembleDebug
```

O APK de debug sai em
`android/app/build/outputs/apk/debug/app-debug.apk` e instala com
`adb install <caminho>`. O arquivo `android/local.properties` (com `sdk.dir`)
não é versionado — crie-o apontando para o seu SDK se não existir.

> `org.gradle.java.home` **não** é mais fixado no `gradle.properties`: o
> Gradle segue o `JAVA_HOME` do ambiente, o que mantém o build portátil
> entre máquinas e CI.

## 🧱 Próximos passos sugeridos

- Contrato de API com data real do jogo (para filtros por dia) e minutagem em minutos
- Escalações e H2H reais (a fonte ainda não expõe; estatísticas, probabilidades,
  artilharia e resumo do dia já estão no app)
- Autenticação (NextAuth.js / Clerk)
- Componentes de servidor para as listas iniciais e virtualização das listas longas
- Rate limit no proxy (requer Redis ou regra no provedor de borda)
- Cache offline / estratégia de fallback no WebView
