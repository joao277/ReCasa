import { useEffect, useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, CreditCard, Eye, LoaderCircle, Package, RefreshCw, ShieldCheck, UserRound, X, XCircle } from "lucide-react";
import { useAuth } from "../contexts/useAuth";
import { api } from "../services/api";
import type { ApiListResponse, ApiSuccessResponse } from "../types/api";
import type { OrderStatus, PaymentStatus } from "../types/order";
import "./AdminPage.css";
import AdminProductsPage from "./AdminProductsPage";

type AdminTab = "orders" | "payments" | "products";
type PaymentAction = "approve" | "decline" | "cancel" | "expire";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
}

interface AdminOrderListItem {
  id: string;
  total: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  user: AdminUser;
  _count: {
    items: number;
    payments: number;
  };
}

interface AdminOrderDetails extends AdminOrderListItem {
  expiresAt: string;
  items: {
    id: string;
    productId: string;
    unitPrice: string;
    product: {
      id: string;
      name: string;
      condition: string;
      status: string;
      images: {
        id: string;
        url: string;
        position: number;
      }[];
    };
  }[];
  payments: {
    id: string;
    amount: string;
    method: string;
    status: PaymentStatus;
    gatewayId: string | null;
    gatewayStatus: string | null;
    pixExpiresAt: string | null;
    createdAt: string;
    updatedAt: string;
    events: PaymentEvent[];
  }[];
}

interface AdminPaymentListItem {
  id: string;
  orderId: string;
  amount: string;
  method: string;
  status: PaymentStatus;
  gatewayId: string | null;
  gatewayStatus: string | null;
  createdAt: string;
  updatedAt: string;
  order: {
    id: string;
    status: OrderStatus;
    user: AdminUser;
  };
}

interface PaymentEvent {
  id: string;
  type: string;
  description: string;
  metadata?: unknown;
  createdAt: string;
}

interface AdminPaymentDetails extends AdminPaymentListItem {
  idempotencyKey: string;
  pixCode: string | null;
  pixExpiresAt: string | null;
  events: PaymentEvent[];
  order: AdminPaymentListItem["order"] & {
    total: string;
    expiresAt: string;
    items: {
      id: string;
      unitPrice: string;
      product: {
        id: string;
        name: string;
        status: string;
      };
    }[];
  };
}

interface Pagination {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

const orderStatusLabels: Record<OrderStatus, string> = {
  PENDING: "Aguardando pagamento",
  PAID: "Pago",
  CANCELLED: "Cancelado",
  EXPIRED: "Expirado",
};

const paymentStatusLabels: Record<PaymentStatus, string> = {
  PENDING: "Pendente",
  PROCESSING: "Processando",
  APPROVED: "Aprovado",
  DECLINED: "Recusado",
  CANCELLED: "Cancelado",
  EXPIRED: "Expirado",
  FAILED: "Falha",
};

const actionLabels: Record<PaymentAction, string> = {
  approve: "Aprovar",
  decline: "Recusar",
  cancel: "Cancelar",
  expire: "Expirar",
};

function formatPrice(value: string | number) {
  return Number(value).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function shortId(id: string) {
  return id.slice(0, 8).toUpperCase();
}

function AdminPage() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [tab, setTab] = useState<AdminTab>("orders");
  const [orderStatus, setOrderStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [page, setPage] = useState(1);

  const [orders, setOrders] = useState<AdminOrderListItem[]>([]);
  const [payments, setPayments] = useState<AdminPaymentListItem[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<AdminOrderDetails | null>(null);
  const [selectedPayment, setSelectedPayment] = useState<AdminPaymentDetails | null>(null);
  const detailRef = useRef<HTMLElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [actionError, setActionError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (selectedOrder || selectedPayment) {
      detailRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [selectedOrder, selectedPayment]);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      navigate("/login", {
        state: { from: "/admin" },
        replace: true,
      });
      return;
    }

    if (user.role !== "ADMIN") {
      navigate("/", { replace: true });
      return;
    }

    if (tab === "products") return;

    let active = true;

    async function fetchData() {
      try {
        const status = tab === "orders" ? orderStatus : paymentStatus;
        const query = new URLSearchParams({
          page: String(page),
          limit: "10",
        });

        if (status) {
          query.set("status", status);
        }

        if (tab === "orders") {
          const response = await api.get<ApiListResponse<AdminOrderListItem>>(
            `/admin/orders?${query.toString()}`
          );

          if (!active) return;

          setOrders(response.data);
          setPagination(response.pagination);
        } else {
          const response = await api.get<ApiListResponse<AdminPaymentListItem>>(
            `/admin/payments?${query.toString()}`
          );

          if (!active) return;

          setPayments(response.data);
          setPagination(response.pagination);
        }

        if (!active) return;

        setError("");
        setSelectedOrder(null);
        setSelectedPayment(null);
      } catch (err) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar os dados administrativos."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void fetchData();

    return () => {
      active = false;
    };
  }, [user, authLoading, navigate, tab, orderStatus, paymentStatus, page, retry]);

  function changeTab(nextTab: AdminTab) {
    setTab(nextTab);
    setPage(1);
    setLoading(nextTab !== "products");
    setError("");
    setDetailError("");
    setActionError("");
  }

  async function openOrder(id: string) {
    setDetailLoading(true);
    setDetailError("");
    setSelectedOrder(null);
    setSelectedPayment(null);

    try {
      const response = await api.get<ApiSuccessResponse<AdminOrderDetails>>(
        `/admin/orders/${id}`
      );

      setSelectedOrder(response.data);
    } catch (err) {
      setDetailError(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar os detalhes do pedido."
      );
    } finally {
      setDetailLoading(false);
    }
  }

  async function openPayment(id: string) {
    setDetailLoading(true);
    setDetailError("");
    setSelectedOrder(null);
    setSelectedPayment(null);

    try {
      const response = await api.get<ApiSuccessResponse<AdminPaymentDetails>>(
        `/admin/payments/${id}`
      );

      setSelectedPayment(response.data);
    } catch (err) {
      setDetailError(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar os detalhes do pagamento."
      );
    } finally {
      setDetailLoading(false);
    }
  }

  async function simulateAction(action: PaymentAction) {
    if (!selectedPayment) return;

    const confirmed = window.confirm(
      `Deseja realmente solicitar ao gateway a ação "${actionLabels[action]}" para este pagamento?`
    );

    if (!confirmed) return;

    setActionLoading(true);
    setActionError("");

    try {
      await api.post<ApiSuccessResponse<AdminPaymentDetails>>(
        `/payments/${selectedPayment.id}/simulate`,
        { action }
      );

      const response = await api.get<ApiSuccessResponse<AdminPaymentDetails>>(
        `/admin/payments/${selectedPayment.id}`
      );

      setSelectedPayment(response.data);

      setLoading(true);
      setRetry((current) => current + 1);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Não foi possível executar a simulação."
      );
    } finally {
      setActionLoading(false);
    }
  }

  function closeDetails() {
    setSelectedOrder(null);
    setSelectedPayment(null);
    setDetailError("");
    setActionError("");
  }

  if (authLoading || (user?.role === "ADMIN" && loading && !error)) {
    return (
      <section className="admin-page">
        <div className="admin-feedback">
          <LoaderCircle className="loading-spinner" size={35} />
          <p>Carregando painel administrativo...</p>
        </div>
      </section>
    );
  }

  if (!user || user.role !== "ADMIN") {
    return null;
  }

  const activeDetail = selectedOrder || selectedPayment;

  return (
    <section className="admin-page">
      <div className="admin-container">
        <Link to="/" className="admin-back-link">
          <ArrowLeft size={17} />
          Voltar à loja
        </Link>

        <header className="admin-heading">
          <div className="admin-heading-icon">
            <ShieldCheck size={25} />
          </div>

          <div>
            <span className="eyebrow">Área restrita</span>
            <h1>Painel administrativo</h1>
            <p>
              Gerencie pedidos, consulte pagamentos e acompanhe as operações da loja.
            </p>
          </div>
        </header>

        <div className="admin-welcome">
          <UserRound size={18} />
          <span>
            Acesso administrativo de <strong>{user.name}</strong>
          </span>
        </div>

        <div className="admin-tabs">
          <button
            type="button"
            className={tab === "orders" ? "active" : ""}
            onClick={() => changeTab("orders")}
          >
            <ClipboardList size={18} />
            Pedidos
          </button>

          <button
            type="button"
            className={tab === "payments" ? "active" : ""}
            onClick={() => changeTab("payments")}
          >
            <CreditCard size={18} />
            Pagamentos
          </button>

          <button
            type="button"
            className={tab === "products" ? "active" : ""}
            onClick={() => changeTab("products")}
          >
            <Package size={18} />
            Produtos
          </button>
        </div>

        {tab === "products" ? (
          <AdminProductsPage embedded />
        ) : (
          <>
            <div className="admin-list-card">
              <div className="admin-list-heading">
                <div>
                  <h2>{tab === "orders" ? "Pedidos da loja" : "Pagamentos da loja"}</h2>
                  <p>
                    {tab === "orders"
                      ? "Consulte os pedidos realizados pelos clientes."
                      : "Consulte transações e execute ações de simulação."}
                  </p>
                </div>

                <button
                  type="button"
                  className="admin-refresh-button"
                  onClick={() => {
                    setLoading(true);
                    setError("");
                    setRetry((current) => current + 1);
                  }}
                  disabled={loading}
                  aria-label="Atualizar lista"
                >
                  <RefreshCw size={17} />
                  Atualizar
                </button>
              </div>

              <div className="admin-filters">
                <label htmlFor="admin-status-filter">Filtrar por situação</label>

                <select
                  id="admin-status-filter"
                  value={tab === "orders" ? orderStatus : paymentStatus}
                  onChange={(event) => {
                    if (tab === "orders") {
                      setOrderStatus(event.target.value);
                    } else {
                      setPaymentStatus(event.target.value);
                    }

                    setLoading(true);
                    setError("");
                    setPage(1);
                  }}
                >
                  <option value="">Todas as situações</option>

                  {tab === "orders" ? (
                    <>
                      <option value="PENDING">Aguardando pagamento</option>
                      <option value="PAID">Pago</option>
                      <option value="CANCELLED">Cancelado</option>
                      <option value="EXPIRED">Expirado</option>
                    </>
                  ) : (
                    <>
                      <option value="PENDING">Pendente</option>
                      <option value="PROCESSING">Processando</option>
                      <option value="APPROVED">Aprovado</option>
                      <option value="DECLINED">Recusado</option>
                      <option value="CANCELLED">Cancelado</option>
                      <option value="EXPIRED">Expirado</option>
                      <option value="FAILED">Falha</option>
                    </>
                  )}
                </select>
              </div>

              {error && (
                <div className="admin-error" role="alert">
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

              {loading ? (
                <div className="admin-feedback">
                  <LoaderCircle className="loading-spinner" size={30} />
                  <p>Carregando registros...</p>
                </div>
              ) : !error && tab === "orders" && orders.length === 0 ? (
                <div className="admin-empty">
                  <ClipboardList size={30} />
                  <p>Nenhum pedido encontrado.</p>
                </div>
              ) : !error && tab === "payments" && payments.length === 0 ? (
                <div className="admin-empty">
                  <CreditCard size={30} />
                  <p>Nenhum pagamento encontrado.</p>
                </div>
              ) : !error && tab === "orders" ? (
                <div className="admin-table-wrapper">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Pedido</th>
                        <th>Cliente</th>
                        <th>Data</th>
                        <th>Produtos</th>
                        <th>Total</th>
                        <th>Status</th>
                        <th></th>
                      </tr>
                    </thead>

                    <tbody>
                      {orders.map((order) => (
                        <tr key={order.id}>
                          <td className="admin-id-cell">#{shortId(order.id)}</td>
                          <td>
                            <strong>{order.user.name}</strong>
                            <small>{order.user.email}</small>
                          </td>
                          <td>{formatDate(order.createdAt)}</td>
                          <td>{order._count.items}</td>
                          <td className="admin-price-cell">{formatPrice(order.total)}</td>
                          <td>
                            <span className={`admin-status admin-status--${order.status}`}>
                              {orderStatusLabels[order.status]}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="admin-view-button"
                              onClick={() => void openOrder(order.id)}
                            >
                              <Eye size={16} />
                              Detalhes
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : !error ? (
                <div className="admin-table-wrapper">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Pagamento</th>
                        <th>Pedido</th>
                        <th>Cliente</th>
                        <th>Data</th>
                        <th>Valor</th>
                        <th>Status</th>
                        <th></th>
                      </tr>
                    </thead>

                    <tbody>
                      {payments.map((payment) => (
                        <tr key={payment.id}>
                          <td className="admin-id-cell">#{shortId(payment.id)}</td>
                          <td className="admin-id-cell">#{shortId(payment.order.id)}</td>
                          <td>
                            <strong>{payment.order.user.name}</strong>
                            <small>{payment.order.user.email}</small>
                          </td>
                          <td>{formatDate(payment.createdAt)}</td>
                          <td className="admin-price-cell">{formatPrice(payment.amount)}</td>
                          <td>
                            <span className={`admin-status admin-status--${payment.status}`}>
                              {paymentStatusLabels[payment.status]}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="admin-view-button"
                              onClick={() => void openPayment(payment.id)}
                            >
                              <Eye size={16} />
                              Detalhes
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {!loading && !error && pagination && pagination.totalPages > 1 && (
                <div className="admin-pagination">
                  <span>
                    {pagination.totalItems} registros · Página {page} de {pagination.totalPages}
                  </span>

                  <div>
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

                    <button
                      type="button"
                      onClick={() => {
                        setLoading(true);
                        setPage((current) => current + 1);
                      }}
                      disabled={page >= pagination.totalPages}
                      aria-label="Próxima página"
                    >
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {(detailLoading || detailError || activeDetail) && (
          <section className="admin-detail-card" ref={detailRef} style={{ scrollMarginTop: "24px" }}>
            <div className="admin-detail-heading">
              <div>
                <span className="eyebrow">Consulta detalhada</span>
                <h2>
                  {selectedOrder
                    ? `Pedido #${shortId(selectedOrder.id)}`
                    : selectedPayment
                      ? `Pagamento #${shortId(selectedPayment.id)}`
                      : "Carregando detalhes"}
                </h2>
              </div>

              <button
                type="button"
                className="admin-close-button"
                onClick={closeDetails}
                aria-label="Fechar detalhes"
              >
                <X size={19} />
              </button>
            </div>

            {detailLoading && (
              <div className="admin-feedback">
                <LoaderCircle className="loading-spinner" size={28} />
                <p>Carregando detalhes...</p>
              </div>
            )}

            {detailError && (
              <div className="admin-error" role="alert">{detailError}</div>
            )}

            {selectedOrder && (
              <div className="admin-detail-content">
                <div className="admin-detail-grid">
                  <div>
                    <span>Cliente</span>
                    <strong>{selectedOrder.user.name}</strong>
                    <small>{selectedOrder.user.email}</small>
                  </div>
                  <div>
                    <span>Total</span>
                    <strong>{formatPrice(selectedOrder.total)}</strong>
                  </div>
                  <div>
                    <span>Status</span>
                    <strong>{orderStatusLabels[selectedOrder.status]}</strong>
                  </div>
                  <div>
                    <span>Realizado em</span>
                    <strong>{formatDate(selectedOrder.createdAt)}</strong>
                  </div>
                  <div>
                    <span>Prazo da reserva</span>
                    <strong>{formatDate(selectedOrder.expiresAt)}</strong>
                  </div>
                </div>

                <h3>Produtos do pedido</h3>
                <div className="admin-detail-items">
                  {selectedOrder.items.map((item) => (
                    <div key={item.id}>
                      <span>{item.product.name}</span>
                      <strong>{formatPrice(item.unitPrice)}</strong>
                    </div>
                  ))}
                </div>

                <h3>Pagamentos relacionados</h3>
                {selectedOrder.payments.length === 0 ? (
                  <p className="admin-muted">Este pedido ainda não possui pagamentos.</p>
                ) : (
                  selectedOrder.payments.map((payment) => (
                    <button
                      type="button"
                      className="admin-related-payment"
                      key={payment.id}
                      onClick={() => void openPayment(payment.id)}
                    >
                      <span>
                        Pagamento #{shortId(payment.id)}
                        <small>{paymentStatusLabels[payment.status]}</small>
                      </span>
                      <strong>{formatPrice(payment.amount)}</strong>
                      <Eye size={16} />
                    </button>
                  ))
                )}
              </div>
            )}

            {selectedPayment && (
              <div className="admin-detail-content">
                <div className="admin-detail-grid">
                  <div>
                    <span>Cliente</span>
                    <strong>{selectedPayment.order.user.name}</strong>
                    <small>{selectedPayment.order.user.email}</small>
                  </div>
                  <div>
                    <span>Valor</span>
                    <strong>{formatPrice(selectedPayment.amount)}</strong>
                  </div>
                  <div>
                    <span>Status do pagamento</span>
                    <strong>{paymentStatusLabels[selectedPayment.status]}</strong>
                  </div>
                  <div>
                    <span>Status do pedido</span>
                    <strong>{orderStatusLabels[selectedPayment.order.status]}</strong>
                  </div>
                  <div>
                    <span>Gateway</span>
                    <strong>{selectedPayment.gatewayStatus || "Não informado"}</strong>
                  </div>
                  <div>
                    <span>Identificador do gateway</span>
                    <strong className="admin-break-word">
                      {selectedPayment.gatewayId || "Não informado"}
                    </strong>
                  </div>
                </div>

                <h3>Produtos relacionados</h3>
                <div className="admin-detail-items">
                  {selectedPayment.order.items.map((item) => (
                    <div key={item.id}>
                      <span>{item.product.name}</span>
                      <strong>{formatPrice(item.unitPrice)}</strong>
                    </div>
                  ))}
                </div>

                {selectedPayment.status === "PENDING" && (
                  <div className="admin-simulation">
                    <h3>Simulação de pagamento</h3>
                    <p>
                      Solicite uma ação ao gateway de homologação. O pedido só será
                      marcado como pago quando a aprovação for confirmada pelo backend.
                    </p>

                    <div className="admin-simulation-actions">
                      <button
                        type="button"
                        className="admin-action-button admin-action-button--approve"
                        onClick={() => void simulateAction("approve")}
                        disabled={actionLoading}
                      >
                        <CheckCircle2 size={16} />
                        Aprovar
                      </button>

                      <button
                        type="button"
                        className="admin-action-button admin-action-button--decline"
                        onClick={() => void simulateAction("decline")}
                        disabled={actionLoading}
                      >
                        <XCircle size={16} />
                        Recusar
                      </button>

                      <button
                        type="button"
                        className="admin-action-button"
                        onClick={() => void simulateAction("cancel")}
                        disabled={actionLoading}
                      >
                        <X size={16} />
                        Cancelar
                      </button>

                      <button
                        type="button"
                        className="admin-action-button"
                        onClick={() => void simulateAction("expire")}
                        disabled={actionLoading}
                      >
                        <RefreshCw size={16} />
                        Expirar
                      </button>
                    </div>

                    {actionLoading && (
                      <p className="admin-action-progress">
                        <LoaderCircle size={16} className="loading-spinner" />
                        Aguardando resposta do gateway...
                      </p>
                    )}

                    {actionError && (
                      <div className="admin-error" role="alert">{actionError}</div>
                    )}
                  </div>
                )}

                {selectedPayment.status !== "PENDING" && (
                  <div className="admin-information">
                    As ações de simulação estão disponíveis somente para pagamentos pendentes.
                  </div>
                )}

                <h3>Histórico de eventos</h3>
                {selectedPayment.events.length === 0 ? (
                  <p className="admin-muted">Nenhum evento registrado.</p>
                ) : (
                  <div className="admin-events">
                    {selectedPayment.events.map((event) => (
                      <article key={event.id}>
                        <div>
                          <strong>{event.type}</strong>
                          <time>{formatDate(event.createdAt)}</time>
                        </div>
                        <p>{event.description}</p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </section>
  );
}

export default AdminPage;