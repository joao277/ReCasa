import { Link } from "react-router-dom";
import { House } from "lucide-react";

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-container">
        <Link to="/" className="footer-brand">
          <House size={20} />
          <strong>ReCasa</strong>
        </Link>

        <p>
          Eletrodomésticos usados, revisados e prontos para uma nova casa.
        </p>

        <span>© {new Date().getFullYear()} ReCasa. Todos os direitos reservados.</span>
      </div>
    </footer>
  );
}

export default Footer;
