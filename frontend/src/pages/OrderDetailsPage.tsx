import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, CheckCircle2, Clock3, Copy, LoaderCircle, Package, PackageOpen, QrCode, RefreshCw, XCircle } from "lucide-react";
import { useAuth } from "../contexts/useAuth";
import { api, apiRequest } from "../services/api";
import type { ApiSuccessResponse } from "../types/api";
import type { Order, OrderPayment, OrderStatus, PaymentStatus } from "../types/order";
import "./OrderDetailsPage.css";
import "./OrderActions.css";

const orderStatusLabels: Record<OrderStatus, string> = {
  PENDING: "Aguardando pagamento",
  PAID: "Pago",
  CANCELLED: "Cancelado",
  EXPIRED: "Expirado",
};

const paymentStatusLabels: Record<PaymentStatus, string> = {
  PENDING: "Aguardando pagamento",
  PROCESSING: "Em processamento",
  APPROVED: "Aprovado",
  DECLINED: "Recusado",
  CANCELLED: "Cancelado",
  EXPIRED: "Expirado",
  FAILED: "Falha no pagamento",
};

const conditionLabels = {
  EXCELLENT: "Excelente",
  GOOD: "Bom",
  FAIR: "Regular",
};

const retryablePaymentStatuses: PaymentStatus[] = [
  "FAILED",
  "DECLINED",
  "CANCELLED",
  "EXPIRED",
];

const activePaymentStatuses: PaymentStatus[] = [
  "PENDING",
  "PROCESSING",
  "APPROVED",
];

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
  const [payment, setPayment] = useState<OrderPayment | null>(null);
  const [loading, setLoading] = useState(true);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [error, setError] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [cancelError, setCancelError] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [copied, setCopied] = useState(false);
  const [expiredOrderId, setExpiredOrderId] = useState<string | null>(null);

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

    async function loadInitialOrder() {
      try {
        if (!id) {
          throw new Error("Identificador do pedido inválido.");
        }

        const response = await api.get<ApiSuccessResponse<Order>>(
          `/orders/${id}`
        );

        const loadedOrder = response.data;
        const latestPayment = loadedOrder.payments?.[0] ?? null;
        let loadedPayment = latestPayment;

        if (latestPayment) {
          try {
            const paymentResponse = await api.get<ApiSuccessResponse<OrderPayment>>(
              `/payments/${latestPayment.id}`
            );

            loadedPayment = paymentResponse.data;
          } catch {
            loadedPayment = latestPayment;
          }
        }

        if (!active) return;

        setOrder(loadedOrder);
        setPayment(loadedPayment);
        setError("");
      } catch (err) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar o pedido."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadInitialOrder();

    return () => {
      active = false;
    };
  }, [id, user, authLoading, navigate]);

  useEffect(() => {
    if (!order) return;

    const orderId = order.id;
    const expirationTime = new Date(order.expiresAt).getTime();

    const timeout = window.setTimeout(() => {
      setExpiredOrderId(orderId);
    }, Math.max(expirationTime - Date.now(), 0));

    return () => {
      window.clearTimeout(timeout);
    };
  }, [order]);

  async function loadOrder(showLoading = true): Promise<Order | null> {
    try {
      if (!id) {
        throw new Error("Identificador do pedido inválido.");
      }

      if (showLoading) {
        setLoading(true);
      }

      const response = await api.get<ApiSuccessResponse<Order>>(
        `/orders/${id}`
      );

      const loadedOrder = response.data;
      const latestPayment = loadedOrder.payments?.[0] ?? null;
      let loadedPayment = latestPayment;

      if (latestPayment) {
        try {
          const paymentResponse = await api.get<ApiSuccessResponse<OrderPayment>>(
            `/payments/${latestPayment.id}`
          );

          loadedPayment = paymentResponse.data;
        } catch {
          loadedPayment = latestPayment;
        }
      }

      setOrder(loadedOrder);
      setPayment(loadedPayment);
      setError("");

      return loadedOrder;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar o pedido."
      );

      return null;
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  }

  async function handleCreatePix() {
    if (!order || paymentLoading) return;

    setPaymentError("");
    setCopied(false);
    setPaymentLoading(true);

    const key = idempotencyKey || crypto.randomUUID().replace(/-/g, "");

    setIdempotencyKey(key);

    try {
      const response = await apiRequest<ApiSuccessResponse<OrderPayment>>(
        `/payments/orders/${order.id}/pix`,
        {
          method: "POST",
          headers: {
            "Idempotency-Key": key,
          },
        }
      );

      setPayment(response.data);
      setIdempotencyKey("");
    } catch (err) {
      setPaymentError(
        err instanceof Error
          ? err.message
          : "Não foi possível gerar o Pix. Consulte a situação do pagamento."
      );

      const refreshedOrder = await loadOrder(false);
      const latestPayment = refreshedOrder?.payments?.[0];

      if (
        latestPayment &&
        retryablePaymentStatuses.includes(latestPayment.status)
      ) {
        setIdempotencyKey("");
      }
    } finally {
      setPaymentLoading(false);
    }
  }

  async function handleCopyPixCode() {
    if (!payment?.pixCode) return;

    try {
      await navigator.clipboard.writeText(payment.pixCode);
      setCopied(true);
      setPaymentError("");
    } catch {
      setPaymentError(
        "Não foi possível copiar automaticamente. Selecione e copie o código Pix manualmente."
      );
    }
  }

  async function handleRefresh() {
    setPaymentError("");
    setCopied(false);
    await loadOrder();
  }

  async function handleCancelOrder() {
    if (!order || cancelLoading) return;

    const confirmed = window.confirm(
      "Tem certeza de que deseja cancelar este pedido? Os produtos reservados serão liberados."
    );

    if (!confirmed) return;

    setCancelError("");
    setCancelLoading(true);

    try {
      const response = await api.patch<ApiSuccessResponse<Order>>(
        `/orders/${order.id}/cancel`
      );

      setOrder(response.data);
      setPayment(response.data.payments?.[0] ?? null);
    } catch (err) {
      setCancelError(
        err instanceof Error
          ? err.message
          : "Não foi possível cancelar o pedido."
      );

      await loadOrder(false);
    } finally {
      setCancelLoading(false);
    }
  }

  const orderExpired = order
    ? order.status === "EXPIRED" || expiredOrderId === order.id
    : false;

  const canCreatePix =
    order?.status === "PENDING" &&
    !orderExpired &&
    (!payment || retryablePaymentStatuses.includes(payment.status));

  const canCancelOrder =
    order?.status === "PENDING" &&
    (!payment || !activePaymentStatuses.includes(payment.status));

  const hasPendingPayment = payment?.status === "PENDING";
  const paymentProcessing = payment?.status === "PROCESSING";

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
            <Link to="/pedidos" className="order-primary-button">
              Voltar aos meus pedidos
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="inner-page order-details-page">
      <div className="page-container">
        <Link to="/pedidos" className="order-back-link">
          <ArrowLeft size={17} />
          Meus pedidos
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

          <h1>Detalhes do pedido</h1>

          <p>
            Acompanhe os produtos reservados e a situação do seu pagamento.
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

          {canCancelOrder && (
            <>
              <div className="order-details-divider" />

              <div className="order-cancel-section">
                <div>
                  <strong>Deseja desistir desta compra?</strong>
                  <p>
                    Ao cancelar, os produtos reservados serão liberados
                    para outros clientes.
                  </p>
                </div>

                <button
                  type="button"
                  className="order-cancel-button"
                  onClick={handleCancelOrder}
                  disabled={cancelLoading}
                >
                  {cancelLoading ? (
                    <>
                      <LoaderCircle className="loading-spinner" size={17} />
                      Cancelando...
                    </>
                  ) : (
                    <>
                      <XCircle size={17} />
                      Cancelar pedido
                    </>
                  )}
                </button>
              </div>
            </>
          )}

          {cancelError && (
            <div className="order-action-error" role="alert">
              {cancelError}
            </div>
          )}

          {payment && activePaymentStatuses.includes(payment.status) && (
            <div className="order-cancel-restriction">
              Este pedido possui um pagamento ativo. O cancelamento não está
              disponível enquanto o pagamento estiver pendente, em
              processamento ou aprovado.
            </div>
          )}

          <div className="order-details-divider" />

          <div className="payment-section">
            <div className="payment-section-heading">
              <div className="payment-section-icon">
                <QrCode size={22} />
              </div>

              <div>
                <h2>Pagamento via Pix</h2>
                <p>
                  Gere os dados de pagamento para concluir seu pedido.
                </p>
              </div>
            </div>

            {payment && (
              <div className="payment-status-container">
                <span className="payment-status-label">
                  Situação do pagamento
                </span>

                <span
                  className={`payment-status payment-status--${payment.status}`}
                >
                  {paymentStatusLabels[payment.status]}
                </span>
              </div>
            )}

            {hasPendingPayment && payment?.pixCode && (
              <div className="pix-code-container">
                <label htmlFor="pix-code">
                  Código Pix copia e cola
                </label>

                <textarea
                  id="pix-code"
                  className="pix-code-input"
                  value={payment.pixCode}
                  readOnly
                  rows={4}
                />

                <button
                  type="button"
                  className="pix-copy-button"
                  onClick={handleCopyPixCode}
                >
                  {copied ? <Check size={17} /> : <Copy size={17} />}
                  {copied ? "Código copiado" : "Copiar código Pix"}
                </button>

                {payment.pixExpiresAt && (
                  <p className="pix-expiration">
                    <Clock3 size={15} />
                    Código válido até {formatDate(payment.pixExpiresAt)}.
                  </p>
                )}
              </div>
            )}

            {paymentProcessing && (
              <div className="payment-information payment-information--warning">
                <LoaderCircle size={19} className="loading-spinner" />
                <div>
                  <strong>Pagamento em processamento</strong>
                  <p>
                    O resultado da solicitação ainda não foi confirmado.
                    Atualize a situação antes de realizar qualquer outra ação.
                  </p>
                </div>
              </div>
            )}

            {payment && payment.status === "APPROVED" && (
              <div className="payment-information payment-information--success">
                <CheckCircle2 size={19} />
                <div>
                  <strong>Pagamento aprovado</strong>
                  <p>O pagamento foi confirmado.</p>
                </div>
              </div>
            )}

            {payment &&
              ["FAILED", "DECLINED", "CANCELLED", "EXPIRED"].includes(
                payment.status
              ) && (
                <div className="payment-information payment-information--warning">
                  <Clock3 size={19} />
                  <div>
                    <strong>
                      {paymentStatusLabels[payment.status]}
                    </strong>
                    <p>
                      {orderExpired
                        ? "O prazo de reserva do pedido terminou."
                        : "Se desejar, você poderá solicitar uma nova tentativa de pagamento."}
                    </p>
                  </div>
                </div>
              )}

            {!payment && order.status === "PENDING" && (
              <div className="payment-information">
                <Clock3 size={19} />
                <div>
                  <strong>Pagamento ainda não iniciado</strong>
                  <p>
                    Gere o Pix para continuar. Os produtos ficam reservados
                    por até 15 minutos após a criação do pedido.
                  </p>
                </div>
              </div>
            )}

            {orderExpired && order.status === "PENDING" && (
              <div className="payment-information payment-information--warning">
                <Clock3 size={19} />
                <div>
                  <strong>Prazo de reserva encerrado</strong>
                  <p>
                    O prazo de 15 minutos terminou. Não é mais possível iniciar
                    um pagamento para este pedido.
                  </p>
                </div>
              </div>
            )}

            {paymentError && (
              <div className="payment-error" role="alert">
                {paymentError}
              </div>
            )}

            {canCreatePix && (
              <button
                type="button"
                className="payment-create-button"
                onClick={handleCreatePix}
                disabled={paymentLoading}
              >
                {paymentLoading ? (
                  <>
                    <LoaderCircle className="loading-spinner" size={18} />
                    Gerando Pix...
                  </>
                ) : payment ? (
                  "Tentar gerar novo Pix"
                ) : (
                  "Gerar Pix"
                )}
              </button>
            )}

            {(paymentProcessing || hasPendingPayment) && (
              <button
                type="button"
                className="payment-refresh-button"
                onClick={handleRefresh}
                disabled={paymentLoading || loading}
              >
                <RefreshCw size={16} />
                Atualizar situação
              </button>
            )}

            <div className="payment-environment-notice">
              <strong>Ambiente de homologação</strong>
              <p>
                O código Pix retornado nesta integração é demonstrativo.
                Ele não representa uma cobrança real e não pode ser utilizado
                para realizar um pagamento.
              </p>
            </div>
          </div>

          {order.status !== "PENDING" && (
            <div className="order-status-message">
              Situação atual do pedido: {orderStatusLabels[order.status]}.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default OrderDetailsPage;