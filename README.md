# 💕 Para Cinthia — sitio de declaración + cumpleaños

Sitio de **una sola página**, **optimizado para celular** (ella lo verá desde su teléfono).

- **Acto 1** — carta que se quema → confesión → canción → *¿quieres ser mi novia?* → sí: rosa que florece, fotos, playlist, poemas
- **Acto 2** — candado con contador al **13 de diciembre** (00:00, hora Bogotá) → carta de cumpleaños

## ▶ Cómo verlo

```bash
cd para-oli
python3 -m http.server 8123
# localhost:8123 — para celular: abre la IP de tu máquina en la misma red
```

- **Probar el acto 2 sin esperar al 13:** `?ver=2`
- **Probar como primera visita:** `?fresh=1`
- **Entrada directa al candado:** `#cumple`

## 🎵 Canciones cargadas (13)

| Slot | Canción | Archivo |
|---|---|---|
| Carta (acto 1) | De la noche a la mañana — Elefante | `cancion-1.mp3` |
| Rosa (tras el sí) | Die With A Smile — Lady Gaga, Bruno Mars | `p11.mp3` |
| Cumpleaños | Fix You — Coldplay | `p12.mp3` |
| Playlist (13) | Rock with You, Butterflies, Tutto per me, Limón y Sal, Bonsai, Todo Lo Que Quiero, Chachachá, Those Eyes, From the Start, Convéncete, Die With A Smile, Fix You, Elefante | `p1.mp3`…`p12.mp3`, `cancion-1.mp3` |

**Para cambiar una canción de slot:** edita el `src` del `<audio>` en `index.html`
(`song2` = rosa, `song3` = cumpleaños).

## 📷 Imágenes conectadas

- `avatar-el.jpg` / `avatar-ella.jpg` — sus avatares de WhatsApp (pareja anime)
- `foto-1.jpg` … `foto-4.jpg` — galería (reemplázalos manteniendo el nombre)

## 📱 Móvil — qué se optimizó

- Alturas `dvh` (barra de direcciones de iOS/Android), `touch-action` sin zoom fantasma
- Prefijos `-webkit-backdrop-filter` para Safari
- Textos de poemas/carta legibles, botones a ancho completo
- Flor con ~40 % menos partículas en pantallas <480 px (mantiene 60 fps)
- Corazón con tipografía agrandada (se ve bien al reducirse a 360 px)
- Las canciones **solo se descargan al tocar play** (la página carga ligera: ~700 KB)
- Compatible con Chrome/Safari de Android e iPhone (mp3 universal)

## 🧪 Prueba automatizada

```bash
node ../smoke-test.js              # desktop
VW=390 VH=740 node ../smoke-test.js  # celular
```

15 chequeos: carga, quema completa, flor dentro de canvas, frases repartidas, contador.

## 🚀 Publicar como link (gratis)

1. **Netlify Drop** → arrastra la carpeta → link listo
2. **GitHub Pages** / **Vercel** → igual que cualquier sitio estático

> ⚠️ La carpeta pesa ~52 MB (por las canciones). Netlify y GitHub Pages lo aceptan sin problema.

## 🧠 Progreso sin repetir el acto 1

- `localStorage` guarda si dijo que sí y hasta dónde llegó → al volver ofrece
  *"🎂 Ir al regalo / ✨ Continuar / 🔄 Empezar de cero"*
- Puntos de navegación (ocultos en celular: se hace scroll)
- El candado está al final; el 13 se abre solo al entrar

## ✏️ Personalizar

- Textos: todo en `index.html`
- Fecha de desbloqueo: `app.js` → `UNLOCK_AT`
- Colores: variables al inicio de `style.css`

## 🎁 Regalos nuevos del acto 2 (act. dic)

Tres secciones se abren **junto con el candado** (13 dic, o `?ver=2` en preview):

| Sección | Qué es | Archivos nuevos |
|---|---|---|
| `#estrellas` — "Tú y Yo" | corazón de partículas + ECG + **"Jefferson & Cinthia"** ✅ | — (va en index/css/js) |
| `#ramo` — video ASCII | rosa → corazón → flor en caracteres, **36 s · 720p · 9.4 MB** | `ramo.mp4` |
| `#flor` — flor con frases | GIF con5 frases rotativas + música por botón | `flor.gif`, `flor.mp3` |

- El video se generó con `render.py` (tu script, ajustado:720p, escribe frame a frame para no estallar la RAM, muestreo545 frames).
- Carta de cumpleaños: texto de Jefferson (con erratas corregidas: "muto"→"mucho", "eles la mejol"→"eres la mejor").
- La música de la flor va por **botón** (los celulares bloquean audio automático).
- **Subida GitHub:** reemplazar `index.html`, `style.css`, `app.js` (zip `01-codigo`) y añadir `ramo.mp4`, `flor.gif`, `flor.mp3` (zip `04-regalo`).
