// Pantalla de acceso al sistema, en el mismo lenguaje visual de la página principal.
import { useEffect, useRef, useState } from "react";
import { api, setToken } from "../api";
import { Icono, Marca } from "./Iconos";
import { Banda } from "./Anillo";
import "./landing.css";

export default function Acceso({ onLogin, onVolver }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const correo = useRef(null);
  useEffect(() => { correo.current?.focus(); }, []);

  const entrar = async (e) => {
    e.preventDefault();
    setError("");
    setEnviando(true);
    try {
      const r = await api("/auth/login", { method: "POST", form: { username: email, password } });
      setToken(r.access_token);
      onLogin(await api("/auth/me"));
    } catch (err) {
      setError(err.message === "Failed to fetch"
        ? "No se pudo conectar con la API. Verifica que el backend esté en ejecución e inténtalo de nuevo."
        : /incorrect/i.test(err.message)
          ? `${err.message}. Revisa que el correo termine en @demo.local y que uses la contraseña de demostración.`
          : err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="lp acceso">
      <div className="acceso-fondo" aria-hidden="true"><Banda /></div>
      <button className="acceso-volver boton boton-vidrio vidrio" onClick={onVolver}>
        <Icono nombre="izquierda" size={18} />Página principal
      </button>
      <form className="acceso-form vidrio" onSubmit={entrar} noValidate={false}>
        <div className="acceso-marca"><Marca size={40} /><span>EcoRAEE<em>Cloud</em></span></div>
        <h1>Ingresa al sistema</h1>
        <p className="acceso-ayuda">Usa tu correo institucional. En la demostración, los usuarios terminan en <b>@demo.local</b>.</p>
        <label htmlFor="correo">Correo</label>
        <input id="correo" ref={correo} type="email" autoComplete="username" value={email}
          onChange={(e) => setEmail(e.target.value)} required aria-invalid={!!error} />
        <label htmlFor="clave">Contraseña</label>
        <input id="clave" type="password" autoComplete="current-password" value={password}
          onChange={(e) => setPassword(e.target.value)} required aria-invalid={!!error} aria-describedby={error ? "acceso-error" : undefined} />
        {error && <p className="acceso-error" id="acceso-error" role="alert">{error}</p>}
        <button className="boton boton-primario acceso-enviar" disabled={enviando}>
          {enviando ? "Verificando…" : <>Ingresar<Icono nombre="flecha" size={20} /></>}
        </button>
      </form>
    </div>
  );
}
