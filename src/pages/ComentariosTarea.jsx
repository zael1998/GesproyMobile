import { useState } from "react";
import { obtenerComentarios, crearComentario, editarComentario, eliminarComentario } from "../services/api";

export default function ComentariosTarea({ proyectoId, tareaId, gestionarError }) {
  const [abierto, setAbierto] = useState(false);
  const [datos, setDatos] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [contenido, setContenido] = useState("");
  const [editando, setEditando] = useState(null);
  const [mensaje, setMensaje] = useState("");

  function mostrarError(e) {
    if (e.status === 401) gestionarError(e);
    else setError(e.message);
  }

  async function cargar() {
    setOcupado(true);
    setError("");
    try { setDatos(await obtenerComentarios(proyectoId, tareaId)); }
    catch (e) { mostrarError(e); }
    finally { setOcupado(false); }
  }

  function alternar() {
    if (abierto) { setAbierto(false); return; }
    setAbierto(true);
    setContenido(""); setEditando(null); setMensaje(""); setDatos(null);
    cargar();
  }

  async function ejecutar(accion) {
    setOcupado(true); setError(""); setMensaje("");
    try {
      const respuesta = await accion();
      setContenido(""); setEditando(null);
      setMensaje(respuesta.mensaje);
      try { setDatos(await obtenerComentarios(proyectoId, tareaId)); }
      catch (e) { setDatos(null); mostrarError(e); }
    } catch (e) { mostrarError(e); }
    finally { setOcupado(false); }
  }

  function guardar(e) {
    e.preventDefault();
    if (ocupado || !datos?.puede_comentar || !contenido.trim()) return;
    ejecutar(() => editando === null
      ? crearComentario(proyectoId, tareaId, contenido.trim())
      : editarComentario(proyectoId, tareaId, editando, contenido.trim()));
  }

  return <section style={{marginTop: 12}}>
    <button type="button" className="gm-button" disabled={ocupado} onClick={alternar} aria-expanded={abierto}>
      {abierto ? "Ocultar comentarios" : "Ver comentarios"}
    </button>
    {abierto && <div style={{marginTop: 12}}>
      <h3>Comentarios {datos ? `(${datos.comentarios.length})` : ""}</h3>
      {ocupado && <p role="status">Cargando o guardando...</p>}
      {error && <p className="gm-error" role="alert">{error}</p>}
      {mensaje && <p role="status">{mensaje}</p>}
      {!datos && !ocupado && <button type="button" className="gm-button" onClick={cargar}>Reintentar</button>}
      {datos?.comentarios.length === 0 && <p>No hay comentarios todavía.</p>}
      {datos?.comentarios.map(c => <div key={c.id} style={{padding: "10px 0", borderBottom: "1px solid #aeb8c2"}}>
        <strong>{c.autor}</strong>
        <p style={{fontSize: 12}}>{new Date(c.fecha_creacion).toLocaleString("es-ES")}</p>
        <p style={{whiteSpace: "pre-wrap", overflowWrap: "anywhere"}}>{c.contenido}</p>
        <div style={{display: "flex", flexWrap: "wrap", gap: 8}}>
          {c.puede_editar && <button type="button" className="gm-button" disabled={ocupado} onClick={() => {setEditando(c.id); setContenido(c.contenido); setError(""); setMensaje("");}}>Editar comentario</button>}
          {c.puede_eliminar && <button type="button" className="gm-button" disabled={ocupado} onClick={() => {if (window.confirm("¿Eliminar este comentario?")) ejecutar(() => eliminarComentario(proyectoId, tareaId, c.id));}}>Eliminar comentario</button>}
        </div>
      </div>)}
      {datos?.puede_comentar && <form onSubmit={guardar} style={{marginTop: 12}}>
        <label>{editando === null ? "Nuevo comentario" : "Editar comentario"}
          <textarea value={contenido} onChange={e => setContenido(e.target.value)} required maxLength={2000} rows={4} disabled={ocupado} style={{display: "block", width: "100%", boxSizing: "border-box", padding: 10, margin: "8px 0", border: "1px solid #aeb8c2", borderRadius: 8, font: "inherit", background: "transparent", color: "inherit"}} />
        </label>
        <p style={{fontSize: 12}}>{contenido.length}/2000</p>
        <button className="gm-button" type="submit" disabled={ocupado || !contenido.trim()}>{editando === null ? "Publicar comentario" : "Guardar cambios"}</button>
        {editando !== null && <button type="button" className="gm-button" disabled={ocupado} onClick={() => {setEditando(null); setContenido(""); setError("");}}>Cancelar</button>}
      </form>}
      {datos && !datos.puede_comentar && <p>Solo puedes consultar los comentarios de esta tarea.</p>}
    </div>}
  </section>;
}