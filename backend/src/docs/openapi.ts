const errorResponse = {
  description: "Erro na requisição.",
  content: {
    "application/json": {
      schema: {
        $ref: "#/components/schemas/ErrorResponse",
      },
      examples: {
        default: {
          value: {
            status: "error",
            message: "Dados inválidos.",
          },
        },
        validation: {
          value: {
            status: "error",
            message: "Dados inválidos.",
            errors: [
              {
                field: "email",
                message: "Informe um e-mail válido.",
              },
            ],
          },
        },
      },
    },
  },
};

const unauthorizedResponse = {
  description: "Autenticação ausente, inválida ou expirada.",
  content: {
    "application/json": {
      schema: {
        $ref: "#/components/schemas/ErrorResponse",
      },
      example: {
        status: "error",
        message: "Autenticação necessária.",
      },
    },
  },
};

const forbiddenResponse = {
  description: "Usuário sem permissão ou origem não autorizada.",
  content: {
    "application/json": {
      schema: {
        $ref: "#/components/schemas/ErrorResponse",
      },
      example: {
        status: "error",
        message: "Você não tem permissão para realizar esta operação.",
      },
    },
  },
};

const notFoundResponse = {
  description: "Registro não encontrado.",
  content: {
    "application/json": {
      schema: {
        $ref: "#/components/schemas/ErrorResponse",
      },
      example: {
        status: "error",
        message: "Registro não encontrado.",
      },
    },
  },
};

const conflictResponse = {
  description: "Conflito com o estado atual do recurso.",
  content: {
    "application/json": {
      schema: {
        $ref: "#/components/schemas/ErrorResponse",
      },
      example: {
        status: "error",
        message: "A operação não pode ser realizada neste estado.",
      },
    },
  },
};

const serverErrorResponse = {
  description: "Erro interno do servidor.",
  content: {
    "application/json": {
      schema: {
        $ref: "#/components/schemas/ErrorResponse",
      },
      example: {
        status: "error",
        message: "Erro interno do servidor.",
      },
    },
  },
};

const paginationParameters = [
  {
    name: "page",
    in: "query",
    description: "Número da página. Valor padrão: 1.",
    schema: {
      type: "integer",
      minimum: 1,
      default: 1,
    },
  },
  {
    name: "limit",
    in: "query",
    description: "Quantidade de registros por página. Valor padrão: 10.",
    schema: {
      type: "integer",
      minimum: 1,
      maximum: 50,
      default: 10,
    },
  },
];

const uuidParameter = (name: string, description: string) => ({
  name,
  in: "path",
  required: true,
  description,
  schema: {
    type: "string",
    format: "uuid",
  },
});

const paginatedResponse = {
  type: "object",
  properties: {
    status: {
      type: "string",
      example: "success",
    },
    data: {
      type: "array",
      items: {},
    },
    pagination: {
      $ref: "#/components/schemas/Pagination",
    },
  },
};

const successDataResponse = {
  type: "object",
  properties: {
    status: {
      type: "string",
      example: "success",
    },
    data: {},
  },
};

const openApiSpec = {
  openapi: "3.0.3",

  info: {
    title: "ReCasa API",
    version: "1.0.0",
    description: `
API REST do ReCasa, uma plataforma de venda de eletrodomésticos usados,
revisados e prontos para uma nova casa.

A API oferece gerenciamento de produtos, autenticação de usuários,
criação de pedidos, reserva de produtos, pagamentos Pix e consultas administrativas.

### Autenticação

A autenticação utiliza um cookie chamado \`recasa_token\`, configurado como
HttpOnly pelo backend.

Para testar endpoints protegidos, execute primeiro o endpoint de login.
O navegador deverá armazenar o cookie e enviá-lo automaticamente nas próximas
requisições feitas pela interface Swagger.

### Perfis

- CUSTOMER: usuário comum, pode consultar produtos, criar pedidos e consultar seus próprios pedidos e pagamentos.
- ADMIN: pode gerenciar produtos, consultar todos os pedidos e pagamentos e executar simulações administrativas de pagamento.

### Pagamentos

A integração Pix utiliza o gateway Juntos Se Faz.
A criação de pagamentos exige o cabeçalho \`Idempotency-Key\`.

### Reservas

Ao criar um pedido, os produtos selecionados ficam reservados por 15 minutos.
O valor do pedido é calculado pelo backend com base nos preços registrados no banco de dados.
    `,
  },

  servers: [
    {
      url: "/api",
      description: "API do ReCasa",
    },
  ],

  tags: [
    {
      name: "Health",
      description: "Verificação de disponibilidade da API e do banco de dados.",
    },
    {
      name: "Products",
      description: "Consulta e gerenciamento de produtos.",
    },
    {
      name: "Authentication",
      description: "Cadastro, login, sessão e logout.",
    },
    {
      name: "Orders",
      description: "Criação, consulta e cancelamento de pedidos.",
    },
    {
      name: "Payments",
      description: "Criação e consulta de pagamentos Pix.",
    },
    {
      name: "Admin",
      description: "Consultas administrativas de pedidos e pagamentos e produtos.",
    },
  ],

  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Verificar disponibilidade da API",
        description: "Verifica se o servidor da API está funcionando.",
        responses: {
          "200": {
            description: "API funcionando.",
            content: {
              "application/json": {
                example: {
                  status: "ok",
                  message: "API do ReCasa funcionando!",
                },
              },
            },
          },
          "500": serverErrorResponse,
        },
      },
    },

    "/health/db": {
      get: {
        tags: ["Health"],
        summary: "Verificar conexão com o banco de dados",
        description: "Executa uma consulta simples no PostgreSQL para verificar a conexão.",
        responses: {
          "200": {
            description: "Banco de dados acessível.",
            content: {
              "application/json": {
                example: {
                  status: "ok",
                  message: "Conexão com o banco de dados funcionando!",
                },
              },
            },
          },
          "500": {
            description: "Não foi possível conectar ao banco de dados.",
            content: {
              "application/json": {
                example: {
                  status: "error",
                  message: "Não foi possível conectar ao banco de dados.",
                },
              },
            },
          },
        },
      },
    },

    "/products": {
      get: {
        tags: ["Products"],
        summary: "Listar produtos disponíveis",
        description: `
Retorna somente produtos com status AVAILABLE.

A busca é realizada pelo nome do produto, sem diferenciação entre letras
maiúsculas e minúsculas.

A listagem utiliza paginação.
        `,
        parameters: [
          ...paginationParameters,
          {
            name: "search",
            in: "query",
            description: "Busca pelo nome do produto. Máximo de 120 caracteres.",
            schema: {
              type: "string",
              maxLength: 120,
            },
          },
        ],
        responses: {
          "200": {
            description: "Produtos listados.",
            content: {
              "application/json": {
                schema: paginatedResponse,
              },
            },
          },
          "400": errorResponse,
          "500": serverErrorResponse,
        },
      },

      post: {
        tags: ["Products"],
        summary: "Cadastrar produto",
        description: `
Cadastra um produto no catálogo.

Apenas usuários ADMIN podem executar esta operação.

O produto é criado com status AVAILABLE.
As imagens são cadastradas na ordem enviada, sendo a primeira definida como principal.
        `,
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/CreateProduct",
              },
              example: {
                name: "Geladeira Electrolux",
                description: "Geladeira usada, revisada e em bom estado.",
                price: 1800.00,
                condition: "GOOD",
                images: [
                  "https://example.com/geladeira.jpg",
                ],
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Produto cadastrado.",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Product",
                },
              },
            },
          },
          "400": errorResponse,
          "401": unauthorizedResponse,
          "403": forbiddenResponse,
          "409": conflictResponse,
          "500": serverErrorResponse,
        },
      },
    },

    "/products/{id}": {
      get: {
        tags: ["Products"],
        summary: "Consultar produto",
        description: "Retorna os dados de um produto pelo seu UUID.",
        parameters: [
          uuidParameter("id", "UUID do produto."),
        ],
        responses: {
          "200": {
            description: "Produto encontrado.",
            content: {
              "application/json": {
                schema: {
                  allOf: [
                    { $ref: "#/components/schemas/SuccessResponse" },
                    {
                      type: "object",
                      properties: {
                        data: {
                          $ref: "#/components/schemas/Product",
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          "400": errorResponse,
          "404": notFoundResponse,
          "500": serverErrorResponse,
        },
      },

      patch: {
        tags: ["Products"],
        summary: "Atualizar produto",
        description: `
Atualiza parcialmente os dados de um produto.

Apenas usuários ADMIN podem executar esta operação.

É necessário informar pelo menos um campo.
Somente produtos com status AVAILABLE podem ser atualizados.

Quando o campo images é enviado, a lista anterior de imagens é substituída.
        `,
        security: [{ cookieAuth: [] }],
        parameters: [
          uuidParameter("id", "UUID do produto."),
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/UpdateProduct",
              },
              example: {
                price: 1650.00,
                condition: "EXCELLENT",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Produto atualizado.",
            content: {
              "application/json": {
                example: {
                  status: "success",
                  message: "Produto atualizado com sucesso.",
                  data: {
                    id: "0192610d-410a-4134-af0c-c09d6933bcac",
                    name: "Geladeira Electrolux",
                    price: "1650",
                    condition: "EXCELLENT",
                    status: "AVAILABLE",
                  },
                },
              },
            },
          },
          "400": errorResponse,
          "401": unauthorizedResponse,
          "403": forbiddenResponse,
          "404": notFoundResponse,
          "409": conflictResponse,
          "500": serverErrorResponse,
        },
      },

      delete: {
        tags: ["Products"],
        summary: "Excluir produto",
        description: `
Exclui um produto do catálogo.

Apenas usuários ADMIN podem executar esta operação.

Somente produtos AVAILABLE podem ser excluídos.
Produtos vinculados a pedidos não podem ser removidos.
        `,
        security: [{ cookieAuth: [] }],
        parameters: [
          uuidParameter("id", "UUID do produto."),
        ],
        responses: {
          "200": {
            description: "Produto excluído.",
            content: {
              "application/json": {
                example: {
                  status: "success",
                  message: "Produto excluído com sucesso.",
                },
              },
            },
          },
          "400": errorResponse,
          "401": unauthorizedResponse,
          "403": forbiddenResponse,
          "404": notFoundResponse,
          "409": conflictResponse,
          "500": serverErrorResponse,
        },
      },
    },

    "/auth/register": {
      post: {
        tags: ["Authentication"],
        summary: "Cadastrar usuário",
        description: `
Cria uma conta de usuário com perfil CUSTOMER.

O nome deve possuir entre 2 e 100 caracteres.
O e-mail deve ser válido.
A senha deve possuir pelo menos 8 caracteres e respeitar o limite de 72 bytes.

O endpoint possui limite de tentativas de cadastro.
        `,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/RegisterUser",
              },
              example: {
                name: "João Silva",
                email: "joao@email.com",
                password: "SenhaSegura123",
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Usuário cadastrado.",
            content: {
              "application/json": {
                example: {
                  status: "success",
                  message: "Usuário cadastrado com sucesso.",
                  data: {
                    id: "0192610d-410a-4134-af0c-c09d6933bcac",
                    name: "João Silva",
                    email: "joao@email.com",
                    role: "CUSTOMER",
                    createdAt: "2026-12-01T12:00:00.000Z",
                  },
                },
              },
            },
          },
          "400": errorResponse,
          "403": forbiddenResponse,
          "409": conflictResponse,
          "429": {
            description: "Limite de tentativas de cadastro excedido.",
          },
          "500": serverErrorResponse,
        },
      },
    },

    "/auth/login": {
      post: {
        tags: ["Authentication"],
        summary: "Autenticar usuário",
        description: `
Autentica o usuário e configura o cookie HttpOnly recasa_token.

O token não é retornado no corpo da resposta.
O navegador armazena o cookie para as próximas requisições.

O endpoint possui limite de tentativas de login.
        `,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/LoginUser",
              },
              example: {
                email: "joao@email.com",
                password: "SenhaSegura123",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Login realizado.",
            headers: {
              "Set-Cookie": {
                description: "Cookie HttpOnly recasa_token.",
                schema: {
                  type: "string",
                },
              },
            },
            content: {
              "application/json": {
                example: {
                  status: "success",
                  message: "Login realizado com sucesso.",
                  data: {
                    id: "0192610d-410a-4134-af0c-c09d6933bcac",
                    name: "João Silva",
                    email: "joao@email.com",
                    role: "CUSTOMER",
                    createdAt: "2026-12-01T12:00:00.000Z",
                  },
                },
              },
            },
          },
          "400": errorResponse,
          "401": unauthorizedResponse,
          "403": forbiddenResponse,
          "429": {
            description: "Limite de tentativas de login excedido.",
          },
          "500": serverErrorResponse,
        },
      },
    },

    "/auth/me": {
      get: {
        tags: ["Authentication"],
        summary: "Consultar usuário autenticado",
        description: "Retorna os dados do usuário associado ao cookie de autenticação.",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": {
            description: "Usuário autenticado.",
            content: {
              "application/json": {
                schema: {
                  allOf: [
                    { $ref: "#/components/schemas/SuccessResponse" },
                    {
                      type: "object",
                      properties: {
                        data: {
                          $ref: "#/components/schemas/User",
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          "401": unauthorizedResponse,
          "500": serverErrorResponse,
        },
      },
    },

    "/auth/logout": {
      post: {
        tags: ["Authentication"],
        summary: "Encerrar sessão",
        description: `
Remove o cookie recasa_token do navegador.

Não exige autenticação prévia.
A requisição precisa partir de uma origem autorizada pelo CSRF.
        `,
        responses: {
          "200": {
            description: "Logout realizado.",
            content: {
              "application/json": {
                example: {
                  status: "success",
                  message: "Logout realizado com sucesso.",
                  data: null,
                },
              },
            },
          },
          "403": forbiddenResponse,
          "500": serverErrorResponse,
        },
      },
    },

    "/orders": {
      post: {
        tags: ["Orders"],
        summary: "Criar pedido",
        description: `
Cria um pedido para o usuário autenticado e reserva os produtos selecionados.

Regras:
- É necessário estar autenticado.
- O pedido deve conter entre 1 e 20 produtos.
- Não são permitidos IDs repetidos.
- Todos os produtos devem estar disponíveis.
- O valor total é calculado pelo backend usando os preços atuais do banco.
- Os produtos ficam reservados por 15 minutos.

O cliente não informa o preço dos produtos nem o valor total.
        `,
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/CreateOrder",
              },
              example: {
                productIds: [
                  "0192610d-410a-4134-af0c-c09d6933bcac",
                ],
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Pedido criado e produtos reservados.",
            content: {
              "application/json": {
                schema: {
                  allOf: [
                    { $ref: "#/components/schemas/SuccessResponse" },
                    {
                      type: "object",
                      properties: {
                        data: {
                          $ref: "#/components/schemas/Order",
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          "400": errorResponse,
          "401": unauthorizedResponse,
          "404": notFoundResponse,
          "409": conflictResponse,
          "500": serverErrorResponse,
        },
      },

      get: {
        tags: ["Orders"],
        summary: "Listar pedidos do usuário",
        description: "Retorna somente os pedidos pertencentes ao usuário autenticado, com paginação.",
        security: [{ cookieAuth: [] }],
        parameters: paginationParameters,
        responses: {
          "200": {
            description: "Pedidos listados.",
            content: {
              "application/json": {
                schema: paginatedResponse,
              },
            },
          },
          "400": errorResponse,
          "401": unauthorizedResponse,
          "500": serverErrorResponse,
        },
      },
    },

    "/orders/{id}": {
      get: {
        tags: ["Orders"],
        summary: "Consultar pedido",
        description: "Consulta um pedido pertencente ao usuário autenticado, incluindo itens e pagamentos.",
        security: [{ cookieAuth: [] }],
        parameters: [
          uuidParameter("id", "UUID do pedido."),
        ],
        responses: {
          "200": {
            description: "Pedido encontrado.",
            content: {
              "application/json": {
                schema: {
                  allOf: [
                    { $ref: "#/components/schemas/SuccessResponse" },
                    {
                      type: "object",
                      properties: {
                        data: {
                          $ref: "#/components/schemas/Order",
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          "400": errorResponse,
          "401": unauthorizedResponse,
          "404": notFoundResponse,
          "500": serverErrorResponse,
        },
      },
    },

    "/orders/{id}/cancel": {
      patch: {
        tags: ["Orders"],
        summary: "Cancelar pedido",
        description: `
Cancela um pedido pertencente ao usuário autenticado.

Somente pedidos PENDING podem ser cancelados.
O pedido não pode possuir pagamento PENDING, PROCESSING ou APPROVED.
Após o cancelamento, os produtos reservados são liberados.
        `,
        security: [{ cookieAuth: [] }],
        parameters: [
          uuidParameter("id", "UUID do pedido."),
        ],
        responses: {
          "200": {
            description: "Pedido cancelado.",
            content: {
              "application/json": {
                example: {
                  status: "success",
                  message: "Pedido cancelado com sucesso.",
                  data: {},
                },
              },
            },
          },
          "401": unauthorizedResponse,
          "404": notFoundResponse,
          "409": conflictResponse,
          "500": serverErrorResponse,
        },
      },
    },

    "/payments/orders/{orderId}/pix": {
      post: {
        tags: ["Payments"],
        summary: "Criar pagamento Pix",
        description: `
Solicita a criação de um pagamento Pix para um pedido do usuário autenticado.

É obrigatório enviar o cabeçalho Idempotency-Key:
- Mínimo de 8 caracteres.
- Máximo de 128 caracteres.
- Somente letras, números, hífen e underscore.

A chave evita a criação duplicada de pagamentos para a mesma solicitação.
O pedido precisa estar PENDING e dentro do prazo de reserva.

O backend realiza a comunicação com o gateway Juntos Se Faz.
O resultado do gateway é persistido localmente e registrado nos eventos do pagamento.

Uma resposta de pagamento pode permanecer PROCESSING quando não for possível
confirmar com segurança o resultado da comunicação externa.
        `,
        security: [{ cookieAuth: [] }],
        parameters: [
          uuidParameter("orderId", "UUID do pedido."),
          {
            name: "Idempotency-Key",
            in: "header",
            required: true,
            description: "Chave única para identificar a solicitação de pagamento.",
            schema: {
              type: "string",
              minLength: 8,
              maxLength: 128,
              pattern: "^[a-zA-Z0-9_-]+$",
            },
            example: "pix-pedido-001",
          },
        ],
        responses: {
          "201": {
            description: "Solicitação de pagamento processada.",
            content: {
              "application/json": {
                example: {
                  status: "success",
                  message: "Tentativa de pagamento Pix processada.",
                  data: {
                    id: "0192610d-410a-4134-af0c-c09d6933bcac",
                    orderId: "0192610d-410a-4134-af0c-c09d6933bcad",
                    amount: "1800",
                    method: "PIX",
                    status: "PENDING",
                    idempotencyKey: "pix-pedido-001",
                    gatewayId: "gateway-123",
                    gatewayStatus: "pending",
                    pixCode: "codigo-pix-exemplo",
                    pixExpiresAt: "2026-12-01T12:15:00.000Z",
                    events: [],
                  },
                },
              },
            },
          },
          "400": errorResponse,
          "401": unauthorizedResponse,
          "404": notFoundResponse,
          "409": conflictResponse,
          "502": {
            description: "Não foi possível confirmar o resultado da comunicação com o gateway.",
          },
          "503": {
            description: "Gateway não configurado ou indisponível para iniciar a solicitação.",
          },
          "500": serverErrorResponse,
        },
      },
    },

    "/payments/{id}": {
      get: {
        tags: ["Payments"],
        summary: "Consultar pagamento",
        description: `
Consulta um pagamento pelo UUID.

CUSTOMER pode consultar somente pagamentos associados aos seus próprios pedidos.
ADMIN pode consultar qualquer pagamento.
        `,
        security: [{ cookieAuth: [] }],
        parameters: [
          uuidParameter("id", "UUID do pagamento."),
        ],
        responses: {
          "200": {
            description: "Pagamento encontrado.",
            content: {
              "application/json": {
                schema: {
                  allOf: [
                    { $ref: "#/components/schemas/SuccessResponse" },
                    {
                      type: "object",
                      properties: {
                        data: {
                          $ref: "#/components/schemas/Payment",
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          "400": errorResponse,
          "401": unauthorizedResponse,
          "404": notFoundResponse,
          "500": serverErrorResponse,
        },
      },
    },

    "/payments/{id}/simulate": {
      post: {
        tags: ["Payments"],
        summary: "Simular ação administrativa de pagamento",
        description: `
Executa uma ação administrativa no gateway para simular a atualização de um pagamento.

Apenas usuários ADMIN podem executar esta operação.

O pagamento precisa estar PENDING, possuir identificação no gateway e estar
associado a um pedido PENDING.

A aprovação também exige que o prazo do pedido ainda não tenha expirado.

A ação é enviada ao gateway Juntos Se Faz. O estado local é atualizado
conforme a confirmação recebida.
        `,
        security: [{ cookieAuth: [] }],
        parameters: [
          uuidParameter("id", "UUID do pagamento."),
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/SimulatePayment",
              },
              example: {
                action: "approve",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Simulação realizada.",
            content: {
              "application/json": {
                example: {
                  status: "success",
                  message: "Simulação realizada com sucesso.",
                  data: {
                    id: "0192610d-410a-4134-af0c-c09d6933bcac",
                    status: "APPROVED",
                    method: "PIX",
                  },
                },
              },
            },
          },
          "400": errorResponse,
          "401": unauthorizedResponse,
          "403": forbiddenResponse,
          "404": notFoundResponse,
          "409": conflictResponse,
          "502": {
            description: "Falha ou resultado não confirmado na comunicação com o gateway.",
          },
          "500": serverErrorResponse,
        },
      },
    },

    "/admin/orders": {
      get: {
        tags: ["Admin"],
        summary: "Listar todos os pedidos",
        description: `
Retorna os pedidos de todos os usuários.

Apenas ADMIN pode acessar este endpoint.

Filtros disponíveis:
- status: situação do pedido.
- sortBy: campo utilizado na ordenação.
- sortOrder: direção da ordenação.

A ordenação padrão é createdAt desc.
        `,
        security: [{ cookieAuth: [] }],
        parameters: [
          ...paginationParameters,
          {
            name: "status",
            in: "query",
            description: "Filtrar pelo status do pedido.",
            schema: {
              type: "string",
              enum: ["PENDING", "PAID", "CANCELLED", "EXPIRED"],
            },
          },
          {
            name: "sortBy",
            in: "query",
            description: "Campo de ordenação. Padrão: createdAt.",
            schema: {
              type: "string",
              enum: ["createdAt", "updatedAt", "total", "status"],
              default: "createdAt",
            },
          },
          {
            name: "sortOrder",
            in: "query",
            description: "Direção da ordenação. Padrão: desc.",
            schema: {
              type: "string",
              enum: ["asc", "desc"],
              default: "desc",
            },
          },
        ],
        responses: {
          "200": {
            description: "Pedidos listados.",
            content: {
              "application/json": {
                schema: paginatedResponse,
              },
            },
          },
          "400": errorResponse,
          "401": unauthorizedResponse,
          "403": forbiddenResponse,
          "500": serverErrorResponse,
        },
      },
    },

    "/admin/orders/{id}": {
      get: {
        tags: ["Admin"],
        summary: "Consultar pedido administrativamente",
        description: `
Retorna os detalhes de qualquer pedido, incluindo:
- Dados do cliente.
- Itens e produtos relacionados.
- Pagamentos associados.
- Eventos registrados em cada pagamento.

Apenas ADMIN pode acessar este endpoint.
        `,
        security: [{ cookieAuth: [] }],
        parameters: [
          uuidParameter("id", "UUID do pedido."),
        ],
        responses: {
          "200": {
            description: "Detalhes do pedido.",
            content: {
              "application/json": {
                schema: {
                  allOf: [
                    { $ref: "#/components/schemas/SuccessResponse" },
                    {
                      type: "object",
                      properties: {
                        data: {
                          $ref: "#/components/schemas/Order",
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          "400": errorResponse,
          "401": unauthorizedResponse,
          "403": forbiddenResponse,
          "404": notFoundResponse,
          "500": serverErrorResponse,
        },
      },
    },

    "/admin/payments": {
      get: {
        tags: ["Admin"],
        summary: "Listar todos os pagamentos",
        description: `
Retorna os pagamentos de todos os usuários.

Apenas ADMIN pode acessar este endpoint.

Filtros:
- status: situação do pagamento.
- method: método de pagamento.
- sortBy: campo de ordenação.
- sortOrder: direção da ordenação.

A ordenação padrão é createdAt desc.
        `,
        security: [{ cookieAuth: [] }],
        parameters: [
          ...paginationParameters,
          {
            name: "status",
            in: "query",
            description: "Filtrar pelo status do pagamento.",
            schema: {
              type: "string",
              enum: [
                "PENDING",
                "PROCESSING",
                "APPROVED",
                "DECLINED",
                "CANCELLED",
                "EXPIRED",
                "FAILED",
              ],
            },
          },
          {
            name: "method",
            in: "query",
            description: "Método de pagamento.",
            schema: {
              type: "string",
              enum: ["PIX"],
            },
          },
          {
            name: "sortBy",
            in: "query",
            description: "Campo de ordenação. Padrão: createdAt.",
            schema: {
              type: "string",
              enum: ["createdAt", "updatedAt", "amount", "status"],
              default: "createdAt",
            },
          },
          {
            name: "sortOrder",
            in: "query",
            description: "Direção da ordenação. Padrão: desc.",
            schema: {
              type: "string",
              enum: ["asc", "desc"],
              default: "desc",
            },
          },
        ],
        responses: {
          "200": {
            description: "Pagamentos listados.",
            content: {
              "application/json": {
                schema: paginatedResponse,
              },
            },
          },
          "400": errorResponse,
          "401": unauthorizedResponse,
          "403": forbiddenResponse,
          "500": serverErrorResponse,
        },
      },
    },

    "/admin/payments/{id}": {
      get: {
        tags: ["Admin"],
        summary: "Consultar pagamento administrativamente",
        description: `
Retorna os detalhes de qualquer pagamento, incluindo:
- Dados do pagamento.
- Eventos registrados.
- Pedido associado.
- Cliente responsável pelo pedido.
- Produtos relacionados ao pedido.

Apenas ADMIN pode acessar este endpoint.
        `,
        security: [{ cookieAuth: [] }],
        parameters: [
          uuidParameter("id", "UUID do pagamento."),
        ],
        responses: {
          "200": {
            description: "Detalhes do pagamento.",
            content: {
              "application/json": {
                schema: {
                  allOf: [
                    { $ref: "#/components/schemas/SuccessResponse" },
                    {
                      type: "object",
                      properties: {
                        data: {
                          $ref: "#/components/schemas/Payment",
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          "400": errorResponse,
          "401": unauthorizedResponse,
          "403": forbiddenResponse,
          "404": notFoundResponse,
          "500": serverErrorResponse,
        },
      },
    },
    "/admin/products": {
      get: {
        tags: ["Admin"],
        summary: "Listar todos os produtos administrativamente",
        description: `
Retorna os produtos de todos os status, incluindo AVAILABLE, RESERVED e SOLD.

Apenas usuários ADMIN podem acessar este endpoint.

Filtros disponíveis:
- status: filtra pela situação do produto.
- search: busca pelo nome do produto, sem diferenciação entre letras maiúsculas e minúsculas.

A listagem utiliza paginação e retorna os produtos mais recentes primeiro.
As imagens de cada produto são retornadas ordenadas pela posição.
        `,
        security: [{ cookieAuth: [] }],
        parameters: [
          ...paginationParameters,
          {
            name: "status",
            in: "query",
            description: "Filtrar pela situação do produto.",
            schema: {
              type: "string",
              enum: ["AVAILABLE", "RESERVED", "SOLD"],
            },
          },
          {
            name: "search",
            in: "query",
            description: "Buscar pelo nome do produto. Espaços externos são removidos. Máximo de 120 caracteres.",
            schema: {
              type: "string",
              maxLength: 120,
            },
          },
        ],
        responses: {
          "200": {
            description: "Produtos listados com sucesso.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: {
                      type: "string",
                      example: "success",
                    },
                    data: {
                      type: "array",
                      items: {
                        $ref: "#/components/schemas/Product",
                      },
                    },
                    pagination: {
                      $ref: "#/components/schemas/Pagination",
                    },
                  },
                },
                example: {
                  status: "success",
                  data: [
                    {
                      id: "0192610d-410a-4134-af0c-c09d6933bcac",
                      name: "Geladeira Electrolux",
                      description: "Geladeira usada, revisada e em bom estado.",
                      price: "1800.00",
                      condition: "GOOD",
                      status: "AVAILABLE",
                      images: [
                        {
                          id: "0192610d-410a-4134-af0c-c09d6933bcad",
                          url: "https://example.com/geladeira.jpg",
                          isMain: true,
                          position: 0,
                        },
                      ],
                      createdAt: "2026-12-01T12:00:00.000Z",
                      updatedAt: "2026-12-01T12:00:00.000Z",
                    },
                  ],
                  pagination: {
                    page: 1,
                    limit: 10,
                    totalItems: 1,
                    totalPages: 1,
                  },
                },
              },
            },
          },
          "400": errorResponse,
          "401": unauthorizedResponse,
          "403": forbiddenResponse,
          "500": serverErrorResponse,
        },
      },
    },
  },

  components: {
    securitySchemes: {
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "recasa_token",
        description: "Cookie HttpOnly configurado pelo endpoint POST /auth/login.",
      },
    },

    schemas: {
      ErrorResponse: {
        type: "object",
        properties: {
          status: {
            type: "string",
            example: "error",
          },
          message: {
            type: "string",
            example: "Dados inválidos.",
          },
          errors: {
            type: "array",
            items: {
              type: "object",
              properties: {
                field: {
                  type: "string",
                  example: "email",
                },
                message: {
                  type: "string",
                  example: "Informe um e-mail válido.",
                },
              },
            },
          },
        },
        required: ["status", "message"],
      },

      SuccessResponse: {
        type: "object",
        properties: {
          status: {
            type: "string",
            example: "success",
          },
          data: {},
          message: {
            type: "string",
          },
        },
        required: ["status"],
      },

      Pagination: {
        type: "object",
        properties: {
          page: {
            type: "integer",
            example: 1,
          },
          limit: {
            type: "integer",
            example: 10,
          },
          totalItems: {
            type: "integer",
            example: 25,
          },
          totalPages: {
            type: "integer",
            example: 3,
          },
        },
      },

      RegisterUser: {
        type: "object",
        required: ["name", "email", "password"],
        properties: {
          name: {
            type: "string",
            minLength: 2,
            maxLength: 100,
            example: "João Silva",
          },
          email: {
            type: "string",
            format: "email",
            example: "joao@email.com",
          },
          password: {
            type: "string",
            minLength: 8,
            maxLength: 72,
            example: "SenhaSegura123",
          },
        },
      },

      LoginUser: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: {
            type: "string",
            format: "email",
            example: "joao@email.com",
          },
          password: {
            type: "string",
            minLength: 1,
            example: "SenhaSegura123",
          },
        },
      },

      User: {
        type: "object",
        properties: {
          id: {
            type: "string",
            format: "uuid",
          },
          name: {
            type: "string",
          },
          email: {
            type: "string",
            format: "email",
          },
          role: {
            type: "string",
            enum: ["CUSTOMER", "ADMIN"],
          },
          createdAt: {
            type: "string",
            format: "date-time",
          },
        },
      },

      CreateProduct: {
        type: "object",
        required: ["name", "description", "price", "condition"],
        properties: {
          name: {
            type: "string",
            minLength: 1,
            maxLength: 120,
            example: "Geladeira Electrolux",
          },
          description: {
            type: "string",
            minLength: 1,
            example: "Geladeira usada, revisada e em bom estado.",
          },
          price: {
            type: "number",
            exclusiveMinimum: 0,
            maximum: 99999999.99,
            multipleOf: 0.01,
            example: 1800.00,
          },
          condition: {
            type: "string",
            enum: ["EXCELLENT", "GOOD", "FAIR"],
          },
          images: {
            type: "array",
            maxItems: 8,
            uniqueItems: true,
            default: [],
            items: {
              type: "string",
              format: "uri",
              maxLength: 2048,
            },
            description: "URLs HTTP/HTTPS das imagens. Máximo de 8, sem repetição.",
          },
        },
      },

      UpdateProduct: {
        type: "object",
        minProperties: 1,
        properties: {
          name: {
            type: "string",
            minLength: 1,
            maxLength: 120,
          },
          description: {
            type: "string",
            minLength: 1,
          },
          price: {
            type: "number",
            exclusiveMinimum: 0,
            maximum: 99999999.99,
            multipleOf: 0.01,
          },
          condition: {
            type: "string",
            enum: ["EXCELLENT", "GOOD", "FAIR"],
          },
          images: {
            type: "array",
            maxItems: 8,
            uniqueItems: true,
            items: {
              type: "string",
              format: "uri",
              maxLength: 2048,
            },
            description: "Quando enviado, substitui todas as imagens anteriores.",
          },
        },
      },

      ProductImage: {
        type: "object",
        properties: {
          id: {
            type: "string",
            format: "uuid",
          },
          url: {
            type: "string",
            format: "uri",
          },
          isMain: {
            type: "boolean",
          },
          position: {
            type: "integer",
          },
          productId: {
            type: "string",
            format: "uuid",
          },
          createdAt: {
            type: "string",
            format: "date-time",
          },
        },
      },

      Product: {
        type: "object",
        properties: {
          id: {
            type: "string",
            format: "uuid",
          },
          name: {
            type: "string",
          },
          description: {
            type: "string",
          },
          price: {
            type: "string",
            example: "1800.00",
            description: "Valor decimal retornado pelo Prisma.",
          },
          condition: {
            type: "string",
            enum: ["EXCELLENT", "GOOD", "FAIR"],
          },
          status: {
            type: "string",
            enum: ["AVAILABLE", "RESERVED", "SOLD"],
          },
          images: {
            type: "array",
            items: {
              $ref: "#/components/schemas/ProductImage",
            },
          },
          createdAt: {
            type: "string",
            format: "date-time",
          },
          updatedAt: {
            type: "string",
            format: "date-time",
          },
        },
      },

      CreateOrder: {
        type: "object",
        required: ["productIds"],
        properties: {
          productIds: {
            type: "array",
            minItems: 1,
            maxItems: 20,
            uniqueItems: true,
            items: {
              type: "string",
              format: "uuid",
            },
            example: [
              "0192610d-410a-4134-af0c-c09d6933bcac",
            ],
          },
        },
      },

      OrderItem: {
        type: "object",
        properties: {
          id: {
            type: "string",
            format: "uuid",
          },
          orderId: {
            type: "string",
            format: "uuid",
          },
          productId: {
            type: "string",
            format: "uuid",
          },
          unitPrice: {
            type: "string",
            example: "1800.00",
          },
          product: {
            $ref: "#/components/schemas/Product",
          },
        },
      },

      PaymentEvent: {
        type: "object",
        properties: {
          id: {
            type: "string",
            format: "uuid",
          },
          paymentId: {
            type: "string",
            format: "uuid",
          },
          type: {
            type: "string",
          },
          description: {
            type: "string",
          },
          metadata: {
            type: "object",
            nullable: true,
            additionalProperties: true,
          },
          createdAt: {
            type: "string",
            format: "date-time",
          },
        },
      },

      Payment: {
        type: "object",
        properties: {
          id: {
            type: "string",
            format: "uuid",
          },
          orderId: {
            type: "string",
            format: "uuid",
          },
          amount: {
            type: "string",
            example: "1800.00",
          },
          method: {
            type: "string",
            enum: ["PIX"],
          },
          status: {
            type: "string",
            enum: [
              "PENDING",
              "PROCESSING",
              "APPROVED",
              "DECLINED",
              "CANCELLED",
              "EXPIRED",
              "FAILED",
            ],
          },
          idempotencyKey: {
            type: "string",
          },
          gatewayId: {
            type: "string",
            nullable: true,
          },
          gatewayStatus: {
            type: "string",
            nullable: true,
          },
          pixCode: {
            type: "string",
            nullable: true,
          },
          pixExpiresAt: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
          events: {
            type: "array",
            items: {
              $ref: "#/components/schemas/PaymentEvent",
            },
          },
          createdAt: {
            type: "string",
            format: "date-time",
          },
          updatedAt: {
            type: "string",
            format: "date-time",
          },
        },
      },

      Order: {
        type: "object",
        properties: {
          id: {
            type: "string",
            format: "uuid",
          },
          userId: {
            type: "string",
            format: "uuid",
          },
          total: {
            type: "string",
            example: "1800.00",
          },
          status: {
            type: "string",
            enum: ["PENDING", "PAID", "CANCELLED", "EXPIRED"],
          },
          expiresAt: {
            type: "string",
            format: "date-time",
          },
          items: {
            type: "array",
            items: {
              $ref: "#/components/schemas/OrderItem",
            },
          },
          payments: {
            type: "array",
            items: {
              $ref: "#/components/schemas/Payment",
            },
          },
          createdAt: {
            type: "string",
            format: "date-time",
          },
          updatedAt: {
            type: "string",
            format: "date-time",
          },
        },
      },

      SimulatePayment: {
        type: "object",
        required: ["action"],
        properties: {
          action: {
            type: "string",
            enum: ["approve", "decline", "cancel", "expire"],
            example: "approve",
          },
        },
      },
    },
  },
};

export default openApiSpec;
