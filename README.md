<h1 align="center">Isla 3D · WebGPU</h1>

<p align="center">
  Isla tropical procedural en el navegador con <b>Three.js WebGPU</b> y <b>TSL</b>:
  iglesia en cruz, casa con habitación, faro visitable y una mujer 3D que habla y camina.
</p>

<p align="center">
  <img src="docs/img/captura-1.png" alt="Vista aérea de la isla con la iglesia" width="820" />
</p>

<p align="center">
  <img src="docs/img/captura-2.png" alt="Interior de la iglesia con el Cristo de Velázquez" width="49%" />
  <img src="docs/img/captura-3.png" alt="La isla de noche con el faro encendido" width="49%" />
</p>

---

## Qué incluye

- **Isla procedural**: terreno, océano animado, playa, palmeras, rocas, arbustos, hierba instanciada, gaviotas, peces, cangrejos y un charco.
- **Cielo y luz**: HDRI de día, ciclo de hora (amanecer, día, atardecer, noche), luces interiores y sombras.
- **Iglesia en cruz latina**: nave, crucero con brazos, ábside, torres, vidrieras, bancos, altar, velas, canto gregoriano y cuadros (Virgen, San José y Cristo de Velázquez). Se puede **entrar y salir**.
- **Casa**: porche con tejadillo, habitación anexa con cama y pared frontal de cristal, puerta que se abre, techos, humo en la chimenea y **TV 3D** junto a la entrada que reproduce un vídeo de YouTube (play, pausa y ±10 s). Se puede **entrar y salir**.
- **Faro**: torre a franjas, linterna con haz giratorio, y un **interior** con suelo, escalera de caracol, puerta y luz. Se puede **entrar y salir**.
- **Mujer 3D** basada en [hmthanh/3d-human-model](https://github.com/hmthanh/3d-human-model): poses procedurales de reposo, caminar y hablar.
  - **Voz**: micrófono (reconocimiento en español) o texto, y respuesta hablada con TTS.
  - **Cerebro**: Qwen4 local a través de un **MCP local** (`/mcp`) que decide si la mujer camina, habla o se queda quieta.
- **Física del jugador**: gravedad, salto y colisiones con el terreno, el mar, las paredes de los edificios y el mobiliario interior.

## Controles

| Tecla | Acción |
| --- | --- |
| `W` o `Z` | Avanzar (sube y baja colinas con la gravedad) |
| `S` | Retroceder |
| `A` o `Q` | Ir a la izquierda |
| `D` | Ir a la derecha |
| `←` `→` | Girar la cámara |
| `↑` `↓` | Inclinar la cámara |
| `Espacio` | Saltar |
| `E` | Abrir / cerrar la puerta de la casa |
| `I` | Entrar / salir de la iglesia |
| `P` | Salpicar el charco |
| `T` | Abrir / cerrar el reproductor de la TV |
| Ratón | Orbitar la cámara |

Botones en pantalla: pausa, hora del día, sonido, cámara libre/paseo, casa, iglesia, charco, **Casa: entrar**, **Faro: entrar**, **TV: ver** y el panel de la mujer (**Hablar** o escribir).

## Requisitos

- Node.js 18+ y npm.
- Navegador con **WebGPU** (Chrome o Edge actuales).
- Opcional para la mujer:
  - **PolyStrata** escuchando en `http://127.0.0.1:8081` con un modelo Qwen4 cargado (por defecto `qwen4-vision`).
  - El **MCP local** incluido en `server/mcp-server.mjs` (puerto `8765`).

## Arranque

```bash
npm install
npm run dev        # http://localhost:5173
```

O bien, todo en uno (arranca el MCP local si no está activo):

```bash
./run.sh           # desarrollo en http://localhost:5173
./run.sh build     # compila a dist/ y sirve la vista previa en http://localhost:4173
```

El servidor MCP local se puede lanzar por separado:

```bash
npm run mcp        # http://127.0.0.1:8765/mcp
```

Vite hace de proxy de `/mcp` hacia `127.0.0.1:8765`, así que la web puede hablar con el MCP sin abrir otro puerto.

### Variables del MCP local

| Variable | Valor por defecto | Descripción |
| --- | --- | --- |
| `MCP_PORT` | `8765` | Puerto del servidor MCP |
| `POLYSTRATA_URL` | `http://127.0.0.1:8081` | API local de PolyStrata (compatible OpenAI) |
| `QWEN_MODEL` | `qwen4-vision` | Modelo Qwen4 a usar |

La herramienta MCP `decidir` recibe el texto del usuario y el estado de la mujer, consulta a Qwen4 y devuelve un JSON con `action` (`walk` / `talk` / `idle`), `target` (`casa`, `iglesia`, `faro`, `centro`) y `reply`.

## Arquitectura

Arquitectura hexagonal: el dominio no conoce Three.js ni el navegador.

```
src/
  domain/           Entidades y servicios puros (sin Three.js)
    services/       CollisionWorld.js, PlayerPhysics.js
    value-objects/  WorldConfig.js, Palette.js
  application/      Directores y planificadores (WorldDirector, placers, EventBus)
  infrastructure/   Adaptadores
    webgpu/         Motor WebGPU, rig de luces y sistemas (Terrain, Ocean, House, Cathedral, Lighthouse, WomanAvatar…)
    webgpu/systems/ Geometrías procedurales (houseGeometry.js, cathedralGeometry.js…)
    input/          OrbitCameraControls.js
    ui/             OverlayControls.js, HouseTv.js, WomanVoice.js
    ai/             LocalMcpClient.js
    audio/          AmbientAudio.js, ChurchAudio.js
    assets/         Texturas y HDRI
  main.js           Raíz de composición
server/
  mcp-server.mjs    Servidor MCP local (Streamable HTTP / JSON-RPC) + prompt a Qwen4
public/assets/      Modelo GLB, texturas, HDRI, cuadros, música y vídeo de YouTube
docs/img/           Capturas del README
```

Principios del proyecto:

- Geometría **procedural** (sin modelos externos para edificios ni naturaleza).
- Colores centralizados en `Palette`.
- Materiales con **TSL** (`MeshStandardNodeMaterial`, nodos de color y ruido).
- Física en el dominio (`CollisionWorld`, `PlayerPhysics`) reutilizada por la mujer y por la cámara.

## La TV de YouTube

La TV de la casa usa la **YouTube IFrame API** con la lista:

`https://www.youtube.com/watch?v=teyObSFHQdw&list=PLrz4qRZvOrv2vfL2IAdlCGENpb1ptid8pc`

Se abre haciendo clic en la TV 3D, con el botón **TV: ver** o con la tecla `T`. El panel permite reproducir, pausar, retroceder o avanzar 10 segundos y cerrar.

## Créditos y licencias

- **Modelo humano**: `TranThiNgocTham.glb` de [hmthanh/3d-human-model](https://github.com/hmthanh/3d-human-model), copiado en `public/assets/human/woman.glb`.
- **Texturas e iluminación**: [Poly Haven](https://polyhaven.com) (arena, hierba, roca, piedra, madera y HDRI `sky_day_1k.hdr`).
- **Cuadros**: imágenes de la Virgen María, San José y el Cristo de Velázquez incluidas en `public/assets/church/`.
- **Música**: cantos gregorianos en `public/assets/audio/church/`.
- **Motor**: [Three.js](https://threejs.org) (WebGPU + TSL) y [Vite](https://vite.dev).
- **Vídeo**: YouTube (contenido de su autor).
