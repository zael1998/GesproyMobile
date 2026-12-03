
import { useState } from "react";

import {
  obtenerComentarios,
  crearComentario,
  editarComentario,
  eliminarComentario
} from "../services/api";


export default function ComentariosTarea({ proyectoId, tareaId }) {

  // ESTADOS

  const [abierto, setAbierto] = useState(false);
  const [datos, setDatos] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [contenido, setContenido] = useState("");
  const [editando, setEditando] = useState(null);
  const [mensaje, setMensaje] = useState("");


  // GESTIONAR LOS ERRORES

  function mostrarError(e) {

    if (e.status !== 401) {
      setError(e.message);
    }

  }


  // CARGAR LOS COMENTARIOS DE LA TAREA

  async function cargar() {

    setOcupado(true);
    setError("");

    try {

      setDatos(
        await obtenerComentarios(proyectoId, tareaId)
      );

    } catch (e) {

      mostrarError(e);

    } finally {

      setOcupado(false);

    }

  }


  // MOSTRAR U OCULTAR LOS COMENTARIOS

  function alternar() {

    if (abierto) {
      setAbierto(false);
      return;
    }

    setAbierto(true);
    setContenido("");
    setEditando(null);
    setMensaje("");
    setDatos(null);

    cargar();

  }


  // EJECUTAR UNA OPERACIÓN SOBRE UN COMENTARIO

  async function ejecutar(accion) {

    setOcupado(true);
    setError("");
    setMensaje("");

    try {

      const respuesta = await accion();

      setContenido("");
      setEditando(null);
      setMensaje(respuesta.mensaje);


      // RECARGAR LOS COMENTARIOS TRAS LA OPERACIÓN

      try {

        setDatos(
          await obtenerComentarios(proyectoId, tareaId)
        );

      } catch (e) {

        setDatos(null);
        mostrarError(e);

      }

    } catch (e) {

      mostrarError(e);

    } finally {

      setOcupado(false);

    }

  }


  // CREAR O EDITAR UN COMENTARIO

  function guardar(e) {

    e.preventDefault();


    // COMPROBAR LOS PERMISOS Y EL CONTENIDO

    if (
      ocupado ||
      !datos?.puede_comentar ||
      !contenido.trim()
    ) {
      return;
    }


    // CREAR O EDITAR SEGÚN EL ESTADO EDITANDO

    ejecutar(() =>
      editando === null
        ? crearComentario(
            proyectoId,
            tareaId,
            contenido.trim()
          )
        : editarComentario(
            proyectoId,
            tareaId,
            editando,
            contenido.trim()
          )
    );

  }


  // INTERFAZ

  return (

    <section style={{ marginTop: 12 }}>

      {/* BOTÓN PARA MOSTRAR U OCULTAR COMENTARIOS */}

      <button
        type="button"
        className="gm-button"
        disabled={ocupado}
        onClick={alternar}
        aria-expanded={abierto}
      >
        {abierto ? "Ocultar comentarios" : "Ver comentarios"}
      </button>


      {/* PANEL DE COMENTARIOS */}

      {abierto && (

        <div style={{ marginTop: 12 }}>

          {/* TÍTULO Y NÚMERO DE COMENTARIOS */}

          <h3>
            Comentarios {datos ? `(${datos.comentarios.length})` : ""}
          </h3>


          {/* ESTADO DE CARGA */}

          {ocupado && (
            <p role="status">
              Cargando o guardando...
            </p>
          )}


          {/* MENSAJE DE ERROR */}

          {error && (
            <p className="gm-error" role="alert">
              {error}
            </p>
          )}


          {/* MENSAJE DE OPERACIÓN CORRECTA */}

          {mensaje && (
            <p role="status">
              {mensaje}
            </p>
          )}


          {/* BOTÓN PARA REINTENTAR LA CARGA */}

          {!datos && !ocupado && (

            <button
              type="button"
              className="gm-button"
              onClick={cargar}
            >
              Reintentar
            </button>

          )}


          {/* TAREA SIN COMENTARIOS */}

          {datos?.comentarios.length === 0 && (

            <p>
              No hay comentarios todavía.
            </p>

          )}


          {/* LISTADO DE COMENTARIOS */}

          {datos?.comentarios.map(c => (

            <div
              key={c.id}
              style={{
                padding: "10px 0",
                borderBottom: "1px solid #aeb8c2"
              }}
            >

              {/* AUTOR DEL COMENTARIO */}

              <strong>
                {c.autor}
              </strong>


              {/* FECHA DE CREACIÓN */}

              <p style={{ fontSize: 12 }}>

                {new Date(c.fecha_creacion).toLocaleString("es-ES")}

              </p>


              {/* CONTENIDO DEL COMENTARIO */}

              <p
                style={{
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere"
                }}
              >
                {c.contenido}
              </p>


              {/* ACCIONES DEL COMENTARIO */}

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8
                }}
              >

                {/* BOTÓN PARA EDITAR */}

                {c.puede_editar && (

                  <button
                    type="button"
                    className="gm-button"
                    disabled={ocupado}
                    onClick={() => {

                      setEditando(c.id);
                      setContenido(c.contenido);
                      setError("");
                      setMensaje("");

                    }}
                  >
                    Editar comentario
                  </button>

                )}


                {/* BOTÓN PARA ELIMINAR */}

                {c.puede_eliminar && (

                  <button
                    type="button"
                    className="gm-button"
                    disabled={ocupado}
                    onClick={() => {

                      if (window.confirm("¿Eliminar este comentario?")) {

                        ejecutar(() =>
                          eliminarComentario(
                            proyectoId,
                            tareaId,
                            c.id
                          )
                        );

                      }

                    }}
                  >
                    Eliminar comentario
                  </button>

                )}

              </div>

            </div>

          ))}


          {/* FORMULARIO PARA CREAR O EDITAR COMENTARIOS */}

          {datos?.puede_comentar && (

            <form
              onSubmit={guardar}
              style={{ marginTop: 12 }}
            >

              <label>

                {editando === null
                  ? "Nuevo comentario"
                  : "Editar comentario"}


                {/* CAMPO DE TEXTO */}

                <textarea
                  value={contenido}
                  onChange={e => setContenido(e.target.value)}
                  required
                  maxLength={2000}
                  rows={4}
                  disabled={ocupado}
                  style={{
                    display: "block",
                    width: "100%",
                    boxSizing: "border-box",
                    padding: 10,
                    margin: "8px 0",
                    border: "1px solid #aeb8c2",
                    borderRadius: 8,
                    font: "inherit",
                    background: "transparent",
                    color: "inherit"
                  }}
                />

              </label>


              {/* CONTADOR DE CARACTERES */}

              <p style={{ fontSize: 12 }}>
                {contenido.length}/2000
              </p>


              {/* BOTÓN PARA PUBLICAR O GUARDAR */}

              <button
                className="gm-button"
                type="submit"
                disabled={ocupado || !contenido.trim()}
              >
                {editando === null
                  ? "Publicar comentario"
                  : "Guardar cambios"}
              </button>


              {/* BOTÓN PARA CANCELAR LA EDICIÓN */}

              {editando !== null && (

                <button
                  type="button"
                  className="gm-button"
                  disabled={ocupado}
                  onClick={() => {

                    setEditando(null);
                    setContenido("");
                    setError("");

                  }}
                >
                  Cancelar
                </button>

              )}

            </form>

          )}


          {/* AVISO PARA USUARIOS SIN PERMISOS DE ESCRITURA */}

          {datos && !datos.puede_comentar && (

            <p>
              Solo puedes consultar los comentarios de esta tarea.
            </p>

          )}

        </div>

      )}

    </section>

  );

}
