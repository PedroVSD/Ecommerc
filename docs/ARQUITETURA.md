# Ainda Games — Arquitetura, decisões de engenharia e guia de estudo

Este documento explica **como o sistema é construído**, **por que** cada decisão foi tomada (e o que se perde com ela), **como ele cresceria** e **o que estudar** a partir dele. Cada tema de estudo aponta para o trecho do projeto onde ele aparece, para que o código sirva de material de estudo.

---

## Sumário

1. [Visão geral](#1-visão-geral)
2. [Camadas e organização do código](#2-camadas-e-organização-do-código)
3. [Modelo de dados](#3-modelo-de-dados)
4. [Fluxos principais](#4-fluxos-principais)
5. [Decisões de arquitetura (ADRs)](#5-decisões-de-arquitetura-adrs)
6. [Segurança](#6-segurança)
7. [Limitações conhecidas e dívidas técnicas](#7-limitações-conhecidas-e-dívidas-técnicas)
8. [System design: como o sistema escalaria](#8-system-design-como-o-sistema-escalaria)
9. [O que estudar: temas, por que importam e onde aparecem](#9-o-que-estudar)
10. [Roteiro de estudo e exercícios no próprio projeto](#10-roteiro-de-estudo-e-exercícios)
11. [Referências](#11-referências)

---

## 1. Visão geral

Loja de jogos digitais. O visitante navega pelo catálogo e monta o carrinho. Para pagar, entra na conta e é levado ao Stripe. O admin cuida do catálogo, das contas e dos cupons.

| Camada | Tecnologia | Papel |
|---|---|---|
| Servidor HTTP / framework | **AdonisJS 6** (Node.js, TypeScript) | Rotas, middlewares, injeção de dependências, validação |
| Templates | **Edge** | HTML renderizado no servidor (SSR) |
| ORM | **Lucid** (sobre Knex) | Modelos, relações, migrações, transações |
| Banco | **SQLite** (better-sqlite3) | Persistência em um arquivo (`tmp/db.sqlite3`) |
| Validação | **VineJS** | Validação e normalização de entrada |
| Assets | **Vite** | CSS/JS com HMR em dev e build em produção |
| Pagamento | **Stripe Checkout** | Página de pagamento hospedada pelo Stripe |
| Dados de jogos | **API RAWG** | Autocompletar cadastro, imagens e screenshots |

```mermaid
flowchart LR
    B[Navegador] -- HTML / forms / fetch --> S[AdonisJS<br/>rotas + middlewares]
    S --> C[Controllers]
    C --> SV[Services<br/>Order, Cart, Stripe, LoginThrottle]
    C --> M[Models Lucid]
    SV --> M
    M --> DB[(SQLite)]
    C -- render --> V[Views Edge]
    SV -- API --> ST[Stripe]
    ST -- webhook --> S
    C -- API --> RW[RAWG]
```

É um **monólito renderizado no servidor**: um processo só serve páginas, formulários e alguns endpoints JSON pequenos (busca ao vivo, wishlist, gráfico de vendas).

---

## 2. Camadas e organização do código

```
app/
  controllers/   ← recebe a requisição, chama regras, devolve view/redirect/JSON
  services/      ← regras de negócio reutilizáveis (pedido, carrinho, Stripe, rate limit, e-mail)
  models/        ← entidades Lucid + regras pequenas da própria entidade (ex.: Coupon.calculateDiscount)
  middleware/    ← auth, admin, silent auth, guest
  validators/    ← esquemas VineJS
config/          ← configuração dos pacotes (sessão, shield/CSRF, banco, hash…)
database/
  migrations/    ← evolução do esquema (versionada)
  seeders/       ← dados iniciais (admin, jogos da RAWG)
resources/
  views/         ← pages/ (telas) e components/ (header, cards, menu…)
  css/           ← _variables (tokens), header, account, home, admin…
  js/            ← tema, busca ao vivo, carrinho AJAX, wishlist
start/
  routes.ts      ← todas as rotas, agrupadas por nível de acesso
  kernel.ts      ← pilha de middlewares
tests/unit/      ← testes de regras puras (cupom, rate limit)
```

**Regra prática usada no projeto:**

- **Controller** fino: lê a entrada, confere permissão, chama o service e responde.
- **Service** concentra regras que envolvem mais de um modelo ou um sistema externo. Exemplo: `OrderService.fulfillCheckoutSession` mexe em Stripe, Order, OrderItem, Coupon e Cart dentro de uma transação.
- **Model** guarda regras que só dependem dos próprios dados (`Coupon.isUsable()`, `Coupon.calculateDiscount()`). Por isso são fáceis de testar sem banco.

> 📚 **Estude:** MVC, *Service Layer* (Fowler), *Fat model vs. thin controller*, Separação de responsabilidades.

---

## 3. Modelo de dados

```mermaid
erDiagram
    USERS ||--o| CARTS : tem
    CARTS ||--o{ CART_ITEMS : contem
    PRODUCTS ||--o{ CART_ITEMS : ""
    USERS ||--o{ ORDERS : faz
    ORDERS ||--o{ ORDER_ITEMS : contem
    PRODUCTS ||--o{ ORDER_ITEMS : ""
    USERS ||--o{ REVIEWS : escreve
    PRODUCTS ||--o{ REVIEWS : recebe
    USERS ||--o{ WISHLISTS : salva
    PRODUCTS ||--o{ WISHLISTS : ""
    COUPONS ||--o{ COUPON_USAGES : ""
    USERS ||--o{ COUPON_USAGES : usa
    ORDERS ||--o| COUPON_USAGES : ""

    ORDERS {
        int id
        int user_id
        string stripe_session_id "UNIQUE"
        string status
        decimal total_amount
    }
    ORDER_ITEMS {
        int order_id
        int product_id
        int quantity
        decimal price_at_purchase "preço congelado"
    }
    COUPON_USAGES {
        int coupon_id
        int user_id "UNIQUE(coupon_id, user_id)"
        int order_id
    }
```

Decisões de modelagem que valem estudo:

| Decisão | Por quê |
|---|---|
| `order_items.price_at_purchase` | O preço do produto muda com o tempo; o pedido precisa guardar quanto foi cobrado no dia (**snapshot**). |
| `orders.stripe_session_id` **UNIQUE** | Garante no banco que um pagamento gera **um** pedido, mesmo com requisições simultâneas. |
| `coupon_usages UNIQUE(coupon_id, user_id)` | A regra "1 uso por usuário" fica garantida pelo banco, não só pelo código. |
| `wishlists UNIQUE(user_id, product_id)` | Evita duplicatas na wishlist. |
| `ON DELETE CASCADE` em carrinho, wishlist e reviews | Dados que só existem por causa do usuário ou do produto somem com ele. |
| `order_items.product_id` **sem** cascade | Produto já vendido não pode sumir; o código bloqueia a exclusão. |
| `products.platform` como JSON em texto | Simples para SQLite. O custo: não dá para indexar nem filtrar bem por plataforma (ver §7). |

> 📚 **Estude:** normalização (1FN–3FN), chaves e integridade referencial, *constraints* como regra de negócio, *snapshot* de dados históricos, quando desnormalizar.

---

## 4. Fluxos principais

### 4.1 Checkout com Stripe (o fluxo mais importante)

```mermaid
sequenceDiagram
    actor U as Usuário
    participant A as App (Adonis)
    participant S as Stripe
    participant DB as Banco

    U->>A: POST /checkout/create-session
    A->>DB: carrinho + revalida cupom (válido? já usado?)
    A->>S: cria cupom (se houver) + Checkout Session<br/>(itens com product_id em metadata, user_id, coupon_id)
    S-->>A: URL da sessão
    A-->>U: redirect para o Stripe
    U->>S: paga
    par Retorno do usuário
        S-->>U: redirect /checkout/success?session_id=...
        U->>A: GET /checkout/success
        A->>A: OrderService.fulfillCheckoutSession()
    and Webhook (garantia)
        S->>A: POST /stripe/webhook (assinado)
        A->>A: valida assinatura → fulfillCheckoutSession()
    end
    A->>S: lê sessão + line items (o que foi COBRADO)
    A->>DB: transação: order + items + uso do cupom + baixa no carrinho
    Note over A,DB: Pedido duplicado é barrado pelo UNIQUE(stripe_session_id)
```

Pontos-chave:

1. **Fonte da verdade = Stripe.** O pedido é montado com o que o Stripe cobrou (`listLineItems`, `amount_total`), não com o carrinho atual. Se o usuário mexer no carrinho durante o pagamento, isso não afeta o pedido.
2. **Dois caminhos, um resultado.** Retorno do usuário e webhook chamam a mesma função, que é **idempotente**: chamá-la várias vezes dá o mesmo resultado.
3. **Corrida tratada em duas camadas.** A função primeiro procura o pedido. Se dois processos passarem juntos por essa checagem, o índice UNIQUE faz um deles falhar, e o `catch` devolve o pedido criado pelo outro.
4. **Transação.** Pedido, itens, uso do cupom e baixa no carrinho são gravados juntos ou nada é gravado.

### 4.2 Login e carrinho de visitante

```mermaid
sequenceDiagram
    actor V as Visitante
    participant A as App
    participant SS as Sessão (cookie)
    participant DB as Banco
    V->>A: adiciona itens
    A->>SS: cart = [{productId, quantity}]
    V->>A: POST /login
    A->>A: LoginThrottle (5 falhas / 15 min por IP+e-mail)
    A->>DB: verifyCredentials (tempo constante)
    A->>DB: CartService.mergeGuestCart: soma itens da sessão no carrinho do usuário
    A->>SS: limpa cart da sessão
```

---

## 5. Decisões de arquitetura (ADRs)

Formato curto de *Architecture Decision Record*: **contexto → decisão → alternativas → consequências**.

### ADR-01 — Monólito com renderização no servidor
- **Contexto:** projeto de faculdade, uma pessoa, precisa entregar funcionalidades rápido.
- **Decisão:** AdonisJS + Edge (SSR); JS no navegador só onde melhora a experiência (busca ao vivo, carrinho e wishlist via `fetch`).
- **Alternativas:** SPA (React/Vue) + API REST; microsserviços.
- **Consequências:** ➕ um deploy só, SEO bom, sem duplicar validação entre front e back, sessão por cookie simples. ➖ interações ricas dão mais trabalho; front e back acoplados.

### ADR-02 — SQLite como banco
- **Decisão:** SQLite via better-sqlite3.
- **Consequências:** ➕ nenhum servidor de banco para instalar, ótimo para desenvolvimento e para demonstração. ➖ **um escritor por vez** (concorrência limitada); o arquivo fica no disco do servidor, então não serve para várias instâncias. A troca para PostgreSQL é o primeiro passo para escalar (§8). Por usar Lucid/Knex, a troca é em grande parte de configuração.

### ADR-03 — Autenticação por sessão (cookie)
- **Decisão:** `sessionGuard` do Adonis; sessão guardada em cookie assinado e criptografado (`SESSION_DRIVER=cookie`).
- **Alternativas:** JWT; sessão em Redis.
- **Consequências:** ➕ logout de verdade, proteção CSRF natural, nada para gerenciar no servidor. ➖ cookie tem limite de **~4 KB** e o carrinho de visitante também fica nele (ver §7). Com mais de uma instância, o cookie continua funcionando, mas sessão em Redis daria mais controle.

### ADR-04 — Carrinho híbrido
- **Decisão:** visitante → carrinho na sessão; logado → carrinho no banco. Ao logar ou cadastrar, os itens da sessão são **mesclados** no banco (`CartService.mergeGuestCart`).
- **Consequências:** ➕ visitante compra sem cadastro prévio e não perde nada ao entrar. ➖ dois caminhos de código no `CartController` (sessão vs. banco); um *repository* comum seria o próximo refactor.

### ADR-05 — Stripe Checkout hospedado
- **Decisão:** redirecionar para a página do Stripe em vez de montar formulário de cartão próprio.
- **Consequências:** ➕ o app **nunca toca em dado de cartão**, o que reduz muito a exigência de **PCI-DSS**; 3-D Secure, antifraude e métodos de pagamento vêm prontos. ➖ menos controle visual; depende de redirect e de webhook.

### ADR-06 — Pedido nasce do que foi cobrado (fonte única da verdade)
- **Contexto:** a versão anterior recalculava o pedido a partir do carrinho no retorno, que podia ter mudado.
- **Decisão:** cada *line item* leva `product_id` em `metadata`; no retorno, o app lê os itens e o total **da sessão do Stripe**.
- **Princípio:** *single source of truth*. Quando dois sistemas guardam o mesmo dado, um deles precisa ser o oficial.

### ADR-07 — Webhook + idempotência
- **Decisão:** `POST /stripe/webhook` com verificação de assinatura (`constructEvent` + `STRIPE_WEBHOOK_SECRET`), sem CSRF (é servidor-a-servidor), chamando a mesma função idempotente do retorno.
- **Por quê:** webhooks são entregues **pelo menos uma vez** (*at-least-once*): podem chegar repetidos, atrasados ou fora de ordem. O usuário também pode fechar a aba antes do retorno.
- **Técnicas usadas:** chave natural de idempotência (`stripe_session_id`), restrição UNIQUE e tratamento de conflito.

### ADR-08 — Desconto como cupom do Stripe
- **Contexto:** a versão anterior distribuía o desconto entre os itens com arredondamentos e um piso de R$ 0,50 por item, e o valor cobrado não batia com o total salvo.
- **Decisão:** criar um cupom no Stripe (`amount_off` em centavos, `max_redemptions: 1`), limitado a `subtotal − R$ 0,50` (mínimo de cobrança do Stripe).
- **Consequências:** ➕ total cobrado = subtotal − desconto, sem erro de arredondamento. ➖ cria um objeto de cupom no Stripe por checkout com desconto.
- **Regra de cupom revalidada no checkout**, porque a validação feita ao aplicar não vale para sempre (*time-of-check vs. time-of-use*).

### ADR-09 — Anonimizar em vez de apagar; bloquear exclusão de produto vendido
- **Decisão:** usuário **com pedidos** tem os dados pessoais apagados e a conta inutilizada (nome "Conta excluída", e-mail e senha aleatórios). Sem pedidos, é apagado de verdade. Produto que já foi vendido não pode ser excluído.
- **Por quê:** o cascade apagaria pedidos, que são registro contábil. Atende ao "direito de eliminação" da **LGPD** sem perder o histórico financeiro.
- **Alternativa:** *soft delete* (`deleted_at`), padrão comum e próximo passo natural para produtos ("arquivar").

### ADR-10 — Rate limit de login em memória
- **Decisão:** `LoginThrottle` com `Map` em memória: 5 falhas por IP + e-mail bloqueiam por 15 min.
- **Consequências:** ➕ zero infraestrutura. ➖ zera quando o processo reinicia e não é compartilhado entre instâncias. Com várias instâncias, isso iria para o **Redis** (`@adonisjs/limiter`).

### ADR-11 — Verificação de senha em tempo constante
- **Decisão:** mixin `withAuthFinder`. Mesmo quando o e-mail não existe, ele calcula um hash para gastar o mesmo tempo.
- **Por quê:** antes, uma resposta mais rápida para e-mail inexistente permitia descobrir quem tem conta (*user enumeration* por **timing attack**).

### ADR-12 — Integração com a RAWG
- **Decisão:** chamadas com `AbortController` (timeout de 4–5 s); a home guarda imagens em cache na memória com TTL de 1 h; a busca do admin (`/api/search-game`) exige login de admin para proteger a cota da API.
- **Consequências:** ➖ a página de detalhe ainda chama a RAWG **durante a requisição** (até 2 chamadas em sequência), o que soma latência e cria dependência de um sistema externo no caminho principal. Ver §7.

### ADR-13 — Agregações no banco, não em memória
- **Decisão:** nas telas de admin, vendas, avaliações e gastos são calculados com `GROUP BY` / `SUM` / `AVG` **só para os ids da página atual**.
- **Por quê:** evita o problema **N+1** (uma consulta por linha) e evita carregar tabelas inteiras para contar.

### ADR-14 — Front-end: tokens, componentes e camadas de CSS
- **Decisão:** variáveis CSS (`_variables.css`) como *design tokens* para os temas claro e escuro; `header.edge` como componente único (menu, busca, avisos); `account.css` para as telas de conta e admin.
- **Consequências:** ➕ trocar o tema é só trocar as variáveis; o header é igual em todo o site. ➖ ainda há CSS antigo em camadas com `!important` (`paleta-home-test.css`, `preview.css`), que é dívida técnica (§7).

### ADR-15 — Mensagens de retorno (flash) e respostas por tipo
- **Decisão:** `session.flash` exibido pelo header em todas as páginas. Endpoints usados por `fetch` respondem **JSON** quando o pedido aceita JSON (`request.accepts`) e respondem com redirect nos outros casos.
- **Por quê:** antes, o aviso ficava "sobrando" na sessão e aparecia na página seguinte. É o padrão *Post/Redirect/Get*.

---

## 6. Segurança

| Ameaça (OWASP) | Como o projeto se protege | Onde ver |
|---|---|---|
| **CSRF** | `@adonisjs/shield` com token em todo form; exceção só para o webhook (que usa assinatura) | `config/shield.ts`, `{{ csrfField() }}` |
| **XSS** | Edge escapa `{{ }}` por padrão; toasts usam `textContent` em vez de `innerHTML`; confirmações via `data-confirm` | `resources/js/carrinho.js`, views |
| **SQL Injection** | Query builder parametrizado; `LIKE` com `%` e `_` escapados | `products_controller.ts` (`escaped`) |
| **IDOR / controle de acesso** | Rotas agrupadas por middleware (`auth`, `admin`); checagem de dono em editar/excluir usuário e no retorno do pedido | `start/routes.ts`, `users_controller.ts` |
| **Força bruta** | Rate limit de login | `services/login_throttle.ts` |
| **Enumeração de usuários** | Verificação de senha em tempo constante | `models/user.ts` |
| **Senhas** | Hash **scrypt** com sal; nunca serializadas (`serializeAs: null`) | `config/hash.ts`, `User` |
| **Upload malicioso** | Limite de tamanho e extensão; nome gerado (`cuid`), nunca o nome enviado | `products_controller.ts`, `users_controller.ts` |
| **Webhook forjado** | Assinatura HMAC verificada com `STRIPE_WEBHOOK_SECRET` | `checkouts_controller.ts#webhook` |
| **Dados de cartão** | Nunca passam pelo app (Stripe Checkout) | ADR-05 |
| **Segredos** | `.env` fora do git, `.env.example` sem valores | `.gitignore` |

> 📚 **Estude:** OWASP Top 10 e os *Cheat Sheets* de CSRF, XSS, Authentication, Session Management e File Upload.

---

## 7. Limitações conhecidas e dívidas técnicas

Encarar essas limitações é parte da engenharia: cada uma é um ótimo exercício (§10).

| # | Limitação | Risco | Caminho |
|---|---|---|---|
| 1 | **SQLite** | Um escritor por vez; não serve para várias instâncias | PostgreSQL |
| 2 | **Carrinho de visitante no cookie** | Cookie tem ~4 KB; carrinho grande pode estourar | Sessão em Redis/banco, ou carrinho anônimo no banco com id em cookie |
| 3 | **Rate limit e cache em memória** | Somem ao reiniciar; não são compartilhados | Redis |
| 4 | **RAWG chamada durante a requisição** na página do jogo | Página lenta ou falhando se a RAWG cair | Buscar screenshots no cadastro e salvar no banco, ou cache + job em background |
| 5 | **Dinheiro como `decimal` + `number` do JS** | Erros de ponto flutuante (0.1 + 0.2) | Guardar **centavos inteiros** em todo o sistema |
| 6 | **Descontos exibidos na home são calculados** (`oldPrice = preço × 1.3`, selo "-30%") e "Mais vendidos" ordena por data | **Informação enganosa ao consumidor** (CDC); métrica falsa | Coluna `compare_at_price` real; ordenar por vendas reais (`SUM(order_items.quantity)`) |
| 7 | **Destaques do slide fixos no código** | Admin não consegue mudar | Tabela `featured_products` ou flag no produto |
| 8 | **Plataformas em JSON texto** | Não indexa; filtro com `LIKE` | Tabela `platforms` + tabela de junção (N:N) |
| 9 | **Sem testes funcionais** (HTTP + banco) | Regressões no checkout | Japa `functional` com banco de teste e Stripe *mockado* |
| 10 | **E-mail na própria requisição** | Lentidão/falha no cadastro se o SMTP demorar | Fila de jobs (BullMQ, ou `@adonisjs/queue`) |
| 11 | **CSS legado em camadas com `!important`** | Difícil prever qual regra vence | Consolidar em tokens + componentes; remover `paleta-home-test.css`/`preview.css` aos poucos |
| 12 | **Sem estoque/chave de ativação** | Para jogo digital, faltaria entregar a key | Tabela `product_keys` reservada na transação do pedido |
| 13 | **Sem observabilidade** | Difícil investigar erro em produção | Logs estruturados (pino já existe), métricas, *error tracking* |

---

## 8. System design: como o sistema escalaria

O ponto não é "fazer microsserviços". É **mudar uma coisa por vez, quando um gargalo real aparecer**.

### Estágio 0 — hoje
Um processo Node + SQLite + uploads no disco local. Aguenta bem uma demonstração e um tráfego pequeno.

### Estágio 1 — produção pequena
- **PostgreSQL** gerenciado (backups, concorrência real).
- **Uploads em armazenamento de objetos** (S3/R2) + **CDN** para imagens e assets do Vite.
- **Variáveis de ambiente / segredos** no provedor (12-Factor).
- Webhook do Stripe configurado no painel.

### Estágio 2 — várias instâncias
```mermaid
flowchart LR
    U[Usuários] --> CDN[CDN<br/>assets + imagens]
    U --> LB[Load balancer]
    LB --> A1[App 1]
    LB --> A2[App 2]
    A1 & A2 --> R[(Redis<br/>sessão, rate limit, cache)]
    A1 & A2 --> PG[(PostgreSQL)]
    A1 & A2 --> Q[[Fila de jobs]]
    Q --> W[Workers<br/>e-mail, RAWG, relatórios]
    ST[Stripe] -- webhook --> LB
    A1 & A2 --> S3[(Object storage)]
```
- O app vira **stateless**: nada importante fica na memória do processo (sessão, rate limit e cache vão para o Redis).
- **Fila** tira da requisição o trabalho lento ou externo (e-mail, RAWG, geração de relatório).
- **Webhooks** podem cair em qualquer instância, e a idempotência (ADR-07) já garante que não há pedido duplicado.

### Estágio 3 — leitura pesada
- **Cache** do catálogo e da home (Redis ou cache HTTP com `Cache-Control`/CDN); invalidação ao editar produto.
- **Réplicas de leitura** do Postgres para relatórios.
- **Busca** dedicada (Postgres full-text ou Meilisearch/Elasticsearch) em vez de `LIKE '%termo%'`, que não usa índice.
- **Paginação por cursor** em listas muito grandes, em vez de `OFFSET`.

### Perguntas de system design para treinar com este projeto
1. Como garantir que **duas pessoas não comprem a última key** de um jogo ao mesmo tempo? (lock pessimista, `SELECT … FOR UPDATE`, reserva com expiração)
2. Como fazer **promoção relâmpago** com 10 mil acessos no mesmo minuto? (cache, fila, rate limit, página estática)
3. Se o **Stripe ficar fora do ar**, o que o usuário vê? E se o **webhook atrasar 1 hora**?
4. Como **reembolsar** um pedido? (evento `charge.refunded`, status do pedido, máquina de estados)
5. Como mostrar o **"mais vendidos" em tempo real** sem `SUM` em toda requisição? (tabela agregada atualizada por job / materialized view)

---

## 9. O que estudar

Cada tema traz **por que importa** e **onde aparece no projeto**, para estudar olhando o código.

### 9.1 Fundamentos da web
| Tema | Onde aparece |
|---|---|
| HTTP: métodos, status, headers, cookies, redirects | Rotas, `response.redirect()`, `302` após POST |
| **Post/Redirect/Get** | Todo formulário do projeto |
| Method spoofing (`?_method=DELETE`) | Exclusão de produto (`allowMethodSpoofing`) |
| Negociação de conteúdo (`Accept`) | `CartController.add` devolve JSON ou redirect |
| SSR vs. SPA, progressive enhancement | Edge + `fetch` pontual |

### 9.2 Banco de dados e SQL
| Tema | Onde aparece |
|---|---|
| Modelagem relacional, normalização, chaves | §3 |
| **Constraints** (UNIQUE, FK, ON DELETE) como regras de negócio | migrações |
| **Transações** e atomicidade (ACID) | `OrderService` |
| **Índices** (quando ajudam, por que `LIKE '%x%'` não usa índice) | busca de produtos |
| `JOIN`, `GROUP BY`, agregações | telas de admin (ADR-13) |
| **Problema N+1** e *eager loading* (`preload`) | `OrdersController`, admin |
| Migrações versionadas | `database/migrations` |
| Paginação offset vs. cursor | `paginate()` nas listas |
| Níveis de isolamento e *race conditions* | §8, pergunta 1 |

### 9.3 Arquitetura de software
| Tema | Onde aparece |
|---|---|
| MVC, camadas, *Service Layer* | §2 |
| SOLID (principalmente S e D) | services vs. controllers |
| Injeção de dependências / IoC container | AdonisJS |
| Middlewares (cadeia de responsabilidade) | `start/kernel.ts` |
| **ADRs** (registro de decisões) | §5 |
| Monólito modular vs. microsserviços | ADR-01 |
| Refatoração e código legado | §7 itens 11 e 4 |

### 9.4 Sistemas distribuídos (o essencial)
| Tema | Onde aparece |
|---|---|
| **Idempotência** e chaves de idempotência | ADR-07 |
| Entrega *at-least-once*, mensagens duplicadas/fora de ordem | webhook |
| **Condições de corrida** e como o banco resolve | UNIQUE + `catch` |
| Fonte única da verdade, consistência eventual | ADR-06 |
| *Time-of-check vs. time-of-use* | revalidação do cupom |
| Timeouts, retries com *backoff*, *circuit breaker* | RAWG (ADR-12) |
| Cache: TTL, invalidação, *cache stampede* | cache de imagens da home |
| Filas e processamento assíncrono | §8 |

### 9.5 Segurança
| Tema | Onde aparece |
|---|---|
| OWASP Top 10 | §6 |
| CSRF, XSS, SQLi, IDOR | §6 |
| Hash de senha (scrypt/bcrypt/argon2), sal | `config/hash.ts` |
| Timing attacks | ADR-11 |
| Rate limiting (token bucket, janela fixa vs. deslizante) | ADR-10 |
| Assinatura HMAC (webhooks) | ADR-07 |
| Sessão vs. JWT | ADR-03 |
| PCI-DSS (por que usar checkout hospedado) | ADR-05 |
| LGPD: minimização, anonimização, direito de eliminação | ADR-09 |

### 9.6 Pagamentos e dinheiro
| Tema | Onde aparece |
|---|---|
| **Dinheiro em centavos inteiros**, arredondamento | §7 item 5, ADR-08 |
| Fluxo de checkout, webhooks, estados de pagamento | §4.1 |
| Máquina de estados de pedido (pending → paid → refunded) | `orders.status` |
| Snapshot de preço | `price_at_purchase` |

### 9.7 Testes e qualidade
| Tema | Onde aparece |
|---|---|
| Pirâmide de testes (unitário, integração, e2e) | `tests/unit` |
| Testar regras puras sem banco | `coupon.spec.ts` |
| Testes funcionais com banco de teste | §7 item 9 |
| *Mocks/fakes* de serviços externos (Stripe, RAWG) | exercício |
| Lint, formatação, typecheck como portões de qualidade | `pnpm lint`, `pnpm typecheck` |
| CI (rodar tudo em cada push) | exercício |

### 9.8 Front-end
| Tema | Onde aparece |
|---|---|
| Cascata, especificidade, por que evitar `!important` | `paleta-home-test.css` |
| *Design tokens* / variáveis CSS, tema claro e escuro | `_variables.css` |
| Componentização (Edge components) | `header.edge`, `btn-menu-perfil.edge` |
| Responsivo (grid, `minmax(0, 1fr)`, overflow) | correção do slide no celular |
| Tabelas responsivas (tabela → cartões) | `account.css` |
| **Acessibilidade**: `aria-label`, foco visível, contraste, `sr-only` | header e telas de admin |
| Escapar conteúdo no DOM (`textContent` vs. `innerHTML`) | `carrinho.js` |

### 9.9 Operação (DevOps)
| Tema | Onde aparece |
|---|---|
| **12-Factor App** (config em env, processos stateless) | `start/env.ts` |
| Logs estruturados | `logger` (pino) no checkout |
| Build de assets e deploy | Vite, `node ace build` |
| Backups e migrações em produção | SQLite → Postgres |
| Observabilidade: logs, métricas, traces | §7 item 13 |

---

## 10. Roteiro de estudo e exercícios

Sugestão em fases. Cada fase termina com um **exercício no próprio projeto**, que é a melhor forma de fixar o conteúdo.

### Fase 1 — Base sólida (2–3 semanas)
- HTTP, cookies, sessões, PRG; SQL com JOIN/GROUP BY/índices; MVC.
- **Exercícios:**
  1. Trocar "Mais vendidos" para usar **vendas reais** (`SUM(order_items.quantity)`).
  2. Remover o **desconto calculado** da home e criar a coluna `compare_at_price` (preço "de") preenchida pelo admin.
  3. Criar índice em `products(name)` e medir com `EXPLAIN QUERY PLAN` antes e depois.

### Fase 2 — Dados e consistência (2–3 semanas)
- Transações, isolamento, constraints, race conditions, idempotência.
- **Exercícios:**
  4. Migrar **dinheiro para centavos inteiros** (migração + modelos + views).
  5. Implementar **chaves de ativação** (`product_keys`) reservadas dentro da transação do pedido, sem vender a mesma key duas vezes.
  6. Tratar o evento `charge.refunded` do Stripe e criar o status `refunded`.

### Fase 3 — Segurança e testes (2 semanas)
- OWASP Top 10, autenticação, testes funcionais.
- **Exercícios:**
  7. Testes **funcionais** do checkout com Stripe falso (injeção de dependência no `getStripe`).
  8. Testes de **controle de acesso**: usuário comum não acessa `/admin/*` nem edita outro usuário.
  9. Configurar **CI** (GitHub Actions) rodando lint, typecheck e testes.

### Fase 4 — Escala e operação (3+ semanas)
- 12-Factor, Redis, filas, cache, Postgres, observabilidade.
- **Exercícios:**
  10. Trocar SQLite por **PostgreSQL** (Docker Compose em dev).
  11. Mover **sessão e rate limit para Redis** (`@adonisjs/limiter`).
  12. Tirar a RAWG do caminho da página: salvar as screenshots no **cadastro** ou num **job** em background.
  13. Enviar o e-mail de boas-vindas por **fila**.
  14. Uploads para **object storage** (S3/R2) com URL assinada.

### Fase 5 — Front-end e produto
- **Exercícios:**
  15. Consolidar o CSS legado: remover `paleta-home-test.css` e `preview.css` aos poucos, migrando regras para componentes.
  16. Auditoria de **acessibilidade** com Lighthouse/axe e corrigir os achados.
  17. Destaques do slide gerenciados pelo admin.

---

## 11. Referências

**Livros**
- *Designing Data-Intensive Applications* — Martin Kleppmann (consistência, transações, sistemas distribuídos).
- *Patterns of Enterprise Application Architecture* — Martin Fowler (Service Layer, Active Record, Unit of Work).
- *Clean Architecture* — Robert C. Martin.
- *Refactoring* — Martin Fowler.
- *Refactoring UI* — Adam Wathan & Steve Schoger (design de interfaces para devs).

**Online**
- Documentação do **AdonisJS**, **Lucid** e **VineJS** — docs.adonisjs.com
- **Stripe**: Checkout, Webhooks e *Idempotent requests* — docs.stripe.com
- **OWASP Top 10** e **OWASP Cheat Sheet Series** — owasp.org
- **Use The Index, Luke!** — use-the-index-luke.com (índices e SQL)
- **The Twelve-Factor App** — 12factor.net
- **MDN Web Docs** — HTTP, cookies, CSS e acessibilidade
- **web.dev** — performance e acessibilidade
- **System Design Primer** — github.com/donnemartin/system-design-primer
- **LGPD** — Lei nº 13.709/2018 (texto oficial no planalto.gov.br)
