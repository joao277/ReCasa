import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, LoaderCircle, PackageOpen, ShoppingBag } from "lucide-react";
import { api } from "../services/api";
import { useCart } from "../contexts/CartContext";
import type { ApiSuccessResponse } from "../types/api";
import type { Product } from "../types/product";
import "./ProductDetailsPage.css";
import "./ProductCartActions.css";

const conditionLabels = {
  EXCELLENT: "Excelente",
  GOOD: "Bom",
  FAIR: "Regular",
};

const statusLabels = {
  AVAILABLE: "Disponível",
  RESERVED: "Reservado",
  SOLD: "Vendido",
};

function formatPrice(price: string) {
  return Number(price).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function ProductDetailsPage() {
  const { id } = useParams();
  const { addItem, hasItem } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cartFeedback, setCartFeedback] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProduct() {
      setLoading(true);
      setError("");
      setProduct(null);
      setSelectedImageIndex(0);
      setCartFeedback("");

      try {
        if (!id) {
          throw new Error("Identificador do produto inválido.");
        }

        const response = await api.get<ApiSuccessResponse<Product>>(
          `/products/${id}`
        );

        if (!active) return;

        setProduct(response.data);
      } catch (err) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar os dados do produto."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadProduct();

    return () => {
      active = false;
    };
  }, [id]);

  function handlePreviousImage() {
    if (!product || product.images.length <= 1) return;

    setSelectedImageIndex((current) =>
      current === 0 ? product.images.length - 1 : current - 1
    );
  }

  function handleNextImage() {
    if (!product || product.images.length <= 1) return;

    setSelectedImageIndex((current) =>
      current === product.images.length - 1 ? 0 : current + 1
    );
  }

  function handleAddToCart() {
    if (!product) return;

    const result = addItem(product);

    if (result === "added") {
      setCartFeedback("Produto adicionado ao carrinho com sucesso.");
    } else if (result === "exists") {
      setCartFeedback("Este produto já está no seu carrinho.");
    } else {
      setCartFeedback("Este produto não está mais disponível.");
    }
  }

  if (loading) {
    return (
      <section className="inner-page product-details-page">
        <div className="product-details-feedback">
          <LoaderCircle className="loading-spinner" size={36} />
          <p>Carregando produto...</p>
        </div>
      </section>
    );
  }

  if (error || !product) {
    return (
      <section className="inner-page product-details-page">
        <div className="page-container">
          <Link to="/produtos" className="product-back-link">
            <ArrowLeft size={17} />
            Voltar ao catálogo
          </Link>

          <div className="product-details-feedback product-details-error">
            <PackageOpen size={42} />

            <h1>Não foi possível encontrar o produto</h1>

            <p>
              {error || "O produto solicitado não está disponível."}
            </p>

            <Link to="/produtos" className="product-back-button">
              Ver catálogo
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const selectedImage = product.images[selectedImageIndex];
  const hasMultipleImages = product.images.length > 1;
  const isInCart = hasItem(product.id);

  return (
    <section className="inner-page product-details-page">
      <div className="page-container">
        <Link to="/produtos" className="product-back-link">
          <ArrowLeft size={17} />
          Voltar ao catálogo
        </Link>

        <div className="product-details-grid">
          <div className="product-gallery">
            <div className="product-gallery-main">
              {selectedImage ? (
                <img
                  src={selectedImage.url}
                  alt={`${product.name} - imagem ${selectedImageIndex + 1}`}
                />
              ) : (
                <div className="product-gallery-placeholder">
                  <PackageOpen size={48} />
                  <span>Imagem indisponível</span>
                </div>
              )}

              {hasMultipleImages && (
                <>
                  <button
                    type="button"
                    className="product-gallery-arrow product-gallery-previous"
                    onClick={handlePreviousImage}
                    aria-label="Imagem anterior"
                  >
                    <ChevronLeft size={22} />
                  </button>

                  <button
                    type="button"
                    className="product-gallery-arrow product-gallery-next"
                    onClick={handleNextImage}
                    aria-label="Próxima imagem"
                  >
                    <ChevronRight size={22} />
                  </button>

                  <span className="product-gallery-counter">
                    {selectedImageIndex + 1} / {product.images.length}
                  </span>
                </>
              )}
            </div>

            {hasMultipleImages && (
              <div className="product-gallery-thumbnails">
                {product.images.map((image, index) => (
                  <button
                    type="button"
                    key={image.id}
                    className={`product-thumbnail ${
                      selectedImageIndex === index
                        ? "product-thumbnail-active"
                        : ""
                    }`}
                    onClick={() => setSelectedImageIndex(index)}
                    aria-label={`Selecionar imagem ${index + 1}`}
                    aria-pressed={selectedImageIndex === index}
                  >
                    <img
                      src={image.url}
                      alt={`${product.name} - miniatura ${index + 1}`}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="product-details-content">
            <span className="product-details-eyebrow">
              Eletrodoméstico revisado
            </span>

            <h1>{product.name}</h1>

            <div className="product-details-badges">
              <span className="product-details-condition">
                {conditionLabels[product.condition]}
              </span>

              <span
                className={`product-details-status product-details-status--${product.status}`}
              >
                {statusLabels[product.status]}
              </span>
            </div>

            <div className="product-details-price">
              {formatPrice(product.price)}
            </div>

            <div className="product-details-divider" />

            <div className="product-description-section">
              <h2>Sobre o produto</h2>

              <p>{product.description}</p>
            </div>

            <div className="product-availability">
              <strong>Disponibilidade</strong>

              <p>
                {product.status === "AVAILABLE"
                  ? "Este produto está disponível em nosso catálogo."
                  : product.status === "RESERVED"
                    ? "Este produto está reservado no momento."
                    : "Este produto já foi vendido."}
              </p>
            </div>

            {product.status === "AVAILABLE" && (
              <div className="product-cart-actions">
                {isInCart ? (
                  <Link to="/carrinho" className="product-add-cart-button">
                    <ShoppingBag size={18} />
                    Ver carrinho
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="product-add-cart-button"
                    onClick={handleAddToCart}
                  >
                    <ShoppingBag size={18} />
                    Adicionar ao carrinho
                  </button>
                )}

                {cartFeedback && (
                  <p className="product-cart-feedback" role="status">
                    {cartFeedback}
                  </p>
                )}
              </div>
            )}

            <Link to="/produtos" className="product-continue-link">
              Continuar explorando produtos
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ProductDetailsPage;