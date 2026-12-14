mod equipos;

use axum::{extract::State, http::StatusCode, routing::get, Json, Router};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sqlx::{postgres::PgPoolOptions, PgPool};
use std::env;
use tower_http::services::ServeDir;

pub const PROFESOR: &str = "Profesor";
pub const CLASES: [&str; 7] = [
    "1º FPBI", "2º FPBI", "1º SMR", "2º SMR", "1º DAM", "2º DAM", PROFESOR,
];
// Orden de menos a más experiencia
pub const EXPERIENCIAS: [&str; 5] = ["Ninguna", "Baja", "Media", "Federado", "La Cabra"];

type ApiError = (StatusCode, Json<Value>);

fn error(status: StatusCode, mensaje: &str) -> ApiError {
    (status, Json(json!({ "error": mensaje })))
}

// `jugador` es la experiencia futbolística (se mantiene el nombre de la app original).
#[derive(Deserialize)]
struct NuevoRegistro {
    #[serde(default)]
    nombre: String,
    #[serde(default)]
    apellido: String,
    #[serde(default)]
    clase: String,
    #[serde(default)]
    jugador: String,
}

#[derive(Serialize, sqlx::FromRow)]
struct Registro {
    id: i64,
    nombre: String,
    apellido: String,
    clase: String,
    jugador: String,
    creado_en: String,
}

// GET /api/health
async fn health(State(pool): State<PgPool>) -> (StatusCode, Json<Value>) {
    match sqlx::query("SELECT 1").execute(&pool).await {
        Ok(_) => (StatusCode::OK, Json(json!({ "ok": true }))),
        Err(_) => (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({ "ok": false }))),
    }
}

// GET /api/registros
async fn listar(State(pool): State<PgPool>) -> Result<Json<Vec<Registro>>, ApiError> {
    sqlx::query_as::<_, Registro>(
        "SELECT id, nombre, apellido, clase, jugador, creado_en::text AS creado_en
         FROM registros ORDER BY id DESC",
    )
    .fetch_all(&pool)
    .await
    .map(Json)
    .map_err(|e| {
        eprintln!("Error al listar registros: {e}");
        error(StatusCode::INTERNAL_SERVER_ERROR, "Error al leer la base de datos")
    })
}

// POST /api/registros
async fn crear(
    State(pool): State<PgPool>,
    Json(datos): Json<NuevoRegistro>,
) -> Result<(StatusCode, Json<Registro>), ApiError> {
    let nombre = datos.nombre.trim();
    let apellido = datos.apellido.trim();
    let clase = datos.clase.trim();
    let jugador = datos.jugador.trim();

    if nombre.is_empty() || apellido.is_empty() || clase.is_empty() || jugador.is_empty() {
        return Err(error(StatusCode::BAD_REQUEST, "Todos los campos son obligatorios"));
    }
    if nombre.chars().count() > 100 || apellido.chars().count() > 100 {
        return Err(error(
            StatusCode::BAD_REQUEST,
            "El nombre y el apellido admiten 100 caracteres como máximo",
        ));
    }
    if !CLASES.contains(&clase) || !EXPERIENCIAS.contains(&jugador) {
        return Err(error(StatusCode::BAD_REQUEST, "Clase o experiencia no válidas"));
    }

    let fila = sqlx::query_as::<_, Registro>(
        "INSERT INTO registros (nombre, apellido, clase, jugador)
         VALUES ($1, $2, $3, $4)
         RETURNING id, nombre, apellido, clase, jugador, creado_en::text AS creado_en",
    )
    .bind(nombre)
    .bind(apellido)
    .bind(clase)
    .bind(jugador)
    .fetch_one(&pool)
    .await
    .map_err(|e| {
        eprintln!("Error al insertar: {e}");
        error(StatusCode::INTERNAL_SERVER_ERROR, "No se pudieron guardar los datos")
    })?;

    Ok((StatusCode::CREATED, Json(fila)))
}

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();
    let database_url = env::var("DATABASE_URL").expect("Falta la variable DATABASE_URL");
    let puerto: u16 = env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(3000);

    let pool = PgPoolOptions::new()
        .max_connections(5)
        .connect(&database_url)
        .await
        .expect("No se pudo conectar a Neon");

    // Misma tabla que la versión Node, para reutilizar los datos existentes
    sqlx::query(
        "CREATE TABLE IF NOT EXISTS registros (
            id        BIGSERIAL PRIMARY KEY,
            nombre    VARCHAR(100) NOT NULL,
            apellido  VARCHAR(100) NOT NULL,
            clase     VARCHAR(50)  NOT NULL,
            jugador   VARCHAR(50)  NOT NULL,
            creado_en TIMESTAMPTZ  NOT NULL DEFAULT NOW()
        )",
    )
    .execute(&pool)
    .await
    .expect("No se pudo crear la tabla");

    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/registros", get(listar).post(crear))
        .route("/equipos", get(equipos::ver_equipos))
        // Todo lo demás (index.html, style.css, app.js, mazito.png, vídeo...) sale de ./static
        .fallback_service(ServeDir::new("static"))
        .with_state(pool);

    let listener = tokio::net::TcpListener::bind(("0.0.0.0", puerto))
        .await
        .expect("No se pudo abrir el puerto");
    println!("Servidor en http://localhost:{puerto}");
    axum::serve(listener, app).await.unwrap();
}
