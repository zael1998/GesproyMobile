import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Navegacion from "./Navegacion";

export default function Layout() {
  const { usuario, cargando, errorSesion } = useAuth();

  if (cargando) return <main className="gm-shell">Comprobando sesión...</main>;

  if (errorSesion) {
    return (
      <main className="gm-shell">
        <p className="gm-error" role="alert">{errorSesion}</p>
        <button className="gm-button" onClick={() => window.location.reload()}>
          Reintentar
        </button>
      </main>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;

  return (
    <>
      <Outlet />
      <Navegacion />
    </>
  );
}