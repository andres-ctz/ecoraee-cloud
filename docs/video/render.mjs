// Renderiza ecoraee_video.html a MP4 cuadro a cuadro (determinista).
//
// Requisitos: Node 20+, Chromium de Playwright, ffmpeg y `npm install` en frontend/ (GSAP).
// Uso:
//   node docs/video/render.mjs                          -> docs/video/salida/ecoraee_cloud.mp4
//   node docs/video/render.mjs --fotos 3,12,22          -> fotogramas PNG sueltos para revisar
//   node docs/video/render.mjs --salida /ruta/video.mp4 --fps 30
// Si playwright-core no está en node_modules, indicar su ruta con PLAYWRIGHT_CORE=/ruta/playwright-core.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opcion = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };

const FPS = Number(opcion("fps", 30));
const salida = resolve(opcion("salida", join(aqui, "salida", "ecoraee_cloud.mp4")));
const fotos = opcion("fotos", null);
const musica = !args.includes("--sin-musica");

const { chromium } = await import(process.env.PLAYWRIGHT_CORE
  ? pathToFileURL(join(process.env.PLAYWRIGHT_CORE, "index.mjs")).href
  : "playwright-core");

const navegador = await chromium.launch({ args: ["--allow-file-access-from-files", "--force-color-profile=srgb"] });
const pagina = await navegador.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
pagina.on("pageerror", (e) => console.error("error en la página:", e.message));
await pagina.goto(pathToFileURL(join(aqui, "ecoraee_video.html")).href);
await pagina.evaluate(() => window.LISTO);
const duracion = await pagina.evaluate(() => window.DURACION);

const cuadro = async (t) => {
  await pagina.evaluate((s) => { window.linea.seek(s, false); }, t);
  return pagina.screenshot({ type: "png" });
};

mkdirSync(dirname(salida), { recursive: true });

if (fotos) {
  const { writeFileSync } = await import("node:fs");
  for (const t of fotos.split(",").map(Number)) {
    const f = join(dirname(salida), `foto_${String(t).replace(".", "_")}s.png`);
    writeFileSync(f, await cuadro(t));
    console.log(f);
  }
  await navegador.close();
  process.exit(0);
}

const total = Math.round(duracion * FPS);
console.log(`Duración ${duracion.toFixed(2)} s · ${total} cuadros a ${FPS} fps`);

// Música ambiental generada (acorde suave con trémolo lento), sin archivos externos.
const audio = musica ? [
  "-f", "lavfi", "-t", String(duracion), "-i",
  "aevalsrc='0.05*sin(2*PI*220*t)+0.04*sin(2*PI*277.18*t)+0.035*sin(2*PI*329.63*t)+0.025*sin(2*PI*440*t)+0.02*sin(2*PI*110*t)" +
  "|0.05*sin(2*PI*220.6*t)+0.04*sin(2*PI*277.7*t)+0.035*sin(2*PI*330.2*t)+0.025*sin(2*PI*440.8*t)+0.02*sin(2*PI*110.2*t)':s=48000",
] : [];
const filtroAudio = musica ? ["-af",
  `tremolo=f=0.18:d=0.35,lowpass=f=1800,afade=t=in:d=3,afade=t=out:st=${(duracion - 4).toFixed(2)}:d=4,volume=0.9`,
  "-c:a", "aac", "-b:a", "160k", "-shortest"] : [];

// H.264: libx264 si está disponible; si no (p. ej. ffmpeg de Fedora), libopenh264 con bitrate alto.
const { execFileSync } = await import("node:child_process");
const codificadores = execFileSync("ffmpeg", ["-hide_banner", "-encoders"]).toString();
const video = codificadores.includes("libx264")
  ? ["-c:v", "libx264", "-preset", "slow", "-crf", "18"]
  : ["-c:v", "libopenh264", "-b:v", "14M", "-maxrate", "18M"];

const ff = spawn("ffmpeg", [
  "-y", "-loglevel", "error",
  "-f", "image2pipe", "-framerate", String(FPS), "-i", "-",
  ...audio,
  ...video, "-pix_fmt", "yuv420p", "-movflags", "+faststart",
  ...filtroAudio,
  salida,
], { stdio: ["pipe", "inherit", "inherit"] });

let fallo = null;
ff.stdin.on("error", (e) => { fallo = e; });
ff.on("close", (c) => { if (c !== 0) fallo = new Error(`ffmpeg terminó con código ${c}`); });

for (let i = 0; i < total && !fallo; i++) {
  const png = await cuadro(i / FPS);
  if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once("drain", r));
  if (i % (FPS * 5) === 0) console.log(`  ${(i / FPS).toFixed(0)} s / ${duracion.toFixed(0)} s`);
}
if (fallo) { await navegador.close(); console.error(fallo.message); process.exit(1); }
ff.stdin.end();
await new Promise((r, x) => ff.on("close", (c) => (c === 0 ? r() : x(new Error(`ffmpeg terminó con ${c}`)))));
await navegador.close();
console.log(`Listo: ${salida}`);
