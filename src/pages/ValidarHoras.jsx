import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  obtenerValidacionesPendientes,
  validarRegistroHoras,
  validarMesHoras,
} from "../services/api";

function mostrarHoras(valor) {
  return Number(valor).toLocaleString("es-ES", { maximumFractionDigits: 2 });
}

function etiquetaMes(anio, mes) {
  return new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric" }).format(
    new Date(anio, mes - 1, 1)
  );
}

function agrupar(registros) {
  const grupos = new Map();
  for (const registro of registros) {
    const [anio, mes] = registro.fecha.split("-").map(Number);
    const clave = `${registro.investigador.id}-${anio}-${mes}`;
    if (!grupos.has(clave)) {
      grupos.set(clave, {
        clave,
        investigadorId: registro.investigador.id,
        investigador: registro.investigador.nombre,
        anio,
        mes,
        registros: [],
      });
    }
    grupos.get(clave).registros.push(registro);
  }
  return [...grupos.values()];
}

export default function ValidarHoras() {
  const navigate = useNavigate();
  const [proyecto, setProyecto] = useState("");
  const [proyectos, setProyectos] = useState([]);
  const [registros, setRegistros] = useState([]);
  const [numeroTotal, setNumeroTotal] = useState(0);
  const [siguienteOffset, setSiguienteOffset] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [sinPermiso, setSinPermiso] = useState(false);
  const [revision, setRevision] = useState(0);

  // Al cambiar de proyecto o después de validar, recuperar el primer bloque.
  useEffect(() => {
    let cancelado = false;

    async function cargar() {
      setCargando(true);
      setError("");
      setSinPermiso(false);
      setRegistros([]);
      setSiguienteOffset(null);
      try {
        const datos = await obtenerValidacionesPendientes({ proyecto });
        if (cancelado) return;
        setProyectos(datos.proyectos || []);
        setRegistros(datos.registros || []);
        setNumeroTotal(datos.numero_total || 0);
        setSiguienteOffset(datos.siguiente_offset);
      } catch (e) {
        if (cancelado) return;
        if (e.status === 401) {
          navigate("/login", { replace: true });
        } else if (e.status === 403) {
          setSinPermiso(true);
          setError("No tienes autorización para validar horas con tu rol activo.");
        } else {
          setError(e.message || "No se pudieron consultar las horas pendientes.");
        }
      } finally {
        if (!cancelado) setCargando(false);
      }
    }

    cargar();
    return () => { cancelado = true; };
  }, [proyecto, revision, navigate]);

  const grupos = useMemo(() => agrupar(registros), [registros]);

  async function cargarMas() {
    if (siguienteOffset == null || cargandoMas || procesando) return;
    setCargandoMas(true);
    setError("");
    try {
      const datos = await obtenerValidacionesPendientes({ proyecto, offset: siguienteOffset });
      setRegistros(anteriores => [
        ...anteriores,
        ...(datos.registros || []).filter(r => !anteriores.some(a => a.id === r.id)),
      ]);
      setSiguienteOffset(datos.siguiente_offset);
      setNumeroTotal(datos.numero_total || 0);
    } catch (e) {
      if (e.status === 401) navigate("/login", { replace: true });
      else setError(e.message || "No se pudieron cargar más registros.");
    } finally {
      setCargandoMas(false);
    }
  }

  async function validarUno(registro) {
    if (procesando || cargandoMas) return;
    const confirmado = window.confirm(
      `¿Validar ${mostrarHoras(registro.horas)} horas de ${registro.investigador.nombre} ` +
      `del día ${registro.fecha}? Después no podrá editarlas.`
    );
    if (!confirmado) return;
    setProcesando(true);
    setMensaje("");
    setError("");
    try {
      const datos = await validarRegistroHoras(registro.id);
      setMensaje(datos.mensaje || "Registro validado.");
      setRevision(n => n + 1);
    } catch (e) {
      if (e.status === 401) navigate("/login", { replace: true });
      else setError(e.message || "No se pudo validar el registro.");
    } finally {
      setProcesando(false);
    }
  }

  async function validarMes(grupo) {
    if (procesando || cargandoMas) return;
    const nombreMes = etiquetaMes(grupo.anio, grupo.mes);
    const filtro = proyecto ? " en el proyecto seleccionado" : " en todos sus proyectos asignados";
    const confirmado = window.confirm(
      `¿Validar TODOS los registros pendientes de ${grupo.investigador} de ${nombreMes}${filtro}?\n\n` +
      "También se validarán los que no estén cargados en pantalla. El mes quedará cerrado " +
      "en los proyectos afectados y no se podrán modificar esas horas."
    );
    if (!confirmado) return;
    setProcesando(true);
    setMensaje("");
    setError("");
    try {
      const datos = await validarMesHoras({
        investigador_id: grupo.investigadorId,
        anio: grupo.anio,
        mes: grupo.mes,
        proyecto_id: proyecto ? Number(proyecto) : null,
      });
      setMensaje(datos.mensaje || "Mes validado.");
      setRevision(n => n + 1);
    } catch (e) {
      if (e.status === 401) navigate("/login", { replace: true });
      else setError(e.message || "No se pudo validar el mes.");
    } finally {
      setProcesando(false);
    }
  }

  return (
    <main className="gm-shell gm-validacion">
      <Link to="/horas" className="gm-back">← Volver a mis horas</Link>
      <header className="gm-header">
        <div>
          <p className="gm-eyebrow">GESPROY · CESGA</p>
          <h1>Validar horas</h1>
          <p className="gm-subtitle">
            Revisa las imputaciones de los investigadores que tienes asignados como validador.
          </p>
        </div>
      </header>

      <section className="gm-validacion-aviso">
        Al validar se guarda tu usuario y la fecha de aprobación. Las horas validadas
        quedan bloqueadas; solo un administrador o gerente puede reabrirlas desde la web.
      </section>

      {!sinPermiso && (
        <section className="gm-validacion-filtro">
          <label htmlFor="gm-proyecto-validacion">Filtrar por proyecto</label>
          <select
            id="gm-proyecto-validacion"
            value={proyecto}
            onChange={e => { setProyecto(e.target.value); setMensaje(""); }}
            disabled={cargando || procesando}
          >
            <option value="">Todos mis proyectos asignados</option>
            {proyectos.map(p => (
              <option key={p.id} value={p.id}>{p.acronimo} — {p.nombre}</option>
            ))}
          </select>
        </section>
      )}

      {mensaje && <p role="status" className="gm-success">{mensaje}</p>}
      {error && <p role="alert" className="gm-error">{error}</p>}
      {cargando && <p className="gm-message">Cargando horas pendientes...</p>}

      {!cargando && !sinPermiso && !error && numeroTotal === 0 && (
        <section className="gm-empty">
          <h2>No tienes horas pendientes de validar</h2>
          <p>Puede que ya estén aprobadas o que todavía no tengas investigadores asignados.</p>
        </section>
      )}

      {!cargando && !sinPermiso && numeroTotal > 0 && (
        <>
          <p className="gm-validacion-contador">
            <strong>{numeroTotal}</strong> registros pendientes · Mostrando {registros.length}.
          </p>
          {grupos.map(grupo => (
            <section className="gm-validacion-grupo" key={grupo.clave}>
              <div className="gm-validacion-grupo-cabecera">
                <div>
                  <h2>{grupo.investigador}</h2>
                  <p>{etiquetaMes(grupo.anio, grupo.mes)}</p>
                </div>
                <button
                  className="gm-button-secondary"
                  type="button"
                  disabled={procesando || cargandoMas}
                  onClick={() => validarMes(grupo)}
                >
                  {procesando ? "Procesando..." : "Validar todo el mes"}
                </button>
              </div>
              <div className="gm-validacion-lista">
                {grupo.registros.map(registro => (
                  <article className="gm-validacion-registro" key={registro.id}>
                    <div className="gm-validacion-registro-top">
                      <div>
                        <strong>{registro.proyecto.acronimo} · {registro.tarea.nombre}</strong>
                        <p>
                          <time dateTime={registro.fecha}>{registro.fecha}</time>
                          {registro.fecha_fin ? ` — ${registro.fecha_fin} (periodo)` : ""}
                        </p>
                      </div>
                      <strong>{mostrarHoras(registro.horas)} h</strong>
                    </div>
                    {registro.descripcion && <p className="gm-validacion-descripcion">{registro.descripcion}</p>}
                    <button
                      type="button"
                      className="gm-button gm-validacion-boton"
                      disabled={procesando || cargandoMas}
                      onClick={() => validarUno(registro)}
                    >
                      Validar registro
                    </button>
                  </article>
                ))}
              </div>
            </section>
          ))}
          {siguienteOffset != null && (
            <button
              type="button"
              className="gm-button-secondary gm-validacion-mas"
              disabled={procesando || cargandoMas}
              onClick={cargarMas}
            >
              {cargandoMas ? "Cargando..." : "Cargar más registros"}
            </button>
          )}
        </>
      )}
    </main>
  );
}
