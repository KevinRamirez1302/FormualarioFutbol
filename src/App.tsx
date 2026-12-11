import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import mazitoImg from './assets/mazito.png';
import mazitoVideo from './assets/mazitoVideo.mp4';
import './App.css';

const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

type Formulario = {
  nombre: string;
  apellido: string;
  clase: string;
  jugador: string;
};

const formularioInicial: Formulario = {
  nombre: '',
  apellido: '',
  clase: '',
  jugador: '',
};

function App() {
  const [formulario, setFormulario] = useState<Formulario>(formularioInicial);
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [videoAbierto, setVideoAbierto] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const ultimoTiempo = useRef(0);

  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = event.target;
    setFormulario((actual) => ({ ...actual, [name]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setEnviando(true);
    setMensaje('');
    setError('');

    // Reproduce el vídeo de la mascota en cuanto se envía el formulario.
    ultimoTiempo.current = 0;
    setVideoAbierto(true);

    try {
      const respuesta = await fetch(`${API_URL}/api/registros`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formulario),
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error ?? 'No se pudieron guardar los datos');
      }

      setFormulario(formularioInicial);
      setMensaje('Datos guardados correctamente');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="pagina">
      <section className="tarjeta">
        <p className="etiqueta">
          <span className="etiqueta-linea" aria-hidden="true" />
          Inscripción
        </p>

        <h2 className="tarjeta-titulo">Registro de partido</h2>
        <p className="tarjeta-subtitulo">
          Completa tus datos para apuntarte al encuentro.
        </p>

        <hr className="divisor" />

        <form className="formulario" onSubmit={handleSubmit}>
          <div className="fila">
            <label className="campo">
              <span>Nombre</span>
              <input
                type="text"
                name="nombre"
                value={formulario.nombre}
                onChange={handleChange}
                placeholder="Tu nombre"
                required
              />
            </label>
            <label className="campo">
              <span>Apellido</span>
              <input
                type="text"
                name="apellido"
                value={formulario.apellido}
                onChange={handleChange}
                placeholder="Tu apellido"
                required
              />
            </label>
          </div>

          <label className="campo">
            <span>Clase</span>
            <select
              name="clase"
              value={formulario.clase}
              onChange={handleChange}
              required
            >
              <option value="">Selecciona una clase</option>
              <option value="1ro FPBI">1ro FPBI</option>
              <option value="2do FPBI">2do FPBI</option>
              <option value="1ro SMR">1ro SMR</option>
              <option value="2do SMR">2do SMR</option>
              <option value="1ro DAM">1ro DAM</option>
              <option value="2do DAM">2do DAM</option>
            </select>
          </label>

          <label className="campo">
            <span>Nivel</span>
            <select
              name="jugador"
              value={formulario.jugador}
              onChange={handleChange}
              required
            >
              <option value="">Selecciona un nivel</option>
              <option value="Ninguna">Ninguna</option>
              <option value="Poca">Poca</option>
              <option value="Guti">Guti</option>
              <option value="Messi">Messi</option>
            </select>
          </label>

          <button type="submit" className="btn-guardar" disabled={enviando}>
            {enviando ? 'Guardando...' : 'Guardar inscripción'}
            <span className="flecha" aria-hidden="true">
              →
            </span>
          </button>

          {mensaje && <p className="mensaje ok">{mensaje}</p>}
          {error && <p className="mensaje error">{error}</p>}
        </form>
      </section>

      <section className="panel">
        <div className="panel-contenido">
          <h1 className="titulo">
            <span className="titulo-claro">Salta a</span>
            <span className="titulo-naranja">La cancha</span>
          </h1>

          <p className="panel-texto">
            El partido más esperado del curso ya está aquí estudiantes y
            profesores compartimos cancha en un amistoso lleno de buen rollo,
            compañerismo y fútbol. Será una jornada para jugar en equipo,
            aprender unos de otros y demostrar que el deporte nos une dentro y
            fuera del aula. No importa tu nivel; lo importante es participar,
            divertirse y disfrutar del partido. ¡Anímate, demuestra tu talento y
            súmate al equipo!
          </p>
        </div>

        <img
          src={mazitoImg}
          alt="Mazito, la mascota del fútbol escolar"
          className="mascota"
        />
      </section>

      {videoAbierto && (
        <div className="modal-video" role="dialog" aria-modal="true">
          <video
            ref={videoRef}
            className="video-mascota"
            src={mazitoVideo}
            autoPlay
            playsInline
            disablePictureInPicture
            disableRemotePlayback
            onEnded={() => setVideoAbierto(false)}
            onLoadedMetadata={(event) => {
              void event.currentTarget.play().catch(() => {});
            }}
            onPause={() => {
              const video = videoRef.current;
              if (video && !video.ended) {
                void video.play().catch(() => {});
              }
            }}
            onTimeUpdate={() => {
              const video = videoRef.current;
              if (video) {
                ultimoTiempo.current = video.currentTime;
              }
            }}
            onSeeking={() => {
              const video = videoRef.current;
              if (
                video &&
                !video.ended &&
                Math.abs(video.currentTime - ultimoTiempo.current) > 0.5
              ) {
                video.currentTime = ultimoTiempo.current;
              }
            }}
            onContextMenu={(event) => event.preventDefault()}
          />
        </div>
      )}
    </div>
  );
}

export default App;
