import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Search, LoaderCircle, PackageOpen, RefreshCw, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../services/api";
import type { ApiListResponse } from "../types/api";
import type { Product } from "../types/product";
import "./ProductsPage.css";

const ITEMS_PER_PAGE = 12;

const conditionLabels = {
  EXCELLENT: "Excelente",
  GOOD: "Bom",
  FAIR: "Regular",
};

function formatPrice(price: string) {
  return Number(price).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("search") ?? "";

  const [products, setProducts] = useState<Product[]>([]);
  const [pageState, setPageState] = useState({
    search,
    page: 1,
  });
  const currentPage = pageState.search === search ? pageState.page : 1;

  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        page: String(currentPage),
        limit: String(ITEMS_PER_PAGE),
      });

      if (search.trim()) {
        params.set("search", search.trim());
      }

      try {
        const response = await api.get<ApiListResponse<Product>>(
          `/products?${params.toString()}`
        );

        if (!active) return;

        setProducts(response.data);
        setTotalPages(response.pagination.totalPages);
      } catch (err) {
        if (!active) return;

        setProducts([]);
        setTotalPages(1);

        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar os produtos."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadProducts();

    return () => {
      active = false;
    };
  }, [search, currentPage, retry]);

  function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const value = String(formData.get("search") ?? "").trim();

    setPageState({
      search: value,
      page: 1,
    });

    if (value) {
      setSearchParams({ search: value });
    } else {
      setSearchParams({});
    }
  }

  function handleClearSearch() {
    setSearchParams({});
    setPageState({
      search: "",
      page: 1,
    });
  }

  return (
    <section className="inner-page products-page">
      <div className="page-container">
        <span className="eyebrow">Conheça nosso catálogo</span>

        <h1>Nossos produtos</h1>

        <p className="page-description">
          Encontre eletrodomésticos para sua casa com economia e praticidade.
        </p>

        <form className="catalog-search" onSubmit={handleSearch}>
          <Search size={19} />

          <input
            key={search}
            type="search"
            name="search"
            placeholder="O que você está procurando?"
            defaultValue={search}
          />

          <button type="submit">Buscar</button>
        </form>

        {search && (
          <div className="catalog-search-info">
            <span>
              Resultados para: <strong>{search}</strong>
            </span>

            <button type="button" onClick={handleClearSearch}>
              Limpar busca
            </button>
          </div>
        )}

        {loading ? (
          <div className="catalog-feedback">
            <LoaderCircle className="loading-spinner" size={34} />
            <p>Carregando produtos...</p>
          </div>
        ) : error ? (
          <div className="catalog-feedback catalog-error">
            <PackageOpen size={38} />

            <h2>Não foi possível carregar o catálogo</h2>

            <p>{error}</p>

            <button
              type="button"
              className="catalog-retry-button"
              onClick={() => setRetry((value) => value + 1)}
            >
              <RefreshCw size={16} />
              Tentar novamente
            </button>
          </div>
        ) : products.length === 0 ? (
          <div className="catalog-feedback">
            <PackageOpen size={38} />

            <h2>Nenhum produto encontrado</h2>

            <p>
              {search
                ? "Não encontramos produtos com esse nome. Experimente outra busca."
                : "Ainda não temos produtos disponíveis no catálogo."}
            </p>

            {search && (
              <button
                type="button"
                className="catalog-retry-button"
                onClick={handleClearSearch}
              >
                Limpar busca
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="catalog-results-heading">
              <h2>Produtos disponíveis</h2>

              <span>
                Página {currentPage} de {totalPages}
              </span>
            </div>

            <div className="products-grid">
              {products.map((product) => {
                const mainImage =
                  product.images.find((image) => image.isMain) ??
                  product.images[0];

                return (
                  <Link
                    to={`/produtos/${product.id}`}
                    className="product-card-link"
                    key={product.id}
                    aria-label={`Ver detalhes de ${product.name}`}
                  >
                    <article className="product-card">
                      <div className="product-image">
                        {mainImage ? (
                          <img
                            src={mainImage.url}
                            alt={product.name}
                            loading="lazy"
                          />
                        ) : (
                          <div className="product-no-image">
                            <PackageOpen size={38} />
                            <span>Imagem indisponível</span>
                          </div>
                        )}
                      </div>

                      <div className="product-card-content">
                        <span className="product-condition">
                          {conditionLabels[product.condition]}
                        </span>

                        <h3>{product.name}</h3>

                        <p className="product-description">
                          {product.description}
                        </p>

                        <div className="product-card-footer">
                          <strong>{formatPrice(product.price)}</strong>
                        </div>
                      </div>
                    </article>
                  </Link>
                );
              })}
            </div>

            {totalPages > 1 && (
              <nav className="catalog-pagination" aria-label="Paginação">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() =>
                    setPageState({
                      search,
                      page: currentPage - 1,
                    })
                  }
                  aria-label="Página anterior"
                >
                  <ChevronLeft size={19} />
                </button>

                <span>
                  {currentPage} / {totalPages}
                </span>

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() =>
                    setPageState({
                      search,
                      page: currentPage + 1,
                    })
                  }
                  aria-label="Próxima página"
                >
                  <ChevronRight size={19} />
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export default ProductsPage;