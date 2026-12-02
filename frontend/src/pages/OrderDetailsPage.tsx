import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Clock3, LoaderCircle, Package, PackageOpen } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../services/api";
import type { ApiSuccessResponse } from "../types/api";
import type { Order, OrderStatus } from "../types/order";
import "./OrderDetailsPage.css";

const orderStatusLabels: Record<OrderStatus, string> = {
  PENDING: "Aguardando pagamento",
  PAID: "Pago",
  CANCELLED: "Cancelado",
  EXPIRED: "Expirado",
};

const conditionLabels = {
  EXCELLENT: "Excelente",
  GOOD: "Bom",
  FAIR: "Regular",
};

function formatPrice(price: number | string) {
  return Number(price).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatDate(date: string) {
  return new Date(date).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function OrderDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      navigate("/login", {
        state: { from: `/pedidos/${id}` },
        replace: true,
      });
      return;
    }

    let active = true;

    async function loadOrder() {
      setLoading(true);
      setError("");

      try {
        if (!id) {
          throw new Error("Identificador do pedido inválido.");
        }

        const response = await api.get<ApiSuccessResponse<Order>>(
          `/orders/${id}`
        );

        if (active) {
          setOrder(response.data);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Não foi possível carregar o pedido."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadOrder();

    return () => {
      active = false;
    };
  }, [id, user, authLoading, navigate]);

  if (authLoading || loading) {
    return (
      <section className="inner-page order-details-page">
        <div className="order-feedback">
          <LoaderCircle className="loading-spinner" size={36} />
          <p>Carregando pedido...</p>
        </div>
      </section>
    );
  }

  if (!user) {
    return null;
  }

  if (error || !order) {
    return (
      <section className="inner-page order-details-page">
        <div className="page-container">
          <div className="order-feedback">
            <PackageOpen size={42} />
            <h1>Não foi possível carregar o pedido</h1>
            <p>{error || "Pedido não encontrado."}</p>
            <Link to="/produtos" className="order-primary-button">
              Voltar ao catálogo
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="inner-page order-details-page">
      <div className="page-container">
        <Link to="/produtos" className="order-back-link">
          <ArrowLeft size={17} />
          Voltar ao catálogo
        </Link>

        <div className="order-success-heading">
          <span className="order-success-icon">
            {order.status === "PENDING" ? (
              <CheckCircle2 size={30} />
            ) : (
              <Package size={30} />
            )}
          </span>

          <span className="eyebrow">ReCasa</span>

          <h1>Pedido criado com sucesso!</h1>

          <p>
            Seus produtos foram reservados. Agora falta concluir o pagamento.
          </p>
        </div>

        <div className="order-details-card">
          <div className="order-details-header">
            <div>
              <span>Número do pedido</span>
              <strong>{order.id}</strong>
            </div>

            <span className={`order-status order-status--${order.status}`}>
              {orderStatusLabels[order.status]}
            </span>
          </div>

          <div className="order-details-meta">
            <div>
              <span>Data do pedido</span>
              <strong>{formatDate(order.createdAt)}</strong>
            </div>

            <div>
              <span>Reserva válida até</span>
              <strong>{formatDate(order.expiresAt)}</strong>
            </div>
          </div>

          <div className="order-details-divider" />

          <h2>Produtos reservados</h2>

          <div className="order-product-list">
            {order.items.map((item) => {
              const mainImage =
                item.product.images.find((image) => image.isMain) ??
                item.product.images[0];

              return (
                <article className="order-product" key={item.id}>
                  <div className="order-product-image">
                    {mainImage ? (
                      <img
                        src={mainImage.url}
                        alt={item.product.name}
                      />
                    ) : (
                      <PackageOpen size={28} />
                    )}
                  </div>

                  <div className="order-product-info">
                    <strong>{item.product.name}</strong>
                    <span>
                      {conditionLabels[item.product.condition]}
                    </span>
                  </div>

                  <strong className="order-product-price">
                    {formatPrice(item.unitPrice)}
                  </strong>
                </article>
              );
            })}
          </div>

          <div className="order-details-divider" />

          <div className="order-total">
            <span>Total do pedido</span>
            <strong>{formatPrice(order.total)}</strong>
          </div>

          {order.status === "PENDING" && (
            <div className="order-next-step">
              <Clock3 size={20} />
              <div>
                <strong>Próxima etapa: pagamento Pix</strong>
                <p>
                  A reserva tem duração de 15 minutos. A próxima etapa
                  permitirá gerar os dados de pagamento.
                </p>
              </div>
            </div>
          )}

          {order.status !== "PENDING" && (
            <div className="order-status-message">
              Situação atual: {orderStatusLabels[order.status]}.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default OrderDetailsPage;