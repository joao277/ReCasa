# ReCasa

**Eletrodomésticos usados, revisados e prontos para uma nova casa.**

O ReCasa é uma aplicação de e-commerce para a comercialização de eletrodomésticos usados e revisados. O projeto foi desenvolvido como solução para o desafio técnico de Desenvolvedor Full Stack Júnior da [Juntos Se Faz].

A aplicação possui um catálogo de produtos, cadastro e autenticação de clientes, criação de pedidos com reserva temporária de produtos, pagamentos via Pix integrados ao ambiente de staging da Juntos Se Faz e recursos administrativos para consulta e gerenciamento dos registros.

> **Estado atual do projeto:** o backend está implementado e documentado com Swagger/OpenAPI. O frontend, a automação de CI/CD e o deploy fazem parte das próximas etapas de desenvolvimento. Portanto, as instruções de execução abaixo são referentes ao backend.

---

## Sumário

- [Objetivo](#objetivo)
- [Funcionalidades](#funcionalidades)
- [Regras de negócio](#regras-de-negócio)
- [Tecnologias](#tecnologias)
- [Arquitetura e organização](#arquitetura-e-organização)
- [Pré-requisitos](#pré-requisitos)
- [Configuração do ambiente](#configuração-do-ambiente)
- [Executando o backend](#executando-o-backend)
- [Banco de dados e Prisma](#banco-de-dados-e-prisma)
- [Criando o administrador](#criando-o-administrador)
- [Dados demonstrativos](#dados-demonstrativos)
- [Documentação da API](#documentação-da-api)
- [Autenticação e segurança](#autenticação-e-segurança)
- [Integração com o gateway Pix](#integração-com-o-gateway-pix)
- [Validação e tratamento de erros](#validação-e-tratamento-de-erros)
- [Decisões técnicas](#decisões-técnicas)
- [Testes](#testes)
- [Integração futura com o frontend](#integração-futura-com-o-frontend)
- [Uso de inteligência artificial](#uso-de-inteligência-artificial)
- [Limitações e próximos passos](#limitações-e-próximos-passos)

---

## Objetivo

O objetivo do ReCasa é demonstrar a construção de uma aplicação Full Stack com regras de negócio reais, persistência de dados, autenticação, controle de acesso e integração com um serviço externo de pagamentos.

Além de atender aos requisitos funcionais do desafio, o desenvolvimento prioriza:

- Separação de responsabilidades entre as camadas da aplicação.
- Validação dos dados recebidos pela API.
- Proteção de informações sensíveis.
- Consistência dos dados em operações concorrentes.
- Controle de idempotência na criação de pagamentos.
- Tratamento explícito de falhas na comunicação com serviços externos.
- Testes automatizados para os principais fluxos.
- Documentação técnica alinhada ao comportamento implementado.

## Funcionalidades

### Catálogo de produtos

- Listagem de produtos disponíveis.
- Consulta individual por identificador.
- Busca por texto.
- Paginação dos resultados.
- Cadastro, atualização e exclusão de produtos por administradores.
- Cadastro de até oito imagens por produto.
- Identificação da condição do produto: excelente, bom ou razoável.

### Clientes e autenticação

- Cadastro de clientes.
- Login e logout.
- Consulta dos dados do usuário autenticado.
- Autenticação por JWT armazenado em cookie `HttpOnly`.
- Controle de acesso por perfil (`CUSTOMER` e `ADMIN`).
- Limitação de tentativas de cadastro e login.

### Pedidos

- Criação de pedidos com um ou mais produtos.
- Cálculo do total no backend, utilizando os preços persistidos no banco.
- Reserva temporária dos produtos por 15 minutos.
- Consulta do histórico de pedidos do cliente.
- Consulta individual de pedido, respeitando a propriedade do usuário.
- Cancelamento de pedidos elegíveis e liberação dos produtos reservados.

### Pagamentos

- Criação de pagamentos Pix por meio do gateway da Juntos Se Faz.
- Chave de idempotência para evitar a criação duplicada de pagamentos em requisições repetidas.
- Persistência dos dados do pagamento e da identificação retornada pelo gateway.
- Registro de eventos relevantes do processamento.
- Consulta de pagamentos pelo proprietário ou por um administrador.
- Simulação administrativa de ações de aprovação, recusa, cancelamento e expiração no ambiente de testes.

### Administração

- Criação inicial de um usuário com perfil `ADMIN` por script.
- Consulta administrativa de pedidos e pagamentos.
- Filtros, ordenação e paginação nas listagens administrativas.
- Consulta detalhada de pedidos e pagamentos, incluindo informações relacionadas.

---

## Regras de negócio

O domínio do ReCasa possui algumas particularidades importantes:

1. **Cada produto representa uma unidade física.** Não existe controle de estoque por quantidade. Um produto só pode estar disponível, reservado ou vendido.
2. **O preço é definido pelo backend.** O cliente envia os identificadores dos produtos; valores e totais são calculados com base nos dados persistidos no PostgreSQL.
3. **A reserva dura 15 minutos.** Ao criar um pedido, os produtos passam de `AVAILABLE` para `RESERVED`.
4. **A reserva é atômica.** A criação do pedido e a atualização dos produtos acontecem dentro de uma transação do banco. Se algum produto não puder ser reservado, a operação não deve ser concluída parcialmente.
5. **O preço histórico é preservado.** Cada item do pedido armazena `unitPrice`, evitando que uma alteração posterior no preço do produto modifique o valor histórico do pedido.
6. **A aprovação do pagamento conclui a venda.** Quando a aprovação é confirmada pelo fluxo de simulação administrativa, o pedido passa para `PAID` e os produtos reservados passam para `SOLD`.
7. **O cliente só consulta seus próprios registros.** As consultas de pedidos e pagamentos verificam a propriedade do recurso. O perfil `ADMIN` possui acesso às consultas administrativas.
8. **Falhas de comunicação não significam necessariamente falha do pagamento.** Quando não é possível confirmar o resultado de uma chamada ao gateway, o pagamento pode permanecer em `PROCESSING` para evitar uma conclusão incorreta.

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
| Linguagem do backend | TypeScript |
| Runtime | Node.js |
| API HTTP | Express 5 |
| Banco de dados | PostgreSQL |
| ORM e acesso a dados | Prisma 7 com adapter PostgreSQL (`@prisma/adapter-pg`) |
| Validação | Zod |
| Autenticação | JSON Web Token (JWT), `bcryptjs` e cookies |
| Segurança HTTP | CORS, proteção por validação de `Origin` (CSRF) e `express-rate-limit` |
| Documentação da API | OpenAPI 3 e Swagger UI |
| Testes | Vitest e Supertest |
| Execução em desenvolvimento | `tsx` |

---

## Arquitetura e organização

O backend é organizado em camadas para separar o recebimento das requisições HTTP das regras de negócio e do acesso ao banco de dados.

```text
backend/
├── prisma/
│   ├── migrations/
│   └── schema.prisma
├── src/
│   ├── config/          # Configurações, ambiente, banco e cookies
│   ├── controllers/     # Entrada e saída HTTP
│   ├── docs/            # Especificação OpenAPI
│   ├── generated/       # Prisma Client gerado
│   ├── middlewares/     # Autenticação, autorização, validação e erros
│   ├── routes/          # Definição e agrupamento das rotas
│   ├── schemas/         # Schemas Zod e DTOs inferidos
│   ├── scripts/         # Scripts administrativos e seed
│   ├── services/        # Regras de negócio e integração com gateway
│   ├── utils/           # Funções auxiliares
│   ├── app.ts           # Configuração da aplicação Express
│   └── server.ts        # Inicialização do servidor
├── tests/
│   ├── integration/
│   └── unit/
├── .env.example
├── package.json
├── prisma.config.ts
├── tsconfig.json
└── vitest.config.ts
```

### Responsabilidade das camadas

- **Routes:** definem os endpoints e associam middlewares e controllers.
- **Middlewares:** executam tarefas transversais, como autenticação, autorização, validação, CORS, proteção de origem e tratamento de erros.
- **Controllers:** recebem os dados HTTP, chamam os serviços e constroem as respostas.
- **Schemas:** definem os formatos aceitos pela API e os tipos utilizados pelas camadas.
- **Services:** concentram as regras de negócio, operações transacionais e comunicação com o gateway.
- **Config:** centraliza configurações externas, conexão com o banco e opções de cookies.
- **Utils:** reúne funcionalidades reutilizáveis, como paginação, JWT, hash de senha e formatos de resposta.

---

## Pré-requisitos

Para executar o backend localmente, você precisará de:

- Node.js 20.19 ou versão compatível mais recente.
- npm.
- PostgreSQL instalado e em execução.
- Um banco de dados PostgreSQL para a aplicação.
- Um segundo banco separado para os testes automatizados.

O projeto pode ser executado localmente sem Docker.

---

## Configuração do ambiente

### 1. Clone o repositório

```bash
git clone https://github.com/joao277/ReCasa.git
cd ReCasa/backend
```

### 2. Instale as dependências

```bash
npm install
```

### 3. Configure o PostgreSQL

Crie dois bancos de dados, um para a aplicação e outro exclusivamente para os testes.

Exemplo utilizando o PostgreSQL:

```sql
CREATE DATABASE recasa;
CREATE DATABASE recasa_test;
```

Os nomes podem ser diferentes, desde que as URLs correspondentes sejam configuradas corretamente.

### 4. Configure as variáveis de ambiente

Copie o arquivo de exemplo:

```bash
cp .env.example .env
```

No Windows PowerShell, caso não tenha o comando `cp` disponível:

```powershell
Copy-Item .env.example .env
```

Configure o arquivo `.env` com os valores do seu ambiente:

> O arquivo `.env.example` deve ser usado como referência. 

### Variáveis de ambiente

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `NODE_ENV` | Não | Ambiente de execução: `development`, `test` ou `production`. Padrão: `development`. |
| `PORT` | Não | Porta HTTP do backend. Padrão: `3000`. |
| `DATABASE_URL` | Sim | URL de conexão com o PostgreSQL utilizado pela aplicação. |
| `TEST_DATABASE_URL` | Para testes | URL do banco exclusivo para os testes. O nome do banco precisa conter `test`. |
| `JWT_SECRET` | Sim | Segredo utilizado para assinar e verificar os JWTs. Deve possuir pelo menos 32 caracteres. |
| `JWT_EXPIRES_IN` | Não | Duração do token, utilizando `s`, `m`, `h` ou `d`. Padrão: `15m`. |
| `FRONTEND_URLS` | Não | Lista de origens do frontend permitidas, separadas por vírgula. |
| `API_ORIGIN` | Não | Origem pública da própria API, utilizada na lista de origens permitidas. Em desenvolvimento, o padrão é `http://localhost:PORT`. |
| `COOKIE_SAME_SITE` | Não | Política `SameSite` do cookie: `lax`, `strict` ou `none`. Padrão: `lax`. |
| `COOKIE_SECURE` | Não | Define se o cookie exige HTTPS. Em produção, o padrão é `true`. |
| `JUNTOS_SEFAZ_TOKEN` | Para pagamentos | Token de autenticação do ambiente de staging da Juntos Se Faz. |
| `JUNTOS_SEFAZ_BASE_URL` | Não | URL base do gateway. Possui como padrão `https://www.juntosefaz.com.br/gateway/api/v1`. |
| `ADMIN_NAME` | Para criar ADMIN | Nome do administrador criado pelo script `db:admin`. |
| `ADMIN_EMAIL` | Para criar ADMIN | E-mail do administrador inicial. |
| `ADMIN_PASSWORD` | Para criar ADMIN | Senha do administrador inicial. |

---

## Executando o backend

Os comandos a seguir devem ser executados dentro da pasta `backend`.

### 1. Gerar o Prisma Client

```bash
npx prisma generate
```

### 2. Aplicar as migrations

```bash
npx prisma migrate deploy
```

Esse comando aplica as migrations existentes no banco indicado por `DATABASE_URL`.

Para criar uma nova migration durante o desenvolvimento do schema:

```bash
npx prisma migrate dev --name nome_da_migration
```

### 3. Iniciar em modo de desenvolvimento

```bash
npm run dev
```

Por padrão, a API ficará disponível em:

```text
http://localhost:3000
```

### 4. Compilar o TypeScript

```bash
npm run build
```

### 5. Executar a versão compilada

Depois de compilar:

```bash
npm start
```

---

## Banco de dados e Prisma

O schema do banco está em `prisma/schema.prisma`.

Os principais modelos são:

- `User`: usuários, credenciais protegidas e perfil de acesso.
- `Product`: produtos e seus estados de disponibilidade.
- `ProductImage`: imagens associadas aos produtos.
- `Order`: pedidos, total, estado e prazo de reserva.
- `OrderItem`: produtos associados ao pedido e preço histórico.
- `Payment`: pagamentos, chave de idempotência e dados retornados pelo gateway.
- `PaymentEvent`: histórico de eventos relacionados ao processamento do pagamento.

O Prisma Client é gerado em `src/generated/prisma` e a conexão PostgreSQL utiliza o adapter `@prisma/adapter-pg`.

As migrations versionadas em `prisma/migrations` são a referência para preparar o banco em uma instalação nova.

---

## Criando o administrador

O cadastro público cria usuários com perfil `CUSTOMER`. Para criar o primeiro administrador, utilize o script próprio.

Configure previamente no `.env`:

```env
ADMIN_NAME="Administrador"
ADMIN_EMAIL="admin@recasa.local"
ADMIN_PASSWORD="SENHA_SEGURA"
```

Execute:

```bash
npm run db:admin
```

O script:

- Valida os dados utilizando o schema de cadastro do Zod.
- Gera o hash da senha com bcrypt.
- Cria o usuário com perfil `ADMIN`.
- Não altera um administrador que já exista com o mesmo e-mail.
- Não promove automaticamente um usuário `CUSTOMER` para administrador; se o e-mail já pertencer a um cliente, a operação é interrompida.


---

## Dados demonstrativos

Para popular o banco com registros de demonstração:

```bash
npm run db:seed
```

A seed cria dados fictícios para demonstrar:

- Clientes.
- Produtos em diferentes estados.
- Pedidos pendentes, pagos, cancelados e expirados.
- Pagamentos em diferentes estados.
- Eventos de pagamento.

A execução utiliza identificadores fixos e operações `upsert` sem sobrescrever registros existentes. Isso permite executar a seed novamente sem recriar os mesmos registros.

**A seed é bloqueada em `NODE_ENV=production`.** Os registros criados são exclusivamente demonstrativos: não representam clientes, pedidos ou pagamentos reais, e os identificadores de gateway utilizados são fictícios.

---

## Documentação da API

A API possui documentação interativa gerada com OpenAPI 3 e Swagger UI.

Com o backend em execução, acesse:

- **Swagger UI:** [http://localhost:3000/api/docs](http://localhost:3000/api/docs)
- **Especificação OpenAPI em JSON:** [http://localhost:3000/api/docs.json](http://localhost:3000/api/docs.json)

A documentação apresenta os endpoints, parâmetros, schemas de entrada, autenticação e respostas documentadas.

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
| Autenticação | `POST` | `/api/auth/logout` | Público + validação de origem |
| Pedidos | `POST` | `/api/orders` | CUSTOMER ou ADMIN autenticado |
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

## Autenticação e segurança

### JWT em cookie HttpOnly

Após um login válido, o backend gera um JWT e o envia no cookie `recasa_token`.

O cookie é configurado com:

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

Para métodos que alteram estado (`POST`, `PUT`, `PATCH` e `DELETE`), o middleware verifica o cabeçalho `Origin` e rejeita origens não permitidas. Essa proteção complementa a configuração de CORS e é importante porque a autenticação utiliza cookies enviados automaticamente pelo navegador.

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

### Configuração

Defina no `.env`:

```env
JUNTOS_SEFAZ_TOKEN="SEU_TOKEN_DE_STAGING"
JUNTOS_SEFAZ_BASE_URL="https://www.juntosefaz.com.br/gateway/api/v1"
```

O token é enviado pelo backend no cabeçalho:

```http
Authorization: Bearer SEU_TOKEN
```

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

As ações permitidas são:

- `approve`
- `decline`
- `cancel`
- `expire`

A simulação exige um pagamento pendente, uma identificação de gateway e um pedido ainda pendente. A aprovação também é impedida quando o prazo do pedido já expirou.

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

As mensagens de validação apresentadas pela API são escritas em português, incluindo mensagens específicas dos schemas, para manter respostas compreensíveis e consistentes para o consumidor da API.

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

Esta seção registra algumas decisões relevantes do desenvolvimento e os problemas que elas ajudam a evitar.

### 1. Por que não consultar o e-mail antes de cadastrar?

O campo `email` possui uma restrição `@unique` no schema do Prisma, aplicada também como restrição de unicidade no PostgreSQL.

Não é necessário realizar uma consulta prévia apenas para verificar se o e-mail já existe. Uma consulta seguida de criação não impediria uma condição de corrida: duas requisições simultâneas poderiam consultar o mesmo e-mail antes de qualquer uma inserir o registro.

A restrição única do banco é a garantia definitiva contra duplicidade, inclusive em operações concorrentes.

Quando o Prisma retorna o erro `P2002`, o middleware global o converte em HTTP `409 Conflict`, informando que já existe um registro com aqueles dados.

### 2. Por que utilizar `select` nas consultas?

Ao retornar dados de usuário, o Prisma utiliza `select` para solicitar somente os campos necessários.

Por exemplo, a consulta de cadastro seleciona `id`, `name`, `email`, `role` e `createdAt`. O campo `passwordHash` não está nessa seleção.

Isso significa que o objeto retornado por essa consulta sequer contém o hash da senha, reduzindo o risco de exposição acidental de informações sensíveis em respostas HTTP ou logs.

### 3. Por que o perfil não é recebido no cadastro público?

O cadastro público não aceita o campo `role` enviado pelo cliente.

O próprio banco define `CUSTOMER` como valor padrão para novos usuários. Dessa forma, uma pessoa não consegue criar uma conta administrativa simplesmente enviando `"role": "ADMIN"` no corpo da requisição.

A criação de administradores é realizada por um script separado, com validação própria e acesso ao ambiente do servidor.

### 4. Por que manter a chamada ao gateway fora da transação do banco?

Uma requisição HTTP externa pode demorar, falhar ou retornar um resultado incerto. Manter uma transação PostgreSQL aberta durante essa comunicação prolongaria o bloqueio de recursos do banco.

Por isso, o ReCasa persiste o estado inicial do pagamento, encerra a transação e só então chama o gateway. A resposta é posteriormente registrada em uma nova operação no banco.

### 5. Por que armazenar o preço no item do pedido?

O preço de um produto pode mudar depois que um pedido é criado. O campo `unitPrice` em `OrderItem` preserva o valor aplicado no momento da compra e mantém o histórico financeiro consistente.

---

## Testes

O backend utiliza Vitest para testes automatizados e Supertest para testar endpoints HTTP.

A suíte contém 100+ testes unitários e de integração, incluindo fluxos de autenticação, produtos, pedidos, pagamentos, administração, validações e middlewares.

### Executar todos os testes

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

É necessario ajustar o caminho conforme o arquivo a executar.

### Banco de testes

Os testes utilizam `TEST_DATABASE_URL` e exigem um banco separado. O setup verifica se o nome do banco contém `test`, evitando executar a suíte acidentalmente no banco principal.

Antes de executar os testes pela primeira vez, aplique as migrations também no banco de testes, apontando `DATABASE_URL` para ele:

```bash
npx prisma migrate deploy
```

Depois, restaure a configuração normal do `.env` para executar a aplicação.

---

## Uso de inteligência artificial

Ferramentas de inteligência artificial foram utilizadas como apoio ao desenvolvimento do ReCasa:

- **ChatGPT:** apoio no planejamento técnico, discussão de arquitetura, explicação de conceitos, análise de requisitos, revisão de código, depuração e elaboração de documentação.
- **Claude:** apoio complementar em estudos, comparação de abordagens e dúvidas técnicas durante o desenvolvimento.

### Etapas em que foram utilizadas

As ferramentas foram utilizadas como apoio em diferentes etapas, incluindo:

- Planejamento da arquitetura e divisão das responsabilidades do backend.
- Discussão e revisão de regras de negócio relacionadas a pedidos, reservas e pagamentos.
- Análise de possíveis condições de concorrência e consistência dos dados.
- Apoio na implementação e depuração de funcionalidades.
- Revisão de validações, autenticação, autorização e tratamento de erros.
- Apoio na elaboração da documentação técnica.

### Revisão e validação

As sugestões geradas por IA não foram tratadas como verdade ou incorporadas automaticamente, tudo passou por uma peneira.

As decisões foram avaliadas durante o desenvolvimento, comparadas com o código existente e ajustadas às regras do projeto. As implementações foram verificadas por meio de leitura e revisão do código, execução do build TypeScript, testes automatizados e testes manuais dos fluxos da API.

O objetivo do uso dessas ferramentas foi acelerar a pesquisa e o aprendizado, apoiar a análise de alternativas, auxiliar na identificação de problemas e possibilitar fazer o codigo mais completo possível. A compreensão das regras de negócio, das decisões técnicas e do funcionamento do código é parte do próprio processo de desenvolvimento.

---

## Repositório

[https://github.com/joao277/ReCasa](https://github.com/joao277/ReCasa)

Desenvolvido como projeto técnico para o desafio de Desenvolvedor Full Stack Júnior da Juntos Se Faz.
