import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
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
    <main id="center">
      <h1>Registro de partido</h1>
      <form className="formulario" onSubmit={handleSubmit}>
        <label className="campo">
          <span>Nombre</span>
          <input
            type="text"
            name="nombre"
            value={formulario.nombre}
            onChange={handleChange}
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
            required
          />
        </label>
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
        <button type="submit" disabled={enviando}>
          {enviando ? 'Guardando...' : 'Guardar'}
        </button>
        {mensaje && <p className="mensaje ok">{mensaje}</p>}
        {error && <p className="mensaje error">{error}</p>}
      </form>
    </main>
  );
}

export default App;
