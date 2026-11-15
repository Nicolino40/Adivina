# 🎵 Adiviná la Canción, versión web (YouTube / YouTube Music)

Igual que el juego de la PC, pero funciona en internet, desde cualquier lugar, y sin Spotify:
- El **anfitrión** abre `/host` en una compu, crea una sala con código (por ejemplo `PVBK`) y pega una playlist de YouTube o YouTube Music.
- Los **amigos** escanean el QR o entran a la página, ponen el código y su nombre, y usan el celu como pulsador.
- Varios grupos pueden jugar al mismo tiempo, cada uno en su sala.

Mantiene todo lo de la versión de la PC: líder ⭐, Sin límite, errar resta, ½ punto por artista, pantalla completa, teclas, pantalla del celu siempre prendida.

---

## Publicarlo gratis en internet (una sola vez, unos 10 minutos)

### Paso 1: Subir el código a GitHub
1. Creá una cuenta gratis en https://github.com (si ya tenés, iniciá sesión).
2. Arriba a la derecha: **+ → New repository**.
   - Repository name: `adivina-la-cancion`
   - Dejalo en **Public** (o Private, las dos funcionan).
   - Tocá **Create repository**.
3. En la página que aparece, tocá el link **"uploading an existing file"**.
4. Arrastrá **todo lo que hay dentro** de la carpeta `adivina-web` (no la carpeta en sí):
   `server.js`, `package.json`, `render.yaml`, `LEEME.md`, `.gitignore` y la carpeta `public` entera.
   - Si `.gitignore` no aparece (está oculto), no pasa nada.
5. Abajo, tocá **Commit changes**.

### Paso 2: Publicarlo en Render
1. Entrá a https://render.com y tocá **Get Started**. Registrate con **GitHub** (es lo más fácil). No pide tarjeta.
2. Tocá **+ New → Web Service**.
3. Elegí **GitHub** como fuente y dale permiso para ver el repositorio `adivina-la-cancion`. Seleccionalo y tocá **Connect**.
4. Completá:
   - **Name:** `adivina-la-cancion` (o el nombre que quieras; va a ser parte de la dirección)
   - **Language:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
   - **Instance Type:** **Free**
5. Tocá **Deploy Web Service** y esperá 2 o 3 minutos, hasta que diga **Live** ✅.
6. Arriba aparece tu dirección, algo como `https://adivina-la-cancion.onrender.com`.

**Para jugar:** el anfitrión entra a `https://TU-DIRECCION.onrender.com/host`. Los demás escanean el QR que aparece.

> ⏰ Como es gratis, Render "duerme" la página si nadie la usa por 15 minutos. La primera vez que entrás puede tardar unos 30 a 60 segundos en despertar. Mientras la sala está abierta se mantiene despierta sola.

### Actualizar el juego más adelante
Si te paso una versión nueva: en GitHub entrás al repositorio → **Add file → Upload files** → arrastrás los archivos nuevos → **Commit changes**. Render se actualiza solo en 2 o 3 minutos.

---

## Cómo se juega
1. Anfitrión: abrí `/host` **en una compu** (en el celu del anfitrión el sonido puede no arrancar solo).
2. Pegá el link de una playlist (en YouTube o YouTube Music: **Compartir → Copiar enlace**) y tocá **Cargar**.
3. Los amigos entran con el QR o el código.
4. **Espacio** (o "Nueva canción"): se prepara el tema en silencio, se saltean los anuncios y suenan los primeros segundos.

| Botón | Tecla | Qué hace |
|---|---|---|
| ▶ Nueva canción | Espacio | Canción al azar de la playlist |
| 🔁 Repetir | R | Repite el fragmento desde el principio |
| ➕ Un poco más | M | Sigue desde donde quedó |
| ✅ Correcto | C | +1 al que tocó primero y destapa el video |
| 🎤 ½ Artista | A | +½ si solo sabía el artista (si está activada la opción) |
| ❌ Incorrecto | X | Queda afuera esta ronda (y resta 1 si está activado) |
| 👀 Revelar | V | Nadie la sabe: muestra la canción |
| 🎶 Escuchar / pausar | P | Escuchar el tema entero |

**Opciones:** duración (1 a 10 s o Sin límite), errar resta 1 punto, medio punto por artista, **tapar el video** y volumen.

## Consejos y problemas comunes
- **Usá playlists de YouTube Music** (`music.youtube.com/playlist?list=...`): los temas son la versión de audio, arrancan directo y sin intros de videoclip.
- **Publicidades:** el juego espera en silencio a que termine el anuncio antes de pasar el fragmento. Si el anfitrión tiene **YouTube Premium** iniciado en ese navegador, no hay anuncios y todo es más rápido.
- **"YouTube no devolvió canciones":** la playlist tiene que ser **Pública** o **No listada**. Las privadas y los "Mix" automáticos de YouTube no andan.
- **Se saltea algún tema:** algunos videos no se pueden reproducir fuera de YouTube; el juego los saltea solo.
- **Tapar el video** va en contra de las reglas de YouTube para reproductores insertados. Está pensado para jugar entre amigos; no lo promociones como app pública.
- **Probarlo en tu PC sin publicarlo:** con Node instalado, en la carpeta `adivina-web` ejecutá `npm install` y después `npm start`, y entrá a `http://localhost:3000/host`. Los celus tienen que estar en el mismo Wi-Fi y entrar con la IP de la PC.
