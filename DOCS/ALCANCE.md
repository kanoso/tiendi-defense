# Valdemora: La Última Guardia — Definición y alcance

Durante el desarrollo el juego se llamó *Tower Defense Heroes*; el repositorio y la dirección publicada conservan ese nombre.

Estado: en desarrollo · Definido: 2026-11-11 · Última actualización: 2026-12-25

## 0. Avance

| Fase | Estado | Notas |
|---|---|---|
| 0 — Base | Hecha | |
| 1 — MVP jugable | Hecha | Probada por el autor. Falta la prueba con una persona que no conozca el juego. |
| 2 — Profundidad | Hecha | Ver "Diferencias con lo planeado". |
| 3 — Progresión | Hecha | 3 mapas (uno con doble entrada), selector de mapas, estrellas, 3 dificultades, rangos permanentes de héroes y guardado en el navegador. |
| 4 — Pulido y publicación | Hecha | Hecho: publicado en https://kanoso.github.io/tiendi-defense/ con despliegue automático desde la rama `main`. Hecho también: controles táctiles (todo lo que hace una tecla tiene un botón en pantalla) y aviso para girar el teléfono. Hechos además: pantalla completa y modo sin fin con puntuación y récord por mapa y dificultad. También: volumen en cuatro niveles, audio en dos formatos (Ogg y AAC, este último para Safari y iPhone), sonidos cargados en segundo plano para que el juego arranque aunque el audio falle, y una revisión de rendimiento (con más de 100 enemigos, la lógica usa el 0,1 % de un cuadro y el dibujo 0,3 ms). Se puede agregar a la pantalla de inicio del teléfono (manifiesto de app web, íconos y etiquetas de Safari) y abre a pantalla completa en horizontal. Los enemigos que un héroe bloquea se dibujan lado a lado en lugar de apilados (solo en pantalla: la simulación no cambia). Sin verificar en un iPhone real. |
| 5 — Cooperativo en línea | Hecha | Hecho: servidor propio (Node, un contenedor Docker que también sirve el juego), sala de espera con código de 4 letras, elección de héroes (cada uno elige hasta su parte; los que nadie elige se reparten al empezar), oro y vidas compartidos, oleada que empieza cuando todos están listos, vida de los enemigos +10 % por jugador adicional reconexión automática a la misma partida si se corta la conexión o se recarga la página, y señales rápidas sobre el mapa («¡Ayuda!» y «Voy yo», con botones o con las teclas H y V). Publicado en internet mediante un túnel de Cloudflare hacia el contenedor; las pruebas de dos jugadores pasan a través de él. Las pruebas de navegador, cooperativo incluido, corren en cada publicación. El sitio público (GitHub Pages) también ofrece el cooperativo: se publica apuntando al servidor en https://defender.tiendi.pe. Las pruebas automáticas son de 2 jugadores; falta una partida completa de 4 jugadores en redes distintas, que es el criterio de cierre. |
| Extra — Avance en el servidor | Hecho | Entrar con Google (token verificado en el servidor; se guarda solo un hash del identificador) o código de jugador sin datos personales: guarda estrellas, rangos, talentos y récords en el servidor (lo que llega sobre mapas que no existen se descarta, y con ello los rangos que esas estrellas pagarían; lo ya guardado no se toca, por si una versión posterior agregó un mapa) y une el avance de varios dispositivos (lo mejor de cada uno; los rangos solo si las estrellas alcanzan). |
| Extra — Continuar partida | Hecho | La partida se guarda al terminar cada oleada, en el dispositivo y en la cuenta; el menú ofrece «Continuar» con la más reciente. Validada antes de cargarse (en el juego y en el servidor). No aplica al cooperativo. |
| Extra — Más contenido | Hecha | Especializaciones de torres: al llegar al nivel 3, cada torre elige una de dos ramas con sus propios niveles 4 y 5 (Arquería: Ballesta o Lluvia de flechas; Cañón: Mortero o Bombarda; Hielo: Ventisca o Escarcha; Arcana: Rayo o Desintegrar). Especializar todas las torres cuesta más de lo que rinde una campaña, así que hay que elegir. Las especializaciones son propias de los dos mapas nuevos (Pantano y Fortaleza), que las activan con `towerBranches`; en los tres primeros mapas una torre de nivel 3 ya está al máximo y su menú solo ofrece venderla. Las partidas guardadas que ya tengan torres especializadas en esos mapas se siguen cargando, y esas torres conservan su rama y pueden mejorar del nivel 4 al 5. Funciona en cooperativo y en las partidas guardadas; los precios se ajustarán con `npm run balance`. Espacios de construcción adicionales, en todos los mapas: cada mapa tiene 4 espacios más, bloqueados por rocas, que se despejan pagando oro (150, 200, 250 y 300) y desde entonces funcionan como cualquier otro; vender la torre no los vuelve a bloquear. También en modo sin fin, en cooperativo (cualquier jugador puede despejar) y en las partidas guardadas (las anteriores se cargan sin espacios despejados). Enemigos nuevos con rasgos propios: Chamán (cada 2 s cura 25 de vida a los enemigos heridos a su alrededor, nunca a sí mismo; aturdido no cura), Esqueleto (la primera vez que muere cae y se levanta en el mismo lugar 2 s después con la mitad de su vida; mientras está caído nada lo alcanza, y solo da oro y experiencia al morir del todo), Zombi gigante (al morir se divide en 3 zombis pequeños, débiles y rápidos, repartidos a lo largo del camino) y Ogro (lento y muy resistente; la resistencia mágica reduce a la mitad el daño mágico, como la armadura reduce el físico). Se ven con un pulso verde al curar, un destello verde en los curados, el esqueleto levantándose y una nube de polvo al dividirse. Los tres primeros mapas no los envían, ni en campaña ni en modo sin fin. Funcionan en cooperativo y en las partidas guardadas. Dos mapas nuevos reúnen todo lo anterior, y la campaña pasa a tener 5 mapas que se abren en orden (cada uno al ganar el anterior). Pantano (4) es un camino largo en tres tramos horizontales, con 30 oleadas: los esqueletos aparecen en la oleada 4 y los chamanes en la 7, pocos al principio y mezclados con los enemigos conocidos; hay jefes en las oleadas 10, 15, 20, 25, 29 y 30. Fortaleza (5) tiene dos puertas, al oeste y al este, cuyos caminos se unen en el centro, y 35 oleadas con todos los enemigos nuevos: el zombi gigante desde la oleada 6 y el ogro desde la 11, jefes en las oleadas 10, 15, 20, 25, 30 y 34, y un asedio final de cinco jefes con ogros, chamanes, acorazados, voladores y esqueletos. Los dos activan las especializaciones, tienen sus 8 espacios y sus 4 espacios bloqueados por rocas, y suman sus enemigos nuevos al modo sin fin. Como las torres especializadas superan con holgura el modo sin fin común, en estos dos mapas el modo sin fin agrega su propia multitud creciente (esqueletos, chamanes y acorazados; en la Fortaleza también zombis gigantes y ogros; y jefes propios desde la oleada 23) y la vida de los enemigos crece más rápido por oleada que en su campaña. Así el mejor jugador simulado cae hacia las oleadas 20 a 36 sin rangos y hacia la 38 con los rangos al máximo, antes de los 45 minutos. Los tres primeros mapas no cambian: 20 oleadas, sin especializaciones ni enemigos nuevos. Las partidas en los mapas nuevos duran más (unos 22 a 30 minutos según `npm run balance`, algo más con las pausas entre oleadas); como la partida se guarda entre oleadas, se puede dejar y retomar más tarde. El selector muestra tres mapas a la vez, a tamaño completo, y se desplaza con las flechas de los costados, deslizando el dedo o arrastrando, o con las teclas izquierda y derecha; las teclas 1 a 5 abren un mapa directamente, unos puntos indican qué mapas están a la vista y al abrirse muestra el último mapa desbloqueado. |
| Extra — Paso Helado | Hecha | Sexto mapa, que se abre al ganar la Fortaleza (como los demás, en cualquier dificultad). Es un paso de montaña nevado con un solo camino que se enrosca alrededor del centro del mapa: entra por el oeste, cruza por arriba, baja por el este, vuelve por abajo y sube por el oeste antes de salir otra vez por el oeste, siempre fuera de la pantalla como en los demás mapas y sin pisarse a sí mismo. Se eligió así porque el juego solo admite salidas fuera del mapa (un camino que entra y sale por los bordes no puede encerrar el centro por los cuatro lados sin cruzarse, así que el lado oeste queda abierto a medias). Cuatro espacios de construcción quedan dentro de la espiral y alcanzan el camino por tres o cuatro lados, y el espacio bloqueado más caro (300) es el del centro exacto. Tiene especializaciones, sus 8 espacios y sus 4 bloqueados por rocas (150, 200, 250 y 300), 150 de oro inicial y su propio crecimiento de vida por oleada (3,7 %). 40 oleadas que mezclan todos los enemigos anteriores con dos nuevos: el Fantasma desde la oleada 5 y el Berserker desde la 9, pocos al principio; jefes en las oleadas 10, 15, 20, 25, 30, 35 y 39, y un asedio final de cuatro jefes con ogros, berserkers, fantasmas, chamanes, acorazados, voladores y esqueletos. **Fantasma:** las torres no pueden elegirlo como blanco salvo que esté revelado, es decir, a 120 px o menos de una torre Arcana (cualquier nivel o rama) o de Maese Orlan vivo; mientras está revelado, cualquier torre lo ataca. Los héroes siempre pueden pelear con él y bloquearlo. El daño en área sí lo alcanza (la bala de cañón que cae sobre otro enemigo, la salpicadura del mago), pero ninguna torre lo elige como blanco principal ni el Rayo salta hacia él mientras está oculto. Vida moderada (300), bastante rápido (85 px/s), camina. Se ve pálido y casi transparente mientras está oculto y bastante más nítido al revelarse; mientras haya un fantasma en el camino, un círculo tenue marca alrededor de las torres Arcanas y de Orlan dónde se revelan. No deja cuerpo: se eleva como un alma. **Berserker:** vida media-alta (720, algo de armadura) y golpes fuertes contra el héroe que lo bloquea; cuanto más herido está, más rápido corre: su velocidad se multiplica por 1 + (1 − vida/vida máxima), hasta casi el doble cerca de morir. Las ralentizaciones se aplican sobre esa velocidad aumentada y los aturdimientos lo detienen igual; si lo curan, se calma. Se ve cada vez más rojo y suelta un destello rojo al quedar a media vida. Los dos usan sprites del paquete de 0x72 que ya estaban en el juego (el esqueleto, pálido y transparente, para el fantasma; el orco guerrero teñido de rojo para el berserker); no se agregaron archivos. Los cinco primeros mapas no los envían, ni en campaña ni en modo sin fin. Funcionan en cooperativo y en las partidas guardadas (no agregan nada al estado de la partida). El modo sin fin del mapa agrega su propia multitud creciente (esqueletos, chamanes, zombis gigantes, ogros, fantasmas y berserkers) y jefes propios desde la oleada 27, con la vida creciendo algo más rápido que en su campaña (3,9 % por oleada) pero más despacio que en la Fortaleza, para que una buena defensa dure más: según `npm run balance`, el mejor jugador simulado llega a las oleadas 43 a 45 con los rangos al máximo (unos 36 a 39 minutos), frente a la 38 de la Fortaleza. En campaña, ese mismo jugador gana en Fácil y en Normal con y sin rangos, y en Difícil pierde sin rangos (oleadas 10 a 25) y gana con los rangos al máximo; una partida dura unos 29 a 33 minutos. El aspecto del mapa es propio: suelo nevado con motas, un camino de hielo compactado y pinos nevados, rocas y montículos de nieve dibujados por código (los adornos con sprite traen pasto), y solo pájaros lo cruzan. El selector muestra seis mapas, la tecla 6 abre este y los puntos indican los seis. |
| Extra — Cámara para mapas grandes | Hecha | Un mapa puede tener un mundo más grande que la pantalla (960 × 540); por defecto mide lo mismo que la pantalla, así que los seis primeros mapas se ven y se juegan igual que antes (sin desplazamiento, sin minimapa y sin flechas). La simulación sigue en coordenadas del mundo y es igual de determinista; los enemigos entran y salen fuera del mundo de cada mapa. En un mapa grande la vista se desplaza arrastrando con el mouse o con el dedo y con las flechas del teclado (W ya es una habilidad, así que no se usa WASD), y nunca sale del mundo. Un arrastre no cuenta como clic: hace falta mover el puntero más de 8 px (14 px con el dedo) para que sea arrastre, y si no, al soltar cuenta como un clic normal (elegir o mover un héroe, abrir un espacio). Pulsar dos veces la tecla de un héroe (o tocar dos veces su tarjeta) centra la vista en él. Un minimapa en la esquina inferior izquierda muestra caminos, espacios, torres, héroes, enemigos (los jefes más grandes) y el rectángulo de la vista; tocarlo lleva la vista ahí. En el borde de la pantalla, flechas señalan lo que queda fuera de la vista: las entradas de la oleada siguiente mientras se prepara y en sus primeros segundos, cada jefe, el enemigo más adelantado de cada camino y las señales del cooperativo (¡Ayuda! y Voy yo). En esos mapas la interfaz queda fija en la pantalla mientras la vista se mueve, y el menú de torres se abre dentro de la vista. La vista empieza sobre los héroes. Las órdenes y señales del cooperativo siguen en coordenadas del mundo. |
| Extra — Ciudadela Caída | Hecha | Séptimo mapa, que se abre al ganar el Paso Helado. Es el primero más grande que la pantalla: 1344 × 756, casi el doble de superficie. Tres puertas (oeste, norte y este) cuyos caminos se juntan en una plaza al pie del viejo torreón y siguen como uno solo por la ciudad baja hasta una única salida al sur, así que el tramo común es donde más rinde construir. Tiene especializaciones, 12 espacios abiertos y 6 bloqueados por escombros (150, 200, 250, 300, 350 y 400), 180 de oro inicial y su propio crecimiento de vida por oleada (3,4 %). 45 oleadas que mezclan todos los enemigos anteriores (fantasmas y berserkers incluidos) con dos nuevos: el Nigromante desde la oleada 6 y el Saboteador desde la 11; jefes en las oleadas 10, 15, 20, 25, 30, 35, 40 y 44; desde la 30 cada oleada entra por las tres puertas, y la 45 es un asedio de seis jefes, dos por puerta, con ogros, berserkers, fantasmas, nigromantes, saboteadores, chamanes, acorazados, voladores y esqueletos. **Nigromante:** cuando muere un enemigo (que no sea jefe, ni esqueleto alzado, ni otro nigromante) a 100 px o menos de un nigromante vivo y no aturdido, este lo alza como esqueleto en ese mismo punto del camino; después espera 5 s para volver a alzar. Si hay varios, alza el primero que pueda. Los esqueletos alzados (150 de vida) no dan oro y dan muy poca experiencia. El nigromante es lento (40 px/s), algo frágil (340 de vida), camina y cuesta 2 vidas si llega. Se ve como el chamán teñido de violeta, y el esqueleto alzado sale de una luz violeta con chispas verdes. **Saboteador:** rápido (105 px/s) y frágil (160 de vida); al pasar a 70 px o menos de una torre que funciona, la deja sin disparar 3 s y espera 8 s para volver a hacerlo. Elige la torre más cercana y, si hay empate, la del espacio de número más bajo. No sabotea si está aturdido o si un héroe lo bloquea. La torre apagada se ve gris y oscura, con humo y chispas. Sigue apagada aunque se la mejore o especialice (es la misma torre) y aunque el saboteador muera enseguida; su espera corre también mientras está aturdido o bloqueado. Venderla y volver a construirla da una torre nueva que funciona al momento: es la respuesta del jugador, a cambio de lo que se pierde al vender. Al terminar la oleada todas las torres vuelven a funcionar, así que las partidas guardadas no guardan nada nuevo. Los dos usan sprites que ya estaban en el juego (el chamán y el duende corredor, teñidos); no se agregaron archivos. Los seis primeros mapas no los envían, ni en campaña ni en modo sin fin. Son deterministas y funcionan en cooperativo; un cliente viejo rechaza una sala de este mapa. El modo sin fin agrega la multitud del Paso Helado, nigromantes desde la oleada 7, saboteadores desde la 11 y jefes propios, con la vida creciendo 3,5 % por oleada. Según `npm run balance`, el mejor jugador simulado gana en Fácil y en Normal con y sin rangos (unos 33 a 40 minutos), en Difícil pierde sin rangos (en las oleadas 7, 9 y 45 según la semilla) y gana con los rangos al máximo, y en el modo sin fin llega a las oleadas 39 a 45 con los rangos al máximo. El aspecto es propio: ceniza con brasas sobre el suelo, un camino de piedra vieja con una plaza empedrada donde se juntan los caminos, y columnas rotas, escombros y braseros encendidos dibujados por código; solo murciélagos lo cruzan. El selector muestra siete mapas, la tecla 7 abre este y los puntos indican los siete. |
| Extra — Corazón del Abismo | Hecho | Último mapa de la campaña: era el octavo y se abría al ganar la Ciudadela Caída; desde que hay diez mapas es el décimo y se abre al ganar el Bosque Marchito (ver «Extra — Dunas Malditas y Bosque Marchito»). Fue el primer mundo de 1536 × 864, unas 2,6 pantallas. El portal de la Horda está en el mapa, cerca del centro: de él salen dos caminos que suben juntos hasta una bifurcación al norte, se separan hacia dos plazas a los lados y bajan rectos por ambos lados del portal hasta dos salidas al sur. Dos puertas bajas en los bordes oeste y este mandan caminos que suben serpenteando hasta esas plazas y se unen al camino que baja de su lado. Se eligió esta forma, distinta de todas las anteriores (un portal en el mapa, dos mitades paralelas y dos salidas), porque se lee de un vistazo: cada lado tiene su camino y las torres entre los dos caminos que bajan alcanzan a ambos. Tiene especializaciones, 14 espacios abiertos y 6 bloqueados por rocas (150, 200, 250, 300, 350 y 400), 450 de oro inicial y su propio crecimiento de vida por oleada (2 %). Son 50 oleadas que mezclan todos los enemigos anteriores con dos nuevos: el Portaescudos desde la oleada 6 y la Araña madre desde la 12. La puerta oeste se abre en la oleada 3 y la este en la 6. Hay jefes en las oleadas 10, 15, 20, 25, 30, 35, 40 y 45, y cuatro en la 49, uno por camino; como en los demás mapas, el primero llega en la 10. La 50 es el **Señor del Portal**, un único jefe mucho más fuerte, escoltado por enemigos de todas las entradas, portaescudos y arañas madre incluidos. **Portaescudos:** cada 4 s da un escudo a cada otro enemigo vivo y sin escudo a 90 px o menos (el borde cuenta). El escudo absorbe 50 de daño (más en oleadas avanzadas, con el mismo crecimiento que la vida) y dura 6 s. Nunca se escuda a sí mismo y los escudos no se suman ni se renuevan: un enemigo escudado no recibe otro hasta perder el suyo. Un portaescudos aturdido no escuda, y si no hay nadie cerca queda listo y escuda en cuanto alguien se acerca. El escudo absorbe después de la armadura y la resistencia mágica, así que la armadura no se aplica dos veces. Se rompe al absorberlo todo y si no, se acaba a los 6 s. El portaescudos es lento (38 px/s) y resistente (850 de vida, 20 % de armadura), camina y cuesta 2 vidas. Se ve como el acorazado teñido de dorado. Los escudados llevan una burbuja dorada tenue, el portaescudos suelta un pulso dorado al escudar y el escudo destella al romperse. **Araña madre:** mientras camina pone una arañita 18 px detrás de ella cada 3 s (nunca antes del comienzo del camino). No pone si está aturdida o si un héroe la bloquea, y una recién llegada espera 3 s antes de poner la primera. Cada madre tiene a lo sumo 5 arañitas vivas suyas (cada arañita recuerda quién la puso) y repone las que mueren. Al morir revienta en 2 arañitas más, que no son de nadie. La madre es lenta (34 px/s), tiene 1100 de vida y cuesta 3 vidas. **Arañita:** débil (45 de vida), muy rápida (125 px/s), da 1 de oro y cuesta 1 vida. Cuenta como invocada, así que el nigromante no alza nada de ella. Madre y arañitas son el zombi grande y el zombi diminuto teñidos de violeta, con patas de araña dibujadas por código. **Señor del Portal:** 15 200 de vida (cuatro jefes), muy lento (12 px/s), 20 % de armadura y de resistencia mágica, y los aturdimientos y congelamientos le duran un cuarto. Cuesta 15 vidas, da 500 de oro y el nigromante no lo alza. Se ve como el jefe, una vez y media más grande y teñido de carmesí; al salir se anuncia «¡El Señor del Portal en persona sale a la batalla!». Al ganar la campaña en este mapa, el cierre dice «El portal se cierra. La Horda del Abismo no volverá.». No se agregaron archivos: todo usa sprites que ya estaban o se dibuja por código. Los siete primeros mapas no envían ninguno de los tres enemigos nuevos, ni en campaña ni en modo sin fin. Son deterministas: los escudos y las arañitas solo entran en el resumen del estado cuando existen, así que una partida sin ellos da el mismo resumen que antes. Como las partidas se guardan solo entre oleadas, no se guarda nada nuevo. El modo sin fin agrega una multitud propia más liviana que la de la Ciudadela, con portaescudos desde la oleada 6, arañas madre desde la 11 y un jefe propio cada cinco oleadas desde la 38; la vida crece 2,1 % por oleada. Según `npm run balance`, el mejor jugador simulado gana en Fácil y en Normal con y sin rangos (unos 35 a 42 minutos). En Difícil pierde sin rangos (en las oleadas 20 a 22 según la semilla) y gana con los rangos al máximo. En el modo sin fin llega a la oleada 44 con los rangos al máximo. En cooperativo, con 4 jugadores en Difícil, las oleadas 44 a 50 cuestan al servidor como mucho 1,5 ms por turno de 3 ticks, de los 50 ms que dura (hasta 71 enemigos a la vez). El aspecto es propio: roca oscura agrietada con chispas de lava y de luz violeta, un camino de basalto con plazas donde se juntan los caminos, grietas que brillan, agujas de roca y estandartes rotos de la Horda dibujados por código. El portal del centro se dibuja al doble de tamaño y es uno solo para sus dos caminos. Solo murciélagos lo cruzan. El selector mostraba ocho mapas; con diez, la tecla 0 abre este. |
| Extra — Dunas Malditas y Bosque Marchito | Hecho | Mapas octavo y noveno, entre la Ciudadela Caída y el Corazón del Abismo, que pasa a ser el décimo: la campaña tiene 10 mapas y tenía entonces 90 estrellas (150 desde que hay cinco dificultades). Quien ya había ganado el Abismo, o tenía un récord sin fin en él, lo conserva abierto. Los dos miden 1536 × 864 y tienen especializaciones, 14 espacios abiertos y 6 bloqueados por rocas (150, 200, 250, 300, 350 y 400). **Dunas Malditas** (8) tiene una sola entrada, al norte: el camino baja con dos curvas hasta una bifurcación en el centro y se parte en dos ramales iguales, uno al oeste y otro al este, cada uno con su salida. Son 46 oleadas, con 220 de oro inicial y 3,2 % más de vida por oleada. **Bosque Marchito** (9) tiene dos puertas, al oeste y al norte, cuyos caminos se cruzan en un claro del centro y siguen de largo hasta salir por el este y el oeste: las cuatro esquinas del claro alcanzan los dos caminos. Son 48 oleadas, con 360 de oro inicial (hay dos puertas que cubrir desde el principio) y 2,6 % más de vida por oleada. En los dos, el primer jefe llega en la oleada 10, hay jefes cada cinco oleadas y la última es un asedio de seis jefes, tres por camino, con casi todos los enemigos. No envían portaescudos, arañas madre ni al Señor del Portal, que siguen siendo del Abismo. **Cuatro enemigos nuevos.** Gusano de arena (Dunas desde la oleada 6, Bosque desde la 8; 780 de vida): anda 4 s a la vista y 3 s bajo la arena; enterrado nada lo elige, lo daña, lo frena ni lo bloquea, pero sigue avanzando y un montículo de arena muestra por dónde va. Tamborilero (Dunas desde la 9, Bosque desde la 11; 380 de vida): mientras vive y no está aturdido, los demás enemigos a 100 px o menos andan un 35 % más rápido; varios tambores no se suman. Trol del bosque (Bosque desde la 7; 1050 de vida): si pasa 3 s sin recibir daño, recupera el 8 % de su vida por segundo; si arde, no se cura. Bruja del pantano (Bosque desde la 9; 420 de vida y 30 % de resistencia mágica): cada 9 s maldice al héroe vivo más cercano a 150 px o menos, que no puede usar habilidades durante 5 s; aturdida o bloqueada no maldice. El héroe lleva una marca violeta y su tarjeta dice «maldición» con los segundos que faltan. **Edificios del mapa.** Cada uno tiene un Santuario (un oasis con ruinas en las Dunas, un círculo de piedras en el Bosque) que cura 8 de vida por segundo a los héroes a 100 px o menos y no se puede destruir. También hay Nidos: uno en las Dunas (900 de vida, paga 150 de oro) y dos en el Bosque (1000 de vida, 160 de oro cada uno). Desde la oleada 5 y solo durante las oleadas, un nido manda cada 7 s una cría débil (55 de vida, sin oro ni experiencia) al punto más cercano del camino, con un máximo de 3 vivas a la vez; no manda más cuando a la oleada ya no le quedan enemigos propios, así que nunca la alarga por sí solo. Las torres y las habilidades no lo atacan: solo un héroe que lo tenga a su alcance y no tenga con quién pelear. Destruido, deja de mandar crías por el resto de la partida y paga una sola vez. Los nidos están lejos del centro, así que hay que elegir entre mandar un héroe y cuidar el camino. Los dos edificios se ven en el minimapa, el nido dañado muestra su vida y al caer se avisa «¡Nido destruido!». La vida de los nidos se guarda con la partida y se valida al cargarla, en el juego y en el servidor; las partidas guardadas antes se siguen cargando. Si la cuenta tiene una partida que esta versión del servidor no sabe leer (por ejemplo, de un mapa agregado después), una más vieja no la reemplaza: solo una guardada después, o terminar esa misma partida. **Dos torres nuevas**, que solo ofrecen estos dos mapas; la simulación rechaza construirlas en los demás, también en cooperativo. Fuego (100 de oro, alcance corto): prende a un enemigo, voladores incluidos, que sigue recibiendo daño mágico durante 3 s; los fuegos no se suman, se renuevan, y vale el más fuerte. Sus ramas son Lanzallamas (quema a todos en una zona) y Brea (arde el doble de tiempo y frena). Sísmica (130 de oro): no apunta; cada 2,5 s sacude el suelo a su alrededor, daña y aturde un momento a todo lo que anda por tierra y saca a la superficie al gusano enterrado. No alcanza a los voladores, y a los jefes el aturdimiento les dura la mitad. Sus ramas son Terremoto (mucho más alcance) y Martillo (más daño y aturdimiento más largo). El menú de construcción muestra seis opciones en estos mapas y cuatro en los demás. **Balance**, según `npm run balance` con las semillas 3, 5 y 11: el mejor jugador simulado, que no usa las torres nuevas, gana los dos mapas en Fácil y en Normal con y sin rangos (en Normal, unos 40 a 44 minutos en las Dunas y 39 a 41 en el Bosque). En Difícil pierde sin rangos (oleadas 17 y 25 en las Dunas; 23 y 28 en el Bosque) y gana con los rangos al máximo. El Bosque se suavizó después de publicarlo: sin rangos en Difícil caía en las oleadas 12 a 14, antes que el Abismo (20 a 22), y en Normal, medido con 16 semillas, perdía 5 partidas por los fantasmas de las oleadas 28 a 32. Ahora los grupos numerosos de las oleadas 4 a 20 traen un 20 % menos de enemigos y los fantasmas desde la 24 son un 40 % menos, todos más espaciados. Con otras 16 semillas gana 15 en Normal, y en Difícil sin rangos cae entre las oleadas 20 y 25. Mandar a la arquera a los nidos también gana en las tres semillas de los dos mapas. Con las torres nuevas mezcladas gana en Normal las tres partidas del Bosque y dos de tres en las Dunas; con Fuego en los ocho primeros espacios gana una de tres en las Dunas y ninguna en el Bosque, y con Sísmica en todos no gana nunca, así que ninguna sirve para todo. En el modo sin fin de las Dunas llega a las oleadas 32 a 34 sin rangos y a la 36 con los rangos al máximo; en el del Bosque, a la 12 o la 30 sin rangos, según la semilla, y a las 36 a 38 con los rangos al máximo. En cooperativo, con 4 jugadores en Difícil y las torres nuevas, las últimas seis oleadas cuestan al servidor como mucho 4,3 ms por turno de 3 ticks en las Dunas (hasta 87 enemigos a la vez) y 3,3 ms en el Bosque (hasta 118), de los 50 ms que dura. Todo es determinista: el fuego, la maldición, el gusano enterrado y los nidos solo entran en el resumen del estado cuando existen, así que los otros ocho mapas dan el mismo resumen y se juegan igual que antes. El aspecto es propio y se dibuja por código: arena clara con dunas, cactus, ruinas y huesos en las Dunas; suelo verde azulado, árboles secos y hongos que brillan en el Bosque. Los únicos archivos nuevos son los dibujos de las dos torres y los estandartes de sus ramas, hechos con `tools/tower-art.py`. El selector muestra diez mapas: las teclas 8 y 9 abren estos dos, la 0 el Abismo, y los puntos indican los diez. |
| Extra — Talentos de héroe | Hecho | Un héroe en rango 3 desbloquea sus dos talentos por 6 estrellas, una sola vez, y usa uno; cambiar entre partidas es gratis. **Bruno:** Muralla (frena a 3 enemigos en lugar de 2) o Espinas (devuelve a quien lo golpea la mitad del daño, como daño mágico: la armadura no lo reduce, la resistencia mágica y los escudos sí). **Lira:** Ojo de halcón (15 % más de alcance) o Flecha perforante (su disparo básico ignora la armadura). **Orlan:** Brasas (el Meteoro deja 4 segundos de suelo que prende fuego a quien lo pisa) o Sobrecarga (su disparo básico salta a otro enemigo a 100 px o menos). **Grajo:** Bendición (las torres a 130 px o menos disparan un 12 % más rápido; no se acumula y se corta si cae) o Segunda vida (los héroes caídos vuelven en la mitad del tiempo). Son datos (`src/data/talents.ts`) que cambian los valores del héroe antes que los rangos, que refuerzan también lo que agrega un talento; las reglas del juego solo leen esos valores. Sin talentos, los diez mapas dan los mismos resúmenes de estado que antes, con y sin rangos. En cooperativo no se usan, igual que los rangos. Al continuar una partida valen los talentos de ese momento, como los rangos. Un avance anterior a los talentos se carga sin ninguno; uno que no existe, sin rango 3 o que las estrellas no pagan se descarta sin tocar los rangos y sus estrellas quedan libres. Al unir dos dispositivos vale la última elección de cada héroe (haber elegido cuenta más que haber solo desbloqueado) y, si las estrellas no alcanzan para todos, se conservan los más recientes; los que no alcanzan se descartan, así que con tres dispositivos puede faltar uno según el orden en que se unan, con sus estrellas libres para desbloquearlo otra vez; un servidor anterior que no los conozca no los borra del dispositivo. Medido con el mejor jugador automático, los cuatro héroes en rango 3 y tres semillas por mapa (`npm run balance -- talents`): en Difícil gana las 30 partidas sin talentos, con el primero de cada par y con el segundo. En el modo sin fin (Normal) llega en promedio a la oleada 41,6 sin talentos, a la 42,0 con los primeros y a la 41,5 con los segundos; cada uno de estos dos promedios incluye una partida del Abismo perdida en la oleada 15. Con cada talento por separado y 16 semillas en Difícil (`TALENTS_EACH=1 HARD_ONLY=1 BALANCE_SEEDS=100-115`), pierde 0 o 1 partidas de 16 en la Fortaleza (sin talentos, 0), de 0 a 3 en el Paso Helado (sin talentos, 2) y ninguna en la Ciudadela Caída, y en vidas conservadas ninguno resulta mejor que su par en todos los mapas medidos. |
| Extra — Pesadilla e Infierno | Hecho | Dos dificultades por encima de Difícil, disponibles desde el principio en todos los mapas, en campaña, sin fin y cooperativo. Cambian solo la vida de los enemigos y el oro inicial (`src/data/difficulty.ts`); las otras tres se juegan igual que antes. Las estrellas y los récords se cuentan aparte, así que el total pasa de 90 a 150. Los valores salen de medir con el mejor jugador automático, que nunca mueve a los héroes, con los cuatro en rango 3 y 8 semillas por mapa (`BALANCE_DIFFICULTY=inferno HARD_ONLY=1 BALANCE_SEEDS=3,5,11,21,100-103 npm run balance -- talents`). En Pesadilla, con el primer talento de cada par, gana al menos 3 de 8 en los diez mapas (el Paso Helado es el más duro). En Infierno gana los cuatro primeros mapas siempre y en los otros seis gana entre 0 y 3 de 8: para ganarlos hay que mover a los héroes y elegir mejor. Sin rangos, los dos quedan fuera de su alcance en casi todos los mapas; en cooperativo no se usan rangos ni talentos, así que allí son mucho más duros. El servidor cooperativo tiene que actualizarse junto con el juego: uno anterior crea la sala en Normal y descarta las estrellas de estas dificultades. |

**Diferencias con lo planeado en la fase 2**

- **Música:** no entró en la fase 2. Se agregó después: una pista en bucle (detalle en la sección 10).
- **Animaciones:** al principio los sprites eran de una sola imagen y el movimiento se resolvía con un salto al caminar. Después se reemplazaron héroes y enemigos por personajes animados del paquete DungeonTileset II de 0x72 (CC0): cada uno tiene un ciclo de reposo y uno de carrera, y los héroes que lo traen muestran un cuadro de golpe al recibir daño. Los cuadros avanzan con el reloj de la partida, así que se detienen con la pausa y se aceleran con la velocidad x2. Siguen mirando hacia donde avanzan. El paquete no trae ataque ni muerte, así que se dibujan por código: el guerrero y los enemigos que lo enfrentan se adelantan unos píxeles con cada golpe y los héroes a distancia retroceden un poco al disparar; al recibir daño, la unidad destella en blanco y luego en rojo, y el enemigo retrocede un poco si se sabe de dónde vino el golpe; el enemigo que muere cae de espaldas y se desvanece antes de desaparecer (el que llega a la salida no), y el héroe que cae se desploma donde estaba antes de esperar atenuado en su punto de partida. Las unidades se dibujan según dónde tienen los pies, de modo que la que está más abajo en la pantalla tapa a la de atrás; los voladores quedan siempre por encima. Es solo dibujo: la simulación no cambia.
- **Agregado:** pausa (`P`), que figuraba en los controles pero no en ninguna fase.
- **Agregado:** el guerrero suelta a un enemigo menor para frenar a uno más peligroso. Sin esa regla los jefes pasaban sin ser atacados.

**Cómo quedó la progresión (fase 3)**

- **Estrellas:** 3 por conservar al menos el 90 % de las vidas, 2 por la mitad, 1 por cualquier otra victoria. Se cuentan aparte en cada dificultad, así que hay 150 en total (10 mapas × 5 dificultades × 3; con tres dificultades eran 90, y antes 27 con los 3 mapas originales, 45 con 5, 54 con 6, 63 con 7 y 72 con 8).
- **Dificultad:** Fácil (enemigos con 20 % menos de vida y 30 % más de oro inicial), Normal, Difícil (15 % más de vida y 10 % menos de oro), Pesadilla (25 % más de vida y 15 % menos de oro) e Infierno (40 % más de vida y 20 % menos de oro). Las dos últimas están pensadas para héroes en rango 3 con talentos (ver «Extra — Pesadilla e Infierno»).
- **Rangos de héroe:** cada héroe tiene 3 rangos permanentes que cuestan 1, 2 y 3 estrellas. Cada rango suma 10 % de daño y de vida y quita 7 % de recarga a sus habilidades. Llevar a los cuatro al máximo cuesta 24 estrellas.
- **Talentos:** un héroe en rango 3 desbloquea sus dos talentos por 6 estrellas y usa uno (ver «Extra — Talentos de héroe»). Los cuatro héroes con rangos y talentos cuestan 48 de las 150 estrellas.
- **Desbloqueo:** un mapa se abre al ganar el anterior en cualquier dificultad. Uno que ya se ganó, o que tiene un récord en el modo sin fin, sigue abierto aunque se agreguen mapas antes de él.
- **Guardado:** en el navegador. Más tarde se sumó guardarlo también en el servidor (ver "Extra — Avance en el servidor"), que lo comparte entre dispositivos.

**Comandos del proyecto**

| Comando | Qué hace |
|---|---|
| `npm run dev` | Abre el juego en el navegador |
| `npm test` | Pruebas de la lógica |
| `npm run e2e` | Pruebas en un navegador real |
| `npm run balance` | Simula partidas con jugadores automáticos y muestra hasta dónde llegan |
| `npm run build` | Genera la versión para publicar |

## 1. Resumen

Juego de defensa de torres en 2D, jugable desde el navegador. El jugador defiende un camino contra oleadas de enemigos combinando dos recursos: **torres fijas** que compra con oro y **4 héroes** que mueve libremente por el mapa. Cada héroe tiene un rol, sube de nivel y cuenta con una habilidad especial.

Una partida dura entre 10 y 15 minutos.

## 2. Objetivos y límites

**Objetivos**

- Una partida completa de principio a fin: empezar, jugar, ganar o perder, reiniciar.
- Que mover a los héroes sea una decisión que importa, no un adorno sobre las torres.
- Que se pueda abrir desde un enlace, sin instalar nada.

**Fuera de alcance** (en todas las fases de este documento)

- Multijugador competitivo (jugador contra jugador). El cooperativo entra en la fase 5.
- ~~Cuentas de usuario y base de datos~~ — incorporado después de la fase 5: entrar con Google o con un código de jugador guarda el avance en el servidor. Sigue funcionando sin cuenta, con el progreso en el navegador.
- Servidor propio en las fases 0 a 4. La fase 5 es la única que puede requerirlo.
- Gráficos 3D.
- Compras o monetización.

## 3. Cómo se juega

1. Empieza la partida con oro inicial, 20 vidas y los 4 héroes en el mapa.
2. El jugador coloca torres en los espacios habilitados y ubica a sus héroes.
3. Al iniciar la oleada, los enemigos recorren el camino hacia la salida.
4. Cada enemigo eliminado da oro y experiencia. Cada enemigo que llega a la salida quita vidas.
5. Entre oleadas hay una pausa para comprar, mejorar y reubicar.
6. Se gana al superar la última oleada. Se pierde al llegar a 0 vidas.

### Controles

| Acción | Control |
|---|---|
| Seleccionar héroe | Clic sobre el héroe o teclas `1` a `4` |
| Mover héroe | Clic en el destino con el héroe seleccionado |
| Usar habilidad | Tecla `Q` o botón en pantalla; luego clic en el objetivo si lo requiere |
| Construir torre | Clic en un espacio libre y elegir la torre |
| Iniciar oleada | Botón en pantalla o `Espacio` |
| Mover la vista (solo mapas más grandes que la pantalla) | Arrastrar con el mouse o el dedo, flechas del teclado, o tocar el minimapa; doble pulsación de `1` a `4` la centra en ese héroe |
| Pausa | `P` o `Esc` |

## 4. Héroes

Los héroes atacan solos al enemigo más cercano dentro de su alcance. El jugador decide dónde se paran y cuándo usan la habilidad.

| Héroe | Rol | Ataque básico | Habilidad | Punto débil |
|---|---|---|---|---|
| Guerrero (Sir Bruno, el Escudo) | Bloquea el paso | Cuerpo a cuerpo; detiene hasta 2 enemigos | Golpe sísmico: aturde en área | No alcanza enemigos voladores |
| Mago (Maese Orlan) | Daño en área | Proyectil que explota | Meteoro: daño alto en una zona | Poca vida, ataque lento |
| Arquera (Lira de los Robles) | Un solo objetivo a distancia | Flecha rápida de largo alcance | Ráfaga: dispara a todos en su alcance | Daño bajo contra armadura |
| Soporte (Grajo, el Sanador) | Cura y ralentiza | Rayo débil que ralentiza | Zona de hielo: ralentiza y cura aliados dentro | Casi no hace daño |

**Reglas comunes**

- Ganan experiencia por las bajas que ocurren cerca de ellos. Nivel máximo: 5 en el MVP.
- Cada nivel aumenta vida y daño. La habilidad se desbloquea en el nivel 2.
- Si un héroe muere, reaparece en la base tras 15 segundos.
- Los niveles se reinician en cada partida (hasta la fase 3).

## 5. Torres

| Torre | Función | Costo relativo |
|---|---|---|
| Arquería | Un objetivo, cadencia rápida, alcanza voladores | Bajo |
| Cañón | Daño en área, lento, no alcanza voladores | Medio |
| Torre de hielo (fase 2) | Ralentiza, sin daño | Medio |
| Torre arcana (fase 2) | Daño alto que ignora armadura | Alto |

Cada torre se puede mejorar 2 veces y vender por el 60 % de lo invertido.

## 6. Enemigos

| Enemigo | Característica | Se contrarresta con |
|---|---|---|
| Soldado | Equilibrado | Cualquiera |
| Corredor | Rápido, poca vida | Arquera, ralentización |
| Blindado | Lento, con armadura | Mago, torre arcana |
| Volador (fase 2) | Ignora el bloqueo del guerrero | Arquera, arquería |
| Jefe | Mucha vida, quita 5 vidas si pasa | Todo el equipo coordinado |

## 7. Stack técnico

| Elemento | Elección | Motivo |
|---|---|---|
| Motor | Phaser 3 | Maduro, 2D, pensado para navegador |
| Lenguaje | TypeScript | Detecta errores antes de ejecutar |
| Empaquetado | Vite | Arranque rápido y recarga en caliente |
| Pruebas | Vitest | Se integra con Vite sin configuración extra |
| Publicación | Sitio estático (GitHub Pages, Netlify o similar) | No requiere servidor |

**Principio de arquitectura:** la lógica del juego (daño, oleadas, experiencia, economía) vive en funciones puras, separadas de Phaser y cubiertas con pruebas. Phaser solo dibuja y recibe la entrada del jugador. Los valores de balance están en archivos de datos, no dentro del código.

**Reglas para dejar abierta la puerta al cooperativo** (se aplican desde la fase 0):

- La simulación avanza en pasos de tiempo fijos, independientes de los cuadros por segundo del navegador.
- Todo lo aleatorio sale de un generador con semilla, para que dos máquinas obtengan el mismo resultado.
- Las acciones del jugador (mover héroe, usar habilidad, construir) se expresan como comandos que la lógica procesa, no como cambios directos desde la interfaz.

```
src/
  core/      lógica pura y probada (combate, oleadas, economía, niveles)
  data/      definiciones de héroes, torres, enemigos y oleadas
  scenes/    escenas de Phaser (menú, partida, fin)
  entities/  representación visual de héroes, torres y enemigos
  ui/        barra de estado, botones, panel de compra
```

## 8. Fases

### Fase 0 — Base

Proyecto creado, un mapa con su camino y un enemigo que lo recorre de principio a fin.

**Listo cuando:** el juego abre en el navegador y el enemigo llega a la salida.

### Fase 1 — MVP jugable

- Oleadas (10), vidas, oro, victoria y derrota.
- Los 4 héroes con movimiento, ataque básico, habilidad, niveles y reaparición.
- 2 torres (arquería y cañón) con compra, mejora y venta.
- 3 enemigos (soldado, corredor, blindado) y un jefe en la oleada final.
- Interfaz mínima: vidas, oro, oleada actual, retratos de héroes con recarga de habilidad.
- Gráficos con figuras geométricas.

**Listo cuando:** una persona que no conoce el juego puede completar una partida sin explicación.

### Fase 2 — Profundidad

- Torres de hielo y arcana.
- Enemigo volador y armadura con tipos de daño.
- Segunda habilidad por héroe (nivel 4).
- 20 oleadas y ajuste de balance.
- Sprites y animaciones propias en lugar de figuras.
- Sonido y música.
- Velocidad x2 y tutorial breve en la primera partida.

**Listo cuando:** existen al menos dos estrategias distintas que permiten ganar.

### Fase 3 — Progresión

- 3 mapas con caminos distintos, uno con doble entrada.
- Estrellas por mapa según vidas restantes.
- Mejoras permanentes de héroes entre partidas.
- Guardado del progreso en el navegador.
- Selector de dificultad.

**Listo cuando:** el progreso se conserva al cerrar y volver a abrir el navegador.

### Fase 4 — Pulido y publicación

- Controles táctiles y diseño adaptado a móvil.
- Modo sin fin con puntuación.
- Efectos visuales, pantalla de carga y opciones de volumen.
- Revisión de rendimiento con muchas unidades en pantalla.
- Publicación en un enlace público.

**Listo cuando:** el juego se mantiene fluido en un móvil de gama media.

### Fase 5 — Cooperativo en línea

De 2 a 4 jugadores defienden juntos el mismo mapa.

- Sala de espera: un jugador crea la partida y comparte un código o enlace para que los demás se unan.
- Reparto de héroes: cada jugador elige los suyos. Con 2 jugadores, 2 héroes cada uno; con 4, uno cada uno.
- Oro y vidas compartidos. Cualquier jugador puede construir, mejorar y vender torres.
- La oleada empieza cuando todos marcan que están listos.
- Señales rápidas sobre el mapa ("ayuda aquí", "voy yo") en lugar de chat de texto.
- La dificultad escala según la cantidad de jugadores.
- Si un jugador se desconecta, sus héroes siguen atacando solos y puede volver a entrar a la misma partida.
- El modo de un jugador se mantiene intacto y sigue funcionando sin conexión.

**Enfoque técnico:** servidor autoritativo que ejecuta la misma lógica de `src/core/` y envía el estado a los navegadores, que solo dibujan y mandan comandos. Opción recomendada: Colyseus sobre Node. Alternativa sin servidor propio: conexión directa entre navegadores (WebRTC) con un jugador como anfitrión, más barata pero menos estable.

**Listo cuando:** 4 jugadores en redes distintas completan una partida entera sin que sus pantallas muestren estados diferentes.

## 9. Riesgos

| Riesgo | Mitigación |
|---|---|
| El cooperativo obliga a reescribir la lógica | Aplicar desde la fase 0 las tres reglas de la sección 7 |
| El servidor de la fase 5 genera costo mensual | Evaluar la alternativa entre navegadores antes de contratar hospedaje |
| El alcance crece antes de terminar el MVP | No empezar la fase 2 hasta cerrar el criterio de la fase 1 |
| Los héroes vuelven irrelevantes a las torres, o al revés | Balance en archivos de datos y pruebas sobre la lógica |
| Mover 4 héroes resulta agobiante | Atajos `1` a `4`, pausa entre oleadas y ataque automático |
| El arte retrasa el proyecto | Figuras geométricas hasta la fase 2 |

## 10. Decisiones pendientes

- ~~Ambientación y nombres de los 4 héroes~~ — resuelto: «Reino bajo asedio». Un portal se abrió y la Horda del Abismo (demonios y orcos, y también no muertos, chamanes y ogros, al mando del Señor del Portal) marcha sobre el reino de Valdemora; los cuatro héroes son lo que queda de la guardia real. El juego pasa a llamarse **Valdemora: La Última Guardia** («Valdemora» en la pantalla de inicio del teléfono). Los héroes son Sir Bruno, el Escudo (Guerrero), Lira de los Robles (Arquera), Maese Orlan (Mago) y Grajo, el Sanador (Soporte). El menú muestra el nombre completo con el rol debajo; donde falta espacio (la barra de héroes de la partida, la sala del cooperativo y los avisos) se usa el nombre corto: Bruno, Lira, Orlan y Grajo. Los mapas conservan sus nombres; la Fortaleza es el último bastión. Los nombres están en `HERO_STYLE` (`src/entities/styles.ts`) y el título y las frases, en `src/ui/setting.ts`; los identificadores internos de los héroes no cambian.
- ~~Origen del arte~~ — resuelto: paquetes de Kenney y, para héroes y enemigos, de 0x72, todos con licencia CC0 (detalle en `public/assets/CREDITS.md`). Se puede reemplazar por arte propio sin tocar la lógica.
- ~~Música de fondo~~ — resuelto: «JRPG Epic Rock Battle Theme #1» de HydroGene (CC0), en bucle, al 12 % del volumen elegido.
- ~~Si el juego debe funcionar en móvil desde el MVP o recién en la fase 4~~ — resuelto: en la fase 4 (controles táctiles, aviso para girar el teléfono, instalable en la pantalla de inicio).
- ~~Fase 5: servidor autoritativo o conexión directa entre navegadores~~ — resuelto: servidor propio que reparte las órdenes por turnos de 50 ms; cada navegador simula la misma partida y el servidor guarda la copia de referencia, que envía completa si alguno se desvía o se reconecta.
- ~~Fase 5: cómo publicar el servidor en internet~~ — resuelto: túnel de Cloudflare hacia el contenedor, que sirve el juego y el cooperativo desde la misma dirección.
