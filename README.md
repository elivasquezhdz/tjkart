# TJ Kart

Carreras en pixel art por Tijuana. Dos juegos en la misma pista de la Zona Centro: **Gran Premio de la Revu**, con monoplazas, y **TJ Kart**, con poderes y trampas.

## TJ Kart

Al abrir se elige entre el Gran Premio y TJ Kart; los dos usan la misma pista. En TJ Kart hay ocho pilotos, y se maneja con flechas o WASD, Espacio (brincar y derrapar) y Shift o E (usar el poder).

- Poderes, en las piñatas: taco, orden de tacos, churro, salsa, sombrero, burro-cebra y piñata. A los de atrás les tocan los más fuertes.
- Trampas: burros-cebra que cruzan, baches y topes (se brincan). Los sarapes dan turbo.
- Reglas en `gp/kart.js` (sin DOM), pilotos en `gp/karts.js`, dibujo en `gp/kartdraw.js`. Prueba: `node tools/test-kart.mjs`.

## Jugar

```bash
python3 -m http.server 8080
```

Abre <http://localhost:8080/>. No hay nada que instalar ni compilar.

| | Teclado | Control | Táctil |
| --- | --- | --- | --- |
| Dirección | Flechas o A / D | Palanca izquierda | Mantener un lado de la pantalla, o inclinar |
| Acelerar / frenar | Arriba / Abajo o W / S | RT / LT | Acelera solo / deslizar abajo y mantener, o tocar los dos lados |
| DRS | Espacio | A | Deslizar hacia arriba |
| Kart: derrapar / poder | Espacio / Shift o E | A / X | Deslizar abajo y mantener / deslizar arriba |
| Pausa / sonido | P / M | Start | Botón de pausa |

En el celular, **Manejo** cambia entre Toques, Inclinar y Botones (`gp/touch.js`).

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

El circuito es de fantasía, pero lo que lo rodea sale del mapa: los edificios de la Revolución y la Constitución (frente, altura y giro, sin nombres de negocios) son de OpenStreetMap y Overture Maps, y el relieve y el horizonte de Terrain Tiles (Mapzen/AWS). La altura se mide sobre el eje real de cada avenida: la Revu sube de 23 a 36 m entre la 1ra y la 10ma, y la Constitución de 23 a 40. Las cuadras miden casi lo mismo que en la realidad; lo ancho está estirado, y las curvas y la Torre se inventaron. Los huecos del mapa se rellenan con locales plausibles.

`tools/fachadas.json` y `gp/data/` son bases derivadas de © OpenStreetMap contributors, bajo ODbL: los créditos deben quedar a la vista. Para volver a bajarlas (`pip install pyarrow shapely`):

```bash
python3 tools/bake-overture.py
```

 Las tipografías Barlow Condensed e Inter tienen licencia OFL.
