# Créditos de los recursos

## Sprites

Los archivos de `sprites/` provienen de dos paquetes, los dos con licencia
[Creative Commons Zero (CC0)](http://creativecommons.org/publicdomain/zero/1.0/).
Se pueden usar en proyectos personales, educativos y comerciales. El crédito no es
obligatorio; se incluye como agradecimiento.

Uno es de **Kenney** (www.kenney.nl), descargado de OpenGameArt:

- **Tiny Town**: terreno y árboles.
  https://opengameart.org/content/tiny-town

Las torres (`tower-<tipo>-<nivel>.png`) y los estandartes de las ramas
(`banner-<rama>.png` y `banner5-<rama>.png`) están dibujados a mano, píxel a
píxel, con `tools/tower-art.py`, en la paleta de Tiny Town y con el contorno
oscuro de los iconos de Tiny Town y Tiny Dungeon (también de Kenney, CC0:
https://opengameart.org/content/tiny-dungeon). Ni Tiny Town ni Tiny Dungeon traen
la misma torre en varios tamaños: se buscó en los dos (CC0, de su página oficial
en kenney.nl) y no hay variantes. También se probaron las torres de **Spire -
Tower Pack** 1 a 4, de Foozle (CC0), y se descartaron: a la única escala entera
que cabe (1x) tienen el doble del tamaño de las de ahora, tapan el camino y sus
píxeles son la mitad de grandes que los del resto del juego.

Cada tipo de torre tiene su forma y su material, para reconocerla de un vistazo:
la arquería es una caseta de madera con tejado rojo; el cañón, una torre baja y
ancha de piedra oscura con un cañón encima y troneras; el hielo, piedra azulada con
escarcha, carámbanos y cristales; la arcana, piedra violeta bajo una aguja con un
orbe; el fuego, un horno de ladrillo rojo con un cuenco de llamas encima; la
sísmica, piedra ocre bajo un pórtico de madera del que cuelga una gran pesa de
hierro. Cada nivel la agranda y le da mejor material y partes nuevas (el nivel 1 es
humilde: madera sobre zancos, piedra tosca, un pedestal; el 3 es la versión
fortificada), y los niveles 1 a 3 llevan su número en romanos (I, II, III) en un
paño al frente. Los niveles 4 y 5 son los de rama: la torre crece otra vez (la
del 5, con adornos dorados) y cada rama cuelga al frente su estandarte con su
emblema y pone su color en los remates; en el 5 el estandarte es más grande, con
borde dorado, y las ventanas brillan con el color de la rama:

```
python tools/tower-art.py public/assets/sprites
```

Los héroes y los enemigos son del paquete **16x16 DungeonTileset II** (versión 1.7),
de **0x72**: https://0x72.itch.io/dungeontileset-ii

Cada archivo es una tira horizontal con los cuadros de animación de un personaje,
separados por 1 píxel transparente: primero los 4 cuadros de reposo (`idle_anim_f0`
a `f3`), luego los 4 de carrera (`run_anim_f0` a `f3`) y, si el personaje lo tiene,
el cuadro de golpe (`hit_anim_f0`).

| Archivo del juego | Personaje original | Tamaño de cada cuadro | Cuadro de golpe |
|---|---|---|---|
| `hero-warrior.png` | `knight_m` | 16 × 28 | Sí |
| `hero-mage.png` | `wizzard_m` | 16 × 28 | Sí |
| `hero-archer.png` | `elf_f` | 16 × 28 | Sí |
| `hero-support.png` | `doc` | 16 × 23 | No |
| `enemy-soldier.png` | `orc_warrior` | 16 × 23 | No |
| `enemy-runner.png` | `goblin` | 16 × 16 | No |
| `enemy-armored.png` | `masked_orc` | 16 × 23 | No |
| `enemy-flyer.png` | `imp` | 16 × 16 | No |
| `enemy-boss.png` | `big_demon` | 32 × 36 | No |
| `enemy-shaman.png` | `orc_shaman` | 16 × 23 | No |
| `enemy-skeleton.png` | `skelet` | 16 × 16 | No |
| `enemy-big-zombie.png` | `big_zombie` | 32 × 36 | No |
| `enemy-tiny-zombie.png` | `tiny_zombie` | 16 × 16 | No |
| `enemy-ogre.png` | `ogre` | 32 × 36 | No |

Si se cambia el tamaño de los cuadros o su cantidad, hay que actualizar
`UNIT_SHEETS` en `src/entities/units.ts`; una prueba comprueba que coincidan.

Solo se copiaron los sprites que el juego usa, renombrados según su función.

## Efectos

Los archivos de `fx/` son hojas de sprites exportadas de **pixelfx**
(https://github.com/patch-gg/pixelfx, versión 0.3.1), con licencia MIT:
Copyright (c) 2026 Patch y Copyright (c) 2026 Hugo Duprez. El texto completo de la
licencia está en `fx/LICENSE-pixelfx.txt` y debe acompañar a estos archivos.

| Archivo del juego | Efecto original | Uso | Exportado con |
|---|---|---|---|
| `mana-burst.png` | `arcane/mana-burst` | Ataque del mago | `--sheet` con una paleta violeta más saturada (ver abajo) |
| `meteor.png` | `fire/meteor` | Meteoro | `--sheet --fps 15` |
| `lightning-strike.png` | `lightning/lightning-strike` | Tormenta arcana | `--sheet --fps 15` y la paleta `arcane` de pixelfx (`--opts '{"palette":[...]}'`) |
| `sword-slash.png` | `melee/sword-slash` | Ataque del guerrero | `--sheet` |
| `ground-slam.png` | `impacts/ground-slam` | Golpe sísmico | `--sheet --fps 15`, recortado a 75 px |
| `healing-bloom.png` | `nature/healing-bloom` | Segundo aliento | `--sheet --fps 15`, recortado a 70 px |
| `arrow.png` | `projectiles/arrow` | Ataque, Ráfaga y Tiro perforante de la arquera; torre de arquería | `--sheet`, con contorno |
| `crit-hit.png` | `impacts/crit-hit` | Impacto del Tiro perforante | `--sheet`, recortado a 30 px |
| `ice-lance.png` | `ice/ice-lance` | Ataque del soporte; torre de hielo | `--sheet` |
| `snowflake-burst.png` | `ice/snowflake-burst` | Zona de hielo | `--sheet --fps 15`, recortado a 85 px |
| `frost-nova.png` | `ice/frost-nova` | Congelación | `--sheet --fps 15`, recortado a 90 px |
| `cannonball.png` | `projectiles/cannonball` (solo la bala) | Bala de las torres de cañón, en vuelo | dibujada con `tools/fx-ball.py` (ver abajo) |
| `cannon-blast.png` | `explosions/small-explosion` | Explosión donde cae la bala de cañón | `--sheet`, recortado a 50 px y cortado a sus primeros 22 cuadros (ver abajo) |
| `plasma-shot.png` | `projectiles/plasma-shot` | Disparo de la torre arcana | `--sheet` y la paleta `arcane` de pixelfx |
| `poof.png` | `spawn/poof` | Muerte de cualquier enemigo | `--sheet` |
| `dark-explosion.png` | `shadow/dark-explosion` | Muerte del jefe | `--sheet --fps 15`, recortado a 100 px |
| `zap-hit.png` | `lightning/zap-hit` | Cada enemigo alcanzado por el Rayo | `--sheet` |
| `arcane-beam.png` | `arcane/arcane-beam` | Disparo de Desintegrar | `--sheet --fps 15 --no-actor`, con el rayo alargado (ver abajo) |
| `horde-portal.png` | `arcane/portal` | Portal en cada entrada de la Horda, en bucle | `--sheet --fps 15 --no-actor`, más pequeño y con la paleta del vacío, recortado a 32 px (ver abajo) |
| `spawn-portal.png` | `spawn/spawn-portal` | Llegada de un jefe, en la entrada de su camino | `--sheet --fps 15 --no-actor`, recortado a 88 px |
| `heal-burst.png` | `pickups/collect-burst` | Curación de Grajo sobre un aliado | `--sheet --no-actor` en verde, recortado a 28 px y cortado a sus primeros 14 cuadros (ver abajo) |
| `upgrade-burst.png` | `ui/level-up` | Torre mejorada o especializada | `--sheet --no-actor --fps 15` sin el texto, recortado a 34 px y cortado a los cuadros 5 a 19 (ver abajo) |
| `chill.png` | `status/frozen` | Escarcha a los pies de un enemigo ralentizado o congelado, en bucle | `--sheet --no-actor --fps 15`, sin la figura congelada (ver abajo) |
| `daze.png` | `status/stunned` | Estrellas sobre la cabeza de un enemigo aturdido (no por hielo), en bucle | `--sheet --no-actor --fps 15`, cortado a 48 × 32 px (ver abajo) |
| `shatter.png` | `spawn/shatter-death` | Muerte de un enemigo congelado | `--sheet --no-actor --fps 15`, recortado a 32 px y cortado a los cuadros 24 a 45 (ver abajo) |
| `shatter-steel.png` | `spawn/shatter-death` | Muerte del acorazado | Igual que `shatter.png`, con una paleta de grises de acero (ver abajo) |
| `soul-rise.png` | `spawn/soul-rise` | Muerte definitiva del esqueleto | `--sheet --no-actor --fps 15`, sin el cadáver oscuro, cortado a los cuadros 7 a 40 (ver abajo) |
| `burn.png` | `spawn/dissolve-burn` | Muerte por fuego (Meteoro o bala de cañón) | `--sheet --no-actor --fps 15`, cortado a los cuadros 20 a 41 (ver abajo) |
| `coin.png` | `pickups/coin-spin` | Moneda que salta de cada enemigo muerto al oro | `--sheet --fps 15`, sin la sombra, cortado a 28 × 28 px (ver abajo) |
| `respawn-beam.png` | `spawn/respawn-beam` | Héroe que vuelve tras caer | `--sheet --no-actor --fps 15`, cortado a sus primeros 12 cuadros (ver abajo) |
| `feather-burst.png` | `holy/feather-burst` | Héroe que sube de nivel | `--sheet --fps 15`, recortado a 40 px y cortado a sus primeros 36 cuadros (ver abajo) |
| `shield-block.png` | `impacts/shield-block` | Golpe sobre Bruno mientras frena enemigos | `--sheet --no-actor --fps 15`, cortado a 96 × 72 px (ver abajo) |
| `butterfly.png` | `critters/butterfly` | Mariposas que cruzan los mapas claros | `--sheet --fps 15`, cada cuadro centrado en la mariposa (ver abajo) |
| `bird.png` | `critters/bird` | Pájaros que cruzan el mapa | `--sheet --fps 15`, cada cuadro centrado en el pájaro (ver abajo) |
| `bat.png` | `critters/bat` | Murciélagos que cruzan los mapas oscuros | `--sheet --fps 15`, cada cuadro centrado en el murciélago (ver abajo) |
| `firework.png` | `explosions/firework-burst` | Fuegos artificiales junto al título de la victoria | `--sheet --no-actor --fps 15`, cortado a 184 × 196 px y a sus primeros 46 cuadros (ver abajo) |

"Recortado a N px" quiere decir que cada cuadro se desvanece hacia el borde del
radio de la habilidad (N px), para que el efecto no pase del área que afecta.

Para que se lea sobre el césped, `mana-burst.png` se retocó después de exportarlo:
paleta `["#12061f","#260a4a","#3d0f7a","#5a14b0","#7a22e0","#9b3cff","#c27bff","#f4e6ff"]`,
un contorno de 1 px `#1a0f2e` (opacidad 210) alrededor de los píxeles con opacidad
150 o más, y un desvanecido radial entre 36 y 45 px desde (104, 96) en cada cuadro,
para que no pase del radio de salpicadura del ataque (45).

Los retoques se aplican con los scripts de `tools/` (requieren Python con `numpy` y
`Pillow`), sobre el `.png` y el `.json` que exporta pixelfx:

```
python tools/fx-outline.py mana-burst.png mana-burst.json mana-burst.png
python tools/fx-clamp.py mana-burst.png mana-burst.json mana-burst.png 104 96 36 45
python tools/fx-outline.py arrow.png arrow.json arrow.png
python tools/fx-clamp.py crit-hit.png crit-hit.json crit-hit.png 86 80 10 30
python tools/fx-clamp.py ground-slam.png ground-slam.json ground-slam.png 144 164 66 75
python tools/fx-clamp.py healing-bloom.png healing-bloom.json healing-bloom.png 62 108 61 70
python tools/fx-clamp.py snowflake-burst.png snowflake-burst.json snowflake-burst.png 70 106 76 85
python tools/fx-clamp.py frost-nova.png frost-nova.json frost-nova.png 144 150 81 90
python tools/fx-clamp.py dark-explosion.png dark-explosion.json dark-explosion.png 140 160 80 100
python tools/fx-clamp.py spawn-portal.png spawn-portal.json spawn-portal.png 104 110 72 88
```

`cannon-blast.png` es el primer 0,73 s de `explosions/small-explosion` (el
destello, la bola de fuego y el primer humo; el efecto entero dura 5,4 s): se
recorta a 50 px alrededor de (150, 184), se queda con los cuadros 0 a 21, cada
uno cortado a la caja de 100 × 100 px que empieza en (100, 134), y los 6 últimos
se desvanecen para que no se corte de golpe. El pivote queda en (50, 62):

```
node tools/render.mjs explosions/small-explosion --sheet
python tools/fx-clamp.py small-explosion.png small-explosion.json small-explosion.png 150 184 40 50
python tools/fx-cut.py small-explosion.png small-explosion.json cannon-blast.png cannon-blast.json cannon-blast 0 22 100 134 100 100 --fade 6
```

`cannonball.png` es la bala de hierro de `projectiles/cannonball`, sin el
fogonazo ni el humo, que en pixelfx van en los mismos cuadros y no se pueden
separar. `tools/fx-ball.py` repite la receta con que pixelfx la dibuja (círculos
de radio 3,2, 2,6 y 1,8 en su paleta `iron` y tres píxeles de brillo), el doble
de grande (una bola de 12 px en un cuadro de 16 px) y a un píxel por píxel,
porque la de 7 px se pierde junto a las unidades:

```
python tools/fx-ball.py cannonball.png cannonball.json
```

`heal-burst.png` es el primer 0,47 s de `pickups/collect-burst` (el destello,
el anillo y los primeros destellos que salen despedidos) en una paleta verde de
curación, para que se lea sobre el aliado y termine antes de la curación
siguiente (cada 0,75 s). Se recorta a 28 px alrededor del destello (56, 64), se
queda con los cuadros 0 a 13, cada uno cortado a la caja de 60 × 64 px que
empieza en (26, 34), y los 4 últimos se desvanecen. El pivote queda en los pies
del aliado (30, 60). `holy/heal` y `holy/blessing` se descartaron porque pintan
la figura gris de pixelfx aun con `--no-actor`, y `holy/heal-aoe` por ancho:

```
node tools/render.mjs pickups/collect-burst --sheet --no-actor --opts '{"palette":["#0a2a12","#145c26","#1f8f3a","#36c95a","#62f08a","#a8ffbf","#e4ffe9","#ffffff"]}'
python tools/fx-clamp.py collect-burst.png collect-burst.json collect-burst.png 56 64 20 28
python tools/fx-cut.py collect-burst.png collect-burst.json heal-burst.png heal-burst.json heal-burst 0 14 26 34 60 64 --fade 4
```

`upgrade-burst.png` es `ui/level-up` sin el texto `LEVEL UP!` (que estaría en
inglés): la columna de luz dorada y los anillos que suben por ella, sobre la torre
mejorada. Se recorta a 34 px alrededor de un punto 24 px por encima del pie
(88, 90), para que no salga de la torre al camino, y se queda con los cuadros 5
a 19, cada uno cortado a la caja de 72 × 72 px que empieza en (52, 54); los 5
últimos se desvanecen. Empieza en el estallido (los primeros cuadros dejan ver la
figura gris de pixelfx aun con `--no-actor`). El pivote queda en el pie de la
torre (36, 60):

```
node tools/render.mjs ui/level-up --sheet --no-actor --fps 15 --opts '{"text":""}'
python tools/fx-clamp.py level-up.png level-up.json level-up.png 88 90 22 34
python tools/fx-cut.py level-up.png level-up.json upgrade-burst.png upgrade-burst.json upgrade-burst 5 15 52 54 72 72 --fade 5
```

`horde-portal.png` es `arcane/portal` con la grieta más pequeña (radios 13 × 22
en vez de 17 × 29, para que no llegue a las líneas de estado sobre los caminos
de arriba) y la paleta `VOID` de los efectos de sombra de pixelfx, la misma del
portal por el que llegan los jefes. Se recorta a 32 px alrededor de la grieta
(76, 82) y cada cuadro se corta a la caja de 64 × 68 px que empieza en (44, 44);
el pivote queda en el suelo, bajo la grieta (32, 62). Es un bucle: no se
desvanece:

```
node tools/render.mjs arcane/portal --sheet --fps 15 --no-actor --opts '{"palette":["#06040b","#150c26","#2a1150","#461a84","#6f2cc0","#9d5cec","#cfa6ff","#f6eaff"],"width":13,"height":22}'
python tools/fx-clamp.py portal.png portal.json portal.png 76 82 24 32
python tools/fx-cut.py portal.png portal.json horde-portal.png horde-portal.json horde-portal 0 36 44 44 64 68
```

`chill.png` es lo que `status/frozen` dibuja alrededor del personaje: la
escarcha del suelo y los copos que caen. pixelfx dibuja la figura congelada aun
con `--no-actor`, así que `tools/fx-mask.py` borra la caja de la figura (de
(21, 12) a (47, 56), salvo las filas del suelo, desde la 54) y los píxeles más
oscuros que 140, el halo oscuro que la rodeaba. Cada cuadro se corta a la caja de
60 × 58 px que empieza en (8, 0); el pivote queda en los pies (28, 54). Es un
bucle: no se desvanece. Se dibuja sobre cada enemigo ralentizado o congelado
mientras le dura, uno por enemigo y como mucho 40 a la vez:

```
node tools/render.mjs status/frozen --sheet --no-actor --fps 15
python tools/fx-mask.py frozen.png frozen.json frozen.png 21 12 47 56 --keep-below 54 --min-light 140
python tools/fx-cut.py frozen.png frozen.json chill.png chill.json chill 0 30 8 0 60 58
```

`daze.png` son las estrellas y los pájaros de `status/stunned` que giran sobre
la cabeza, cortados a la caja de 48 × 32 px que empieza en (6, 0). El pivote
sigue donde pixelfx pone los pies de su figura (24, 56), por debajo del cuadro:
el juego lo coloca a 42 px por debajo de la coronilla de cada enemigo, sea del
tamaño que sea. Con movimiento reducido las dos superposiciones se quedan quietas
en su primer cuadro:

```
node tools/render.mjs status/stunned --sheet --no-actor --fps 15
python tools/fx-cut.py stunned.png stunned.json daze.png daze.json daze 0 30 6 0 48 32
```

No hay en el juego estados de descarga, veneno ni quemadura que duren (el Rayo y
la Tormenta arcana golpean y ya), así que `lightning/electrified`,
`shadow/curse` y `nature/poison-cloud` no se usan.

Las muertes cambian según el enemigo y lo que lo mató: el jefe sigue con su
explosión oscura; un enemigo que muere congelado se rompe como el hielo
(`shatter.png`); uno muerto por fuego (el Meteoro de Orlan o la bala de una torre
de cañón) arde (`burn.png`), cuando cae el fuego; el acorazado se rompe como su
armadura (`shatter-steel.png`); el esqueleto, cuando cae para siempre, suelta su
alma (`soul-rise.png`), y los demás siguen haciéndose humo (`poof.png`). Como
mucho 12 de estas muertes a la vez: las demás, humo. Todas tienen el pivote en
los pies.

`shatter.png` empieza cuando la figura de hielo de `spawn/shatter-death` estalla
(pixelfx la dibuja aun con `--no-actor`; los cuadros de antes la muestran): los
fragmentos y el polvo, recortados a 32 px alrededor de (84, 76), cuadros 24 a 45
cortados a la caja de 72 × 72 px que empieza en (48, 20), y los 6 últimos
desvanecidos. `shatter-steel.png` es lo mismo con la paleta
`["#16181d","#2a2e36","#454b56","#666d7a","#8e95a2","#b9bfca","#e2e6ec","#ffffff"]`:

```
node tools/render.mjs spawn/shatter-death --sheet --no-actor --fps 15
python tools/fx-clamp.py shatter-death.png shatter-death.json shatter-death.png 84 76 22 32
python tools/fx-cut.py shatter-death.png shatter-death.json shatter.png shatter.json shatter 24 22 48 20 72 72 --fade 6
```

`soul-rise.png` es el alma que sube de `spawn/soul-rise`, sin la silueta oscura
del cadáver que pixelfx deja en el suelo (el juego ya deja el cuerpo):
`tools/fx-mask.py` sin caja borra los píxeles más oscuros que 70. Cuadros 7 a 40,
cortados a la caja de 64 × 122 px que empieza en (16, 14), y los 6 últimos
desvanecidos:

```
node tools/render.mjs spawn/soul-rise --sheet --no-actor --fps 15
python tools/fx-mask.py soul-rise.png soul-rise.json soul-rise.png 0 0 -1 -1 --min-light 70
python tools/fx-cut.py soul-rise.png soul-rise.json soul-rise.png soul-rise.json soul-rise 7 34 16 14 64 122 --fade 6
```

`burn.png` es la bola de fuego y el primer humo de `spawn/dissolve-burn`, desde
que la figura que pixelfx quema (aun con `--no-actor`) ya no se ve: cuadros 20 a
41, cortados a la caja de 56 × 100 px que empieza en (20, 6), y los 8 últimos
desvanecidos. El juego lo retrasa hasta que cae el fuego: la roca del Meteoro (24
ticks después del lanzamiento, el cuadro 12 de `meteor.png`) o la bala de cañón:

```
node tools/render.mjs spawn/dissolve-burn --sheet --no-actor --fps 15
python tools/fx-cut.py dissolve-burn.png dissolve-burn.json burn.png burn.json burn 20 22 20 6 56 100 --fade 8
```

`coin.png` es la moneda que gira de `pickups/coin-spin`, sin su sombra en el
suelo (los píxeles más oscuros que 60), cortada a la caja de 28 × 28 px que
empieza en (14, 18). Cada enemigo muerto lanza una que salta, en arco y girando,
hasta el oro de la barra de estado, y se desvanece al llegar; el número de oro es
el del juego, como antes. Como mucho 6 a la vez, y ninguna con movimiento
reducido:

```
node tools/render.mjs pickups/coin-spin --sheet --fps 15
python tools/fx-mask.py coin-spin.png coin-spin.json coin-spin.png 0 0 -1 -1 --min-light 60
python tools/fx-cut.py coin-spin.png coin-spin.json coin.png coin.json coin 0 24 14 18 28 28
```

`respawn-beam.png` es la columna de luz de `spawn/respawn-beam` donde vuelve un
héroe caído, a sus pies. Se queda con los cuadros 0 a 11, antes de que aparezca
dentro la figura gris de pixelfx (el héroe del juego aparece ahí mismo), cada uno
cortado a la caja de 64 × 118 px que empieza en (32, 30), y los 4 últimos se
desvanecen; el pivote queda en los pies (32, 106):

```
node tools/render.mjs spawn/respawn-beam --sheet --no-actor --fps 15
python tools/fx-cut.py respawn-beam.png respawn-beam.json respawn-beam.png respawn-beam.json respawn-beam 0 12 32 30 64 118 --fade 4
```

`feather-burst.png` son las plumas de `holy/feather-burst` alrededor del héroe que
sube de nivel, junto al aviso. Se recorta a 40 px alrededor de su centro (80, 60)
y se queda con los cuadros 0 a 35, cada uno cortado a la caja de 80 × 80 px que
empieza en (40, 20); los 8 últimos se desvanecen. El pivote es el centro:

```
node tools/render.mjs holy/feather-burst --sheet --fps 15
python tools/fx-clamp.py feather-burst.png feather-burst.json feather-burst.png 80 60 30 40
python tools/fx-cut.py feather-burst.png feather-burst.json feather-burst.png feather-burst.json feather-burst 0 36 40 20 80 80 --fade 8
```

`shield-block.png` es el escudo de luz de `impacts/shield-block`, que Bruno (el
único héroe que frena enemigos) levanta cuando un golpe le llega mientras los
frena, hacia quien golpea (el juego lo refleja si viene por la izquierda), uno a
la vez. Cada cuadro se corta a la caja de 96 × 72 px que empieza en (32, 24); el
pivote queda en los pies del héroe (8, 64):

```
node tools/render.mjs impacts/shield-block --sheet --no-actor --fps 15
python tools/fx-cut.py shield-block.png shield-block.json shield-block.png shield-block.json shield-block 0 17 32 24 96 72
```

`butterfly.png`, `bird.png` y `bat.png` son los bichos de pixelfx que cruzan el
mapa de vez en cuando (como mucho 2 a la vez): mariposas y pájaros en la Pradera,
el Desfiladero y la Encrucijada; murciélagos en el Pantano, y murciélagos y
pájaros en la Fortaleza. En pixelfx vuelan en círculos dentro de su cuadro, así
que `tools/fx-center.py` corta cada cuadro a una caja centrada en el bicho (en
sus píxeles con opacidad 200 o más) y el juego lo mueve. Vuelan por debajo de
las unidades vivas y algo transparentes, para no tapar a ningún enemigo; no
reciben clics, y con movimiento reducido no aparecen:

```
node tools/render.mjs critters/butterfly --sheet --fps 15
python tools/fx-center.py butterfly.png butterfly.json butterfly.png butterfly.json butterfly 44 34
node tools/render.mjs critters/bird --sheet --fps 15
python tools/fx-center.py bird.png bird.json bird.png bird.json bird 40 32
node tools/render.mjs critters/bat --sheet --fps 15
python tools/fx-center.py bat.png bat.json bat.png bat.json bat 68 40
```

`firework.png` es `explosions/firework-burst`: cuatro estallan uno tras otro a
los lados del título de una victoria, junto a las estrellas, lejos de sus letras y
de los botones de debajo (no reciben clics). Se queda con los cuadros 0 a 45
(el cohete, el estallido y las chispas que caen), cada uno cortado a la caja de
184 × 196 px que empieza en (24, 40), y los 6 últimos se desvanecen; el pivote
queda donde estalla (96, 60). Con movimiento reducido no hay fuegos:

```
node tools/render.mjs explosions/firework-burst --sheet --no-actor --fps 15
python tools/fx-cut.py firework-burst.png firework-burst.json firework.png firework.json firework 0 46 24 40 184 196 --fade 6
```

`fire/torch` no se usa: una llama dibujada a 1x sobre torres a 2x quedaría fuera
de escala. La torre de fuego trae sus llamas dibujadas en su propio sprite
(`tools/tower-art.py`).

`arcane-beam.png` se exportó con el rayo más largo que el de pixelfx, para que
llegue tan lejos como dispara Desintegrar (200 px): en
`src/fx/arcane/arcane-beam.js`, `L = 216` (en vez de 168) y `size: [312, 100]`
(en vez de `[264, 100]`). El juego no estira el rayo: recorta cada cuadro para
que empiece en la torre (ver `fxCrop` en `src/entities/heroFx.ts`).

El centro del recorte es el pivote del efecto (donde toca el suelo), salvo en
`crit-hit`, donde es el destello (86, 80), en `mana-burst`, la explosión, y en
`dark-explosion`, la esfera (140, 160), y en `spawn-portal`, un poco por encima
de la grieta (104, 110), para que quepa la columna de luz que sale de ella.

La paleta `arcane` de pixelfx es
`["#140a26","#2b1252","#481c88","#6b2cc0","#9a48ec","#c684ff","#ecc8ff","#ffffff"]`.

El juego no espera a estas hojas: se cargan de fondo desde el menú (o al empezar
la partida, si se entra directo a un mapa) y, mientras no llegan, los efectos se
dibujan a mano como antes.

Cada `.png` va con su `.json` (atlas que lee Phaser). Si se vuelve a exportar un
efecto, hay que actualizar `FX_SHEETS` en `src/entities/heroFx.ts`; una prueba
comprueba que coincidan.

## Sonidos

Los archivos de `audio/` provienen de otros dos paquetes de **Kenney**, también con
licencia CC0:

- **RPG Audio** (50 RPG sound effects): https://opengameart.org/content/50-rpg-sound-effects
- **Interface Sounds** (1.0): https://opengameart.org/content/interface-sounds

| Archivo del juego | Archivo original | Paquete |
|---|---|---|
| `shot.ogg` | `drawKnife1.ogg` | RPG Audio |
| `cast.ogg` | `bookFlip2.ogg` | RPG Audio |
| `kill.ogg` | `handleCoins.ogg` | RPG Audio |
| `sell.ogg` | `handleCoins2.ogg` | RPG Audio |
| `build.ogg` | `metalLatch.ogg` | RPG Audio |
| `upgrade.ogg` | `metalClick.ogg` | RPG Audio |
| `hero-down.ogg` | `dropLeather.ogg` | RPG Audio |
| `life-lost.ogg` | `error_006.ogg` | Interface Sounds |
| `level-up.ogg` | `confirmation_002.ogg` | Interface Sounds |
| `wave-start.ogg` | `maximize_003.ogg` | Interface Sounds |
| `wave-clear.ogg` | `confirmation_001.ogg` | Interface Sounds |
| `defeat.ogg` | `minimize_006.ogg` | Interface Sounds |
| `select.ogg` | `click_002.ogg` | Interface Sounds |
| `menu.ogg` | `open_001.ogg` | Interface Sounds |
| `refused.ogg` | `error_004.ogg` | Interface Sounds |

La fanfarria de la victoria y el sonido de cada estrella que aparece en la
pantalla final vienen de otro paquete de **Kenney**, también CC0, descargado de
su página oficial (el `License.txt` del paquete dice CC0):

- **Music Jingles**: https://kenney.nl/assets/music-jingles

| Archivo del juego | Archivo original | Uso |
|---|---|---|
| `victory.ogg` | `8-Bit jingles/jingles_NES03.ogg` | Fanfarria al ganar (sustituye a `confirmation_004.ogg` de Interface Sounds) |
| `star.ogg` | `8-Bit jingles/jingles_NES01.ogg` | Cada estrella ganada; el juego la toca un tono más aguda cada vez |

Las dos se pasaron a mono a 44,1 kHz con el pico a −1 dB, y a Ogg Vorbis
(calidad 3) y AAC (96 kb/s) con ffmpeg.

Los disparos de las torres vienen de dos paquetes más de **Kenney**, CC0,
descargados de su página oficial (el `License.txt` de cada uno dice CC0), y de
una biblioteca CC0 de sonidos medievales para los arcos:

- **Sci-Fi Sounds** (1.0): https://kenney.nl/assets/sci-fi-sounds
- **Impact Sounds** (1.0): https://kenney.nl/assets/impact-sounds
- **Medieval Sound Effects, weapon textures**, de Still North Media / Free
  Firearm SFX (Ben Jaszczak y Brian Nelson), CC0 ("CC0 NO RIGHTS RESERVED"):
  https://opengameart.org/content/medieval-sound-effects-weapon-textures
  (archivo `medieval_sfx_textures_1_of_2.7z`). Kenney no tiene arcos.

| Archivo del juego | Archivo original | Paquete | Retoque |
|---|---|---|---|
| `shot-bow.ogg` | `English Longbow Shoot.wav` | Medieval | la cuarta toma (de 1,245 a 1,645 s), con 80 ms de desvanecido |
| `shot-crossbow.ogg` | `Crossbow Shoot.wav` | Medieval | la primera toma (de 0,317 a 0,567 s), con 60 ms de desvanecido |
| `shot-cannon.ogg` | `explosionCrunch_000.ogg` | Sci-Fi Sounds | cortado a 0,55 s, con 0,2 s de desvanecido |
| `shot-mortar.ogg` | `explosionCrunch_004.ogg` | Sci-Fi Sounds | un 22 % más grave (`asetrate=44100*0.78`), cortado a 1 s, con 0,3 s de desvanecido |
| `shot-ice.ogg` | `impactGlass_light_002.ogg` | Impact Sounds | — |
| `shot-arcane.ogg` | `laserSmall_001.ogg` | Sci-Fi Sounds | — |
| `shot-lightning.ogg` | `laserRetro_000.ogg` | Sci-Fi Sounds | — |
| `shot-beam.ogg` | `laserLarge_000.ogg` | Sci-Fi Sounds | 0,17 s de desvanecido al final |

Todos se pasaron a mono a 44,1 kHz con el pico a −1 dB, y a Ogg Vorbis
(calidad 3) y AAC (96 kb/s) con ffmpeg. La arquería, la Lluvia de flechas, el
cañón y la Bombarda, y las tres torres de hielo comparten el sonido de su tipo;
la Ballesta, el Mortero, el Rayo y Desintegrar tienen el suyo. Sus volúmenes en
`src/ui/SoundPlayer.ts` los dejan por debajo de las muertes y las habilidades, y
cada uno espera un momento antes de volver a sonar.

Cada sonido está además en `.m4a` (AAC), convertido desde el `.ogg` con ffmpeg,
para los navegadores que no reproducen Ogg. Al cambiar un sonido hay que
reemplazar los dos archivos.

Para cambiar un sonido basta con reemplazar el archivo, o editar el volumen y la
frecuencia en `src/ui/SoundPlayer.ts`.

## Música

`music-battle.ogg` y `music-battle.m4a` son **JRPG Epic Rock Battle Theme #1**, de
**HydroGene**, con licencia [CC0](http://creativecommons.org/publicdomain/zero/1.0/):

- https://opengameart.org/content/jrpg-epic-rock-battle-theme-1

Se usa la parte de bucle (`jrpg_battle_loop.mp3`), que se repite sin cortes;
convertida con ffmpeg a Ogg Vorbis (calidad 3) y a AAC (96 kb/s). El autor no
exige crédito; se incluye como agradecimiento.

El volumen de la música respecto de los efectos está en `MUSIC` dentro de
`src/ui/SoundPlayer.ts`.

## Tipografía

`fonts/dotgothic16.woff2` es **DotGothic16** (versión 1.100), de **Fontworks**,
con licencia [SIL Open Font License 1.1](https://openfontlicense.org):
Copyright 2020 The DotGothic16 Project Authors
(https://github.com/fontworks-fonts/DotGothic16). El texto completo de la licencia
está en `fonts/OFL-dotgothic16.txt` y debe acompañar al archivo.

Se descargó de Google Fonts (https://github.com/google/fonts/tree/main/ofl/dotgothic16)
y se recortó a los caracteres que usa el juego (latín básico y Latin-1, con las
tildes, la ñ y los signos ¿ ¡, la puntuación general y las estrellas y los
círculos ★ ☆ ○ ●), sin las ligaduras, que juntaban «fi» en un solo signo. La fuente
recortada es una obra modificada; conserva el nombre original porque la fuente no
declara ningún nombre reservado:

```
pyftsubset DotGothic16-Regular.ttf --unicodes="U+0020-007E,U+00A0-00FF,U+0152-0153,U+2010-2027,U+2030-203A,U+20AC,U+2122,U+2212,U+2190-2193,U+25CB,U+25CF,U+2605-2606" --layout-features=kern --flavor=woff2 --output-file=dotgothic16.woff2
```

Se eligió por leerse bien a los tamaños pequeños del juego (13 a 18 px), también
en negrita, y por traer las estrellas, que así se ven igual en todos los equipos.
El juego espera a la fuente antes de dibujar el primer texto, como mucho 2,5 s; sin
ella (sin conexión, por ejemplo) usa las fuentes del sistema.
