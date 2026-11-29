import { useEffect, useState, useCallback } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { obtenerTareasProyecto, crearTarea, editarTarea, finalizarTarea, reabrirTarea, eliminarTarea } from "../services/api";

import ComentariosTarea from "../components/ComentariosTarea";

const formularioVacio = { nombre: "", descripcion: "", fecha_inicio: "", fecha_fin: "", horas_estimadas: "", tarea_padre: "", responsable_investigador: "" };
const campo = { display: "block", width: "100%", boxSizing: "border-box", padding: "10px", margin: "6px 0 14px", border: "1px solid #aeb8c2", borderRadius: "8px", font: "inherit", background: "transparent", color: "inherit" };

export default function Tareas() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [editor, setEditor] = useState(null);
  const [form, setForm] = useState(formularioVacio);

  const gestionarError = useCallback((e) => {
    if (e.status === 401) navigate("/login", { replace: true });
    else setError(e.message);
  }, [navigate]);

  useEffect(() => {
    let cancelado = false;
    setCargando(true); setDatos(null); setEditor(null); setError(""); setMensaje("");
    obtenerTareasProyecto(id).then(r => { if (!cancelado) setDatos(r); })
      .catch(e => { if (!cancelado) gestionarError(e); })
      .finally(() => { if (!cancelado) setCargando(false); });
    return () => { cancelado = true; };
  }, [id, gestionarError]);

  function abrirEditor(tarea = null, padre = "") {
    setError(""); setMensaje("");
    setEditor(tarea ? tarea.id : "nueva");
    setForm(tarea ? {
      nombre: tarea.nombre, descripcion: tarea.descripcion || "",
      fecha_inicio: tarea.fecha_inicio || "", fecha_fin: tarea.fecha_fin || "",
      horas_estimadas: tarea.horas_estimadas,
      tarea_padre: tarea.tarea_padre_id ?? "", responsable_investigador: tarea.responsable_investigador_id ?? "",
    } : { ...formularioVacio, tarea_padre: padre });
  }

  function cambiar(e) { setForm(prev => ({ ...prev, [e.target.name]: e.target.value })); }

  async function ejecutar(accion, cerrar = false) {
    setOcupado(true); setError(""); setMensaje("");
    try {
      const respuesta = await accion();
      if (cerrar) setEditor(null);
      setMensaje(respuesta.mensaje || "Cambios guardados.");
      setDatos(await obtenerTareasProyecto(id));
    } catch (e) { gestionarError(e); }
    finally { setOcupado(false); }
  }

  function guardar(e) {
    e.preventDefault();
    if (ocupado || !datos?.puede_gestionar) return;
    ejecutar(() => editor === "nueva" ? crearTarea(id, form) : editarTarea(id, editor, form), true);
  }

  const tareas = datos?.tareas || [];
  // Excluir la propia tarea y todos sus descendientes del selector de padre.
  const excluidos = new Set([editor]);
  for (let i = 0; i < tareas.length; i++) {
    for (const t of tareas) if (excluidos.has(t.tarea_padre_id)) excluidos.add(t.id);
  }

  return <main className="gm-shell">
    <Link to={`/proyectos/${id}`} className="gm-back">← Volver al proyecto</Link>
    <header className="gm-header"><div><p className="gm-eyebrow">{datos?.proyecto?.acronimo || "GESPROY"}</p><h1>Tareas del proyecto</h1><p className="gm-subtitle">{datos?.proyecto?.nombre}</p></div></header>
    {cargando && <p className="gm-message">Cargando tareas...</p>}
    {error && <p className="gm-error" role="alert">{error}</p>}
    {mensaje && <p className="gm-message" role="status">{mensaje}</p>}
    {datos?.puede_gestionar && editor === null && <button className="gm-button" disabled={ocupado} onClick={() => abrirEditor()}>+ Nueva tarea</button>}
    {datos?.puede_gestionar && editor !== null && <form className="gm-task-card" onSubmit={guardar}>
      <h2>{editor === "nueva" ? "Nueva tarea" : "Editar tarea"}</h2>
      <fieldset disabled={ocupado} style={{border: 0, padding: 0, margin: 0, minWidth: 0}}>
        <label>Nombre<input style={campo} name="nombre" value={form.nombre} onChange={cambiar} required /></label>
        <label>Descripción<textarea style={campo} name="descripcion" value={form.descripcion} onChange={cambiar} rows={3}/></label>
        <label>Fecha de inicio<input style={campo} type="date" name="fecha_inicio" value={form.fecha_inicio} onChange={cambiar} required /></label>
        <label>Fecha final<input style={campo} type="date" name="fecha_fin" value={form.fecha_fin} min={form.fecha_inicio || undefined} onChange={cambiar}/></label>
        <label>Horas previstas<input style={campo} type="number" min="0.01" step="0.01" name="horas_estimadas" value={form.horas_estimadas} onChange={cambiar} required /></label>
        <label>Tarea padre<select style={campo} name="tarea_padre" value={form.tarea_padre} onChange={cambiar}><option value="">Tarea principal</option>{tareas.filter(t => !excluidos.has(t.id)).map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select></label>
        <label>Investigador responsable<select style={campo} name="responsable_investigador" value={form.responsable_investigador} onChange={cambiar}><option value="">Sin investigador</option>{(datos.investigadores || []).map(inv => <option key={inv.id} value={inv.id}>{inv.nombre}</option>)}</select></label>
        <button className="gm-button" type="submit">{ocupado ? "Guardando..." : "Guardar tarea"}</button>
        <button className="gm-button" type="button" onClick={() => {setEditor(null); setError("");}}>Cancelar</button>
      </fieldset>
    </form>}
    {datos && tareas.length === 0 && <section className="gm-empty"><h2>Sin tareas</h2><p>Este proyecto todavía no tiene tareas registradas.</p></section>}
    <section className="gm-tasks-list">
      {tareas.map(t => <article key={t.id} className={`gm-task-card ${t.tarea_padre_id ? "gm-subtask" : ""}`} style={{marginInlineStart: Math.min(t.nivel || 0, 4) * 8}}>
        <div className="gm-task-heading"><div>{t.tarea_padre_id && <span className="gm-small-label">Subtarea</span>}<h2>{t.nombre}</h2></div><span className={`gm-pill ${t.finalizada ? "gm-pill-green" : "gm-pill-amber"}`}>{t.finalizada ? "Finalizada" : "Pendiente"}</span></div>
        {t.descripcion && <p className="gm-task-description">{t.descripcion}</p>}
        <div className="gm-task-meta"><span>Horas previstas: {t.horas_estimadas} h</span><span>Horas realizadas: {t.horas_reales} h</span><span>Inicio: {t.fecha_inicio}</span><span>Fin: {t.fecha_fin || "Sin fecha"}</span><span>Responsable: {t.responsable || "Sin asignar"}</span></div>
        {t.puede_imputar && <Link className="gm-button gm-link-button" to={`/horas/nuevo?proyecto=${id}&tarea=${t.id}`}>Registrar horas</Link>}
        <ComentariosTarea key={`${id}-${t.id}`} proyectoId={id} tareaId={t.id} gestionarError={gestionarError} />
        {datos.puede_gestionar && editor === null && <div style={{display:"flex", flexWrap:"wrap", gap:8, marginTop:12}}>
          <button className="gm-button" disabled={ocupado} onClick={() => abrirEditor(t)}>Editar</button>
          {!t.finalizada && <button className="gm-button" disabled={ocupado} onClick={() => abrirEditor(null,t.id)}>+ Subtarea</button>}
          <button className="gm-button" disabled={ocupado} onClick={() => {if (window.confirm(t.finalizada ? "¿Reabrir esta tarea y sus padres?" : "¿Finalizar esta tarea y sus subtareas?")) ejecutar(() => t.finalizada ? reabrirTarea(id,t.id) : finalizarTarea(id,t.id));}}>{t.finalizada ? "Reabrir" : "Finalizar"}</button>
          <button className="gm-button" disabled={ocupado} onClick={() => {if(window.confirm("¿Eliminar esta tarea definitivamente?")) ejecutar(() => eliminarTarea(id,t.id));}}>Eliminar</button>
        </div>}
      </article>)}
    </section>
  </main>;
}
