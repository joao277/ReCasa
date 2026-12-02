import { Link, NavLink } from "react-router-dom";
import { House, Search, UserRound, LogOut, ShoppingBag, ShieldCheck, Package } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useCart } from "../contexts/CartContext";
import "./Header.css";

function Header() {
  const { user, loading, logout } = useAuth();
  const { itemCount } = useCart();

  async function handleLogout() {
    try {
      await logout();
    } catch {
      // A sessão local é encerrada mesmo se a API estiver indisponível.
    }
  }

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

          {user && user.role === "CUSTOMER" && (
            <NavLink to="/pedidos">
              Meus pedidos
            </NavLink>
          )}

          {user?.role === "ADMIN" && (
            <>
              <NavLink to="/admin">
                <ShieldCheck size={15} />
                Administração
              </NavLink>

              <NavLink to="/admin/produtos">
                <Package size={15} />
                Produtos (Admin)
              </NavLink>
            </>
          )}
        </nav>

        <div className="header-actions">
          <Link
            to="/produtos"
            className="header-search"
            aria-label="Buscar produtos"
          >
            <Search size={19} />
          </Link>

          <Link
            to="/carrinho"
            className="header-cart"
            aria-label={`Carrinho com ${itemCount} produtos`}
          >
            <ShoppingBag size={19} />

            {itemCount > 0 && (
              <span className="header-cart-count">{itemCount}</span>
            )}
          </Link>

          {loading ? (
            <span className="account-button">
              <UserRound size={18} />
            </span>
          ) : user ? (
            <>
              <span className="header-user-name">
                Olá, {user.name.split(" ")[0]}
              </span>

              <button
                type="button"
                className="account-button header-logout-button"
                onClick={handleLogout}
                aria-label="Sair da conta"
              >
                <LogOut size={18} />
                <span>Sair</span>
              </button>
            </>
          ) : (
            <Link to="/login" className="account-button">
              <UserRound size={18} />
              <span>Minha conta</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;