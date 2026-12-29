# Valdemora: La Última Guardia

Juego de defensa de torres en 2D para el navegador. Un portal se abrió y la Horda
del Abismo marcha sobre el reino de Valdemora; solo resiste lo que queda de la
guardia real. Además de construir torres, el jugador mueve a cuatro héroes por el
mapa, cada uno con su rol y sus habilidades: Sir Bruno, el Escudo (guerrero), Lira
de los Robles (arquera), Maese Orlan (mago) y Grajo, el Sanador (soporte).

**Jugar:** https://kanoso.github.io/tiendi-defense/

## Cómo se juega

- Elige una dificultad y un mapa. Ganar un mapa abre el siguiente.
- Construye torres en los círculos con `+` y ubica a tus héroes.
- Inicia cada oleada. Si un enemigo llega a la salida, pierdes vidas.
- La campaña tiene diez mapas. Los dos penúltimos, Dunas Malditas y Bosque
  Marchito, suman dos torres propias (Fuego y Sísmica), santuarios que curan a
  los héroes cercanos y nidos que solo un héroe puede destruir.
- Las estrellas que ganas sirven para mejorar a los héroes de forma permanente.
- Un héroe en rango 3 puede desbloquear sus dos **talentos** por 6 estrellas y
  usar uno de ellos. Cambiar de uno a otro entre partidas es gratis.
- En el modo **Sin fin** las oleadas no terminan: cuenta el puntaje, y se guarda
  el récord de cada mapa.

| Acción | Control |
|---|---|
| Abrir un mapa desde el menú | Teclas `1` a `9` y `0` para el décimo, o clic en su tarjeta |
| Ver los talentos desde el menú | Tecla `T` o el botón en la tarjeta del héroe. Dentro: flechas para cambiar de héroe, `Enter` para desbloquear, `1` y `2` para elegir, `Esc` para cerrar |
| Elegir héroe | Teclas `1` a `4` o clic sobre él |
| Mover héroe | Clic en el mapa |
| Habilidades | `Q` y `W` |
| Construir, mejorar o vender una torre | Clic en un círculo con `+` o en la torre |
| Iniciar oleada | `Espacio` |
| Velocidad x2 | `F` |
| Pausa | `P` |
| Silenciar | `M` |

También se juega solo con toques: cada acción tiene un botón en pantalla, y las
habilidades están en la tarjeta de cada héroe. En el teléfono, en horizontal.

| Héroe | Talentos (se usa uno) |
|---|---|
| Sir Bruno | **Muralla:** frena a 3 enemigos en lugar de 2 · **Espinas:** devuelve el 50 % de cada golpe a quien lo da; la armadura no lo reduce, la resistencia mágica y los escudos sí |
| Lira | **Ojo de halcón:** 15 % más de alcance · **Flecha perforante:** sus disparos ignoran la armadura |
| Maese Orlan | **Brasas:** el Meteoro deja el suelo ardiendo 4 segundos · **Sobrecarga:** sus disparos saltan a un enemigo más |
| Grajo | **Bendición:** las torres cercanas disparan un 12 % más rápido mientras está en pie · **Segunda vida:** los héroes caídos vuelven un 50 % antes |

En cooperativo no se usan ni los rangos ni los talentos: todos juegan con los
mismos héroes.

## Desarrollo

Requiere Node 22 o superior.

```
npm install
npm run dev
```

| Comando | Qué hace |
|---|---|
| `npm run dev` | Abre el juego en el navegador con recarga automática |
| `npm test` | Pruebas de la lógica |
| `npm run e2e` | Pruebas en un navegador real (Chromium) |
| `npm run e2e:webkit` | Las mismas pruebas en WebKit, el motor de Safari. En Windows falla la de carga de sonidos, porque esa versión de WebKit no trae audio |
| `npm run balance` | Simula partidas con jugadores automáticos: hasta dónde llegan y cuánto cuesta cada tick. `npm run balance -- talents` compara solo los talentos (`BALANCE_DIFFICULTY=inferno` lo mide en esa dificultad), y `BALANCE_MAP=meadow` limita cualquiera a un mapa |
| `npm run build` | Genera la versión para publicar en `dist/` |
| `npm run server` | Construye el juego y arranca el servidor del cooperativo, que también sirve el juego, en el puerto 8787 |

Cada cambio en la rama `main` se publica solo en GitHub Pages, siempre que las
pruebas de la lógica pasen.

## Cooperativo

De 2 a 4 jugadores defienden el mismo mapa, cada uno con una parte de los
héroes. Necesita un servidor: el botón «Cooperativo» del menú solo aparece
cuando hay uno que responde. El sitio público usa el servidor indicado en
`VITE_COOP_SERVER` al construirlo (ver `.github/workflows/deploy.yml`), que
debe incluir el dominio del sitio en `ALLOWED_ORIGINS`.

Para jugarlo en una red local:

```
npm run server
```

y cada jugador abre `http://<dirección de esa máquina>:8787`. Uno crea la sala
y comparte el código de 4 letras. En la sala cada uno elige sus héroes; los que
nadie elija se reparten al empezar, y la partida empieza cuando todos están
listos. Durante el juego, «¡Ayuda!» y «Voy yo» (o las teclas H y V, donde esté
el puntero) marcan un punto del mapa para los demás. Si se corta la conexión o
se recarga la página, el juego vuelve solo a la misma partida.
«Salir» (dos toques seguidos, o Enter dos veces) deja la partida y vuelve al
menú; los demás siguen jugando.

Con Docker, después de `npm run build` y `npm run build:server`:

```
docker compose -f deploy/docker-compose.yml up -d --build
```

`HOST_PORT` cambia el puerto. `npm run e2e` prueba el cooperativo con dos
navegadores contra un servidor local; `COOP_SERVER=http://host:puerto` apunta
esas pruebas a un servidor que ya esté en marcha.

Todos los jugadores simulan la misma partida: el servidor solo reparte las
órdenes por turnos y guarda una copia de referencia, que envía completa si
alguien se desvía o vuelve tras perder la conexión.

## Guardar el avance

Con el servidor en marcha, «Guardar avance» en el menú ofrece dos formas:
**entrar con Google** (si el servidor tiene `GOOGLE_CLIENT_ID`) o un código de
jugador. Con Google, el servidor verifica la firma del token con las claves
públicas de Google y entrega una sesión propia; del lado de Google solo guarda
un hash de su identificador, nunca el email ni el nombre. Entrar con Google en
un dispositivo que usaba un código suma ese avance a la cuenta.

Para activarlo hace falta un ID de cliente OAuth de tipo «Aplicación web» en
Google Cloud, con los dominios del juego como orígenes de JavaScript
autorizados, y pasarlo al servidor en `GOOGLE_CLIENT_ID`.

Cada vez que termina una oleada, la partida queda guardada: el menú ofrece
«Continuar» (o la tecla C) para retomarla desde ahí, y con una cuenta también
desde otro dispositivo, siempre la más reciente. Salir a mitad de una oleada
vuelve al principio de esa oleada. Al ganar o perder deja de ofrecerse. Las
partidas cooperativas no se guardan así.

El código de jugador (como `KXT4-9QPM`) guarda estrellas, rangos, talentos y
récords sin pedir nombre ni email. Escribiendo ese código en otro dispositivo, el
avance de los dos se une: de cada cosa queda lo mejor, y de los talentos la
última elección. Cada partida ganada se guarda sola.

El servidor guarda las cuentas en `DATA_DIR` (con Docker, en el volumen
`progress`), un archivo por cuenta nombrado con un hash del código: el código
mismo nunca se escribe en disco. Los códigos que no existen cuentan como
intentos fallidos, y tras varios seguidos el servidor hace esperar.

El servidor descarta las estrellas y los récords de mapas que no conoce. Por eso,
al agregar un mapa hay que actualizar primero el servidor y después publicar el
sitio: con el servidor viejo, el avance en el mapa nuevo queda solo en el
dispositivo hasta que se actualice.

## Cómo está armado

Phaser 3, TypeScript y Vite. La lógica del juego vive en `src/core/` como
funciones puras y deterministas, separadas del motor gráfico: Phaser solo dibuja
el estado y convierte lo que hace el jugador en comandos. Los valores de balance
están en `src/data/`.

El alcance, las fases y el avance están en [`DOCS/ALCANCE.md`](DOCS/ALCANCE.md).

## Créditos

Los sonidos y el terreno son de [Kenney](https://www.kenney.nl); los héroes y los
enemigos animados, de [0x72](https://0x72.itch.io/dungeontileset-ii). Todo con
licencia CC0. El detalle está en [`public/assets/CREDITS.md`](public/assets/CREDITS.md).
