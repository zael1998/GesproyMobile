import { useState } from "react";

import { useNavigate } from "react-router-dom";

import {
  UserRound,
  IdCard,
  ShieldCheck,
  LogOut,
  Building2,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";


function Perfil() {

  const navigate = useNavigate();

  const { usuario, cargando, logout } = useAuth();
  const [cerrandoSesion, setCerrandoSesion] = useState(false);

  const [error, setError] = useState("");


  // ==========================================
  // CERRAR SESIÓN
  // ==========================================

  async function manejarLogout() {

    setCerrandoSesion(true);
    setError("");

    try {

      await logout();

      navigate("/login", {
        replace: true,
      });

    } catch (error) {

      setError(error.message);

    } finally {

      setCerrandoSesion(false);

    }
  }


  // ==========================================
  // DATOS DEL PERFIL
  // ==========================================

  const nombreCompleto = usuario
    ? [usuario.first_name, usuario.last_name]
        .filter(Boolean)
        .join(" ") || usuario.username
    : "";

  const iniciales = nombreCompleto
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((palabra) => palabra[0].toUpperCase())
    .join("");

  // El backend puede asignar varios roles a una misma persona.
  const nombresRoles = {
    ADMIN: "Administrador",
    INVESTIGADOR: "Investigador",
    ADMINISTRATIVO: "Administrativo",
    GERENTE: "Gerente",
    VISOR: "Visor",
  };

  const codigosRoles = [...new Set([
    ...(usuario?.es_administrador ? ["ADMIN"] : []),
    ...(Array.isArray(usuario?.roles) ? usuario.roles : []),
    ...(usuario?.rol ? [usuario.rol] : []),
  ])];

  const etiquetasRoles = codigosRoles.length
    ? codigosRoles.map((codigo) => nombresRoles[codigo] || codigo)
    : ["Usuario"];


  return (
    <main className="gm-shell">

      <header className="gm-header">

        <div>

          <p className="gm-eyebrow">
            GESPROY · CESGA
          </p>

          <h1>Mi perfil</h1>

          <p className="gm-subtitle">
            Información de tu cuenta.
          </p>

        </div>

        <UserRound
          size={30}
          className="gm-header-icon"
        />

      </header>


      {cargando && (
        <p className="gm-message">
          Cargando perfil...
        </p>
      )}


      {error && (
        <p className="gm-error" role="alert">
          {error}
        </p>
      )}


      {!cargando && usuario && (

        <>

          {/* TARJETA PERSONAL */}

          <section className="gm-profile-card">

            <div className="gm-profile-avatar">
              {iniciales || "U"}
            </div>

            <h2>{nombreCompleto}</h2>

            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
              {etiquetasRoles.map((nombreRol) => (
                <span key={nombreRol} className="gm-pill gm-pill-blue">
                  {nombreRol}
                </span>
              ))}
            </div>

            <p>
              Cuenta de usuario de Gesproy
            </p>

          </section>


          {/* INFORMACIÓN DE LA CUENTA */}

          <section className="gm-profile-information">

            <h2>Datos de la cuenta</h2>

            <div className="gm-profile-field">

              <IdCard size={20} />

              <div>
                <span>Nombre de usuario</span>
                <strong>{usuario.username}</strong>
              </div>

            </div>

            <div className="gm-profile-field">

              <UserRound size={20} />

              <div>
                <span>Nombre completo</span>
                <strong>{nombreCompleto}</strong>
              </div>

            </div>

            <div className="gm-profile-field">

              <ShieldCheck size={20} />

              <div>
                <span>Roles asignados</span>
                <strong>{etiquetasRoles.join(", ")}</strong>
              </div>

            </div>

            <div className="gm-profile-field">

              <Building2 size={20} />

              <div>
                <span>Aplicación</span>
                <strong>Gesproy · CESGA</strong>
              </div>

            </div>

          </section>


          {/* CERRAR SESIÓN */}

          <button
            type="button"
            className="gm-profile-logout"
            onClick={manejarLogout}
            disabled={cerrandoSesion}
          >

            <LogOut size={20} />

            {cerrandoSesion
              ? "Cerrando sesión..."
              : "Cerrar sesión"}

          </button>

        </>

      )}

    </main>
  );
}

export default Perfil;