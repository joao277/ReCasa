# ReCasa

**Eletrodomésticos usados, revisados e prontos para uma nova casa.**

O ReCasa é uma aplicação Full Stack de e-commerce para a comercialização de eletrodomésticos usados e revisados. O projeto foi desenvolvido como solução para o desafio técnico de Desenvolvedor Full Stack Júnior da [Juntos Se Faz](https://www.juntosefaz.com.br/).

A aplicação reúne catálogo público, autenticação de clientes, carrinho de compras, criação e acompanhamento de pedidos, pagamentos Pix integrados ao ambiente de staging da Juntos Se Faz e um painel administrativo para gerenciar produtos, consultar pedidos e acompanhar pagamentos.

---

## Sumário

- [Aplicação publicada](#aplicação-publicada)
- [Deploy e infraestrutura](#deploy-e-infraestrutura)
- [Funcionalidades](#funcionalidades)
- [Regras de negócio](#regras-de-negócio)
- [Tecnologias](#tecnologias)
- [Arquitetura e organização](#arquitetura-e-organização)
- [Pré-requisitos](#pré-requisitos)
- [Instalação e configuração](#instalação-e-configuração)
- [Executando o projeto](#executando-o-projeto)
- [Banco de dados e Prisma](#banco-de-dados-e-prisma)
- [Criando o administrador](#criando-o-administrador)
- [Dados demonstrativos](#dados-demonstrativos)
- [Frontend](#frontend)
- [Documentação da API](#documentação-da-api)
- [Autenticação e segurança](#autenticação-e-segurança)
- [Integração com o gateway Pix](#integração-com-o-gateway-pix)
- [Validação e tratamento de erros](#validação-e-tratamento-de-erros)
- [Decisões técnicas](#decisões-técnicas)
- [Testes](#testes)
- [Integração contínua](#integração-contínua)
- [Uso de inteligência artificial](#uso-de-inteligência-artificial)
- [Limitações conhecidas](#limitações-conhecidas)

---

## Aplicação publicada

O ReCasa está disponível online por meio de uma infraestrutura distribuída entre Vercel, Render e Neon.

| Serviço | Endereço |
| --- | --- |
| Aplicação web | [https://re-casa.vercel.app/](https://re-casa.vercel.app/) |
| API backend | [https://recasa-dp1p.onrender.com](https://recasa-dp1p.onrender.com) |
| Swagger UI | [https://recasa-dp1p.onrender.com/api/docs](https://recasa-dp1p.onrender.com/api/docs) |
| Especificação OpenAPI | [https://recasa-dp1p.onrender.com/api/docs.json](https://recasa-dp1p.onrender.com/api/docs.json) |

A aplicação publicada utiliza o banco PostgreSQL hospedado no Neon.

O gateway de pagamentos permanece configurado em ambiente de staging. Portanto, a publicação da aplicação não significa que pagamentos reais estejam habilitados.

---

## Deploy e infraestrutura

A aplicação foi publicada utilizando serviços gerenciados:

| Serviço | Plataforma | Responsabilidade |
| --- | --- | --- |
| Frontend | Vercel | Hospedagem da aplicação React |
| Backend | Render | Execução da API Node.js e Express |
| Banco de dados | Neon | Hospedagem do PostgreSQL |

### Frontend — Vercel

O frontend é publicado pela Vercel, com a pasta `frontend` configurada como diretório raiz do projeto.

O processo de build utiliza:

```bash
npm install
npm run build
```

A saída da compilação é gerada no diretório `dist`.

O frontend utiliza a variável:

```env
VITE_API_URL=/api
```

As requisições para `/api` são encaminhadas ao backend por meio de regras de rewrite configuradas em `frontend/vercel.json`.

Essa configuração permite que o navegador acesse a API pela mesma origem do frontend, facilitando o funcionamento dos cookies de autenticação.

### Backend — Render

O backend é executado como um Web Service no Render.

Configuração de build:

```bash
npm ci --include=dev && npx prisma generate && npm run build
```

Comando de inicialização:

```bash
npm start
```

O serviço utiliza variáveis de ambiente configuradas diretamente na plataforma, incluindo as credenciais do banco, o segredo JWT e as origens permitidas.

### Banco de dados — Neon

O banco PostgreSQL utilizado pela aplicação publicada está hospedado no Neon.

A conexão é realizada por meio da variável `DATABASE_URL`, configurada no ambiente do backend.

As migrations versionadas do Prisma foram aplicadas ao banco remoto, mantendo a estrutura do banco alinhada ao schema do projeto.

Credenciais e strings de conexão não são armazenadas no repositório.

### Configurações de produção

As principais configurações utilizadas no ambiente publicado incluem:

| Variável | Finalidade |
| --- | --- |
| `NODE_ENV` | Define o ambiente como `production`. |
| `DATABASE_URL` | Conecta o backend ao PostgreSQL hospedado no Neon. |
| `JWT_SECRET` | Segredo utilizado para assinar e verificar os tokens JWT. |
| `FRONTEND_URLS` | Define as origens permitidas para comunicação com o frontend. |
| `API_ORIGIN` | Define a origem pública da API. |
| `COOKIE_SAME_SITE` | Configura a política de envio dos cookies. |
| `COOKIE_SECURE` | Exige HTTPS para o envio dos cookies. |

As variáveis são configuradas diretamente nos painéis das plataformas de hospedagem. Valores secretos não devem ser enviados ao GitHub.

---

## Funcionalidades

### Loja e catálogo

- Página inicial com apresentação da loja e acesso ao catálogo.
- Listagem de produtos disponíveis.
- Busca por texto e paginação.
- Página de detalhes com descrição, condição, preço e galeria de imagens.
- Exibição de valores em Real (BRL).
- Estados de carregamento, erro e ausência de resultados.

### Clientes e autenticação

- Cadastro de clientes.
- Login e logout.
- Consulta da sessão atual.
- Autenticação por JWT armazenado em cookie `HttpOnly`.
- Persistência da sessão ao atualizar a página.
- Controle de acesso por perfil (`CUSTOMER` e `ADMIN`).

### Carrinho e checkout

- Adição de produtos disponíveis ao carrinho.
- Prevenção de itens duplicados.
- Remoção de produtos e limpeza do carrinho.
- Persistência do carrinho no `localStorage`.
- Cálculo visual do subtotal.
- Redirecionamento para autenticação quando necessário.
- Criação do pedido pelo backend, que recalcula o total com os preços do banco.
- Limpeza do carrinho somente após a criação bem-sucedida do pedido.

### Pedidos

- Criação de pedidos com um ou mais produtos.
- Reserva temporária dos produtos por 15 minutos.
- Consulta do histórico de pedidos do cliente.
- Consulta detalhada de um pedido.
- Acompanhamento do estado do pedido e do pagamento.
- Cancelamento de pedidos elegíveis.
- Exibição dos produtos e dos valores históricos do pedido.

### Pagamentos

- Criação de pagamentos Pix pelo gateway da Juntos Se Faz em ambiente de staging.
- Exibição e cópia do código Pix retornado pelo gateway.
- Consulta e atualização dos dados do pagamento.
- Chave de idempotência para evitar solicitações duplicadas.
- Registro de eventos relevantes do processamento.
- Simulação administrativa de aprovação, recusa, cancelamento e expiração.

### Painel administrativo

O painel `/admin` reúne três áreas:

- **Pedidos:** listagem, filtros, paginação e visualização de detalhes.
- **Pagamentos:** listagem, filtros, detalhes, histórico de eventos e simulações.
- **Produtos:** listagem de todos os estados, busca, filtros, paginação, cadastro, edição e exclusão.

As operações administrativas são protegidas no backend. A interface não é a única camada de autorização.

---

## Regras de negócio

O domínio do ReCasa possui algumas particularidades importantes:

1. **Cada produto representa uma unidade física.** Não existe controle de estoque por quantidade. Um produto pode estar disponível, reservado ou vendido.
2. **O preço é definido pelo backend.** O cliente envia os identificadores dos produtos; valores e totais são calculados com base nos dados persistidos no PostgreSQL.
3. **A reserva dura 15 minutos.** Ao criar um pedido, os produtos passam de `AVAILABLE` para `RESERVED`.
4. **A reserva é atômica.** A criação do pedido e a atualização dos produtos acontecem dentro de uma transação do banco. Se algum produto não puder ser reservado, a operação não deve ser concluída parcialmente.
5. **O preço histórico é preservado.** Cada item do pedido armazena `unitPrice`, evitando que uma alteração posterior no preço do produto modifique o valor histórico do pedido.
6. **A aprovação do pagamento conclui a venda.** Quando a aprovação é confirmada pelo fluxo de simulação administrativa, o pedido passa para `PAID` e os produtos reservados passam para `SOLD`.
7. **O cliente só consulta seus próprios registros.** As consultas de pedidos e pagamentos verificam a propriedade do recurso. O perfil `ADMIN` possui acesso às consultas administrativas.
8. **Produtos reservados ou vendidos não podem ser alterados livremente.** As regras de edição e exclusão são verificadas pelo backend.
9. **Falhas de comunicação não significam necessariamente falha do pagamento.** Quando não é possível confirmar o resultado de uma chamada ao gateway, o pagamento pode permanecer em `PROCESSING` para evitar uma conclusão incorreta.

### Estados principais

| Entidade | Estados |
| --- | --- |
| Produto | `AVAILABLE`, `RESERVED`, `SOLD` |
| Pedido | `PENDING`, `PAID`, `CANCELLED`, `EXPIRED` |
| Pagamento | `PENDING`, `PROCESSING`, `APPROVED`, `DECLINED`, `CANCELLED`, `EXPIRED`, `FAILED` |
| Usuário | `CUSTOMER`, `ADMIN` |

---

## Tecnologias

| Área | Tecnologias |
| --- | --- |
| Linguagens | TypeScript, CSS |
| Runtime | Node.js |
| Frontend | React 19, Vite 8 |
| Roteamento frontend | React Router |
| Ícones | Lucide React |
| API HTTP | Express 5 |
| Banco de dados | PostgreSQL |
| ORM e acesso a dados | Prisma 7 com adapter PostgreSQL (`@prisma/adapter-pg`) |
| Validação | Zod |
| Autenticação | JSON Web Token (JWT), `bcryptjs` e cookies |
| Segurança HTTP | CORS, validação de `Origin` (proteção CSRF) e `express-rate-limit` |
| Documentação da API | OpenAPI 3 e Swagger UI |
| Testes backend | Vitest e Supertest |
| Qualidade frontend | ESLint |
| CI | GitHub Actions |

---

## Arquitetura e organização

O projeto é dividido em duas aplicações independentes: frontend e backend. O frontend consome a API HTTP; o backend concentra as regras de negócio, autenticação, autorização e persistência.

```text
ReCasa/
├── .github/
│   └── workflows/
│       └── ci.yml
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── config/          # Ambiente, banco e cookies
│   │   ├── controllers/     # Entrada e saída HTTP
│   │   ├── docs/            # Especificação OpenAPI
│   │   ├── generated/       # Prisma Client gerado
│   │   ├── middlewares/     # Auth, autorização, validação e erros
│   │   ├── routes/          # Rotas da API
│   │   ├── schemas/         # Schemas Zod e DTOs
│   │   ├── scripts/         # Scripts administrativos e seed
│   │   ├── services/        # Regras de negócio e gateway
│   │   ├── utils/           # Funções auxiliares
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/
│   │   ├── integration/
│   │   └── unit/
│   ├── .env.example
│   ├── package.json
│   ├── prisma.config.ts
│   └── vitest.config.ts
└── frontend/
    ├── src/
    │   ├── assets/
    │   ├── components/      # Componentes compartilhados
    │   ├── contexts/        # Contextos de autenticação e carrinho
    │   ├── pages/           # Páginas da aplicação
    │   ├── services/        # Comunicação com a API
    │   ├── types/           # Tipos TypeScript
    │   ├── App.tsx
    │   ├── main.tsx
    │   └── index.css
    ├── .env.example
    ├── package.json
    └── vite.config.ts
```

### Responsabilidades do backend

- **Routes:** definem endpoints e associam middlewares e controllers.
- **Middlewares:** executam tarefas transversais, como autenticação, autorização, validação, CORS, proteção de origem e tratamento de erros.
- **Controllers:** recebem os dados HTTP, chamam os serviços e constroem as respostas.
- **Schemas:** definem os formatos aceitos pela API e os tipos utilizados pelas camadas.
- **Services:** concentram regras de negócio, operações transacionais e comunicação com o gateway.
- **Config:** centraliza configurações externas e conexão com o banco.
- **Utils:** reúne funcionalidades reutilizáveis.

### Responsabilidades do frontend

- **Pages:** implementam as páginas e os fluxos da loja e da administração.
- **Components:** mantêm elementos compartilhados, como cabeçalho e rodapé.
- **Contexts:** compartilham estado de autenticação e carrinho.
- **Services:** centralizam as requisições HTTP para a API.
- **Types:** definem os contratos TypeScript usados na comunicação com o backend.

---

## Pré-requisitos

- Node.js 22 ou versão compatível com as dependências do projeto.
- npm.
- PostgreSQL instalado e em execução.
- Um banco de dados PostgreSQL para a aplicação.
- Um segundo banco separado para os testes automatizados do backend.

O projeto pode ser executado localmente sem Docker.

---

## Instalação e configuração

### 1. Configure o backend

```bash
cd backend
npm install
```

Crie os bancos PostgreSQL. Exemplo:

```sql
CREATE DATABASE recasa;
CREATE DATABASE recasa_test;
```

Copie o arquivo de exemplo:

```bash
cp .env.example .env
```

Configure as variáveis no arquivo `backend/.env`.

#### Variáveis de ambiente do backend

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `NODE_ENV` | Não | `development`, `test` ou `production`. Padrão: `development`. |
| `PORT` | Não | Porta HTTP do backend. Padrão: `3000`. |
| `DATABASE_URL` | Sim | URL de conexão com o PostgreSQL da aplicação. |
| `TEST_DATABASE_URL` | Para testes | URL do banco exclusivo dos testes. O nome do banco deve conter `test`. |
| `JWT_SECRET` | Sim | Segredo para assinar e verificar JWTs. Deve possuir pelo menos 32 caracteres. |
| `JWT_EXPIRES_IN` | Não | Duração do token usando `s`, `m`, `h` ou `d`. Padrão: `15m`. |
| `FRONTEND_URLS` | Não | Origens permitidas do frontend, separadas por vírgula. |
| `API_ORIGIN` | Não | Origem pública da própria API, usada na configuração de origens permitidas. |
| `COOKIE_SAME_SITE` | Não | Política `lax`, `strict` ou `none`. Padrão: `lax`. |
| `COOKIE_SECURE` | Não | Define se o cookie exige HTTPS. Por padrão, é ativado em produção. |
| `JUNTOS_SEFAZ_TOKEN` | Para pagamentos | Token de autenticação do ambiente de staging da Juntos Se Faz. |
| `JUNTOS_SEFAZ_BASE_URL` | Não | URL base do gateway. Padrão: `https://www.juntosefaz.com.br/gateway/api/v1`. |
| `ADMIN_NAME` | Para criar ADMIN | Nome do administrador inicial. |
| `ADMIN_EMAIL` | Para criar ADMIN | E-mail do administrador inicial. |
| `ADMIN_PASSWORD` | Para criar ADMIN | Senha do administrador inicial. |

### 3. Configure o frontend

```bash
cd frontend
npm install
```

Copie o arquivo de exemplo:

```bash
cp .env.example .env.local
```

O arquivo `frontend/.env.local` deve conter a URL base da API:

```env
VITE_API_URL=http://localhost:3000/api
```

## Executando o projeto

O backend e o frontend devem ser iniciados em terminais separados.

### 1. Preparar o banco e o Prisma

No terminal do backend:

```bash
cd backend
npx prisma generate
npx prisma migrate deploy
```

O primeiro comando gera o Prisma Client. O segundo aplica as migrations versionadas ao banco configurado em `DATABASE_URL`.

### 2. Iniciar o backend

Ainda na pasta `backend`:

```bash
npm run dev
```

Por padrão, a API ficará disponível em:

```text
http://localhost:3000
```

### 3. Iniciar o frontend

Em outro terminal:

```bash
cd frontend
npm run dev
```

O Vite exibirá no terminal o endereço local de acesso, normalmente:

```text
http://localhost:5173
```

### 4. Compilar o backend

Na pasta `backend`:

```bash
npm run build
```

Para iniciar a versão compilada:

```bash
npm start
```

### 5. Verificar o frontend

Na pasta `frontend`:

```bash
npm run lint
npm run build
```

---

## Banco de dados e Prisma

O schema do banco está em `backend/prisma/schema.prisma`.

Os principais modelos são:

- `User`: usuários, credenciais protegidas e perfil de acesso.
- `Product`: produtos e seus estados de disponibilidade.
- `ProductImage`: imagens associadas aos produtos.
- `Order`: pedidos, total, estado e prazo de reserva.
- `OrderItem`: produtos associados ao pedido e preço histórico.
- `Payment`: pagamentos, chave de idempotência e dados retornados pelo gateway.
- `PaymentEvent`: histórico de eventos relacionados ao processamento do pagamento.

O Prisma Client é gerado em `backend/src/generated/prisma` e a conexão PostgreSQL utiliza o adapter `@prisma/adapter-pg`.

As migrations versionadas em `backend/prisma/migrations` são a referência para preparar o banco em uma instalação nova.

---

## Criando o administrador

O cadastro público cria usuários com perfil `CUSTOMER`. Para criar o primeiro administrador, configure previamente no `backend/.env`:

```env
ADMIN_NAME="Administrador"
ADMIN_EMAIL="admin@recasa.local"
ADMIN_PASSWORD="SENHA_SEGURA"
```

Execute dentro da pasta `backend`:

```bash
npm run db:admin
```

O script:

- Valida os dados utilizando o schema de cadastro do Zod.
- Gera o hash da senha com bcrypt.
- Cria o usuário com perfil `ADMIN`.
- Não promove automaticamente um usuário `CUSTOMER` para administrador; se o e-mail já pertencer a um cliente, a operação é interrompida.

### Criando o administrador no ambiente publicado

Para criar um administrador no banco remoto, o script `db:admin` deve ser executado com a variável `DATABASE_URL` apontando para o banco PostgreSQL utilizado pelo ambiente publicado.

As variáveis `ADMIN_NAME`, `ADMIN_EMAIL` e `ADMIN_PASSWORD` também devem estar disponíveis durante a execução.

A criação do administrador é feita diretamente no banco remoto, sem necessidade de disponibilizar uma rota pública para essa operação.

---

## Dados demonstrativos

Para popular o banco com registros de demonstração, execute na pasta `backend`:

```bash
npm run db:seed
```

A seed cria dados fictícios para demonstrar clientes, produtos em diferentes estados, pedidos, pagamentos e eventos de pagamento.

A execução utiliza identificadores fixos e operações `upsert` sem sobrescrever registros existentes. Isso permite executar a seed novamente sem recriar os mesmos registros.

**A seed é bloqueada em `NODE_ENV=production`.** Os registros criados são exclusivamente demonstrativos: não representam clientes, pedidos ou pagamentos reais, e os identificadores de gateway utilizados são fictícios.

---

## Frontend

O frontend é uma SPA desenvolvida com React, TypeScript e Vite. A navegação é gerenciada pelo React Router.

### Rotas da aplicação

| Rota | Descrição | Acesso |
| --- | --- | --- |
| `/` | Página inicial | Público |
| `/produtos` | Catálogo, busca e paginação | Público |
| `/produtos/:id` | Detalhes e imagens do produto | Público |
| `/login` | Login e cadastro | Público |
| `/carrinho` | Carrinho e início do checkout | Público; autenticação para concluir pedido |
| `/pedidos` | Histórico de pedidos | Autenticado |
| `/pedidos/:id` | Detalhes do pedido e pagamento | Autenticado, respeitando propriedade |
| `/admin` | Painel de pedidos, pagamentos e produtos | ADMIN |

### Estado de autenticação

O `AuthContext` consulta a sessão atual pela API e mantém os dados do usuário disponíveis para os componentes. O JWT é mantido em cookie `HttpOnly`; o frontend não precisa armazenar o token no `localStorage`.

### Estado do carrinho

O `CartContext` mantém os produtos selecionados e persiste o carrinho no `localStorage`. O carrinho é uma conveniência da interface: disponibilidade, preço e total são novamente validados pelo backend durante a criação do pedido.

### Comunicação com a API

As requisições são centralizadas em `frontend/src/services/api.ts`. O serviço utiliza `credentials: "include"` para permitir o envio de cookies nas chamadas autenticadas.

O endereço da API é configurado pela variável `VITE_API_URL`.

---

## Documentação da API

A API possui documentação interativa gerada com OpenAPI 3 e Swagger UI.

Com o backend em execução, acesse:

- **Swagger UI:** [http://localhost:3000/api/docs](http://localhost:3000/api/docs)
- **Especificação OpenAPI em JSON:** [http://localhost:3000/api/docs.json](http://localhost:3000/api/docs.json)

A documentação apresenta endpoints, parâmetros, schemas de entrada, autenticação e respostas documentadas.

### Principais endpoints

| Grupo | Método | Endpoint | Acesso |
| --- | --- | --- | --- |
| Health | `GET` | `/api/health` | Público |
| Health | `GET` | `/api/health/db` | Público |
| Produtos | `GET` | `/api/products` | Público |
| Produtos | `GET` | `/api/products/:id` | Público |
| Produtos | `POST` | `/api/products` | ADMIN |
| Produtos | `PATCH` | `/api/products/:id` | ADMIN |
| Produtos | `DELETE` | `/api/products/:id` | ADMIN |
| Autenticação | `POST` | `/api/auth/register` | Público |
| Autenticação | `POST` | `/api/auth/login` | Público |
| Autenticação | `GET` | `/api/auth/me` | Autenticado |
| Autenticação | `POST` | `/api/auth/logout` | Validação de origem |
| Pedidos | `POST` | `/api/orders` | Autenticado |
| Pedidos | `GET` | `/api/orders` | Autenticado |
| Pedidos | `GET` | `/api/orders/:id` | Proprietário do pedido |
| Pedidos | `PATCH` | `/api/orders/:id/cancel` | Proprietário do pedido |
| Pagamentos | `POST` | `/api/payments/orders/:orderId/pix` | Autenticado |
| Pagamentos | `GET` | `/api/payments/:id` | Proprietário ou ADMIN |
| Pagamentos | `POST` | `/api/payments/:id/simulate` | ADMIN |
| Administração | `GET` | `/api/admin/orders` | ADMIN |
| Administração | `GET` | `/api/admin/orders/:id` | ADMIN |
| Administração | `GET` | `/api/admin/payments` | ADMIN |
| Administração | `GET` | `/api/admin/payments/:id` | ADMIN |
| Administração | `GET` | `/api/admin/products` | ADMIN |

---

## Autenticação e segurança

### JWT em cookie HttpOnly

Após um login válido, o backend gera um JWT e o envia no cookie `recasa_token`.

O cookie utiliza:

- `HttpOnly`, impedindo o acesso direto ao cookie por JavaScript no navegador.
- `SameSite`, conforme a variável `COOKIE_SAME_SITE`.
- `Secure`, conforme o ambiente e a variável `COOKIE_SECURE`.
- `Path=/`.

O token não é retornado no corpo JSON da resposta de login. Nas requisições autenticadas, o middleware lê o cookie, valida o JWT e recupera no banco o identificador e o perfil do usuário.

### Perfis e autorização

- `CUSTOMER`: pode consultar e operar seus próprios pedidos e pagamentos.
- `ADMIN`: possui acesso às rotas administrativas e às operações restritas ao administrador.

A autorização é aplicada no backend por middleware. Ocultar uma funcionalidade na interface não substitui a verificação de permissão na API.

### Proteção de origem e CORS

O backend aceita origens previamente configuradas em `FRONTEND_URLS` e a origem da API definida em `API_ORIGIN`.

Para métodos que alteram estado (`POST`, `PUT`, `PATCH` e `DELETE`), o middleware verifica o cabeçalho `Origin` e rejeita origens não permitidas. Essa proteção complementa a configuração de CORS e é importante porque a autenticação utiliza cookies enviados pelo navegador.

Em produção, configure as origens reais do frontend e da API. Se frontend e backend estiverem em sites diferentes, a configuração de cookies deverá ser compatível com HTTPS e com a política `SameSite` adotada.

### Senhas e dados sensíveis

- As senhas são armazenadas como hash utilizando `bcryptjs`, nunca em texto puro.
- As consultas que retornam dados de usuário utilizam `select` para limitar os campos expostos.
- O hash da senha não faz parte dos objetos retornados pelas consultas públicas de usuário.
- As credenciais do gateway são lidas de variáveis de ambiente.

### Rate limiting

Existem limitadores específicos para:

- Cadastro: até 5 requisições por hora.
- Login: até 10 tentativas a cada 15 minutos.
- Operações de pagamento: até 20 requisições a cada 15 minutos.

---

## Integração com o gateway Pix

O ReCasa utiliza o gateway da [Juntos Se Faz](https://www.juntosefaz.com.br/gateway) no ambiente de staging.

**A integração é demonstrativa.** O ambiente de staging simula as respostas da API e não movimenta dinheiro real. Os códigos Pix retornados nesse ambiente não devem ser tratados como cobranças reais.

Documentação do gateway: [Referência da API](https://www.juntosefaz.com.br/gateway/docs).

### Fluxo de criação do Pix

1. O cliente cria um pedido.
2. O backend valida a existência e a disponibilidade dos produtos.
3. Os produtos são reservados e o pedido é criado em uma transação PostgreSQL, com prazo de 15 minutos.
4. O cliente solicita a criação do pagamento Pix para o pedido.
5. O backend cria o registro local do pagamento e registra um evento de início do processamento.
6. Fora da transação do banco, o backend solicita a criação do Pix ao gateway.
7. A resposta é validada com Zod e os dados relevantes são persistidos no pagamento.
8. O backend devolve os dados do pagamento para o cliente.

### Idempotência

A criação de pagamento exige o cabeçalho `Idempotency-Key`.

A chave deve possuir entre 8 e 128 caracteres e aceitar somente letras, números, `_` e `-`.

O banco possui uma restrição única para essa chave. Se uma requisição for repetida com a mesma chave e o mesmo pedido, o backend recupera o pagamento já criado em vez de iniciar outra cobrança. A reutilização da mesma chave em outro pedido é rejeitada.

### Tratamento de resultados incertos

Uma chamada HTTP ao gateway pode falhar sem que seja possível saber com certeza se a operação foi recebida ou processada.

Por isso, o ReCasa diferencia situações como:

- `NOT_SENT`: a solicitação não chegou a ser enviada, por exemplo, porque a integração não está configurada.
- `REJECTED`: o gateway respondeu com uma rejeição definitiva para a solicitação.
- `UNKNOWN`: não foi possível confirmar o resultado da comunicação.

Um resultado desconhecido não é convertido automaticamente em falha definitiva. O pagamento pode permanecer em `PROCESSING`, com um evento registrado para indicar que precisa de verificação. Essa abordagem evita afirmar que uma cobrança falhou quando o resultado externo ainda é incerto.

### Simulação administrativa

Como o ambiente de staging disponibiliza operações simuladas, o ReCasa possui o endpoint administrativo:

```http
POST /api/payments/:id/simulate
```

Corpo de exemplo:

```json
{
  "action": "approve"
}
```

As ações permitidas são `approve`, `decline`, `cancel` e `expire`.

A simulação exige um pagamento e um pedido em estados compatíveis com a operação. A aprovação também é impedida quando o prazo do pedido já expirou.

**Aviso:** a simulação é uma funcionalidade de demonstração. Ela não representa confirmação bancária, webhook real ou recebimento de dinheiro.

### Persistência e eventos

O PostgreSQL é a fonte de verdade do estado local dos pedidos e pagamentos.

Os eventos em `PaymentEvent` registram etapas relevantes, como início da solicitação, resposta do gateway, resultado incerto e confirmação de ações administrativas. Isso permite acompanhar o histórico do processamento sem depender de uma suposta persistência de estado no ambiente simulado do gateway.

---

## Validação e tratamento de erros

### Zod e DTOs

Os dados recebidos pela API são validados com schemas do Zod antes de chegarem às regras de negócio.

Os tipos utilizados pelos serviços são inferidos diretamente desses schemas, formando DTOs sem a necessidade de duplicar manualmente as definições de tipos.

Exemplo:

```ts
export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8),
});

export type RegisterDTO = z.infer<typeof registerSchema>;
```

Assim, a validação em tempo de execução e o tipo utilizado pelo TypeScript partem da mesma definição.

As mensagens de validação apresentadas pela API são escritas em português, incluindo mensagens específicas dos schemas.

### Tratamento centralizado de erros

O middleware global trata, entre outros casos:

| Situação | HTTP |
| --- | --- |
| Dados inválidos (Zod) | `400 Bad Request` |
| Usuário não autenticado | `401 Unauthorized` |
| Perfil sem permissão ou origem não permitida | `403 Forbidden` |
| Registro não encontrado | `404 Not Found` |
| Registro duplicado (`Prisma P2002`) ou conflito de regra de negócio | `409 Conflict` |
| Erro inesperado | `500 Internal Server Error` |

As respostas de erro seguem o formato geral:

```json
{
  "status": "error",
  "message": "Dados inválidos.",
  "errors": [
    {
      "field": "email",
      "message": "Informe um e-mail válido."
    }
  ]
}
```

A propriedade `errors` é incluída quando há detalhes de validação disponíveis.

---

## Decisões técnicas

### 1. Por que não consultar o e-mail antes de cadastrar?

O campo `email` possui uma restrição `@unique` no schema do Prisma, aplicada também como restrição de unicidade no PostgreSQL.

Uma consulta seguida de criação não impediria uma condição de corrida: duas requisições simultâneas poderiam consultar o mesmo e-mail antes de qualquer uma inserir o registro.

A restrição única do banco é a garantia definitiva contra duplicidade, inclusive em operações concorrentes. Quando o Prisma retorna o erro `P2002`, o middleware global o converte em HTTP `409 Conflict`.

### 2. Por que utilizar `select` nas consultas?

Ao retornar dados de usuário, o Prisma utiliza `select` para solicitar somente os campos necessários. O campo `passwordHash` não faz parte das seleções usadas nas respostas públicas, reduzindo o risco de exposição acidental de informações sensíveis.

### 3. Por que o perfil não é recebido no cadastro público?

O cadastro público não aceita o campo `role` enviado pelo cliente. O próprio banco define `CUSTOMER` como valor padrão para novos usuários. A criação de administradores é realizada por um script separado.

### 4. Por que manter a chamada ao gateway fora da transação do banco?

Uma requisição HTTP externa pode demorar, falhar ou retornar um resultado incerto. Manter uma transação PostgreSQL aberta durante essa comunicação prolongaria o bloqueio de recursos do banco.

Por isso, o ReCasa persiste o estado inicial do pagamento, encerra a transação e só então chama o gateway. A resposta é posteriormente registrada em uma nova operação no banco.

### 5. Por que armazenar o preço no item do pedido?

O preço de um produto pode mudar depois que um pedido é criado. O campo `unitPrice` em `OrderItem` preserva o valor aplicado no momento da compra e mantém o histórico financeiro consistente.

### 6. Por que o carrinho não é a fonte de verdade?

O carrinho no navegador melhora a experiência de navegação, mas seus dados podem ficar desatualizados. No checkout, o backend recebe os identificadores dos produtos e valida novamente disponibilidade e preço no banco. Isso evita confiar em valores enviados pelo cliente.

---

## Testes

O backend utiliza Vitest para testes automatizados e Supertest para testar endpoints HTTP.

A suíte cobre fluxos de autenticação, produtos, pedidos, pagamentos, administração, validações e middlewares. Na execução mais recente registrada durante o desenvolvimento, foram aprovados **124 testes**.

O frontend possui verificações estáticas com ESLint e compilação TypeScript/Vite; não há uma suíte de testes automatizados de interface documentada neste projeto.

### Executar os testes do backend

Na pasta `backend`:

```bash
npm test
```

O script executa:

```bash
vitest run --no-file-parallelism
```

A opção `--no-file-parallelism` evita que arquivos de teste que compartilham o mesmo banco de dados sejam executados simultaneamente.

### Executar testes em modo watch

```bash
npm run test:watch
```

### Executar um arquivo específico

```bash
npx vitest run tests/integration/auth.test.ts
```

Ajuste o caminho conforme o arquivo desejado.

### Banco de testes

Os testes utilizam `TEST_DATABASE_URL` e exigem um banco separado. O setup verifica se o nome do banco contém `test`, evitando executar a suíte acidentalmente no banco principal.

Antes de executar os testes pela primeira vez, aplique as migrations também no banco de testes. Configure temporariamente `DATABASE_URL` para apontar para `recasa_test` e execute:

```bash
npx prisma migrate deploy
```

Depois, restaure `DATABASE_URL` para o banco principal.

### Verificações do frontend

Na pasta `frontend`:

```bash
npm run lint
npm run build
```

---

## Integração contínua

O projeto utiliza GitHub Actions para executar verificações automaticamente em pushes para `main`, pull requests direcionados a `main` e execuções manuais (`workflow_dispatch`).

O workflow está em `.github/workflows/ci.yml` e possui dois jobs:

### Backend — build e testes

1. Configura Node.js 22.
2. Instala dependências com `npm ci`.
3. Inicia um serviço PostgreSQL para os testes.
4. Gera o Prisma Client.
5. Aplica as migrations.
6. Executa a suíte de testes.
7. Compila o backend com TypeScript.

### Frontend — lint e build

1. Configura Node.js 22.
2. Instala dependências com `npm ci`.
3. Executa ESLint.
4. Compila o frontend com TypeScript e Vite.

O PostgreSQL usado pelo workflow é um serviço disponibilizado pelo próprio GitHub Actions. Não é necessário instalar Docker para executar o projeto localmente.

---

## Uso de inteligência artificial

Ferramentas de inteligência artificial foram utilizadas como apoio ao desenvolvimento do ReCasa:

- **ChatGPT:** apoio no planejamento técnico, discussão de arquitetura, explicação de conceitos, análise de requisitos, revisão de código, depuração e elaboração de documentação.
- **Claude:** apoio complementar em estudos, comparação de abordagens, revisão de código e dúvidas técnicas durante o desenvolvimento.

As ferramentas foram utilizadas como apoio em etapas como planejamento da arquitetura, discussão das regras de negócio, análise de consistência dos dados, depuração e revisão de implementações.

As sugestões geradas por IA não foram incorporadas automaticamente. As decisões foram avaliadas em relação ao código e às regras do projeto, e as implementações foram verificadas por leitura, revisão, build, testes automatizados e testes manuais dos fluxos.

O uso dessas ferramentas teve como objetivo apoiar a pesquisa e o aprendizado, comparar alternativas e auxiliar na identificação de problemas. A compreensão das regras de negócio, das decisões técnicas e do funcionamento do código fez parte do processo de desenvolvimento.

---

## Limitações conhecidas

- O gateway Pix está configurado para staging; não há processamento de pagamentos reais.
- As ações de aprovação, recusa, cancelamento e expiração são simulações administrativas do ambiente demonstrativo.
- A aplicação está publicada em ambiente demonstrativo, utilizando os planos gratuitos das plataformas de hospedagem.
- O serviço gratuito do Render pode entrar em suspensão após um período sem requisições. O primeiro acesso após esse período pode apresentar maior tempo de resposta.
- O ambiente gratuito do Neon possui limites de utilização e armazenamento.
- O carrinho é armazenado localmente no navegador; a disponibilidade e os preços são revalidados pelo backend no checkout.