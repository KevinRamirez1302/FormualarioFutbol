import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import './App.css';

const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

type Registro = {
  id: number;
  nombre: string;
  apellido: string;
  clase: string;
  jugador: string;
  creado_en: string;
};

type Equipo = {
  miembros: Registro[];
  puntos: number;
};

const NIVELES: Record<string, number> = {
  Ninguna: 1,
  Baja: 2,
  Poca: 2,
  Media: 3,
  Guti: 3,
  Federado: 4,
  'La Cabra': 5,
  Messi: 5,
};

function nivelDe(jugador: string) {
  return NIVELES[jugador] ?? 1;
}

function mezclar<T>(items: T[]): T[] {
  const copia = [...items];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function crearEquipoVacio(): Equipo {
  return { miembros: [], puntos: 0 };
}

/** Reparte al azar en bloques del tamaño indicado. */
function repartirAlAzar(personas: Registro[], porEquipo: number): Equipo[] {
  const cantidad = Math.max(1, Math.ceil(personas.length / porEquipo));
  const equipos = Array.from({ length: cantidad }, crearEquipoVacio);

  mezclar(personas).forEach((persona, indice) => {
    const equipo = equipos[Math.floor(indice / porEquipo)];
    equipo.miembros.push(persona);
    equipo.puntos += nivelDe(persona.jugador);
  });

  return equipos;
}

/**
 * Reparte al azar pero compensando el nivel: las personas de mayor nivel
 * se van colocando en el equipo con menos puntos. Los empates se resuelven
 * al azar, así que cada reparto es distinto.
 */
function repartirEquilibrado(personas: Registro[], porEquipo: number): Equipo[] {
  const cantidad = Math.max(1, Math.ceil(personas.length / porEquipo));
  const equipos = Array.from({ length: cantidad }, crearEquipoVacio);
  const ordenadas = mezclar(personas).sort(
    (a, b) => nivelDe(b.jugador) - nivelDe(a.jugador)
  );

  for (const persona of ordenadas) {
    const disponibles = mezclar(
      equipos
        .map((equipo, indice) => ({ equipo, indice }))
        .filter(({ equipo }) => equipo.miembros.length < porEquipo)
    );

    disponibles.sort(
      (a, b) =>
        a.equipo.puntos - b.equipo.puntos ||
        a.equipo.miembros.length - b.equipo.miembros.length
    );

    const elegido = disponibles[0];
    elegido.equipo.miembros.push(persona);
    elegido.equipo.puntos += nivelDe(persona.jugador);
  }

  return equipos;
}

function Equipos() {
  const [registros, setRegistros] = useState<Registro[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [porEquipo, setPorEquipo] = useState('6');
  const [equilibrar, setEquilibrar] = useState(true);
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);

  useEffect(() => {
    document.title = 'Equipos | Fútbol escolar';

    const controlador = new AbortController();

    async function cargar() {
      try {
        const respuesta = await fetch(`${API_URL}/api/registros`, {
          signal: controlador.signal,
        });
        const datos = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(datos.error ?? 'No se pudieron cargar los inscritos');
        }

        setRegistros(Array.isArray(datos) ? datos : []);
      } catch (err) {
        if (!controlador.signal.aborted) {
          setError(
            err instanceof Error ? err.message : 'Error al cargar los inscritos'
          );
        }
      } finally {
        if (!controlador.signal.aborted) {
          setCargando(false);
        }
      }
    }

    void cargar();
    return () => controlador.abort();
  }, []);

  const generar = (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    setError('');

    if (registros.length === 0) {
      setError('Todavía no hay nadie inscrito.');
      return;
    }

    const tamano = Math.max(1, Math.floor(Number(porEquipo)) || 1);
    setEquipos(
      equilibrar
        ? repartirEquilibrado(registros, tamano)
        : repartirAlAzar(registros, tamano)
    );
  };

  const total = registros.length;
  const tamanoNumero = Math.max(1, Math.floor(Number(porEquipo)) || 1);
  const equiposPrevistos =
    total > 0 ? Math.ceil(total / tamanoNumero) : 0;

  return (
    <main className="pagina-equipos">
      <section className="tarjeta">
        <p className="etiqueta">
          <span className="etiqueta-linea" aria-hidden="true" />
          Organización
        </p>

        <h1 className="tarjeta-titulo">Equipos</h1>
        <p className="tarjeta-subtitulo">
          {cargando
            ? 'Cargando inscritos...'
            : `${total} inscrito${total === 1 ? '' : 's'}${
                total > 0
                  ? ` · ${equiposPrevistos} equipo${
                      equiposPrevistos === 1 ? '' : 's'
                    } de ${tamanoNumero}`
                  : ''
              }`}
        </p>

        <hr className="divisor" />

        <form className="barra-equipos" onSubmit={generar}>
          <label className="campo campo-corto">
            <span>Personas por equipo</span>
            <input
              type="number"
              min="1"
              max={total > 0 ? total : undefined}
              value={porEquipo}
              onChange={(event) => setPorEquipo(event.target.value)}
              required
            />
          </label>

          <label className="campo-casilla">
            <input
              type="checkbox"
              checked={equilibrar}
              onChange={(event) => setEquilibrar(event.target.checked)}
            />
            <span>Equilibrar por nivel</span>
          </label>

          <button
            type="submit"
            className="btn-guardar"
            disabled={cargando || total === 0}
          >
            {equipos ? 'Repartir de nuevo' : 'Generar equipos'}
            <span className="flecha" aria-hidden="true">
              →
            </span>
          </button>

          <a className="btn-enlace" href="/">
            Volver al registro
          </a>
        </form>

        {error && <p className="mensaje error">{error}</p>}

        {!cargando && total === 0 && !error && (
          <p className="mensaje aviso">
            Todavía no hay nadie inscrito. Apúntate primero en el formulario.
          </p>
        )}
      </section>

      {equipos && equipos.length > 0 && (
        <div className="rejilla-equipos">
          {equipos.map((equipo, indice) => {
            const media = equipo.puntos / equipo.miembros.length;
            return (
              <section className="equipo" key={indice}>
                <h2>Equipo {indice + 1}</h2>
                <p className="equipo-meta">
                  {equipo.miembros.length} persona
                  {equipo.miembros.length === 1 ? '' : 's'} · nivel medio{' '}
                  {media.toFixed(1)}
                </p>
                <ul className="equipo-lista">
                  {equipo.miembros.map((persona) => (
                    <li key={persona.id}>
                      <span className="nombre">
                        {persona.nombre} {persona.apellido}
                      </span>
                      <small>
                        {persona.clase} · {persona.jugador}
                      </small>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}

export default Equipos;
