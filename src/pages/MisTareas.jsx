import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { obtenerMisProyectos, obtenerTareasProyecto } from "../services/api";

// Consultamos pocos proyectos cada vez, para no saturar el servidor
// cuando una cuenta de administración tiene muchos proyectos.
const PROYECTOS_POR_BLOQUE = 6;

function fechaLocal(fecha) {
  return [
    fecha.getFullYear(),
    String(fecha.getMonth() + 1).padStart(2, "0"),
    String(fecha.getDate()).padStart(2, "0"),
  ].join("-");
}

function clasificarTarea(tarea, hoy, dentroDeSieteDias) {
  if (tarea.finalizada) return "finalizada";
  if (tarea.fecha_fin && tarea.fecha_fin < hoy) return "vencida";
  if (tarea.fecha_fin && tarea.fecha_fin <= dentroDeSieteDias) return "proxima";
  return "pendiente";
}

// Reutiliza las rutas que YA ofrece api_movil/urls.py.
async function consultarTareas(proyectos) {
  const resultados = await Promise.allSettled(
    proyectos.map((proyecto) => obtenerTareasProyecto(proyecto.id))
  );
  const tareas = [];
  const avisos = [];

  resultados.forEach((resultado, indice) => {
    const proyecto = proyectos[indice];

    if (resultado.status === "rejected") {
      if (resultado.reason?.status === 401) throw resultado.reason;
      avisos.push(`No se pudieron cargar las tareas de ${proyecto.acronimo || proyecto.nombre}.`);
      return;
    }

    if (!Array.isArray(resultado.value?.tareas)) {
      avisos.push(`Respuesta inesperada al consultar ${proyecto.acronimo || proyecto.nombre}.`);
      return;
    }

    resultado.value.tareas.forEach((tarea) => {
      tareas.push({
        ...tarea,
        proyectoId: proyecto.id,
        proyectoNombre: proyecto.nombre,
        proyectoAcronimo: proyecto.acronimo,
      });
    });
  });

  return { tareas, avisos };
}

export default function MisTareas() {
  const navigate = useNavigate();
  const [proyectos, setProyectos] = useState([]);
  const [tareas, setTareas] = useState([]);
  const [proyectosConsultados, setProyectosConsultados] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [error, setError] = useState("");
  const [avisos, setAvisos] = useState([]);
  const [recarga, setRecarga] = useState(0);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("pendientes");
  const [filtroProyecto, setFiltroProyecto] = useState("");

  // Al entrar, obtenemos los proyectos en proceso y su primer bloque de tareas.
  useEffect(() => {
    let cancelado = false;

    async function iniciar() {
      setCargando(true);
      setError("");
      setAvisos([]);
      setTareas([]);
      setProyectos([]);
      setProyectosConsultados(0);

      try {
        const respuesta = await obtenerMisProyectos();
        if (cancelado) return;

        const activos = (respuesta.proyectos || []).filter(
          (proyecto) => proyecto.estado === "PROCESO"
        );
        setProyectos(activos);

        const primerBloque = activos.slice(0, PROYECTOS_POR_BLOQUE);
        const resultado = await consultarTareas(primerBloque);
        if (cancelado) return;

        setTareas(resultado.tareas);
        setAvisos(resultado.avisos);
        setProyectosConsultados(primerBloque.length);
      } catch (e) {
        if (cancelado) return;
        if (e.status === 401) {
          navigate("/login", { replace: true });
        } else {
          setError(e.message || "No se han podido consultar las tareas.");
        }
      } finally {
        if (!cancelado) setCargando(false);
      }
    }

    iniciar();
    return () => { cancelado = true; };
  }, [navigate, recarga]);

  async function cargarMasProyectos() {
    if (cargando || cargandoMas || proyectosConsultados >= proyectos.length) return;
    setCargandoMas(true);
    setError("");
    const bloque = proyectos.slice(
      proyectosConsultados,
      proyectosConsultados + PROYECTOS_POR_BLOQUE
    );

    try {
      const resultado = await consultarTareas(bloque);
      setTareas((anteriores) => [...anteriores, ...resultado.tareas]);
      setAvisos((anteriores) => [...anteriores, ...resultado.avisos]);
      setProyectosConsultados((anteriores) => anteriores + bloque.length);
    } catch (e) {
      if (e.status === 401) {
        navigate("/login", { replace: true });
      } else {
        setError(e.message || "No se han podido cargar más proyectos.");
      }
    } finally {
      setCargandoMas(false);
    }
  }

  const hoy = fechaLocal(new Date());
  const proximaSemana = new Date();
  proximaSemana.setDate(proximaSemana.getDate() + 7);
  const dentroDeSieteDias = fechaLocal(proximaSemana);

  const resumen = useMemo(() => ({
    pendientes: tareas.filter((t) => !t.finalizada).length,
    vencidas: tareas.filter((t) => clasificarTarea(t, hoy, dentroDeSieteDias) === "vencida").length,
    proximas: tareas.filter((t) => clasificarTarea(t, hoy, dentroDeSieteDias) === "proxima").length,
  }), [tareas, hoy, dentroDeSieteDias]);

  const tareasFiltradas = useMemo(() => {
    const texto = busqueda.trim().toLocaleLowerCase("es");

    return tareas.filter((tarea) => {
      const estado = clasificarTarea(tarea, hoy, dentroDeSieteDias);
      const cumpleEstado = filtroEstado === "todas"
        || (filtroEstado === "pendientes" && !tarea.finalizada)
        || (filtroEstado === "finalizadas" && tarea.finalizada)
        || filtroEstado === estado;
      const cumpleProyecto = !filtroProyecto || String(tarea.proyectoId) === filtroProyecto;
      const contenido = [
        tarea.nombre,
        tarea.descripcion,
        tarea.proyectoNombre,
        tarea.proyectoAcronimo,
        tarea.responsable,
      ].filter(Boolean).join(" ").toLocaleLowerCase("es");

      return cumpleEstado && cumpleProyecto && contenido.includes(texto);
    }).sort((a, b) => {
      // Antes aparecen las tareas con fecha de fin más próxima.
      const fechaA = a.fecha_fin || "9999-12-31";
      const fechaB = b.fecha_fin || "9999-12-31";
      return fechaA.localeCompare(fechaB) || a.nombre.localeCompare(b.nombre, "es");
    });
  }, [tareas, busqueda, filtroEstado, filtroProyecto, hoy, dentroDeSieteDias]);

  const hayMasProyectos = proyectosConsultados < proyectos.length;
  const proyectosCargados = proyectos.slice(0, proyectosConsultados);

  return (
    <main className="gm-shell gm-mistareas">
      <header className="gm-header">
        <div>
          <p className="gm-eyebrow">GESPROY · CESGA</p>
          <h1>Tareas de proyectos</h1>
          <p className="gm-subtitle">Consulta las tareas y registra horas sin buscar proyecto por proyecto.</p>
        </div>
        <button
          className="gm-button-secondary"
          type="button"
          disabled={cargando || cargandoMas}
          onClick={() => setRecarga((n) => n + 1)}
        >
          Actualizar
        </button>
      </header>

      {cargando && <p className="gm-message" role="status">Cargando tareas...</p>}
      {error && <p className="gm-error" role="alert">{error}</p>}

      {!cargando && (
        <>
          <section className="gm-mistareas-resumen" aria-label="Resumen de tareas consultadas">
            <div><strong>{resumen.pendientes}</strong><span>Pendientes</span></div>
            <div><strong>{resumen.vencidas}</strong><span>Vencidas</span></div>
            <div><strong>{resumen.proximas}</strong><span>Próximos 7 días</span></div>
          </section>

          <p className="gm-mistareas-cobertura">
            Proyectos en proceso consultados: {proyectosConsultados} de {proyectos.length}.
            {hayMasProyectos ? " Hay más tareas por cargar." : ""}
          </p>

          {avisos.length > 0 && (
            <div className="gm-mistareas-aviso" role="alert">
              <strong>Algunas consultas no se completaron:</strong>
              <ul>{avisos.map((aviso, indice) => <li key={indice}>{aviso}</li>)}</ul>
              <button type="button" className="gm-button-secondary" onClick={() => setRecarga((n) => n + 1)}>
                Reintentar desde el inicio
              </button>
            </div>
          )}

          <section className="gm-mistareas-filtros" aria-label="Filtros de tareas">
            <label htmlFor="buscar-tarea">Buscar tarea</label>
            <input
              id="buscar-tarea"
              type="search"
              placeholder="Nombre, proyecto o responsable..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />

            <div className="gm-mistareas-fila-filtros">
              <div>
                <label htmlFor="estado-tareas">Estado</label>
                <select id="estado-tareas" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
                  <option value="pendientes">Pendientes</option>
                  <option value="vencida">Vencidas</option>
                  <option value="proxima">Próximos 7 días</option>
                  <option value="finalizadas">Finalizadas</option>
                  <option value="todas">Todas</option>
                </select>
              </div>
              <div>
                <label htmlFor="filtrar-proyecto">Proyecto</label>
                <select id="filtrar-proyecto" value={filtroProyecto} onChange={(e) => setFiltroProyecto(e.target.value)}>
                  <option value="">Todos los consultados</option>
                  {proyectosCargados.map((p) => (
                    <option key={p.id} value={String(p.id)}>{p.acronimo || p.nombre}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {!error && proyectos.length === 0 && (
            <p className="gm-message">No hay proyectos en proceso disponibles para tu usuario.</p>
          )}

          <p className="gm-mistareas-cobertura" aria-live="polite">
            Mostrando {tareasFiltradas.length} tareas según los filtros.
          </p>

          {proyectos.length > 0 && tareasFiltradas.length === 0 && (
            <p className="gm-message">No hay tareas que coincidan con los filtros de los proyectos consultados.</p>
          )}

          <section className="gm-mistareas-lista" aria-label="Listado de tareas">
            {tareasFiltradas.map((tarea) => {
              const estado = clasificarTarea(tarea, hoy, dentroDeSieteDias);
              const nombreEstado = {
                pendiente: "Pendiente",
                finalizada: "Finalizada",
                vencida: "Vencida",
                proxima: "Próxima a vencer",
              }[estado];

              return (
                <article className="gm-mistareas-tarjeta" key={`${tarea.proyectoId}-${tarea.id}`}>
                  <div className="gm-mistareas-titulo">
                    <span className="gm-mistareas-proyecto">{tarea.proyectoAcronimo || tarea.proyectoNombre}</span>
                    <span className={`gm-mistareas-estado gm-mistareas-${estado}`}>{nombreEstado}</span>
                  </div>
                  <h2>{tarea.nombre}</h2>
                  {tarea.descripcion && <p className="gm-mistareas-descripcion">{tarea.descripcion}</p>}
                  <dl className="gm-mistareas-datos">
                    <div><dt>Fecha fin</dt><dd>{tarea.fecha_fin || "Sin fecha"}</dd></div>
                    <div><dt>Horas previstas</dt><dd>{tarea.horas_estimadas} h</dd></div>
                    <div><dt>Horas registradas</dt><dd>{tarea.horas_reales} h</dd></div>
                    <div><dt>Responsable</dt><dd>{tarea.responsable || "Sin asignar"}</dd></div>
                  </dl>
                  <div className="gm-mistareas-acciones">
                    <Link className="gm-mistareas-enlace" to={`/proyectos/${tarea.proyectoId}/tareas`}>
                      Ver tareas del proyecto
                    </Link>
                    {tarea.puede_imputar && (
                      <Link
                        className="gm-mistareas-imputar"
                        to={`/horas/nuevo?proyecto=${encodeURIComponent(tarea.proyectoId)}&tarea=${encodeURIComponent(tarea.id)}`}
                      >
                        + Registrar horas
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </section>

          {hayMasProyectos && (
            <button
              type="button"
              className="gm-button gm-mistareas-mas"
              disabled={cargandoMas}
              onClick={cargarMasProyectos}
            >
              {cargandoMas ? "Cargando más proyectos..." : `Cargar otros ${Math.min(PROYECTOS_POR_BLOQUE, proyectos.length - proyectosConsultados)} proyectos`}
            </button>
          )}
        </>
      )}
    </main>
  );
}
