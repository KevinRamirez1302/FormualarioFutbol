const form = document.getElementById('formulario');
const boton = document.getElementById('btn-guardar');
const textoBoton = document.getElementById('btn-texto');
const mensaje = document.getElementById('mensaje');
const modal = document.getElementById('modal-video');
const video = document.getElementById('video-mascota');
const btnSaltar = document.getElementById('btn-saltar');

let ultimoTiempo = 0;

function mostrarMensaje(texto, tipo) {
  mensaje.textContent = texto;
  mensaje.className = `mensaje ${tipo}`;
  mensaje.hidden = false;
}

function ocultarMensaje() {
  mensaje.hidden = true;
  mensaje.textContent = '';
}

/* ======================= VÍDEO DE MAZITO ======================= */

function abrirVideo() {
  ultimoTiempo = 0;
  video.currentTime = 0;
  modal.hidden = false;
  video.play().catch(() => {});
}

function cerrarVideo() {
  video.pause();
  modal.hidden = true;
}

// Al terminar el vídeo se cierra solo (en las dos versiones)
video.addEventListener('ended', cerrarVideo);

// ---------------------------------------------------------------
// VERSIÓN DE PRUEBAS (ACTIVA): el vídeo SE PUEDE SALTAR
//  - Muestra los controles del reproductor (pausa, barra de tiempo...)
//  - Muestra el botón "Saltar vídeo"
//  - Se cierra también con la tecla Escape
// ---------------------------------------------------------------
video.controls = true;
btnSaltar.hidden = false;
btnSaltar.addEventListener('click', cerrarVideo);
document.addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape' && !modal.hidden) cerrarVideo();
});

// ---------------------------------------------------------------
// VERSIÓN FINAL (COMENTADA): el vídeo NO SE PUEDE SALTAR
// Para usarla en producción:
//   1) Borra o comenta el bloque "VERSIÓN DE PRUEBAS" de arriba.
//   2) Descomenta el bloque de código de aquí abajo: borra las dos
//      líneas que marcan su inicio y su fin (INICIO / FIN BLOQUE FINAL).
//   3) Opcional: borra el botón "Saltar vídeo" de index.html.
// ---------------------------------------------------------------

/* INICIO BLOQUE FINAL
video.controls = false;
video.style.pointerEvents = 'none'; // no se puede pulsar sobre el vídeo

// Guarda el último instante reproducido
video.addEventListener('timeupdate', () => {
  ultimoTiempo = video.currentTime;
});

// Si intentan adelantar o retroceder, vuelve al punto anterior
video.addEventListener('seeking', () => {
  if (!video.ended && Math.abs(video.currentTime - ultimoTiempo) > 0.5) {
    video.currentTime = ultimoTiempo;
  }
});

// Si lo pausan, se reanuda solo
video.addEventListener('pause', () => {
  if (!video.ended) video.play().catch(() => {});
});

// Sin menú contextual (clic derecho)
video.addEventListener('contextmenu', (evento) => evento.preventDefault());
FIN BLOQUE FINAL */

/* ======================= ENVÍO DEL FORMULARIO ======================= */

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  boton.disabled = true;
  textoBoton.textContent = 'Guardando...';
  ocultarMensaje();

  // Reproduce el vídeo de la mascota en cuanto se envía el formulario.
  abrirVideo();

  const datos = Object.fromEntries(new FormData(form));

  try {
    const respuesta = await fetch('/api/registros', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos),
    });
    const cuerpo = await respuesta.json().catch(() => ({}));

    if (!respuesta.ok) {
      throw new Error(cuerpo.error ?? 'No se pudieron guardar los datos');
    }

    form.reset();
    mostrarMensaje('Datos guardados correctamente', 'ok');
  } catch (err) {
    mostrarMensaje(err instanceof Error ? err.message : 'Error al guardar', 'error');
  } finally {
    boton.disabled = false;
    textoBoton.textContent = 'Guardar inscripción';
  }
});
