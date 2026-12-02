import { Link } from "react-router-dom";
import { ArrowLeft, PackageOpen, ShoppingBag, Trash2 } from "lucide-react";
import { useCart } from "../contexts/CartContext";
import "./CartPage.css";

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

function CartPage() {
  const { items, total, removeItem, clearCart } = useCart();

  if (items.length === 0) {
    return (
      <section className="inner-page cart-page">
        <div className="page-container">
          <div className="cart-empty">
            <div className="cart-empty-icon">
              <ShoppingBag size={34} />
            </div>

            <h1>Seu carrinho está vazio</h1>

            <p>
              Explore nosso catálogo e encontre eletrodomésticos para sua casa.
            </p>

            <Link to="/produtos" className="cart-primary-button">
              Ver produtos
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="inner-page cart-page">
      <div className="page-container">
        <Link to="/produtos" className="cart-back-link">
          <ArrowLeft size={17} />
          Continuar comprando
        </Link>

        <div className="cart-heading">
          <div>
            <span className="eyebrow">Sua seleção</span>
            <h1>Meu carrinho</h1>
            <p>
              {items.length} {items.length === 1 ? "produto selecionado" : "produtos selecionados"}
            </p>
          </div>

          <button
            type="button"
            className="cart-clear-button"
            onClick={clearCart}
          >
            <Trash2 size={16} />
            Limpar carrinho
          </button>
        </div>

        <div className="cart-layout">
          <div className="cart-items">
            {items.map((item) => {
              const mainImage =
                item.images.find((image) => image.isMain) ??
                item.images[0];

              return (
                <article className="cart-item" key={item.id}>
                  <Link
                    to={`/produtos/${item.id}`}
                    className="cart-item-image"
                  >
                    {mainImage ? (
                      <img src={mainImage.url} alt={item.name} />
                    ) : (
                      <PackageOpen size={32} />
                    )}
                  </Link>

                  <div className="cart-item-info">
                    <span className="cart-item-condition">
                      {conditionLabels[item.condition]}
                    </span>

                    <Link
                      to={`/produtos/${item.id}`}
                      className="cart-item-name"
                    >
                      {item.name}
                    </Link>

                    <span className="cart-item-unit">
                      Unidade única disponível
                    </span>

                    <strong className="cart-item-price">
                      {formatPrice(item.price)}
                    </strong>
                  </div>

                  <button
                    type="button"
                    className="cart-remove-button"
                    onClick={() => removeItem(item.id)}
                    aria-label={`Remover ${item.name} do carrinho`}
                    title="Remover produto"
                  >
                    <Trash2 size={18} />
                  </button>
                </article>
              );
            })}
          </div>

          <aside className="cart-summary">
            <h2>Resumo do pedido</h2>

            <div className="cart-summary-line">
              <span>Produtos</span>
              <strong>{items.length}</strong>
            </div>

            <div className="cart-summary-line">
              <span>Subtotal</span>
              <strong>{formatPrice(total)}</strong>
            </div>

            <div className="cart-summary-divider" />

            <div className="cart-summary-total">
              <span>Total estimado</span>
              <strong>{formatPrice(total)}</strong>
            </div>

            <p className="cart-summary-notice">
              A disponibilidade e os preços serão confirmados novamente
              ao criar seu pedido.
            </p>

            <button
              type="button"
              className="cart-checkout-button"
              disabled
            >
              Finalização em breve
            </button>

            <Link to="/produtos" className="cart-continue-link">
              Continuar explorando
            </Link>
          </aside>
        </div>
      </div>
    </section>
  );
}

export default CartPage;