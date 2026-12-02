import { Link } from "react-router-dom";
import { UserRound } from "lucide-react";

function LoginPage() {
  return (
    <section className="inner-page auth-page">
      <div className="auth-card">
        <span className="auth-icon">
          <UserRound size={28} />
        </span>

        <span className="eyebrow">Área do cliente</span>
        <h1>Bem-vindo à ReCasa</h1>

        <p>
          A área de acesso está sendo preparada. Em breve você poderá entrar
          na sua conta, acompanhar pedidos e realizar suas compras.
        </p>

        <Link to="/" className="primary-button">
          Voltar ao início
        </Link>
      </div>
    </section>
  );
}

export default LoginPage;
