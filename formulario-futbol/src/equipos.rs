use axum::{
    extract::{Query, State},
    http::StatusCode,
    response::Html,
};
use rand::seq::SliceRandom;
use serde::Deserialize;
use sqlx::PgPool;

use crate::PROFESOR;

// ─────────────────────────── LÓGICA DE REPARTO ───────────────────────────

struct Persona {
    nombre: String,
    apellido: String,
    clase: String,
    experiencia: String,
    nivel: u32, // 1 (Ninguna) ... 5 (La Cabra)
}

impl Persona {
    fn es_profesor(&self) -> bool {
        self.clase == PROFESOR
    }
}

#[derive(Default)]
struct Equipo {
    miembros: Vec<Persona>,
    puntos: u32, // suma de los niveles de todos los miembros
}

impl Equipo {
    fn agregar(&mut self, p: Persona) {
        self.puntos += p.nivel;
        self.miembros.push(p);
    }
}

fn puntos_experiencia(exp: &str) -> u32 {
    match exp {
        "Ninguna" => 1,
        "Baja" | "Poca" => 2,   // "Poca": valor de la versión antigua
        "Media" | "Guti" => 3,  // "Guti": valor de la versión antigua
        "Federado" => 4,
        "La Cabra" | "Messi" => 5, // "Messi": valor de la versión antigua
        _ => 1,
    }
}

/// Reparte las personas en `n` equipos (requiere 1 <= n <= nº de profesores):
///  1. Cada equipo recibe un profesor.
///  2. El resto (alumnos y profesores sobrantes) se ordena de mayor a menor nivel
///     y cada persona va al equipo con menos puntos acumulados.
///  3. Los tamaños nunca difieren en más de 1 persona.
/// Los empates se resuelven al azar, así que cada vez sale un reparto distinto.
fn crear_equipos(personas: Vec<Persona>, n: usize) -> Vec<Equipo> {
    let total = personas.len();
    let base = total / n; // tamaño mínimo de equipo
    let extra = total % n; // cuántos equipos tendrán 1 persona más
    let mut rng = rand::thread_rng();

    let (mut profes, mut resto): (Vec<Persona>, Vec<Persona>) =
        personas.into_iter().partition(|p| p.es_profesor());

    // Un profesor por equipo; los sobrantes pasan al grupo general
    profes.shuffle(&mut rng);
    let sobrantes = profes.split_off(n);
    resto.extend(sobrantes);

    // Mezclar primero y ordenar después (sort estable) => empates aleatorios
    resto.shuffle(&mut rng);
    resto.sort_by(|a, b| b.nivel.cmp(&a.nivel));

    let mut equipos: Vec<Equipo> = (0..n).map(|_| Equipo::default()).collect();
    for (i, p) in profes.into_iter().enumerate() {
        equipos[i].agregar(p);
    }

    let mut extras_usados = 0;
    for p in resto {
        let idx = (0..n)
            .filter(|&i| {
                let t = equipos[i].miembros.len();
                t < base || (t == base && extras_usados < extra)
            })
            .min_by_key(|&i| (equipos[i].puntos, equipos[i].miembros.len()))
            .expect("siempre queda un equipo con hueco");
        if equipos[idx].miembros.len() == base {
            extras_usados += 1;
        }
        equipos[idx].agregar(p);
    }

    // Presentación: profesor primero, luego por nivel descendente
    for e in &mut equipos {
        e.miembros.sort_by(|a, b| {
            b.es_profesor()
                .cmp(&a.es_profesor())
                .then(b.nivel.cmp(&a.nivel))
        });
    }
    equipos
}

// ─────────────────────────── PÁGINA /equipos ───────────────────────────

#[derive(Deserialize)]
pub struct ParamsEquipos {
    equipos: Option<usize>,    // /equipos?equipos=4
    por_equipo: Option<usize>, // /equipos?por_equipo=8 (por defecto 6)
}

const PLANTILLA: &str = r#"<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800;900&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/style.css" />
  <title>Equipos | Fútbol escolar</title>
</head>
<body>
  <main class="pagina-equipos">
    <section class="tarjeta">
      <p class="etiqueta"><span class="etiqueta-linea" aria-hidden="true"></span>Organización</p>
      <h1 class="tarjeta-titulo">Equipos</h1>
      <p class="tarjeta-subtitulo">{{RESUMEN}}</p>
      <hr class="divisor" />
      <form class="barra-equipos" method="get" action="/equipos">
        <label class="campo campo-corto">
          <span>Nº de equipos</span>
          <input type="number" name="equipos" min="1" placeholder="Auto" required />
        </label>
        <button type="submit" class="btn-guardar">Generar</button>
        <a class="btn-enlace" href="/equipos">Repartir de nuevo</a>
      </form>
      {{AVISO}}
    </section>
    {{EQUIPOS}}
  </main>
</body>
</html>"#;

fn escapar(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

fn pagina(resumen: &str, aviso: &str, equipos: &str) -> Html<String> {
    let aviso = if aviso.is_empty() {
        String::new()
    } else {
        format!(r#"<p class="mensaje aviso">{aviso}</p>"#)
    };
    Html(
        PLANTILLA
            .replace("{{RESUMEN}}", resumen)
            .replace("{{AVISO}}", &aviso)
            .replace("{{EQUIPOS}}", equipos),
    )
}

fn render_equipos(equipos: &[Equipo]) -> String {
    let mut html = String::from(r#"<div class="rejilla-equipos">"#);
    for (i, e) in equipos.iter().enumerate() {
        let media = e.puntos as f64 / e.miembros.len() as f64;
        html.push_str(&format!(
            r#"<section class="equipo"><h2>Equipo {}</h2><p class="equipo-meta">{} personas, nivel medio {:.2}</p><ul class="equipo-lista">"#,
            i + 1,
            e.miembros.len(),
            media
        ));
        for p in &e.miembros {
            let clase_li = if p.es_profesor() { r#" class="es-profesor""# } else { "" };
            html.push_str(&format!(
                "<li{}><span class=\"nombre\">{} {}</span><small>{}, {}</small></li>",
                clase_li,
                escapar(&p.nombre),
                escapar(&p.apellido),
                escapar(&p.clase),
                escapar(&p.experiencia)
            ));
        }
        html.push_str("</ul></section>");
    }
    html.push_str("</div>");
    html
}

pub async fn ver_equipos(
    State(pool): State<PgPool>,
    Query(q): Query<ParamsEquipos>,
) -> (StatusCode, Html<String>) {
    let filas = sqlx::query_as::<_, (String, String, String, String)>(
        "SELECT nombre, apellido, clase, jugador FROM registros ORDER BY id",
    )
    .fetch_all(&pool)
    .await;

    let filas = match filas {
        Ok(f) => f,
        Err(e) => {
            eprintln!("Error al leer registros: {e}");
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                pagina("No se pudo leer la base de datos.", "Error al leer la base de datos. Inténtalo de nuevo.", ""),
            );
        }
    };

    let personas: Vec<Persona> = filas
        .into_iter()
        .map(|(nombre, apellido, clase, experiencia)| Persona {
            nivel: puntos_experiencia(&experiencia),
            nombre,
            apellido,
            clase,
            experiencia,
        })
        .collect();

    let total = personas.len();
    let profesores = personas.iter().filter(|p| p.es_profesor()).count();

    if total == 0 {
        return (StatusCode::OK, pagina("Todavía no hay nadie inscrito.", "", ""));
    }
    let resumen = format!("{total} inscritos, {profesores} profesores.");
    if profesores == 0 {
        return (
            StatusCode::OK,
            pagina(
                &resumen,
                "Falta al menos un profesor inscrito (clase «Profesor») para poder formar equipos.",
                "",
            ),
        );
    }

    // Nº de equipos: el pedido, o el necesario para tener ~6 personas por equipo
    let mut n = match q.equipos {
        Some(e) => e.max(1),
        None => {
            let por_equipo = q.por_equipo.unwrap_or(6).max(1);
            (total + por_equipo - 1) / por_equipo
        }
    };

    let mut aviso = String::new();
    if n > profesores {
        aviso = format!(
            "Hay {profesores} profesor(es), así que se forman {profesores} equipo(s) para que cada uno tenga al menos uno."
        );
        n = profesores;
    }

    let equipos = crear_equipos(personas, n);
    let resumen = format!("{resumen} Repartidos en {n} equipos.");
    (StatusCode::OK, pagina(&resumen, &aviso, &render_equipos(&equipos)))
}
