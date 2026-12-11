# Mazmorra Roguelite Cooperativo — Especificación Técnica y Fases

Documento de diseño y arquitectura para un Action Roguelite 2D en tiempo real, jugable desde el navegador, con control directo de héroes, progresión mediante joyas y equipamiento, y modo cooperativo en línea.

---

## 1. Visión y Bucle Central

### Premisa Narrativa
Una antigua fortaleza subterránea ha colapsado bajo una maldición. El **Guerrero** desciende a las catacumbas con un único objetivo: rescatar a los miembros de su orden (**Arquera**, **Mago** y **Soporte**) capturados en las profundidades, y recuperar las **Joyas del Núcleo** antes de que los demonios sellen la superficie.

### Bucle de Juego (Core Loop)
```
[ Campamento Central ]
       │  (Elegir héroe, gastar joyas en forja/runas)
       ▼
[ Expedición a la Mazmorra ]
       │
       ├─► Limpiar salas en combate en tiempo real (WASD + mouse + dash)
       ├─► Abrir cofres (armas temporales, pociones, armaduras)
       ├─► Rescatar héroes enjaulados (se desbloquean para futuras runs)
       ├─► Derrotar al Jefe del Piso
       ▼
[ Desenlace de la Expedición ]
       ├─► Si mueres: pierdes el equipo temporal, pero conservas las Joyas acumuladas.
       └─► Si triunfas: regresas al campamento con bonificaciones y atajos abiertos.
```

---

## 2. Arquitectura de Software

Se mantiene la filosofía del proyecto: **Simulación desacoplada del renderizado (Phaser)**.

| Capa | Responsabilidad | Dependencias |
|---|---|---|
| `core/` | Lógica pura de combate, estadísticas, inventario, generación de salas e IA. Cero Phaser. Probable al 100% con tests unitarios rápidos. | Ninguna |
| `entities/` | Mapeo de sprites, hojas de animación (0x72), efectos visuales, interpolación y sonido. | Phaser |
| `scenes/` | Escena de Campamento, Escena de Mazmorra, Menú de Sala Multijugador. | Phaser, `core/` |
| `net/` | Cliente de sincronización WebSocket, serialización de inputs y estado compartido. | `core/` |
| `server/` | Servidor autoritativo de salas (Node.js), asignación de IDs de jugadores y validación de salas. | `net/` |

---

## 3. Sistema de Progresión y Equipamiento

### Monedas y Recursos
1. **Joyas (Meta-progreso Permanente):** Se obtienen de monstruos de élite y cofres raros. No se pierden al morir. Se usan en el Campamento para:
   - Desbloquear ranuras de gemas en los héroes.
   - Forjar armas iniciales de nivel superior.
   - Mejorar estadísticas base (+Vida, +Velocidad, +Reducción de enfriamiento).
2. **Oro y Equipo de Mazmorra (Temporal / Run actual):**
   - **Armas:** Espada corta, Mandoble, Dagas, Arco largo, Báculo de fuego, Báculo de hielo. Cada arma define el combo de ataque básico.
   - **Prendas / Ropa:** Túnica ligera (más velocidad), Cota de malla (armadura pasiva), Capa espectral (dash extendido).
   - **Pociones:** Salud, Velocidad temporal o Invulnerabilidad breve.

### Héroes Jugables
- **Guerrero:** Ataque cuerpo a cuerpo en arco amplio, bloqueo defensivo, alta salud.
- **Arquera:** Disparo a distancia perforante, voltereta rápida, daño crítico elevado.
- **Mago:** Proyectiles mágicos teledirigidos, teleportación corta, daño en área (*AoE*).
- **Soporte:** Emisión de ondas de curación/escudos, empuje de enemigos, auras pasivas de velocidad.

---

## 4. Fases de Desarrollo

Para retomar el proyecto de forma ordenada, cada fase debe completarse y verificarse antes de pasar a la siguiente.

### Fase 0 — Banco de Pruebas y Movimiento Base
**Objetivo:** Tener al personaje moviéndose e interactuando con fluidez en una sala cerrada.
- [ ] Importar el paquete completo de 0x72 (`dungeontileset-ii`) a `public/assets/dungeon/`.
- [ ] Configurar spritesheet y animaciones de héroe: *idle* (reposo) y *run* (carrera) a 12 FPS con filtro `NEAREST`.
- [ ] Movimiento en 8 direcciones con aceleración y fricción usando física de Phaser Arcade.
- [ ] Mecánica de **Dash / Esquive** con cuadro de invulnerabilidad (0.2 s) y tiempo de recarga.
- [ ] Muros perimetrales con colisión precisa de 16x16.
- **Criterio de cierre:** El personaje se desplaza por la sala sin atravesar muros y el dash responde con precisión inmediata.

### Fase 1 — Sistema de Combate en Tiempo Real
**Objetivo:** Combate reactivo con armas cuerpo a cuerpo y a distancia contra enemigos básicos.
- [ ] Puntería ligada al cursor del ratón (o stick derecho en móvil/gamepad).
- [ ] Arma visible en mano del héroe con rotación angular según el ángulo de puntería.
- [ ] Ataque cuerpo a cuerpo con arco de impacto y ataque a distancia con proyectil.
- [ ] IA de enemigos básicos (Slime saltador y Soldado esqueleto perseguidor).
- [ ] Detección de impacto, cuadro de parpadeo (*hit flash*), empuje (*knockback*) y reducción de vida.
- [ ] Animación de muerte con caída y desvanecimiento de restos.
- **Criterio de cierre:** Una sala con 5 enemigos donde se puede derrotar a todos y recibir daño de manera predecible.

### Fase 2 — Estructura de Mazmorra y Salas
**Objetivo:** Conexión de salas y generación de una expedición completa.
- [ ] Algoritmo de generación modular de mazmorra (matriz de 3x3 o 4x4 salas conectadas por pasillos).
- [ ] Sistema de bloqueo de sala: al entrar el héroe, las puertas se cierran y aparecen enemigos.
- [ ] Condición de despeje: al eliminar los enemigos, las puertas se abren y aparece un cofre de botín.
- [ ] Sala especial de **Jaula de Héroe**: al interactuar con la celda, el nuevo héroe es rescatado.
- [ ] Sala final de **Jefe de Piso** (Demonio Grande) con barra de vida superior.
- **Criterio de cierre:** Recorrer 6 a 8 salas conectadas, rescatar a un héroe y vencer al jefe final para abrir la salida.

### Fase 3 — Inventario, Botín y Campamento Central
**Objetivo:** Bucle completo de meta-progreso entre partidas.
- [ ] UI de inventario simple: Arma principal, Armadura/Ropa, y 2 ranuras de Joyas.
- [ ] Interacción con cofres para soltar objetos con física de rebote en el suelo.
- [ ] Escena del **Campamento Central**:
  - Selector de héroes desbloqueados.
  - Altar de Joyas para canjear mejoras permanentes.
  - Entrada a la mazmorra para iniciar una nueva *run*.
- [ ] Guardado persistente en `localStorage` (progreso de joyas, héroes liberados y mejoras).
- **Criterio de cierre:** Perder en la mazmorra, conservar las joyas recolectadas, comprar una mejora en el campamento y empezar una nueva expedición con más salud.

### Fase 4 — Cooperativo en Línea (2 a 4 Jugadores)
**Objetivo:** Jugar con amigos en la misma mazmorra mediante salas web.
- [ ] Reutilizar el servidor Node.js y la lógica de salas con código de 4 letras.
- [ ] Lobby de selección de héroe (sin repetir héroe o permitiendo duplicados con paletas distintas).
- [ ] Sincronización de estado: posiciones de jugadores, animación activa, impactos y vida de enemigos.
- [ ] Mecánica de reanimación: cuando un amigo cae, un compañero puede revivirlo manteniendo presionado un botón durante 3 segundos.
- [ ] Reparto equitativo de joyas para todos los jugadores de la sala.
- **Criterio de cierre:** Dos navegadores distintos en la misma sala limpiando una mazmorra juntos sin desincronización visible.

### Fase 5 — Pulido, Audio y Publicación
**Objetivo:** Presentación profesional y lista para compartir.
- [ ] Integración de efectos de sonido (espadas, impactos, disparos mágicos, pasos, apertura de cofres).
- [ ] Música ambiental para la mazmorra y campamento.
- [ ] Soporte para controles táctiles en móviles y compatibilidad con mandos (Gamepad API).
- [ ] Despliegue en contenedor Docker y publicación web pública.
- **Criterio de cierre:** Juego estable en 60 FPS sin errores en consola en PC y dispositivos móviles.

---

## 5. Próximo Paso
Al retomar el proyecto, comenzar ejecutando la **Fase 0**: descargar el archivo maestro de sprites de 0x72 y construir la primera escena de prueba con movimiento y colisiones en Phaser.
