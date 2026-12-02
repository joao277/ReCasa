import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { UserRound, LockKeyhole, Mail, User, LoaderCircle } from "lucide-react";
import { api } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import type { ApiSuccessResponse } from "../types/api";
import "./LoginPage.css";

interface RegisterResponse {
  id: string;
  name: string;
  email: string;
  role: "CUSTOMER" | "ADMIN";
  createdAt: string;
}

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, user, loading: authLoading } = useAuth();

  const requestedPath = (
    location.state as { from?: string } | null
  )?.from;

  const destination =
    requestedPath?.startsWith("/") ? requestedPath : "/";

  const [isRegistering, setIsRegistering] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      if (isRegistering) {
        await api.post<ApiSuccessResponse<RegisterResponse>>(
          "/auth/register",
          {
            name,
            email,
            password,
          }
        );

        setIsRegistering(false);
        setName("");
        setPassword("");
        setSuccess(
          "Cadastro realizado com sucesso! Agora entre com seu e-mail e senha."
        );
      } else {
        await login(email, password);
        navigate(destination);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível concluir a operação."
      );
    } finally {
      setLoading(false);
    }
  }

  if (authLoading) {
    return (
      <section className="inner-page auth-page">
        <div className="auth-card">
          <LoaderCircle className="loading-spinner" size={34} />
          <p>Verificando sua sessão...</p>
        </div>
      </section>
    );
  }

  if (user) {
    return (
      <section className="inner-page auth-page">
        <div className="auth-card">
          <span className="auth-icon">
            <UserRound size={28} />
          </span>

          <span className="eyebrow">Área do cliente</span>

          <h1>Olá, {user.name}!</h1>

          <p>
            Você já está conectado à sua conta ReCasa.
          </p>

          <Link to={destination} className="primary-button">
            Continuar
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="inner-page auth-page">
      <div className="auth-card">
        <span className="auth-icon">
          <UserRound size={28} />
        </span>

        <span className="eyebrow">Área do cliente</span>

        <h1>
          {isRegistering ? "Crie sua conta" : "Bem-vindo à ReCasa"}
        </h1>

        <p>
          {isRegistering
            ? "Cadastre-se para acompanhar seus pedidos e realizar suas compras."
            : "Entre na sua conta para acompanhar seus pedidos e realizar suas compras."}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegistering && (
            <label className="auth-field">
              <span>Nome completo</span>

              <div className="auth-input-wrapper">
                <User size={18} />

                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Seu nome"
                  minLength={2}
                  maxLength={100}
                  required
                  autoComplete="name"
                />
              </div>
            </label>
          )}

          <label className="auth-field">
            <span>E-mail</span>

            <div className="auth-input-wrapper">
              <Mail size={18} />

              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="seu@email.com"
                required
                autoComplete="email"
              />
            </div>
          </label>

          <label className="auth-field">
            <span>Senha</span>

            <div className="auth-input-wrapper">
              <LockKeyhole size={18} />

              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Sua senha"
                minLength={isRegistering ? 8 : undefined}
                required
                autoComplete={
                  isRegistering ? "new-password" : "current-password"
                }
              />
            </div>
          </label>

          {error && (
            <div className="auth-message auth-message-error" role="alert">
              {error}
            </div>
          )}

          {success && (
            <div className="auth-message auth-message-success" role="status">
              {success}
            </div>
          )}

          <button
            type="submit"
            className="auth-submit-button"
            disabled={loading}
          >
            {loading ? (
              <>
                <LoaderCircle className="loading-spinner" size={18} />
                Aguarde...
              </>
            ) : isRegistering ? (
              "Criar conta"
            ) : (
              "Entrar"
            )}
          </button>
        </form>

        <div className="auth-switch">
          {isRegistering ? (
            <>
              Já possui uma conta?{" "}
              <button
                type="button"
                onClick={() => {
                  setIsRegistering(false);
                  setError("");
                  setSuccess("");
                }}
              >
                Entrar
              </button>
            </>
          ) : (
            <>
              Ainda não possui uma conta?{" "}
              <button
                type="button"
                onClick={() => {
                  setIsRegistering(true);
                  setError("");
                  setSuccess("");
                }}
              >
                Cadastre-se
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default LoginPage;