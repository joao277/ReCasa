import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Leaf, Search, ShieldCheck, Wallet } from "lucide-react";

function HomePage() {
  const [search, setSearch] = useState("");
  const navigate = useNavigate();

  function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const query = search.trim();

    navigate(
      query ? `/produtos?search=${encodeURIComponent(query)}` : "/produtos",
    );
  }

  return (
    <>
      <section className="hero-section">
        <div className="hero-container">
          <div className="hero-content">
            <span className="eyebrow">
              <Leaf size={15} />
              Consumo inteligente, novas possibilidades
            </span>

            <h1>
              Sua casa merece
              <br />
              <span>uma nova oportunidade.</span>
            </h1>

            <p>
              Encontre eletrodomésticos usados e revisados, com qualidade,
              economia e cuidado em cada escolha.
            </p>

            <form className="hero-search" onSubmit={handleSearch}>
              <Search size={20} />

              <input
                type="search"
                placeholder="O que você está procurando?"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Buscar produtos"
              />

              <button type="submit">Buscar</button>
            </form>

            <div className="hero-note">
              <CheckCircle2 size={16} />
              Produtos selecionados para uma nova casa.
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-image-placeholder">
              <div className="hero-image-content">
                <span>ReCasa</span>
                <strong>Boas escolhas fazem a diferença.</strong>
                <p>Economia e cuidado em um só lugar.</p>
              </div>

              <div className="hero-floating-card">
                <ShieldCheck size={25} />
                <span>
                  <strong>Mais confiança</strong>
                  <small>Na sua escolha</small>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="benefits-section">
        <div className="section-container">
          <div className="section-heading">
            <span className="eyebrow">Por que escolher a ReCasa?</span>
            <h2>Comprar bem também é fazer uma escolha consciente.</h2>
          </div>

          <div className="benefits-grid">
            <article className="benefit-card">
              <span className="benefit-icon">
                <Wallet size={24} />
              </span>
              <h3>Mais economia</h3>
              <p>
                Encontre alternativas para equipar sua casa sem gastar além
                do necessário.
              </p>
            </article>

            <article className="benefit-card">
              <span className="benefit-icon">
                <ShieldCheck size={24} />
              </span>
              <h3>Mais confiança</h3>
              <p>
                Produtos usados e revisados, com informações para ajudar na
                sua decisão.
              </p>
            </article>

            <article className="benefit-card">
              <span className="benefit-icon">
                <Leaf size={24} />
              </span>
              <h3>Consumo consciente</h3>
              <p>
                Dar uma nova oportunidade aos produtos também ajuda a evitar
                desperdícios.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="catalog-cta">
        <div className="catalog-cta-content">
          <div>
            <span className="eyebrow">Encontre o que precisa</span>
            <h2>Seu próximo eletrodoméstico pode estar aqui.</h2>
            <p>
              Explore nosso catálogo e descubra novas possibilidades para
              sua casa.
            </p>
          </div>

          <Link to="/produtos" className="primary-button">
            Explorar produtos
            <ArrowRight size={18} />
          </Link>
        </div>
      </section>
    </>
  );
}

export default HomePage;
