# TJ Kart

Carreras en pixel art por Tijuana. Primer juego: **Gran Premio de la Revu**, monoplazas por la Zona Centro. Después viene la carrera de karts.

## Jugar

```bash
python3 -m http.server 8080
```

Abre <http://localhost:8080/>. No hay nada que instalar ni compilar.

| | Teclado | Control | Táctil |
| --- | --- | --- | --- |
| Dirección | Flechas o A / D | Palanca izquierda | Botones de la izquierda |
| Acelerar / frenar | Arriba / Abajo o W / S | RT / LT | Acelera solo / Freno |
| DRS | Espacio | A | DRS |
| Pausa / sonido | P / M | Start | Botón de pausa |

El DRS se abre en la Revu, de la 3ra a la 9na, desde la vuelta 2 y a menos de un segundo del de adelante.

## Cómo está hecho

- `gp/engine/`: el motor de [Pixel Path](https://github.com/jonwheatley/pixel-path) (MIT, Jon Wheatley), adaptado a un circuito cerrado.
- `gp/race.js`: física, rivales, vueltas y DRS, sin DOM. `gp/cars.js`: modelo 3D pequeño convertido en sprites. `gp/audio.js`: sonido sintetizado. `gp/main.js`: controles y pantallas.
- `gp/data/` y `gp/art/` se generan:

```bash
node tools/make-track.mjs
```

```bash
node tools/make-art.mjs
```

```bash
node tools/test-race.mjs
```

El trazado es de fantasía y no está a escala. El relieve y el horizonte son reales (Terrain Tiles, Mapzen/AWS). Los edificios son inventados. Las tipografías Barlow Condensed e Inter tienen licencia OFL.
