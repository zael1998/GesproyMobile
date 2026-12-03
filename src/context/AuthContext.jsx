import { createContext, useContext, useEffect, useRef, useState } from "react";
import { iniciarSesion, cerrarSesion, obtenerUsuarioActual } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [errorSesion, setErrorSesion] = useState("");
  const version = useRef(0);

  useEffect(() => {
    let cancelado = false;
    const revision = ++version.current;

    function caducarSesion() {
      version.current++;
      setUsuario(null);
      setErrorSesion("");
      setCargando(false);
    }

    window.addEventListener("gesproy:sesion-caducada", caducarSesion);

    obtenerUsuarioActual()
      .then(datos => {
        if (!cancelado && revision === version.current) {
          setUsuario(datos.usuario);
        }
      })
      .catch(error => {
        if (!cancelado && revision === version.current && error.status !== 401) {
          setErrorSesion(error.message);
        }
      })
      .finally(() => {
        if (!cancelado && revision === version.current) setCargando(false);
      });

    return () => {
      cancelado = true;
      window.removeEventListener("gesproy:sesion-caducada", caducarSesion);
    };
  }, []);

  async function login(username, password) {
    const revision = ++version.current;
    setErrorSesion("");
    await iniciarSesion(username, password);
    const datos = await obtenerUsuarioActual();
    if (revision !== version.current || !datos.usuario) {
      throw new Error("No se pudo verificar la sesión.");
    }
    setUsuario(datos.usuario);
  }

  async function logout() {
    await cerrarSesion();
    version.current++;
    setUsuario(null);
    setErrorSesion("");
  }

  return (
    <AuthContext.Provider value={{ usuario, cargando, errorSesion, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error("useAuth requiere AuthProvider");
  return contexto;
}