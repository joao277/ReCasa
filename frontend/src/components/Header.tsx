import { Link, NavLink } from "react-router-dom";
import { House, Search, UserRound } from "lucide-react";

function Header() {
  return (
    <header className="site-header">
      <div className="header-container">
        <Link to="/" className="brand">
          <span className="brand-icon">
            <House size={22} />
          </span>

          <span>
            <strong>ReCasa</strong>
            <small>Uma nova casa para cada produto</small>
          </span>
        </Link>

        <nav className="main-nav">
          <NavLink to="/" end>
            Início
          </NavLink>

          <NavLink to="/produtos">
            Produtos
          </NavLink>
        </nav>

        <div className="header-actions">
          <Link to="/produtos" className="header-search" aria-label="Buscar produtos">
            <Search size={19} />
          </Link>

          <Link to="/login" className="account-button">
            <UserRound size={18} />
            <span>Minha conta</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

export default Header;
