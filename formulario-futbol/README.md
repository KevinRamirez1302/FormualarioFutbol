# Registro de partido (versión Rust)

Servidor único en Rust (axum + sqlx) que sirve la web, la API y el reparto de equipos.
Usa la misma tabla `registros` de Neon que la versión Node, así que los datos existentes se conservan.

## Ejecutar

1. Copia `.env` como `.env` y pon tu cadena de conexión de Neon.
2. Desde esta carpeta (donde está `Cargo.toml`):
   ```
   cargo run
   ```
3. Abre http://localhost:3000

> Ejecuta siempre `cargo run` desde la raíz del proyecto: el servidor lee los archivos web de la carpeta `static/`.

## Rutas

| Ruta | Qué hace |
|---|---|
| `/` | Formulario de inscripción |
| `POST /api/registros` | Guarda una inscripción (JSON: nombre, apellido, clase, jugador) |
| `GET /api/registros` | Lista las inscripciones |
| `GET /api/health` | Comprueba la conexión con la base de datos |
| `/equipos` | Reparte los inscritos en equipos (`?equipos=4` o `?por_equipo=8`) |

`/equipos` y `GET /api/registros` son públicos: cualquiera con la dirección ve los nombres.

## Vídeo de Mazito: pruebas y versión final

En `static/app.js`, la sección "VÍDEO DE MAZITO":

- **Ahora (pruebas):** el vídeo se puede saltar (botón, controles y tecla Escape).
- **Versión final:** hay un bloque comentado (`INICIO BLOQUE FINAL` ... `FIN BLOQUE FINAL`) que lo hace
  no saltable. Sigue las instrucciones que hay justo encima.

## Reparto de equipos

- Cada equipo recibe al menos un profesor (clase "Profesor"). Si hay menos profesores que equipos, se reducen los equipos.
- Experiencia: Ninguna=1, Baja=2, Media=3, Federado=4, La Cabra=5. Cada persona va al equipo con menos puntos
  y los tamaños no difieren en más de uno. Los empates son aleatorios: cada vez sale un reparto distinto.
