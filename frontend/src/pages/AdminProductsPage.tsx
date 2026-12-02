import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, Edit, ImagePlus, LoaderCircle, Package, Plus, RefreshCw, Save, Search, Trash2, X } from "lucide-react";
import { useAuth } from "../contexts/useAuth";
import { api } from "../services/api";
import type { ApiListResponse, ApiSuccessResponse } from "../types/api";
import type { Product, ProductCondition } from "../types/product";
import "./AdminProductsPage.css";

type ProductStatus = Product["status"];

interface ProductFormData {
  name: string;
  description: string;
  price: string;
  condition: ProductCondition;
  images: string;
}

const ITEMS_PER_PAGE = 10;

const statusLabels: Record<ProductStatus, string> = {
  AVAILABLE: "Disponível",
  RESERVED: "Reservado",
  SOLD: "Vendido",
};

const conditionLabels: Record<ProductCondition, string> = {
  EXCELLENT: "Excelente",
  GOOD: "Bom",
  FAIR: "Regular",
};

const emptyForm: ProductFormData = {
  name: "",
  description: "",
  price: "",
  condition: "GOOD",
  images: "",
};

function formatPrice(value: string) {
  return Number(value).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function AdminProductsPage({ embedded = false }: { embedded?: boolean }) {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: ITEMS_PER_PAGE,
    totalItems: 0,
    totalPages: 0,
  });

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ProductStatus | "">("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState<ProductFormData>(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      navigate("/login", {
        state: { from: embedded ? "/admin" : "/admin/produtos" },
        replace: true,
      });
      return;
    }

    if (user.role !== "ADMIN") {
      navigate("/", { replace: true });
    }
  }, [user, authLoading, navigate, embedded]);

  useEffect(() => {
    if (authLoading || user?.role !== "ADMIN") return;

    let active = true;

    async function fetchProducts() {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(ITEMS_PER_PAGE),
      });

      if (search) {
        params.set("search", search);
      }

      if (status) {
        params.set("status", status);
      }

      try {
        const response = await api.get<ApiListResponse<Product>>(
          `/admin/products?${params.toString()}`
        );

        if (!active) return;

        setProducts(response.data);
        setPagination(response.pagination);
        setError("");
      } catch (err) {
        if (!active) return;

        setProducts([]);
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

    void fetchProducts();

    return () => {
      active = false;
    };
  }, [authLoading, user, page, search, status, retry]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setSearch(searchInput.trim());
    setPage(1);
  }

  function openCreateForm() {
    setEditingProduct(null);
    setFormData(emptyForm);
    setFormError("");
    setFormOpen(true);
  }

  function openEditForm(product: Product) {
    if (product.status !== "AVAILABLE") return;

    setEditingProduct(product);
    setFormData({
      name: product.name,
      description: product.description,
      price: product.price,
      condition: product.condition,
      images: product.images.map((image) => image.url).join("\n"),
    });
    setFormError("");
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;

    setFormOpen(false);
    setEditingProduct(null);
    setFormData(emptyForm);
    setFormError("");
  }

  function updateFormField(
    field: keyof ProductFormData,
    value: string
  ) {
    setFormData((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");

    const imageUrls = formData.images
      .split("\n")
      .map((url) => url.trim())
      .filter(Boolean);

    if (imageUrls.length > 8) {
      setFormError("O produto pode possuir no máximo 8 imagens.");
      return;
    }

    if (new Set(imageUrls).size !== imageUrls.length) {
      setFormError("Remova as URLs de imagem repetidas.");
      return;
    }

    const price = Number(formData.price.replace(",", "."));

    if (!Number.isFinite(price) || price <= 0) {
      setFormError("Informe um preço válido maior que zero.");
      return;
    }

    const payload = {
      name: formData.name.trim(),
      description: formData.description.trim(),
      price,
      condition: formData.condition,
      images: imageUrls,
    };

    setSaving(true);

    try {
      if (editingProduct) {
        await api.patch<ApiSuccessResponse<Product>>(
          `/products/${editingProduct.id}`,
          payload
        );
      } else {
        await api.post<Product>("/products", payload);
      }

      setFormOpen(false);
      setEditingProduct(null);
      setFormData(emptyForm);
      setLoading(true);
      setError("");
      setRetry((current) => current + 1);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar o produto."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(product: Product) {
    if (product.status !== "AVAILABLE") return;

    const confirmed = window.confirm(
      `Tem certeza de que deseja excluir "${product.name}"? Essa ação não poderá ser desfeita.`
    );

    if (!confirmed) return;

    setDeletingId(product.id);
    setError("");

    try {
      await api.delete(`/products/${product.id}`);

      setLoading(true);

      if (products.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        setRetry((current) => current + 1);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível excluir o produto."
      );
    } finally {
      setDeletingId("");
    }
  }

  if (authLoading || !user || user.role !== "ADMIN") {
    return (
      <section
        className={`admin-products-page ${
          embedded ? "admin-products-page--embedded" : ""
        }`}
      >
        <div className="admin-products-feedback">
          <LoaderCircle className="loading-spinner" size={34} />
          <p>Verificando acesso administrativo...</p>
        </div>
      </section>
    );
  }

  return (
    <section
      className={`admin-products-page ${
        embedded ? "admin-products-page--embedded" : ""
      }`}
    >
      <div
        className={`admin-products-container ${
          embedded ? "admin-products-container--embedded" : ""
        }`}
      >
        {!embedded && (
          <>
            <Link to="/admin" className="admin-products-back">
              <ArrowLeft size={17} />
              Voltar ao painel administrativo
            </Link>

            <header className="admin-products-heading">
              <div className="admin-products-heading-icon">
                <Package size={25} />
              </div>

              <div>
                <span className="eyebrow">Área restrita</span>
                <h1>Gerenciar produtos</h1>
                <p>
                  Cadastre, consulte, edite e remova produtos do catálogo da ReCasa.
                </p>
              </div>
            </header>
          </>
        )}

        <div className="admin-products-card">
          <div className="admin-products-toolbar">
            <div>
              <h2>Produtos cadastrados</h2>
              <p>
                {pagination.totalItems} produto(s) encontrado(s).
              </p>
            </div>

            <button
              type="button"
              className="admin-products-primary-button"
              onClick={openCreateForm}
            >
              <Plus size={17} />
              Novo produto
            </button>
          </div>

          <div className="admin-products-filters">
            <form onSubmit={handleSearch}>
              <Search size={18} />

              <input
                type="search"
                placeholder="Buscar pelo nome do produto..."
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />

              <button type="submit">Buscar</button>
            </form>

            <select
              aria-label="Filtrar por situação"
              value={status}
              onChange={(event) => {
                setLoading(true);
                setError("");
                setStatus(event.target.value as ProductStatus | "");
                setPage(1);
              }}
            >
              <option value="">Todas as situações</option>
              <option value="AVAILABLE">Disponíveis</option>
              <option value="RESERVED">Reservados</option>
              <option value="SOLD">Vendidos</option>
            </select>

            <button
              type="button"
              className="admin-products-refresh"
              onClick={() => {
                setLoading(true);
                setError("");
                setRetry((current) => current + 1);
              }}
              disabled={loading}
              aria-label="Atualizar produtos"
            >
              <RefreshCw size={17} />
            </button>
          </div>

          {error && (
            <div className="admin-products-error" role="alert">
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
            <div className="admin-products-feedback">
              <LoaderCircle className="loading-spinner" size={30} />
              <p>Carregando produtos...</p>
            </div>
          ) : !error && products.length === 0 ? (
            <div className="admin-products-empty">
              <Package size={34} />
              <h3>Nenhum produto encontrado</h3>
              <p>
                {search || status
                  ? "Tente alterar os filtros ou a busca."
                  : "Cadastre o primeiro produto da loja."}
              </p>
            </div>
          ) : !error ? (
            <div className="admin-products-table-wrapper">
              <table className="admin-products-table">
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>Condição</th>
                    <th>Preço</th>
                    <th>Situação</th>
                    <th>Imagens</th>
                    <th>Ações</th>
                  </tr>
                </thead>

                <tbody>
                  {products.map((product) => {
                    const mainImage =
                      product.images.find((image) => image.isMain) ??
                      product.images[0];

                    const canManage = product.status === "AVAILABLE";

                    return (
                      <tr key={product.id}>
                        <td>
                          <div className="admin-products-product-cell">
                            {mainImage ? (
                              <img
                                src={mainImage.url}
                                alt={product.name}
                              />
                            ) : (
                              <div className="admin-products-no-image">
                                <ImagePlus size={20} />
                              </div>
                            )}

                            <div>
                              <strong>{product.name}</strong>
                              <small>#{product.id.slice(0, 8).toUpperCase()}</small>
                            </div>
                          </div>
                        </td>

                        <td>{conditionLabels[product.condition]}</td>

                        <td className="admin-products-price">
                          {formatPrice(product.price)}
                        </td>

                        <td>
                          <span
                            className={`admin-products-status admin-products-status--${product.status}`}
                          >
                            {statusLabels[product.status]}
                          </span>
                        </td>

                        <td>{product.images.length}</td>

                        <td>
                          <div className="admin-products-actions">
                            <button
                              type="button"
                              onClick={() => openEditForm(product)}
                              disabled={!canManage || saving || Boolean(deletingId)}
                              aria-label={`Editar ${product.name}`}
                              title={
                                canManage
                                  ? "Editar produto"
                                  : "Somente produtos disponíveis podem ser editados"
                              }
                            >
                              <Edit size={16} />
                            </button>

                            <button
                              type="button"
                              className="admin-products-delete"
                              onClick={() => void handleDelete(product)}
                              disabled={!canManage || Boolean(deletingId) || saving}
                              aria-label={`Excluir ${product.name}`}
                              title={
                                canManage
                                  ? "Excluir produto"
                                  : "Somente produtos disponíveis podem ser excluídos"
                              }
                            >
                              {deletingId === product.id ? (
                                <LoaderCircle className="loading-spinner" size={16} />
                              ) : (
                                <Trash2 size={16} />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}

          {!loading && !error && pagination.totalPages > 1 && (
            <div className="admin-products-pagination">
              <span>
                {pagination.totalItems} registros · Página {page} de{" "}
                {pagination.totalPages}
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

        {formOpen && (
          <div className="admin-products-modal-backdrop">
            <section
              className="admin-products-form-card"
              role="dialog"
              aria-modal="true"
              aria-labelledby="admin-products-form-title"
            >
              <div className="admin-products-form-heading">
                <div>
                  <span className="eyebrow">
                    {editingProduct ? "Atualização do catálogo" : "Novo cadastro"}
                  </span>
                  <h2 id="admin-products-form-title">
                    {editingProduct ? "Editar produto" : "Cadastrar produto"}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  aria-label="Fechar formulário"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSave}>
                <label>
                  Nome do produto
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(event) => updateFormField("name", event.target.value)}
                    maxLength={120}
                    required
                  />
                </label>

                <label>
                  Descrição
                  <textarea
                    value={formData.description}
                    onChange={(event) =>
                      updateFormField("description", event.target.value)
                    }
                    rows={4}
                    required
                  />
                </label>

                <div className="admin-products-form-row">
                  <label>
                    Preço (R$)
                    <input
                      type="number"
                      min="0.01"
                      max="99999999.99"
                      step="0.01"
                      value={formData.price}
                      onChange={(event) =>
                        updateFormField("price", event.target.value)
                      }
                      placeholder="Ex.: 850.00"
                      required
                    />
                  </label>

                  <label>
                    Condição
                    <select
                      value={formData.condition}
                      onChange={(event) =>
                        updateFormField(
                          "condition",
                          event.target.value as ProductCondition
                        )
                      }
                    >
                      <option value="EXCELLENT">Excelente</option>
                      <option value="GOOD">Bom</option>
                      <option value="FAIR">Regular</option>
                    </select>
                  </label>
                </div>

                <label>
                  URLs das imagens
                  <textarea
                    value={formData.images}
                    onChange={(event) =>
                      updateFormField("images", event.target.value)
                    }
                    rows={4}
                    placeholder={"https://exemplo.com/imagem-1.jpg\nhttps://exemplo.com/imagem-2.jpg"}
                  />
                  <small>
                    Informe uma URL HTTP ou HTTPS por linha. Máximo de 8 imagens.
                    A primeira será a imagem principal.
                  </small>
                </label>

                {formError && (
                  <div className="admin-products-error" role="alert">
                    {formError}
                  </div>
                )}

                <div className="admin-products-form-actions">
                  <button
                    type="button"
                    className="admin-products-secondary-button"
                    onClick={closeForm}
                    disabled={saving}
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    className="admin-products-primary-button"
                    disabled={saving}
                  >
                    {saving ? (
                      <LoaderCircle className="loading-spinner" size={17} />
                    ) : (
                      <Save size={17} />
                    )}
                    {saving ? "Salvando..." : "Salvar produto"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </div>
    </section>
  );
}

export default AdminProductsPage;