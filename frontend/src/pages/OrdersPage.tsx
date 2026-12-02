import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, LoaderCircle, Package, PackageOpen, ShoppingBag } from "lucide-react";
import { useAuth } from "../contexts/useAuth";
import { api } from "../services/api";
import type { ApiListResponse } from "../types/api";
import type { Order, OrderStatus } from "../types/order";
import "./OrdersPage.css";

const orderStatusLabels: Record<OrderStatus, string> = {
  PENDING: "Aguardando pagamento",
  PAID: "Pago",
  CANCELLED: "Cancelado",
  EXPIRED: "Expirado",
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

function OrdersPage() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      navigate("/login", {
        state: { from: "/pedidos" },
        replace: true,
      });
      return;
    }

    let active = true;

    async function fetchOrders() {
      try {
        const response = await api.get<ApiListResponse<Order>>(
          `/orders?page=${page}&limit=10`
        );

        if (!active) return;

        setOrders(response.data);
        setTotalPages(response.pagination.totalPages);
        setTotalItems(response.pagination.totalItems);
        setError("");
      } catch (err) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar seus pedidos."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void fetchOrders();

    return () => {
      active = false;
    };
  }, [user, authLoading, navigate, page, retry]);

  if (authLoading || loading) {
    return (
      <section className="inner-page orders-page">
        <div className="orders-feedback">
          <LoaderCircle className="loading-spinner" size={36} />
          <p>Carregando seus pedidos...</p>
        </div>
      </section>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <section className="inner-page orders-page">
      <div className="page-container">
        <Link to="/" className="orders-back-link">
          <ArrowLeft size={17} />
          Voltar ao início
        </Link>

        <div className="orders-heading">
          <span className="eyebrow">Sua conta</span>
          <h1>Meus pedidos</h1>
          <p>
            Acompanhe suas compras e consulte os detalhes de cada pedido.
          </p>
        </div>

        {error && (
          <div className="orders-error" role="alert">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setError("");
                setRetry((current) => current + 1);
              }}
            >
              Tentar novamente
            </button>
          </div>
        )}

        {!error && orders.length === 0 && (
          <div className="orders-empty">
            <span className="orders-empty-icon">
              <ShoppingBag size={32} />
            </span>

            <h2>Você ainda não tem pedidos</h2>

            <p>
              Quando fizer sua primeira compra, ela aparecerá nesta página.
            </p>

            <Link to="/produtos" className="orders-primary-button">
              Explorar produtos
            </Link>
          </div>
        )}

        {!error && orders.length > 0 && (
          <>
            <div className="orders-list-heading">
              <span>
                {totalItems} {totalItems === 1 ? "pedido encontrado" : "pedidos encontrados"}
              </span>
            </div>

            <div className="orders-list">
              {orders.map((order) => (
                <article className="orders-card" key={order.id}>
                  <div className="orders-card-header">
                    <div>
                      <span className="orders-card-label">
                        Pedido realizado em
                      </span>
                      <strong>{formatDate(order.createdAt)}</strong>
                    </div>

                    <span
                      className={`orders-status orders-status--${order.status}`}
                    >
                      {orderStatusLabels[order.status]}
                    </span>
                  </div>

                  <div className="orders-card-products">
                    {order.items.slice(0, 3).map((item) => {
                      const mainImage =
                        item.product.images.find((image) => image.isMain) ??
                        item.product.images[0];

                      return (
                        <div
                          className="orders-card-product"
                          key={item.id}
                        >
                          <div className="orders-card-product-image">
                            {mainImage ? (
                              <img
                                src={mainImage.url}
                                alt={item.product.name}
                              />
                            ) : (
                              <PackageOpen size={23} />
                            )}
                          </div>

                          <span>{item.product.name}</span>
                        </div>
                      );
                    })}

                    {order.items.length > 3 && (
                      <span className="orders-more-products">
                        +{order.items.length - 3} produto(s)
                      </span>
                    )}
                  </div>

                  <div className="orders-card-footer">
                    <div>
                      <span className="orders-card-label">
                        Total do pedido
                      </span>
                      <strong>{formatPrice(order.total)}</strong>
                    </div>

                    <Link
                      to={`/pedidos/${order.id}`}
                      className="orders-details-button"
                    >
                      Ver detalhes
                      <ChevronRight size={17} />
                    </Link>
                  </div>
                </article>
              ))}
            </div>

            {totalPages > 1 && (
              <div className="orders-pagination">
                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setPage((current) => current - 1);
                  }}
                  disabled={page <= 1}
                  aria-label="Página anterior"
                >
                  <ChevronLeft size={18} />
                </button>

                <span>
                  Página <strong>{page}</strong> de{" "}
                  <strong>{totalPages}</strong>
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setPage((current) => current + 1);
                  }}
                  disabled={page >= totalPages}
                  aria-label="Próxima página"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
          </>
        )}

        <div className="orders-footer-link">
          <Link to="/produtos">
            <Package size={16} />
            Continuar explorando produtos
          </Link>
        </div>
      </div>
    </section>
  );
}

export default OrdersPage;