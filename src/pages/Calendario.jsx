
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Plus
} from "lucide-react";

import { obtenerMisHoras } from "../services/api";


// FORMATEAR FECHAS

function formatearFecha(fecha) {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
}


// FORMATEAR HORAS

const formatearHoras = horas =>
  Number(horas).toLocaleString("es-ES", {
    maximumFractionDigits: 2
  });


// OBTENER LOS DÍAS DEL MES

function obtenerDiasMes(mes) {
  const [anio, numero] = mes.split("-").map(Number);

  const huecos = (new Date(anio, numero - 1, 1).getDay() + 6) % 7;

  const cantidad = new Date(anio, numero, 0).getDate();

  return [
    ...Array(huecos).fill(null),

    ...Array.from(
      { length: cantidad },
      (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`
    )
  ];
}


// COMPONENTE PRINCIPAL

function Calendario() {

  // PARÁMETROS DE LA URL Y FECHAS

  const [params, setParams] = useSearchParams();

  const hoy = formatearFecha(new Date());

  const actual = hoy.slice(0, 7);

  const mes = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.get("mes") || "")
    ? params.get("mes")
    : actual;

  const [anio, numeroMes] = mes.split("-").map(Number);


  // ESTADOS

  const [datos, setDatos] = useState(null);

  const [diaSeleccionado, setDiaSeleccionado] = useState(
    mes === actual ? hoy : `${mes}-01`
  );

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");


  // OBTENER LOS REGISTROS DE HORAS

  useEffect(() => {
    let cancelado = false;

    obtenerMisHoras(mes)
      .then(res => {

        if (!cancelado) {
          setDatos(res);
          setError("");

          setDiaSeleccionado(
            mes === actual ? hoy : `${mes}-01`
          );
        }

      })
      .catch(e => {

        if (cancelado) return;

        if (e.status !== 401) {
          setError(e.message);
          setDatos(null);
        }

      })
      .finally(() => {

        if (!cancelado) {
          setCargando(false);
        }

      });

    return () => {
      cancelado = true;
    };

  }, [mes, actual, hoy]);


  // CAMBIAR DE MES

  function cambiarMes(delta) {
    const siguiente = formatearFecha(
      new Date(anio, numeroMes - 1 + delta, 1)
    ).slice(0, 7);

    if (siguiente < "2000-01" || siguiente > "2099-12") {
      return;
    }

    setCargando(true);
    setError("");

    setParams({ mes: siguiente });
  }


  // PROCESAMIENTO DE LOS REGISTROS

  const registros = datos?.registros || [];

  const horasPorDia = {};

  for (const r of registros) {

    // Los periodos NO se suman al día inicial ni se reparten.

    if (!r.fecha_fin) {
      horasPorDia[r.fecha] =
        (horasPorDia[r.fecha] || 0) + Number(r.horas);
    }

  }


  // OBTENER LOS REGISTROS POR PERIODOS

  const periodos = registros.filter(r => r.fecha_fin);


  // OBTENER LOS REGISTROS DEL DÍA SELECCIONADO

  const registrosDia = registros.filter(
    r =>
      r.fecha <= diaSeleccionado &&
      (r.fecha_fin || r.fecha) >= diaSeleccionado
  );

  const fecha = new Date(diaSeleccionado + "T00:00:00");

  const laborable = ![0, 6].includes(fecha.getDay());


  // INTERFAZ

  return (
    <main className="gm-shell">

      {/* CABECERA */}

      <header className="gm-header">

        <div>
          <p className="gm-eyebrow">
            GESPROY · CESGA
          </p>

          <h1>Calendario</h1>

          <p className="gm-subtitle">
            Consulta tus horas y periodos.
          </p>
        </div>

        <CalendarDays
          size={30}
          className="gm-header-icon"
        />

      </header>


      {/* RESUMEN MENSUAL */}

      {!cargando && !error && datos && (

        <section className="gm-calendar-summary">

          <div>
            <span>
              Horas registradas este mes
            </span>

            <strong>
              {formatearHoras(datos.total_horas)} h
            </strong>

            <span>
              Capacidad orientativa:{" "}
              {formatearHoras(datos.capacidad_mensual)} h
            </span>
          </div>

          <Clock3 size={30} />

        </section>

      )}


      {/* TARJETA DEL CALENDARIO */}

      <section className="gm-calendar-card">

        {/* NAVEGACIÓN ENTRE MESES */}

        <div className="gm-calendar-toolbar">

          <button
            type="button"
            onClick={() => cambiarMes(-1)}
            aria-label="Mes anterior"
          >
            <ChevronLeft size={21} />
          </button>

          <h2>
            {new Date(anio, numeroMes - 1, 1).toLocaleDateString(
              "es-ES",
              {
                month: "long",
                year: "numeric"
              }
            )}
          </h2>

          <button
            type="button"
            onClick={() => cambiarMes(1)}
            aria-label="Mes siguiente"
          >
            <ChevronRight size={21} />
          </button>

        </div>


        {/* CUADRÍCULA DEL CALENDARIO */}

        <div className="gm-calendar-grid">

          {/* NOMBRES DE LOS DÍAS DE LA SEMANA */}

          {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map(
            d => (
              <span
                className="gm-calendar-weekday"
                key={d}
              >
                {d}
              </span>
            )
          )}


          {/* GENERAR LOS DÍAS DEL MES */}

          {obtenerDiasMes(mes).map((dia, i) => {

            // Generar los huecos anteriores al primer día.

            if (!dia) {
              return (
                <div
                  key={`vacio-${i}`}
                  className="gm-calendar-empty-day"
                />
              );
            }


            // Obtener las horas y comprobar si existe un periodo.

            const horas = horasPorDia[dia] || 0;

            const tienePeriodo = periodos.some(
              r => r.fecha <= dia && r.fecha_fin >= dia
            );


            // Representar cada día del calendario.

            return (
              <button
                key={dia}
                type="button"
                disabled={cargando || Boolean(error)}
                aria-pressed={dia === diaSeleccionado}
                aria-label={
                  dia + (tienePeriodo ? ", con periodo" : "")
                }
                className={[
                  "gm-calendar-day",
                  horas > 0 ? "gm-day-worked" : "",
                  tienePeriodo ? "gm-day-periodo" : "",
                  dia === hoy ? "gm-day-today" : "",
                  dia === diaSeleccionado ? "gm-day-selected" : ""
                ].join(" ")}
                onClick={() => setDiaSeleccionado(dia)}
              >

                <span>
                  {Number(dia.slice(-2))}
                </span>

                {horas > 0 && (
                  <small>
                    {formatearHoras(horas)} h
                  </small>
                )}

                {tienePeriodo && (
                  <small className="gm-periodo-indicador">
                    Periodo
                  </small>
                )}

              </button>
            );

          })}

        </div>


        {/* INFORMACIÓN SOBRE LOS PERIODOS */}

        <p className="gm-subtitle">
          Los días con periodo indican pertenencia al intervalo;
          sus horas no se suman por día.
        </p>

      </section>


      {/* ESTADO DE CARGA */}

      {cargando && (
        <p className="gm-message">
          Cargando calendario...
        </p>
      )}


      {/* MENSAJE DE ERROR */}

      {error && (
        <p className="gm-error" role="alert">
          {error}
        </p>
      )}


      {/* DETALLE DEL DÍA SELECCIONADO */}

      {!cargando && !error && (

        <section className="gm-calendar-detail">

          <h2>
            {fecha.toLocaleDateString("es-ES", {
              day: "numeric",
              month: "long",
              year: "numeric"
            })}
          </h2>


          {/* DÍA SIN REGISTROS */}

          {registrosDia.length === 0 && (
            <p className="gm-message">
              No tienes registros este día.
            </p>
          )}


          {/* MOSTRAR LOS REGISTROS DEL DÍA */}

          {registrosDia.map(r => (

            <article
              className="gm-calendar-entry"
              key={r.id}
            >

              <div>

                <strong>
                  {r.proyecto.acronimo}
                </strong>

                <p>
                  {r.tarea.nombre}
                </p>


                {/* INFORMACIÓN DEL PERIODO */}

                {r.fecha_fin && (
                  <p>
                    {r.fecha} — {r.fecha_fin} · Total del periodo
                  </p>
                )}


                {/* ESTADO DE VALIDACIÓN */}

                <span
                  className={`gm-pill ${
                    r.validado
                      ? "gm-pill-green"
                      : "gm-pill-amber"
                  }`}
                >
                  {r.validado ? "Validado" : "Pendiente"}
                </span>


                {/* ACCESO AL REGISTRO */}

                <p>
                  <Link
                    to={`/horas/${r.id}/editar`}
                    className="gm-back gm-calendar-link"
                  >
                    Ver registro
                  </Link>
                </p>

              </div>


              {/* TOTAL DE HORAS DEL REGISTRO */}

              <b>
                {formatearHoras(r.horas)} h
              </b>

            </article>

          ))}


          {/* BOTÓN PARA REGISTRAR HORAS */}

          {diaSeleccionado <= hoy && laborable && (

            <Link
              to={`/horas/nuevo?fecha=${diaSeleccionado}`}
              className="gm-button gm-link-button gm-calendar-add"
            >
              <Plus size={19} />
              Registrar horas este día
            </Link>

          )}

        </section>

      )}

    </main>
  );

}

export default Calendario;
