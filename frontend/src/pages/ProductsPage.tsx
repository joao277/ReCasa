import { useSearchParams, Link } from "react-router-dom";
import { Search } from "lucide-react";

function ProductsPage() {
  const [searchParams] = useSearchParams();
  const search = searchParams.get("search") ?? "";

  return (
    <section className="inner-page">
      <div className="page-container">
        <span className="eyebrow">Conheça nosso catálogo</span>
        <h1>Nossos produtos</h1>

        <p className="page-description">
          Encontre eletrodomésticos para sua casa com economia e praticidade.
        </p>

        {search && (
          <div className="search-feedback">
            <Search size={18} />
            Busca por: <strong>{search}</strong>
          </div>
        )}

        <div className="empty-state">
          <span className="empty-state-icon">
            <Search size={30} />
          </span>

          <h2>Estamos preparando nosso catálogo</h2>

          <p>
            Em breve você poderá explorar os produtos disponíveis na ReCasa.
          </p>

          <Link to="/" className="primary-button">
            Voltar ao início
          </Link>
        </div>
      </div>
    </section>
  );
}

export default ProductsPage;
