import "dotenv/config";
import { randomBytes } from "node:crypto";
import { prisma } from "../config/database.js";
import { config } from "../config/env.js";
import { hashPassword } from "../utils/password.js";

async function main() {
  if (config.NODE_ENV === "production") {
    throw new Error("A seed demonstrativa não pode ser executada em produção.");
  }

  const customers = [
    {
      id: "10000000-0000-4000-8000-000000000001",
      name: "Mariana Oliveira",
      email: "mariana.demo@example.com",
    },
    {
      id: "10000000-0000-4000-8000-000000000002",
      name: "Pedro Santos",
      email: "pedro.demo@example.com",
    },
    {
      id: "10000000-0000-4000-8000-000000000003",
      name: "Camila Ferreira",
      email: "camila.demo@example.com",
    },
    {
      id: "10000000-0000-4000-8000-000000000004",
      name: "Lucas Almeida",
      email: "lucas.demo@example.com",
    },
  ];

  for (const customer of customers) {
    const passwordHash = await hashPassword(
      randomBytes(32).toString("hex")
    );

    await prisma.user.upsert({
      where: { id: customer.id },
      create: {
        ...customer,
        passwordHash,
        role: "CUSTOMER",
      },
      update: {},
    });
  }

  const products = [
    {
      id: "20000000-0000-4000-8000-000000000001",
      name: "Geladeira Duplex Consul 340L",
      description: "Geladeira duplex revisada, com bom espaço interno e funcionamento verificado.",
      price: "1299.90",
      condition: "GOOD" as const,
      status: "AVAILABLE" as const,
      image: "https://placehold.co/800x600/webp?text=Geladeira+Duplex",
    },
    {
      id: "20000000-0000-4000-8000-000000000002",
      name: "Máquina de Lavar Brastemp 11kg",
      description: "Máquina de lavar revisada, com ciclos de lavagem testados.",
      price: "899.00",
      condition: "GOOD" as const,
      status: "RESERVED" as const,
      image: "https://placehold.co/800x600/webp?text=Maquina+de+Lavar",
    },
    {
      id: "20000000-0000-4000-8000-000000000003",
      name: "Micro-ondas Electrolux 31L",
      description: "Micro-ondas em excelente estado de conservação e funcionamento.",
      price: "349.90",
      condition: "EXCELLENT" as const,
      status: "AVAILABLE" as const,
      image: "https://placehold.co/800x600/webp?text=Microondas",
    },
    {
      id: "20000000-0000-4000-8000-000000000004",
      name: "Fogão 4 Bocas Atlas",
      description: "Fogão revisado, com queimadores e forno testados.",
      price: "599.90",
      condition: "GOOD" as const,
      status: "SOLD" as const,
      image: "https://placehold.co/800x600/webp?text=Fogao",
    },
    {
      id: "20000000-0000-4000-8000-000000000005",
      name: "Smart TV LED 43 polegadas",
      description: "Televisão revisada, com tela e conexões verificadas.",
      price: "749.90",
      condition: "FAIR" as const,
      status: "RESERVED" as const,
      image: "https://placehold.co/800x600/webp?text=Smart+TV",
    },
    {
      id: "20000000-0000-4000-8000-000000000006",
      name: "Liquidificador Mondial 550W",
      description: "Liquidificador revisado e pronto para uso.",
      price: "129.90",
      condition: "GOOD" as const,
      status: "AVAILABLE" as const,
      image: "https://placehold.co/800x600/webp?text=Liquidificador",
    },
    {
      id: "20000000-0000-4000-8000-000000000007",
      name: "Ar-condicionado Split 9000 BTUs",
      description: "Ar-condicionado revisado, com funcionamento verificado.",
      price: "1199.90",
      condition: "EXCELLENT" as const,
      status: "AVAILABLE" as const,
      image: "https://placehold.co/800x600/webp?text=Ar+Condicionado",
    },
  ];

  for (const product of products) {
    await prisma.product.upsert({
      where: { id: product.id },
      create: {
        id: product.id,
        name: product.name,
        description: product.description,
        price: product.price,
        condition: product.condition,
        status: product.status,
        images: {
          create: {
            url: product.image,
            isMain: true,
            position: 0,
          },
        },
      },
      update: {},
    });
  }

  const now = new Date();

  async function seedOrder(data: {
    id: string;
    userId: string;
    productId: string;
    total: string;
    status: "PENDING" | "PAID" | "CANCELLED" | "EXPIRED";
    expiresAt: Date;
    payment: {
      id: string;
      status: "PENDING" | "PROCESSING" | "APPROVED" | "CANCELLED" | "EXPIRED";
      idempotencyKey: string;
      gatewayId?: string;
      gatewayStatus?: string;
      pixExpiresAt?: Date;
      eventType: string;
      eventDescription: string;
    };
  }) {
    await prisma.order.upsert({
      where: { id: data.id },
      create: {
        id: data.id,
        userId: data.userId,
        total: data.total,
        status: data.status,
        expiresAt: data.expiresAt,
        items: {
          create: {
            productId: data.productId,
            unitPrice: data.total,
          },
        },
        payments: {
          create: {
            id: data.payment.id,
            amount: data.total,
            method: "PIX",
            status: data.payment.status,
            idempotencyKey: data.payment.idempotencyKey,
            gatewayId: data.payment.gatewayId ?? null,
            gatewayStatus: data.payment.gatewayStatus ?? null,
            pixExpiresAt: data.payment.pixExpiresAt ?? null,
            events: {
              create: {
                type: data.payment.eventType,
                description: data.payment.eventDescription,
              },
            },
          },
        },
      },
      update: {},
    });
  }

  await seedOrder({
    id: "30000000-0000-4000-8000-000000000001",
    userId: customers[0]!.id,
    productId: "20000000-0000-4000-8000-000000000004",
    total: "599.90",
    status: "PAID",
    expiresAt: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
    payment: {
      id: "40000000-0000-4000-8000-000000000001",
      status: "APPROVED",
      idempotencyKey: "seed-demo-payment-approved-001",
      gatewayId: "seed-demo-gateway-approved-001",
      gatewayStatus: "approved",
      eventType: "SEED_DEMO_CREATED",
      eventDescription: "Pagamento aprovado demonstrativo. Não representa uma transação real.",
    },
  });

  await seedOrder({
    id: "30000000-0000-4000-8000-000000000002",
    userId: customers[1]!.id,
    productId: "20000000-0000-4000-8000-000000000002",
    total: "899.00",
    status: "PENDING",
    expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
    payment: {
      id: "40000000-0000-4000-8000-000000000002",
      status: "PENDING",
      idempotencyKey: "seed-demo-payment-pending-002",
      gatewayId: "seed-demo-gateway-pending-002",
      gatewayStatus: "pending",
      pixExpiresAt: new Date(now.getTime() + 10 * 60 * 1000),
      eventType: "SEED_DEMO_CREATED",
      eventDescription: "Pagamento pendente demonstrativo. Não representa uma transação real.",
    },
  });

  await seedOrder({
    id: "30000000-0000-4000-8000-000000000003",
    userId: customers[2]!.id,
    productId: "20000000-0000-4000-8000-000000000005",
    total: "749.90",
    status: "PENDING",
    expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
    payment: {
      id: "40000000-0000-4000-8000-000000000003",
      status: "PROCESSING",
      idempotencyKey: "seed-demo-payment-processing-003",
      eventType: "SEED_DEMO_CREATED",
      eventDescription: "Pagamento em processamento demonstrativo, aguardando verificação. Não representa uma transação real.",
    },
  });

  await seedOrder({
    id: "30000000-0000-4000-8000-000000000004",
    userId: customers[3]!.id,
    productId: "20000000-0000-4000-8000-000000000003",
    total: "349.90",
    status: "CANCELLED",
    expiresAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
    payment: {
      id: "40000000-0000-4000-8000-000000000004",
      status: "CANCELLED",
      idempotencyKey: "seed-demo-payment-cancelled-004",
      gatewayId: "seed-demo-gateway-cancelled-004",
      gatewayStatus: "cancelled",
      eventType: "SEED_DEMO_CREATED",
      eventDescription: "Pagamento cancelado demonstrativo. Não representa uma transação real.",
    },
  });

  await seedOrder({
    id: "30000000-0000-4000-8000-000000000005",
    userId: customers[0]!.id,
    productId: "20000000-0000-4000-8000-000000000006",
    total: "129.90",
    status: "EXPIRED",
    expiresAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
    payment: {
      id: "40000000-0000-4000-8000-000000000005",
      status: "EXPIRED",
      idempotencyKey: "seed-demo-payment-expired-005",
      gatewayId: "seed-demo-gateway-expired-005",
      gatewayStatus: "expired",
      eventType: "SEED_DEMO_CREATED",
      eventDescription: "Pagamento expirado demonstrativo. Não representa uma transação real.",
    },
  });

  console.log("Seed demonstrativa executada com sucesso.");
  console.log(`Clientes: ${customers.length}`);
  console.log(`Produtos: ${products.length}`);
  console.log("Pedidos: 5");
  console.log("Pagamentos: 5");
}

main()
  .catch((error: unknown) => {
    console.error("Erro ao executar seed demonstrativa:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
