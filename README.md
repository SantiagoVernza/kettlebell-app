# Kettlebell

App web para seguir un plan de entrenamiento con una kettlebell ajustable: sesiones guiadas con temporizador, registro de series, sugerencias de progresión, historial y gráficas.

- Funciona sin conexión y se instala como app en el teléfono.
- No tiene cuentas ni servidor: los datos se guardan solo en el teléfono.
- **No toma el control de tu música.** Los avisos son pitidos cortos generados en el momento (Web Audio) que suenan encima de YouTube Music u otra app, sin pausarla. La voz viene apagada.

## Instalar en el teléfono

**Android (Chrome):** abre la dirección de la app, toca el menú ⋮ y elige **Instalar app** (o **Agregar a la pantalla principal**).

**iPhone (Safari):** abre la dirección en Safari, toca **Compartir** y luego **Agregar a pantalla de inicio**. Tiene que ser Safari: desde otros navegadores en iPhone puede no aparecer la opción.

Después de instalarla, ábrela una vez con internet para que guarde todo; desde ahí funciona sin conexión.

### Antes de la primera sesión: prueba de audio

En **Ajustes → Prueba de audio**, pon tu música y sigue los pasos. Si la música se pausa o baja con los pitidos, la app te ofrece apagar el sonido y quedarte con vibración y avisos en pantalla.

## Limitaciones conocidas

| | Android (Chrome) | iPhone (Safari) |
|---|---|---|
| Pantalla encendida durante la sesión | Sí | Sí, en iOS 16.4 o más reciente. En versiones anteriores, desactiva el bloqueo automático mientras entrenas. |
| Vibración | Sí | No: Safari no permite vibrar desde una web. |
| Pitidos sobre la música | Sí | Sí. La app pide el modo de audio "ambiente" para no interrumpir la música. |
| Si se bloquea la pantalla | El tiempo sigue contando bien, pero los pitidos no suenan hasta que vuelvas a la app. | Igual. |

- **El temporizador no se atrasa:** cuenta con la hora del reloj, no con "ticks". Si sales de la app o se bloquea la pantalla, al volver la sesión está en el punto correcto.
- **Los datos viven en ese navegador.** Si desinstalas la app o borras los datos del navegador, se pierden. En iPhone, la app instalada y Safari guardan datos por separado. **Exporta un respaldo** de vez en cuando (Ajustes → Datos → Exportar respaldo).
- **Actualizaciones:** cuando hay una versión nueva, aparece un aviso en la pantalla Hoy con el botón **Actualizar ahora**. Nunca se actualiza sola en medio de una sesión.

## Editar el plan

Todo el plan (ejercicios, series, repeticiones, escalones de peso, discos, semana tipo y ciclo de 5 semanas) está en [`src/data/plan.ts`](src/data/plan.ts). Las reglas de progresión están en [`src/engine/progression.ts`](src/engine/progression.ts).

## Desarrollo

Requiere Node.js 20.19 o más reciente.

```sh
npm install
npm run dev      # servidor local en http://localhost:5173
npm test         # pruebas unitarias del motor
npm run build    # versión de producción en dist/
npm run preview  # sirve dist/ en http://localhost:4173
```

Cada push a `main` corre las pruebas, compila y publica en GitHub Pages (`.github/workflows/deploy.yml`).

### Datos guardados y migraciones

Los datos de versiones anteriores se migran al abrir la app (`src/store/migrate.ts`). Antes se guarda una copia completa en `kb.backup_pre_v2` (IndexedDB). No cambies los nombres de las claves `kb.*`, la dirección de la app ni `inicio` en el plan. Un ejercicio que sale del plan se marca `inactivo: true`; no se borra, porque el historial lo usa.

Para probar la migración con un respaldo real (no lo agregues al repositorio): `KB_RESPALDO=/ruta/respaldo.json npm test`.

### Estructura

- `src/data/` — el plan y sus tipos.
- `src/engine/` — lógica pura con pruebas: ciclo, carga de discos, pasos de la sesión, temporizador, registro, progresión, logros.
- `src/store/` — configuración y estado (localStorage), historial (IndexedDB), respaldo JSON.
- `src/audio/` — pitidos con Web Audio, vibración y bloqueo de pantalla.
- `src/figures/` — siluetas de los ejercicios en SVG.
- `src/ui/` — pantallas (Hoy, Sesión, Historial, Progreso, Ajustes, Técnica).
- `build/sw-plugin.ts` — genera el service worker con la lista exacta de archivos al compilar.

### Auditoría de dependencias

`npm audit --omit=dev` no reporta vulnerabilidades en lo que se publica. `npm audit` reporta avisos moderados en `css-what`, que solo usa una herramienta de compilación (`@preact/preset-vite`) sobre el código propio; no llega al navegador.
