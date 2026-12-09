# Control de Tierra · Planta CEVIL (v6)

App única en GitHub Pages + API en Apps Script. Los **viajes viven solo en la planilla original** «Carga de viajes de tierra (respuestas)» y el **gasoil en «Trabajo en Cantera»**; la base nueva no los duplica, solo los consulta y escribe en su lugar.

```
tierra-cevil/
├── apps-script/Code.gs        → backend (reemplaza el Code.gs actual)
├── apps-script/Informes.gs    → informes por correo (archivo nuevo en el mismo proyecto)
└── web/                       → contenido del repo produccion-CMP/ControlTierra
    ├── index.html  app.css  config.js  manifest.json  sw.js
    ├── viaje.js (animación)  core.js  controles.js  ayuda.js  balanza.js  informes.js
    ├── vistas.js  carga.js  viajes.js  app.js
    └── img/ logo-cmp.png  icon-192.png  icon-512.png
```

## Usuarios y sectores

| Rol | Sector | Carga |
|---|---|---|
| `abastecimiento` · Responsable de abastecimiento | Cantera → balanza de ingreso (incluida) | Jornada de cantera, gasoil (cargas, llenado y medición de cisterna), viajes, balanza (PESAJE.XLS), calidad, liquidación |
| `molienda` · Responsable de molienda | Playa → molienda → silo | Turnos de molienda y silo (corrección del Informe), cubicaciones y ajustes de stock |
| `admin` | Todo | Además configuración, usuarios y parámetros |

Los roles anteriores (`cantera`, `balanza`, `calidad`) se convierten solos en `abastecimiento` al ingresar y al ejecutar `setup()`.

## Dónde se guarda cada dato

| Dato | Planilla | Hoja |
|---|---|---|
| Viajes (lectura) | Carga de viajes de tierra (respuestas) | `ViajesUnificados` (QUERY formulario + manuales) |
| Viajes (escritura) | Carga de viajes de tierra (respuestas) | `Respuestas de formulario 1` (14 columnas + O `PALADAS POR VIAJE`) |
| Choferes, dominios, orígenes, tipos, responsables | Carga de viajes de tierra (respuestas) | `CHOFER`, `DOMINIO`, `ORIGEN-DESTINO`, `TIPO VIAJE`, `RESPONSABLE` |
| Trabajos de cantera (lectura y escritura) | Trabajo en Cantera | `ProduccionCantera` (13 columnas + N `ViajesInternos`) y `MantenimientoCantera`, mismo formato que la app anterior |
| Gasoil (lectura y escritura) | Trabajo en Cantera | `CargaCombustibleCantera` (fila nueva al final, como la app original; borra filas vacías previas; columna G `IdApp`) |
| Ajuste de la cisterna | Trabajo en Cantera | `Configuracion` C2:D2 (se actualiza al guardar una medición con varilla) |
| Molienda y silo (lectura en vivo) | Informe de Producción CMP - Planta CEVIL | `Molienda`: B fecha, C turno, D paladas a molienda, G paladas silo → producción, J t balanza dinámica |
| Balanza de ingreso | PESAJE.XLS del software de la balanza → base nueva | `Pesajes` (solo tierra, `cod_mat` = `BALANZA_COD_TIERRA`, con entrada y salida) |
| Pesajes, calidad, ajustes, mediciones de cisterna, usuarios, correos, informes, parámetros | Base nueva (Control de Tierra) | una hoja por entidad |

## Actualizar el despliegue actual

| Paso | Acción |
|---|---|
| 1 | Apps Script → reemplazar `Code.gs` por `apps-script/Code.gs` |
| 2 | Agregar el archivo `Informes.gs` al mismo proyecto (Archivo → + → Secuencia de comandos) |
| 2b | Ejecutar `setup()` una vez y aceptar los permisos nuevos (correo y activadores): crea `Informes`, columnas de suscripción en `Correos`, parámetros nuevos, migra roles e instala el resumen diario |
| 2c | Solo si se cargaron jornadas con la versión anterior de esta app: ejecutar `migrarTramosACantera()` para pasarlas a «Trabajo en Cantera» |
| 3 | Implementar → Administrar implementaciones → Editar → **Nueva versión** (misma URL `/exec`) |
| 4 | Subir todo `web/` al repo (incluye `controles.js` y `ayuda.js` nuevos) |
| 5 | La cuenta que ejecuta la Web App necesita **edición** en «Carga de viajes» y en «Trabajo en Cantera», y lectura en el Informe de Producción |
| 5b | Dejar de usar la app anterior de cantera para no duplicar partes por correo |
| 6 | Configuración → Usuarios: asignar «Responsable de abastecimiento» y «Responsable de molienda» |

## Parámetros nuevos (v4)

| Clave | Por defecto | Uso |
|---|---|---|
| `COMBUSTIBLE_ID` | ID de «Trabajo en Cantera» | Planilla de gasoil |
| `CISTERNA_NOMBRE_CARGA` | `Cisterna Principal` | Nombre del llenado de cisterna |
| `MAX_LITROS_CARGA` | `600` | Tope por carga a máquina (error de tipeo) |
| `EXCLUIR_RECHAZADOS` | `SI` | Las toneladas rechazadas por calidad no suman a la playa |
| `TOLERANCIA_TARA` | `5` | % de diferencia de tara contra la habitual del camión |
| `TOLERANCIA_INVENTARIO` | `10` | % aceptable entre cubicación y stock calculado |
| `TOLERANCIA_HOROMETRO_GASOIL` | `3` | h aceptables entre horómetro de gasoil y de jornada |
| `DIAS_CUBICACION` | `30` | Días máximos sin cubicar la playa |
| `CAPACIDAD_PLAYA` / `CAPACIDAD_SILO` | vacío | t; vacío = máximo histórico |

## Controles cruzados (Tablero → Controles)

| Sector | Control | Compara |
|---|---|---|
| Abastecimiento | Carga al día | Último dato de viajes, jornada, balanza y gasoil |
| Abastecimiento | Viajes con ticket / tickets con viaje | Comprobantes a planta ↔ pesadas (dominio + hora ± `VENTANA_MATCH_MIN`) |
| Abastecimiento | Tara de cada camión | Tara de cada pesada ↔ mediana del mismo dominio |
| Abastecimiento | Pesadas repetidas | Mismo dominio dos veces en < 25 min |
| Abastecimiento | Netos normales | Neto ↔ rango intercuartil del dominio |
| Abastecimiento | Viajes posibles | Viajes superpuestos del mismo camión o chofer |
| Abastecimiento | Palas ↔ viajes | Camiones declarados por las palas ↔ comprobantes |
| Abastecimiento | Carga real de los camiones | t de balanza ÷ paladas a camión ↔ factor t/palada de molienda |
| Abastecimiento | Horómetros de la jornada | Avance del horómetro ↔ horas del tramo |
| Abastecimiento | Duración de los viajes | Carga → descarga > 4 h |
| Abastecimiento | Calidad | Rechazos (toneladas fuera del stock) y % de viajes inspeccionados |
| Abastecimiento | Nivel de la cisterna | Nivel < 0 o > capacidad, nivel bajo |
| Abastecimiento | Consumo por hora | L de cada carga ÷ horas desde la carga anterior ↔ habitual de la máquina |
| Abastecimiento | Horómetro gasoil ↔ jornada | Horómetro anotado al cargar ↔ inicial de la jornada |
| Abastecimiento | Medición de la cisterna | Varilla ↔ nivel calculado |
| Molienda | Molienda al día | Último turno del Informe o manual |
| Molienda | Cubicación periódica | Días desde la última cubicación |
| Molienda | Diferencia de inventario | Cubicación ↔ stock calculado ese día |
| Molienda | Stocks posibles | Playa y silo negativos o sobre capacidad |
| Molienda | Días de cobertura | Stock ÷ consumo medio de 14 días |
| Molienda | Factor t/palada por turno | Balanza dinámica ÷ paladas ↔ mediana (±25 %) |
| Molienda | Balanza dinámica | Turnos con paladas sin toneladas |

## Ayuda

Botón `?` fijo abajo a la derecha. Abre un panel lateral con la explicación de la pantalla, cómo se usa, cómo se calcula, consejos y los controles con observaciones del sector («Ahora conviene revisar»). Muestra un punto cuando hay algo para revisar. La guía de cubicación vive en ese panel.

## Reglas de negocio

| Tema | Criterio |
|---|---|
| Talonarios | Siguiente N° = máximo de la serie + 1, salteando los usados |
| Duplicados | No se graba un comprobante que exista en `ViajesUnificados`; editar/eliminar solo en `Respuestas de formulario 1` |
| Talonario | Viajes comunes con origen → destino, hora de carga y descarga; viajes internos como cantidad + lugar + paladas |
| Paladas a camión | (camiones a planta + internos) × `PALADAS_POR_CAMION`; otro valor queda «manual» |
| Gasoil | Carga a máquina exige horómetro, que no puede bajar respecto de la carga anterior (salvo «Guardar igual») |
| Cisterna | Ajuste de `Configuracion` + llenados − cargas a máquinas. Una medición recalcula el ajuste para que el nivel a esa hora sea el medido |
| Playa | Stock inicial / cubicación + ingreso de balanza − rechazados − consumo de molienda |
| Molienda/silo | Suma por fecha + turno del Informe; la carga manual reemplaza ese turno. Caché 10 min |
| Liquidación | PAGAR? = SI; media jornada si algún viaje del día tiene ¿JORNADA COMPLETA? = NO |

## Informes por correo (v5)

| Informe | Se envía | Contenido |
|---|---|---|
| Trabajos de cantera | Al guardar la jornada | Tramos por máquina, horómetros vs duración, paladas a camión/acopio, m³, camiones, paradas con causa y personal, t/palada del día, cruce con viajes y balanza |
| Balanza de ingreso | Al importar el PESAJE.XLS | t, camiones, t/camión, t/palada, cruce viajes ↔ tickets, taras fuera de lo habitual |
| Molienda y silo | Al corregir un turno | Paladas, m³, t de balanza dinámica, t/palada, extracción de silo, stocks y últimos 7 días |
| Cubicación | Al registrar un ajuste | Cubicado vs calculado y diferencia de inventario |
| Resumen diario | Todos los días a `INFORME_DIARIO_HORA` | Stock de playa (t, m³, días), molido, ingreso, silo, gasoil y alertas |
| Viajes, gasoil, calidad, parte del día | Manual (botón «Informe») | Configurable como automático |

El admin define en **Configuración → Informes** cuáles salen solos y si llevan PDF, y en **Correos** qué recibe cada destinatario (Para / CC / CCO).

## Parámetros nuevos (v5)

| Clave | Por defecto | Uso |
|---|---|---|
| `JORNADA_FUENTE` | `CANTERA` | Dónde vive la jornada (`BASE` = hoja Tramos) |
| `CANTERA_ID` / `CANTERA_HOJA_PRODUCCION` / `CANTERA_HOJA_PARADAS` | Trabajo en Cantera | Origen de los trabajos de cantera |
| `ORIGEN_CANTERA` | `CANTERA` | Distingue cantera propia de excavaciones para el t/palada |
| `BALANZA_COD_TIERRA` | `002` | Código de material de tierra en el PESAJE.XLS |
| `INFORME_DIARIO_HORA` | `7` | Hora del resumen diario |
| `DENSIDAD_APARENTE` | `1.48` (antes 1.6) | Solo se usa si no hay balanza dinámica. Si la base ya tiene 1.6, conviene cambiarlo |

## Novedades v6

| Tema | Cambio |
|---|---|
| Inicio | La app siempre abre en Inicio. Opción «Último día» (último día con datos). Tira «Todo en t y m³» bajo el diagrama con la diferencia contra el paso anterior y el siguiente |
| Stock | Arranca en el stock inicial / primer ajuste; antes se reconstruye hacia atrás. Si el cálculo da negativo se muestra «sin dato» hasta el próximo ajuste. Los gráficos nunca muestran valores negativos |
| Ajuste de stock | Reemplaza «cubicación»: se carga en t o m³ y la app convierte con la densidad (t/palada ÷ m³ del balde). Calculadora de pilas opcional |
| Molienda | Vista simplificada con el estado de la tierra; el vínculo con el Informe de Producción solo lo ve el admin |
| Gasoil | Corrige el error al guardar (se agrega al final de `CargaCombustibleCantera`). Modo «Ajustar nivel» de la cisterna |
| Horas | Todas las horas se escriben con números y el «:» aparece solo (730 → 07:30). Jornada y viajes sin horarios fijos: los botones de tramo salen de los horarios habituales de cada máquina y todo se puede editar; tramos y viajes que pasan la medianoche se aceptan con aviso |
| Calendario | Cada botón cambia el número del día (viajes, t de ingreso, paladas, t molidas con m³). Días con dos situaciones se parten en colores iguales. Sin la barra «menos/más» |
| Fotos de remitos | El modelo de Gemini se detecta solo (`GEMINI_MODELO_OK`); si Google retira un modelo se elige otro disponible |
| Ingreso | Se elige el usuario de una lista y se escribe la contraseña |
| Informes | Nuevo diseño con «Resumen rápido» arriba. Informe semanal (día `INFORME_SEMANAL_DIA`) y mensual (día 1) del estado de la playa y lo molido |
| Datos controlados | Diario, semanal y mensual salen solos solo si los datos están completos. Si no, quedan en «Informes retenidos» (Inicio, admin) y se avisa a los correos con «Advertencias». Desde ahí se envían igual o se descartan |

### Actualizar a v6

| Paso | Acción |
|---|---|
| 1 | Reemplazar `Code.gs` e `Informes.gs` |
| 2 | Ejecutar `setup()` una vez: crea la hoja `Retenidos`, las columnas `rSemanal`, `rMensual`, `rAlertas` en `Correos` y el parámetro `INFORME_SEMANAL_DIA` |
| 3 | Implementar → Nueva versión |
| 4 | Subir `web/` completo (caché `tierra-cevil-v10`) |
| 5 | Configuración → Informes: activar «Informe semanal» / «Informe mensual»; Correos: marcar Semanal, Mensual y Advertencias |
| 6 | Cargar un **stock inicial** de playa (y de silo) en Ajuste de stock para que se vean los stocks |

## Novedades v6.1

| Tema | Cambio |
|---|---|
| Estado de la playa | Informe diario nuevo (`playa`, columna `rPlaya` en Correos): stock actual en t y m³, variación de los últimos 7 días (ingreso − molido), proyección a `PROYECCION_DIAS` días con rango (escenario esperado y desfavorable), fecha en que se agotaría y pronóstico por día. Es controlado: si faltan datos queda retenido |
| Proyección | Ingreso y consumo promedio de cada día de la semana en las últimas 4 semanas. Los días con viajes sin balanza se estiman con las t por camión habituales. En días con lluvia ≥ `LLUVIA_MM_PARADA` mm el ingreso se reduce al factor aprendido de los días con parada por clima (o `FACTOR_INGRESO_LLUVIA`) |
| Inicio | Tarjeta «Playa de molienda: 7 días atrás y N adelante» con gráfico, rango y Δ diario con el clima |
| Tiempo | Botón en el encabezado (junto a «En línea») con temperatura actual y la mínima, la máxima y la probabilidad de lluvia de hoy. Abre el pronóstico de 16 días, las 48 horas, la lluvia de los últimos 7 días, la humedad del suelo, la evaporación y avisos de lluvia, calor y viento. Fuente: Open-Meteo (sin clave), ubicación `UBICACION_LAT` / `UBICACION_LON` |

| Parámetro | Por defecto | Uso |
|---|---|---|
| `UBICACION_LAT` / `UBICACION_LON` | -26.7872929 / -65.2535305 | Ubicación de la planta |
| `LLUVIA_MM_PARADA` | 5 | mm diarios que frenan el ingreso |
| `CALOR_C` | 35 | °C para avisar calor |
| `FACTOR_INGRESO_LLUVIA` | vacío (se calcula) | Fracción del ingreso en días de lluvia |
| `PROYECCION_DIAS` | 7 | Días de proyección (máx. 16) |

Actualizar: reemplazar `Code.gs` e `Informes.gs`, ejecutar `setup()`, nueva versión, subir `web/` (incluye `clima.js` nuevo, caché `tierra-cevil-v11`). Configuración → Informes: activar «Estado de la playa de molienda». Apps Script pedirá permiso para conectarse a servicios externos (pronóstico).

## Novedades v6.2

| Tema | Cambio |
|---|---|
| Stock muerto | `CISTERNA_STOCK_MUERTO` (500 L): el indicador, la autonomía, los avisos de nivel bajo y los informes usan el gasoil utilizable (total − stock muerto) |
| Inicio de control de la cisterna | Solo el admin (acción `ajustarCisterna`, modo «Inicio de control» en Gasoil). Fija el nivel total y no se registra como diferencia; las mediciones anteriores dejan de controlarse. Abastecimiento solo registra mediciones con varilla, que se comparan sin cambiar el nivel |
| Último día | Es siempre el día anterior; la proyección de la playa también parte de ayer |
| Calendario | Emojis por situación: ⛏️ PROD, 🔧 PARADA, 🌧️ CLIMA, 👷 FALTA, ⛔ RECH (en celular solo el emoji) |

Actualizar: reemplazar `Code.gs` e `Informes.gs`, ejecutar `setup()` (agrega la columna `tipo` en `MedicionesCisterna` y el parámetro), nueva versión, subir `web/` (caché `tierra-cevil-v12`).

## Novedades v7 · Acopios e IA de fotos

### Acopios (menú «Acopios»)
| Pestaña | Quién | Qué hace |
|---|---|---|
| Plano y stock | Todos | Plano satelital de la playa (zona E1–H4 y G5) con los sectores coloreados por estado y las toneladas de cada acopio; tarjetas con origen, calidad, ingreso, consumo y stock en t, m³ y paladas |
| Descargas (balanza) | Abastecimiento, molienda | Tickets del PESAJE.XLS con chofer y origen del viaje; selección individual, en bloque o por rango (Shift) y asignación a un acopio |
| Consumos y traslados | Molienda | De qué acopio se muele desde un turno hasta otro (o «sigue») y en qué %; las paladas salen del Informe de Producción y se pueden corregir cargándolas. Lista de turnos sin acopio |
| Armar mezcla | Molienda | Elegís acopios, proporciones y toneladas; calcula paladas de cada uno y la composición, y registra los traslados |
| Dibujar sectores | Admin | Se tocan las celdas del plano para formar cada sector fijo |

Hojas nuevas en la base: `Sectores`, `Acopios`, `DescargasAcopio`, `MovimientosAcopio`. Archivo nuevo: `apps-script/Acopios.gs` y `web/acopios.js`, `web/img/playa-acopios.jpg`.

### IA de fotos
`leerComprobante` prueba en orden el último modelo que funcionó, el de `GEMINI_MODELO` (vacío = automático), los Flash vigentes y los que la clave tenga disponibles; si uno está retirado o sin cuota pasa al siguiente. Los errores de clave se informan con la causa. Configuración → «Probar IA de fotos» (o `probarIA()` desde el editor) muestra qué modelo funciona.

Actualizar: reemplazar `Code.gs` e `Informes.gs`, **agregar `Acopios.gs`**, ejecutar `setup()`, Implementar → **Nueva versión**, subir `web/` (caché `tierra-cevil-v13`).

## Novedades v8

| Tema | Cambio |
|---|---|
| IA de fotos | Elige primero los Flash estables más nuevos que tenga la clave (ej. 3.8 → 3.7 → 3.6 → 3.5…), sigue el modelo que Google sugiere en el error 404 y reintenta los 503 |
| Diagrama de Inicio | Cada paso en t y m³ con su referencia en paladas: cantera (a planta + acopiado en cantera), viajes (paladas por camión × `T_POR_PALADA_CANTERA`), balanza (t, m³ y densidad), playa, molienda (paladas al cajón) y silo (entra por balanza de molienda, sale por paladas) |
| Ingreso dual | Balanza primero; los viajes a planta sin ticket se completan con paladas del camión × t por palada |
| Camiones | Configuración → Camiones: paladas por viaje de cada dominio, con sugerencia según la balanza |
| Solo editores | Controles, avisos y errores no se muestran sin iniciar sesión |
| Proyección | «Días de stock» en lugar de «Se agota»; línea y casilla «HOY» |
| Ajustes con autorización | Ajustes de stock (playa/silo) y de nivel de la cisterna llevan motivo obligatorio y, si no los hace el admin, quedan pendientes hasta que el admin los autoriza en Inicio (hoja `Solicitudes`). Los ajustes de acopios no requieren autorización. Las mediciones anteriores a un inicio de control de la cisterna ya no marcan diferencia |
| Configuración | Correos por persona con grupos y explicación al pasar el mouse; Informes como tarjetas con vista previa |
| Gasoil | Operación en tiempo real, «Otra máquina» (se agrega al catálogo), tanque con stock muerto, consumo promedio por día activo, evolución por día/mes/año y máquina, registro con búsqueda y orden |
| Velocidad | El servidor reutiliza la planilla y las hojas leídas en cada pedido y guarda en caché las consultas (rango, jornada, acopios, proyección) hasta la próxima carga |
| Advertencias al cargar | Molienda (t/palada y paladas fuera de lo habitual), calidad, ajustes, gasoil, viajes y jornada |
| PIN | Cada usuario puede cambiar su PIN desde su nombre (arriba a la derecha) |
| Calidad | Enviada (abastecimiento) y recibida (molienda) sobre los camiones de la balanza, en bloque; humedad en 5 niveles; caliza, basura, piedras, raíces y tierra negra en Nada/Poco/Moderado/Abundante; % arcilla/limo/arena; opción de asignar el acopio |

Actualizar: reemplazar `Code.gs`, `Informes.gs` y `Acopios.gs`, ejecutar `setup()` (crea `Solicitudes` y `Camiones`, columnas nuevas de `Calidad` y el parámetro `T_POR_PALADA_CANTERA`), Implementar → Nueva versión, subir `web/` (caché `tierra-cevil-v14`). Después: Configuración → Camiones → «Agregar los camiones de la balanza», revisar y guardar.

## Novedades v9

| Tema | Cambio |
|---|---|
| Revisión (menú nuevo, solo editores) | «Viajes ↔ balanza»: cada viaje sin ticket muestra hasta 3 pesajes posibles con el motivo (mismo camión fuera de la ventana, patente parecida, viaje sin patente, mismo horario) y botones Asociar / No pasó por la balanza / Corregir el viaje; tickets sueltos con Cargar viaje / No corresponde; decisiones registradas en la hoja `Asociaciones` y reversibles. «Todos los controles» reemplaza a la pestaña Controles del tablero |
| Cruce | El backend y la app usan primero las asociaciones manuales, después el cruce automático |
| Importación de balanza | Antes de importar muestra por día cuántos pesajes ya están en la base y cuántos son nuevos; después, nuevos / corregidos / ya estaban / total por día. Si el envío queda en cola por falta de conexión, lo avisa |

## Novedades v10 · Balanza

### Cómo se interpreta el PESAJE.XLS
| Señal | Columna | Tierra | Despacho de ladrillos |
|---|---|---|---|
| Material | `cod_mat` | 002 | 001 |
| Sentido | `pesoent` vs `pesosal` | entra cargado, sale vacío | entra vacío, sale cargado |
| Cliente / proveedor | `cod_clie` / `cod_pro` | sin cliente, proveedor 003 | con cliente |
| Camión | `patente` | flota (catálogo DOMINIO, Camiones y pesajes de tierra de 180 días) | cualquiera |
| Transportista | `cod_tra` | se usa para corregir patentes mal tipeadas | — |

- Se importan las filas con pesaje completo (`popcion` 2 o 4) que son tierra por material, sentido y sin cliente. Las contradictorias quedan como **dudosas** (se elige cuáles importar).
- Patentes fuera de la flota se corrigen si el transportista trae casi siempre (≥ 60 %) una patente que difiere en 1–2 caracteres, o si difieren en 1 carácter de una única patente de la flota. Se guarda la original en `dominioArchivo`.
- **Entradas sin salida**: filas `popcion` 1 activas, sin ticket de salida; se marcan «volvió a entrar», «sin salida» o «probablemente en planta» (últimas 2 h del archivo).
- **Duplicados**: clave = ticket. Nuevo → se agrega; igual → no se toca; distinto → se corrige.

### Balanza cruda
Cada importación guarda el archivo tal cual en la hoja `BalanzaCruda` (las últimas 30 importaciones o 31 días) y un registro en `Importaciones`. Revisión → «Balanza cruda» compara automáticamente el crudo con los pesajes procesados, muestra los no tomados (con importación en un clic), las entradas sin salida, el archivo completo con búsqueda y descarga CSV, y las últimas importaciones.

Actualizar: reemplazar `Code.gs`, ejecutar `setup()` (crea `BalanzaCruda`, `Importaciones` y columnas `nota`/`dominioArchivo` en `Pesajes`), nueva versión, subir `web/` (caché `tierra-cevil-v16`).

## Novedades v11 · Malas prácticas en balanza (solo tierra)

| Práctica | Cómo se detecta | Dónde se ve |
|---|---|---|
| Sin pesaje de salida | El camión salió sin pesarse y el pesaje se cerró con la tara del sistema: salida otro día, más de `BALANZA_MAX_MIN_SALIDA` (120) min después de la entrada, o `popcion` 4 | Importación, Revisión → Balanza cruda, control «Malas prácticas en balanza», informe de balanza |
| Entrada todavía abierta | Fila de entrada (`popcion` 1) activa sin ticket de salida | Ídem |
| Carga manual | La patente tiene un carácter extra (`+`, `'`, etc.), p. ej. «LHU 365+» | Ídem |

Cada caso muestra la observación del pesaje (`observ`/`observ2`) como justificación o «sin justificar». Solo se analizan pesajes de tierra; los demás materiales se ignoran. `Pesajes` guarda `manual`, `sinSalida`, `salida` y `observ`.

Actualizar: reemplazar `Code.gs` e `Informes.gs`, ejecutar `setup()`, nueva versión, subir `web/` (caché `tierra-cevil-v17`) y volver a importar los PESAJE recientes para marcar los registros ya cargados.

## Novedades v12 · Plano de la playa de molienda

- El plano de Acopios es un dibujo vectorial recto (`web/plano-playa.js`), alineado al eje del galpón (girado 46° respecto del norte; la flecha indica el norte geográfico).
- Referencias: galpón principal, galpón este, calle interna, producto terminado, límite del predio, salida a oficinas e ingreso.
- La playa de molienda es la «L» al este del galpón, con una grilla de 20 × 20 (filas A–Y, columnas 1–14). Las celdas se guardan como `F-C` (ej. `P-4`) y se muestran como `P4`.
- Cada sector se dibuja con su contorno en el color del sector y se rellena según el estado de su acopio.
- El interruptor «Foto» superpone la foto satelital enderezada (`img/playa-plano.jpg`); la preferencia queda guardada en el navegador.
- Los sectores dibujados en el plano anterior se marcan con «⚠ plano anterior» y hay que redibujarlos (Acopios → Dibujar sectores).
- Actualizar: subir `web/` (caché `tierra-cevil-v18`). No hay cambios en Apps Script.

## Novedades v13

**Calendario por grupos**
- Ingreso: trabajo en cantera (paladas), viajes de camiones, pesajes (t y tickets).
- Stock de playa: stock al cierre de cada día, variación ▲/▼ contra el día anterior y relleno de nivel. KPIs: cierre, máximo, mínimo, variación del mes y días de stock.
- Consumo: consumo de playa (paladas al cajón × t/palada), molienda → silo (balanza dinámica), silo → producción.
- Stock de silo: igual que playa.
- La elección queda guardada por navegador (`tierra_cal_grupo`, `tierra_cal_sub_*`).

**Inicio**
- Cada nodo indica si es «Movimiento» (lo que pasó en el período) o «Stock al dd/mm» (foto, no se suma).
- Playa y Silo se dibujan como pila y silo con nivel animado, variación del período y entradas/salidas.
- Conectores con flechas y partículas: verde entra a un stock, rojo sale. Respeta «reducir movimiento».

**Indicadores por camión** (Tablero → Viajes y balanza)
- Una tarjeta por dominio: viajes, días, viajes/día, total t, t/viaje (mediana), ciclo, t/m³ estimada, rango de netos, % con ticket.
- Alertas por camión: sin ticket, netos atípicos, sin salida, carga manual, rechazos.
- Exportación a CSV.

**Remitos: horómetro de pala y ticket de salida (opcionales)**
- Se graban en la planilla de viajes, columnas P «HOROMETRO PALA» y Q «TICKET SALIDA». Las columnas se crean solas.
- Si `ViajesUnificados` no trae esas columnas, se completan leyendo «Respuestas de formulario 1» por comprobante y N° de viaje.
- Para leerlas directo de ViajesUnificados hay que extender su rango a P:Q.
- Al cargar se controla el ticket contra la balanza y se avisa si el horómetro retrocede o avanza más que el reloj.
- La IA de fotos también lee estos dos campos.
- El cruce viaje ↔ pesaje usa primero el ticket de salida (frontend `conciliar` y backend `cruzarViajes_`); después, dominio y hora.
- Tablero → Cantera → «Pala cargadora en los remitos»:
  - qué pala cargó cada camión (por el rango de horómetro de la jornada);
  - minutos de pala entre camiones;
  - camiones por hora;
  - lecturas dudosas.
- Controles nuevos: `a_ticketSal` y `a_pala`.
- `rango` devuelve `palDom` (paladas por dominio).
- Actualizar: reemplazar `Code.gs` e `Informes.gs`, nueva versión de la implementación, subir `web/` (caché `tierra-cevil-v19`).

## Novedades v14

- **Silo:** días aproximados de stock (stock ÷ extracción media) en Inicio, Tablero y Calendario.
- **Playa 7 + 7:** debajo de cada fecha del eje X va una tira con clima, mm de lluvia y saldo del día (real hacia atrás, esperado hacia adelante). Queda alineada con los puntos del gráfico (plugin `alinearTira`).
- **Tablero → Balance:**
  - Las tarjetas superiores se reemplazan por dos ecuaciones visuales: 🚛 Entró ➜ 🏔️ Variación de la playa (stock, nivel y días) ➜ ⚙️ Salió, y lo mismo para el silo.
  - Abajo, chips con t/camión, t/palada, densidad y rechazos.
- **Gráficos diarios de Playa y Silo:** ingresos hacia arriba, salidas hacia abajo y un rombo con el saldo del día (verde si el stock crece, rojo si baja).
- **Renombre:** «Camiones declarados en cantera» pasa a «Cargas completas a camiones en cantera».
- **Revisión → Viajes ↔ balanza:**
  - Esquema de las dos bases (📒 talonarios, ⚖️ balanza) con los 3 pasos del cruce y cuántos unió cada uno.
  - Barra con lo que hay solo en talonarios, lo que coincide y lo que hay solo en balanza.
  - Lista registro por registro por día: viaje a la izquierda, vínculo en el medio, pesaje a la derecha. Muestra las diferencias, las posibles coincidencias para confirmar (🤔) y el sentido de la búsqueda.
  - Filtros por tipo.
- Solo cambia el frontend (caché `tierra-cevil-v20`).

## Novedades v15 · Informes visuales

- **Paleta:**
  - cabecera tierra oscura;
  - colores fijos por significado: verde = entra, naranja = sale, tierra = stock de playa, pizarra = silo;
  - resumen rápido en tarjetas tipo semáforo.
- **Estado de la playa de molienda:**
  - Tarjeta grande «Stock hoy» con m³, paladas, nivel respecto del máximo, variación de 7 días y días que alcanza.
  - Al lado, dos tarjetas con lo que lo explica: 🚛 Ingresó y ⚙️ Se molió.
  - Gráfico de variación diaria: ingreso hacia arriba, molienda hacia abajo y saldo con número; los 7 días proyectados en tono claro, con clima.
  - Proyección con indicadores y gráfico de stock (calculado, esperado y rango).
  - Tablas de detalle con columna de saldo y barra de stock.
- **Informes diario, semanal y mensual:** la misma tarjeta de stock para playa y silo, con la variación día por día de cada uno.
- **Molienda:** tarjeta de stock del silo con lo que entró de molienda y lo que salió a producción.
- **Todas las secciones:** encabezados con emoji. Los gráficos son tablas HTML compatibles con Gmail y Outlook, y en celular las columnas se apilan.
- Actualizar: reemplazar `Informes.gs` y publicar una nueva versión de la implementación.

## Novedades v16 · Reparto de la playa en acopios

Pestaña nueva en Acopios → «Reparto de la playa». La usan el rol molienda y el administrador.

- **Ecuación:** Stock de la playa (balance) = En acopios + Sin ubicar.
  - Una barra muestra la parte de cada acopio.
  - Un desplegable explica de dónde sale lo «sin ubicar»: foto sin repartir, camiones sin acopio, molienda sin acopio y otros.
- **1. Foto inicial:** se toma desde el último ajuste de playa que no sea «Corrección».
  - Se carga la cantidad de cada acopio en t o m³; los m³ se convierten con la densidad vigente.
  - Una fecha posterior al ajuste funciona como nueva medición del acopio.
  - Desde ahí, cada acopio cuenta solo los ingresos y consumos con fecha ≥ a su medición.
  - Hoja nueva: `UbicacionesAcopio`.
- **Calidad general por acopio:** Muy buena, Buena, Regular o Mala, con nota.
  - Se guarda en las columnas nuevas de Acopios (`calidadGral`, `calidadNota`, `calidadFecha`).
  - Se ve como un punto de color en el plano y como un chip en la tarjeta del sector.
- **2. Camiones sin acopio:** tickets desde el ajuste, agrupados por día y origen (el origen sale del cruce con los viajes).
  - Se sugiere el acopio activo con el mismo origen (✨) y se asigna en bloque.
  - Los rechazados por calidad no aparecen.
- **3. Molienda sin acopio:** turnos desde el ajuste, agrupados por día. Se marcan día o turnos y se asignan a un acopio con un %. Lo que no se asigna se descuenta de «Sin ubicar».
- Al marcar un acopio como agotado, el saldo que le quedaba vuelve a «Sin ubicar».
- Se avisa si «Sin ubicar» da negativo, es decir, si se repartió de más.
- Acciones nuevas: `repartoPlaya`, `ubicarAcopios`, `eliminarUbicacion`, `asignarConsumos`, `calidadAcopio`.
- Actualizar: `Code.gs` y `Acopios.gs`, nueva versión de la implementación, `web/` (caché `tierra-cevil-v21`).
- v16.1: el responsable de molienda también dibuja sectores (`guardarSectores` con rol molienda; caché `tierra-cevil-v22`).

## Novedades v17 · Formulario de acopio

- **Varios orígenes por acopio**, con proporción en partes de paladas (2 a 1, 3 a 1) o en %. Hay atajos 50/50, 2 a 1 y 3 a 1.
  - Una barra muestra el reparto y «de cada 10 paladas…».
  - Se guarda en `Acopios.origenes` como `ORIGEN:pct;…`, normalizado a 100 %.
  - `origen` queda como etiqueta «A + B».
  - La sugerencia de acopio para camiones busca coincidencias en cualquiera de los orígenes.
- **Calidad en forma de checklist:** piedras, caliza, basura, tierra negra y raíces, cada una con Poco, Mediano o Mucho.
  - Se guarda en `Acopios.contaminantes`.
  - Si no hay checklist cargado, se lee el valor anterior de `piedrasNivel`.
- **Triángulo de textura USDA interactivo:** se toca un punto o se cargan dos valores y el tercero se completa.
  - Arcilla + limo + arena se validan para que sumen 100 % en la app y en el servidor.
  - El perfil (12 clases USDA) se calcula solo y se guarda en `calidad`.
  - Las mezclas también calculan el perfil a partir de su composición.
- Actualizar: `Code.gs` y `Acopios.gs`, nueva versión de la implementación, `web/` (caché `tierra-cevil-v23`).

## Novedades v18 · Programación de informes y desempeño de camioneros

- **Día de envío:** cada informe semanal tiene su día (lunes … domingo) en Configuración → Informes (columna `Informes.dia`) y cubre los 7 días anteriores. Los mensuales salen siempre el día 1 con el mes anterior completo. `INFORME_SEMANAL_DIA` queda como valor por defecto.
- **Informes nuevos** `choferesSemanal` y `choferesMensual`:
  - KPIs: viajes a planta, toneladas, camioneros y mejor desempeño.
  - Ranking con medallas. Por camionero muestra:
    - viajes (planta + internos) y comparación con el período anterior;
    - viajes por día, t/viaje y ciclo mediano;
    - % con ticket;
    - alertas: sin ticket, patente cargada a mano, salida sin pesar y rechazos.
    - Mapa de calor de viajes por día.
- **Suscripción nueva:** columna `Correos.rChoferes` («Camioneros»).
- Actualizar: `Code.gs` e `Informes.gs`, nueva versión de la implementación, `web/` (caché `tierra-cevil-v24`). Luego tildar «Camioneros» a quien corresponda y activar «Envío automático» en los informes nuevos.

## Novedades v19 · Revisión: candidatos y correcciones de balanza

- **Pesajes sin viaje:** se listan los viajes sin pesaje cuya descarga está a ±8 h. Van primero los de la misma patente (✅), después los de patente parecida y por último por cercanía horaria. Cada uno tiene su botón Asociar (asociación manual en `Asociaciones`).
- **Corregir pesaje** (enlace «corregir» en cada pesaje de Revisión):
  - Se pueden cambiar fecha, hora, dominio, bruto, tara y neto (el neto se recalcula), o anular el pesaje. El motivo es obligatorio.
  - Lo usan abastecimiento y molienda con autorización del administrador (`Solicitudes`, tipo `correccionPesaje`); el administrador lo aplica directo.
  - Hoja nueva `CorreccionesPesaje`, con el dato original en JSON. En `Pesajes` se agregan `corregido` y `claveOrig`.
  - `importarPesajes_` aplica las correcciones al reimportar: no duplica, no pisa y no vuelve a agregar los anulados. Devuelve `corregidos`.
  - Las correcciones se listan en Revisión; el administrador puede deshacerlas (vuelve el dato original).
- Actualizar: `Code.gs`, nueva versión de la implementación, `web/` (caché `tierra-cevil-v25`).

## v19.1

- Configuración → Informes arma la lista desde `INFORMES_DEF`, así los informes nuevos aparecen aunque todavía no existan en la hoja `Informes` (se agregan al guardar).
- Los mensuales salen el **día hábil `INFORME_MENSUAL_HABIL` (por defecto 2)** de cada mes, con el mes anterior completo.
  - Se cuentan de lunes a viernes sin feriados. Los feriados salen de los nacionales fijos, del calendario de feriados de Argentina de Google (`CalendarApp`) y del parámetro `FERIADOS` (ej. `24/09`).
  - Requiere volver a autorizar el script una vez por el permiso de calendario.
- Actualizar: `Code.gs` e `Informes.gs`, nueva versión; `web/` (caché `tierra-cevil-v26`).
- v19.2: `ACCIONES` pasa a construirse la primera vez que se usa (`acciones_()`). Así el script funciona sin importar el orden de los archivos en el editor de Apps Script; antes fallaba con «ReferenceError: correos_ is not defined» si Informes.gs quedaba después de Code.gs.
- v19.3: informe de camioneros sin puntaje.
  - Ranking por cantidad de viajes a planta; los internos van en una columna aparte.
  - KPIs: viajes a planta, toneladas totales, promedio por viaje, camioneros, días trabajados y tiempo promedio de viaje.
  - `kpis_` arma filas de 3 cuando la cantidad de tarjetas es múltiplo de 3.

## v19.4 · Cisterna y modo visualizador

- **Registro de cargas (Tablero → Combustible):** ahora incluye los llenados de la cisterna (`R.cisternaCargas`); antes solo mostraba las cargas a máquinas.
- **Cálculo de la cisterna en `cisterna_`:**
  - Se calcula carga por carga y no por día.
  - Si un llenado supera la capacidad, el nivel se limita a la capacidad y el exceso queda en `excesos`. Si una carga lo deja por debajo de 0, queda en `faltantes`.
  - El panel muestra un aviso solo a usuarios con sesión.
  - Cuando dos registros tienen la misma hora, primero se suma el llenado.
- **Inicio de control:** guarda el nivel medido, la fecha y la hora (columna E «Hora» de Configuración). Desde ahí cuentan solo los movimientos posteriores a esa hora; antes descontaba las cargas del día y podía restarlas dos veces si se anotaban después.
- **Visitantes (sin sesión):** no ven controles ni faltantes.
  - Inicio: sin «Para revisar» ni «Estado de la carga»; se reacomodan cisterna y gráficos.
  - Viajes: sin la diferencia con cantera, % con ticket, columnas Estado y Sin ticket, alertas de dominio, viajes sin ticket, tickets sin viaje ni netos atípicos.
  - Balance: sin ajustes medido vs calculado.
  - Cantera: sin la tarjeta de pala.
  - Combustible: sin mediciones ni consumo entre cargas.
- Caché `tierra-cevil-v27`. Actualizar `Code.gs` y `web/`.

## v20 · Corrección de ajustes y Bases de datos (admin)
- **Configuración → 🗄️ Bases de datos** (`#/datos`, solo admin): lista todas las hojas de la base con cantidad de registros, búsqueda, ✏️ editar, 🗑 eliminar y ＋ agregar. Enlaces directos a la base y a las planillas externas (viajes, cantera/combustible, informe de producción).
- Cada cambio exige motivo y queda en la hoja nueva **AuditoriaAdmin** (antes / después / usuario / fecha). Se crea sola.
- Control de concurrencia: si el registro cambió desde que se abrió, el guardado se rechaza.
- `pinHash` de Usuarios no se muestra. AuditoriaAdmin es solo lectura.
- **Cargar → Ajuste de stock**: el admin tiene ✏️ en cada ajuste registrado (lugar y tipo como lista).
- Backend: `adminHojas`, `adminLeer`, `adminFila` (roles admin, con lock).

## v21 · Informes por correo, personalización, configuración y pantallas más livianas
- **Informes por correo**: los estilos se pasan a cada elemento (CSS en línea) al generar el informe. Gmail, Outlook, el celular y los reenvíos ya no pierden el formato. En el `<style>` queda solo el ajuste para celular. Tablas con clases propias (sin selectores anidados). El mensual queda por debajo de los 102 KB, el límite a partir del cual Gmail recorta el mensaje.
- **Personalizar cada informe** (Configuración → Informes → ✏️ Personalizar contenido):
  - título propio (también se usa en el asunto) y mensaje al inicio;
  - elegir qué bloques aparecen (resumen rápido, control de datos, botón, tarjetas, gráficos y tablas de cada sección);
  - la vista previa muestra los cambios antes de guardar.
  - Columnas nuevas en Informes: `titulo`, `ocultos`, `intro`. Se crean solas.
- **Configuración**: las pestañas se agrupan en Cantera · Viajes y camiones · Informes · Sistema.
- **Visualizadores** (sin sesión): no ven ajustes de stock ni referencias a ellos.
- **Responsable de molienda**: puede importar la balanza de ingreso.
- **Pantallas cargadas**: Balance, Viajes, Cantera, Calidad y Combustible muestran primero los indicadores y gráficos principales. El resto queda en «📋 Ver información detallada», que recuerda si se dejó abierto. En Inicio, «Para revisar» muestra 4 observaciones.

## v22 · Visto bueno del stock de playa
- Nuevo módulo **Cargar → Visto bueno de stock** (responsable de molienda y admin). Muestra el stock calculado de playa o silo al cierre de una fecha, en t, m³ y paladas, y lo que entró y salió desde el último control.
  - ✅ **Coincide**: registra el visto bueno sin tocar el stock.
  - ⚠️ **No coincide**: registra la diferencia (parece haber más / menos) con un comentario obligatorio. Queda como pendiente hasta el próximo ajuste o visto bueno.
  - 📏 **Medir y ajustar**: lleva al ajuste de stock.
- **Seguimiento**: línea de tiempo con vistos buenos, observaciones y ajustes, y un gráfico del stock con los controles marcados.
  - Si después de un visto bueno se cargan o corrigen datos de esa fecha o anteriores y el stock cambia más que `TOLERANCIA_VISTO_BUENO` (3 %) y `DIFERENCIA_MIN_VISTO_BUENO` (50 t), avisa con el valor nuevo.
- **Controles**:
  - «Control de stock periódico» acepta un ajuste o un visto bueno.
  - Nuevo control «Visto bueno del stock de playa»: cada `DIAS_VISTO_BUENO` (7) días, y avisa si hay una observación pendiente o si el stock cambió después del visto bueno.
- **Inicio**: la fila «Control de stock de playa» y una etiqueta en el nodo Playa («✅ visto bueno dd/mm»; «⚠️ observado» solo para editores).
- **Informes de estado**: una línea con el último visto bueno o la observación pendiente.
- Hoja nueva **VistosBuenos** [id, fecha, hora, nodo, estado, stock, m3, apreciacion, nota, usuario, ts]. Se crea sola. Acciones nuevas: `guardarVistoBueno` y `eliminarVistoBueno` (esta última solo admin).

## v22.1 · Horómetro de pala en viajes con decimal
- Corrección: el campo de horómetro del remito usaba la clase `hr`, que la app trata como hora, y convertía «16154.2» en «16:15». Ahora usa `hrm`.
- Formato: hasta 1 decimal, con punto o coma (16154.2 / 16154,2). Al salir del campo se normaliza a «16154.2». Con 2 decimales se marca en rojo y no deja guardar.
- Backend: `horNum_` / `horONulo_` validan y redondean a 1 decimal. Se aplican al guardar, al leer la planilla y a la lectura con IA. La columna HOROMETRO PALA se guarda con formato `0.0`.

## v22.2 · Horas del talonario sin forzar
- Al cargar la hora de carga, la descarga **ya no se completa sola**. La estimación (carga + ciclo medio del chofer) aparece solo como texto gris «≈ HH:MM» dentro del campo y no se guarda. Hay que escribir la hora del talonario.
- «Precargar desde balanza» crea los renglones solo con el **N° de ticket** y deja carga y descarga vacías para completarlas con el talonario. Los renglones con ticket y sin horas se validan, ya no se descartan.
- La etiqueta del ticket muestra «balanza HH:MM (Δ N min)» como referencia; la hora guardada es la del talonario. El botón «usar» de la balanza sigue disponible, pero solo se aplica si se toca.
- Corrección: el campo **Ticket** también tenía la clase `hr`, que la app trata como hora, y recortaba el número a 3 dígitos. Ahora usa `hrm`.

## v22.3 · Registro de cargas del archivo de balanza y recuperación del PIN
- **Cargar → Balanza de ingreso**:
  - nueva tarjeta «Registro de cargas del archivo», con la última carga (cuándo, quién, archivo), el rango de fechas de los registros, los pesajes y los nuevos;
  - historial de las últimas 15 cargas;
  - el aviso de importación completa muestra fecha, hora, usuario y rango de registros.
- **`restablecerPinAdmin()`**: se ejecuta desde el editor de Apps Script.
  - Pone un PIN nuevo al usuario «Admin» (o al primer admin). Si existe la propiedad del script `ADMIN_PIN_NUEVO`, usa ese valor (4 a 8 dígitos) y después la borra; si no, genera uno de 6 dígitos.
  - Lo muestra en el registro de ejecución, lo envía por correo al dueño del script y lo anota en AuditoriaAdmin.

## v22.4 · Corregir registros de viajes y cantera
- Nuevo módulo **Cargar → Corregir registros** (abastecimiento y admin), en `#/cargar/corregir/viajes|cantera`.
  - Búsqueda por período y por texto (talonario, chofer, dominio, máquina, operador u origen).
  - **Viajes**: un renglón por talonario. ✏️ abre el talonario en modo edición (`#/cargar/viajes/<fecha>/<N°>`). Se puede cambiar cualquier campo, incluso la fecha. Los talonarios de hojas históricas aparecen marcados «histórico · planilla»; el backend impide duplicarlos.
  - **Cantera**: un renglón por fecha y máquina. ✏️ abre la jornada de esa fecha.
  - **Historial de correcciones**: antes y después de cada cambio, con usuario, fecha y motivo.
- Al editar un talonario o una jornada ya registrada, aparece un campo «Motivo de la corrección (opcional)».
- Backend:
  - `guardarViajes_` (edición), `eliminarViajes_` y `guardarJornada_` (cuando reemplaza una jornada existente) registran el cambio en AuditoriaAdmin.
  - Acciones nuevas: `viajesEditables` y `historialCorrecciones`.

## v23 · Capacidades, neto por camión, terceros, lugares, calendario, acopios automáticos y plano con SILO
- **Capacidad máxima** de la playa y del silo, editable desde Tablero → Balance (chip «📐 capacidad», molienda y admin). Se aplica a las barras, los gráficos y los informes. Acción `guardarCapacidades`.
- **Neto por camión**: tabla en Tablero → Viajes → detalle con pesajes, media, desvío, CV, rango normal (media ± k·σ), mín/máx y pesajes fuera de rango.
  - Robusta a errores groseros (descarta valores a más de 4 MAD).
  - Parámetros `NETO_K_SIGMA` (2), `NETO_VENTANA_DIAS` (180) y `NETO_MIN_PESAJES` (5).
  - En Revisión y en los controles, «neto fuera de lo normal» muestra la media, el desvío y la tolerancia.
- **Informes semanales**: se elige la semana (lunes a domingo, domingo a sábado, sábado a viernes…) y el día de envío; se muestra el próximo envío. Columna nueva Informes.`inicio`.
- **Unificar y agrupar lugares** (`#/maestros/lugares`, abastecimiento y admin):
  - detecta nombres duplicados o parecidos y los unifica;
  - permite asignar grupo (p. ej. «Excavaciones ciudad») y tipo (Cantera propia, Excavación, Planta, Relleno);
  - se aplica al leer los viajes, sin tocar la planilla original. Hoja nueva `LugaresMapa`.
  - En Tablero → Viajes, «Viajes por origen» se ve por lugar, grupo o tipo.
- **Patentes y proveedores** (`#/maestros/patentes`): cada camión se marca Propio o Tercero, con proveedor y paladas.
  - En las evaluaciones (indicadores por camión e informe de camioneros), los terceros se agrupan por proveedor, se ocultan o se muestran. `TERCEROS_EVALUACION` y selector en el tablero.
  - Columnas nuevas Camiones.`propiedad` y `proveedor`.
- **Calendario**:
  - Ingreso → Cantera usa los colores de la cantera. Viajes y Pesajes colorea si coinciden los viajes a planta con los pesajes (los internos no cuentan) y marca el origen (⛏️ cantera propia / 🏗️ excavación).
  - Consumo es una sola vista de molienda (playa → silo) más silo → producción.
  - Stock reúne playa y silo.
- **Acopios simplificados**:
  - Cada acopio indica qué camiones **recibe automáticamente** (lugares, grupos, tipos y/o calidad, desde una fecha). Los pesajes se asignan solos según el origen del viaje cruzado; si no hay cruce, se toma el origen de los viajes del mismo camión ese día.
  - Pestaña «Ingresos»: automático / a mano / sin acopio / sin origen. Molienda y admin reasignan o vuelven al automático.
  - **Receta de consumo** (p. ej. 2 paladas de cantera : 1 de excavación) que rige hasta la próxima; la anterior se cierra sola.
  - **Salida de tierra** (relleno de excavaciones o de la cantera): descuenta el stock de la playa y del acopio.
  - Columnas nuevas: Acopios (`recibe`, `recibeCalidad`, `auto`, `recibeDesde`) y MovimientosAcopio (`receta`, `partes`, `lugar`, `toneladas`).
- **Plano**: un solo GALPÓN y recuadro **SILO** (de 2H a 8O).


## v24 · Unificación de lugares, dominios, hora de informes, últimas actualizaciones y lluvia

| Cambio | Detalle |
|---|---|
| Unificar lugares | Las reglas se guardan por nombre exacto: varias modificaciones en una sola grabación (antes variantes con tildes/mayúsculas se pisaban). Columnas ordenables (clic en el encabezado; se recuerda el orden). |
| Dominios | «Patentes» pasa a «Dominios y proveedores» (`#/maestros/dominios`). |
| Hora de informes | Parámetro `INFORME_HORA` (HH:MM). Se edita en Configuración → Informes; reinstala el disparador al guardar. |
| Últimas actualizaciones | Tarjeta en Inicio visible para todos (también lectores/visitantes): fecha del último dato y momento de la última carga por registro. El usuario se muestra solo con sesión. Se guarda en la propiedad `ULT_ACTUALIZACION`. |
| Lluvia en gráfico | «Playa: ingreso y consumo diario» marca 🌧️ (⛈️ ≥ 20 mm) los días con lluvia ≥ `LLUVIA_MM_MARCA` (Open-Meteo, histórico) o con parada por clima en cantera. Tooltip con mm. |

- Actualizar: `Code.gs`, `Informes.gs`, nueva versión de la implementación, `web/` (caché `tierra-cevil-v37`).
- Tras actualizar: Configuración → Informes → guardar la hora una vez para reinstalar el disparador.

## v25 · Ciclos por origen, capacidad del silo por geometría y consumo del silo con t/palada de molienda

| Cambio | Detalle |
|---|---|
| Ciclos por origen | Tablero → Viajes: tabla «Ciclo por origen/grupo/tipo» (mediana, p25–p75, mín/máx, rango normal, fuera de rango, CSV). El control «Duración de los viajes» marca largos y cortos según el rango de cada origen (Q1 − 1,5·IQR a Q3 + 1,5·IQR, mínimo 5 viajes; si no, ≤ `CICLO_MAX_MIN`, 240 min). La carga de viajes estima la descarga con el ciclo habitual del origen. |
| Capacidad del silo | Capacidad máxima → «📐 Calcular…»: cono 1 (11 m), conos 2 y 3 (8 m, centros a 15 m) y cono intermedio opcional, con ángulo de reposo y densidad editables. «Usar como capacidad» carga el valor en `CAPACIDAD_SILO`. |
| Consumo del silo | Extracción del silo = paladas × t/palada de molienda (balanza dinámica ÷ paladas al cajón), promedio móvil de 30 días por fecha (mín. 50 paladas con balanza; si no, último valor válido). `F_SILO` ya no se usa. |

## v26 · Inicio en dos líneas, control de stock unificado, silo por conos y atraso por días hábiles

| Cambio | Detalle |
|---|---|
| Inicio | Línea 1 Abastecimiento: Cantera (paladas a camiones × t/palada, camiones cargados) → Viajes a CEVIL (desde cantera / excavaciones / otros; camiones de cantera ↔ viajes) → Balanza (tickets ↔ viajes; ≈ t de excavaciones = balanza − cantera) → Ingreso a playa (último ingreso). Línea 2 Molienda: Playa (stock, ingresos hasta) → Molienda → Silo → A producción (paladas × t/palada de molienda). |
| Últimas actualizaciones | Cada registro muestra «Último dato», «Estado» y «Última carga». El atraso cuenta solo días hábiles (`DIAS_NO_LABORABLES`, por defecto domingo). Viajes toma la marca temporal del formulario. |
| Control de stock | Un solo módulo: «Coincide» = visto bueno; «No coincide» = ajuste (t o m³). Tipo único «Ajuste»; observación opcional. Los ajustes de usuarios no admin siguen pidiendo autorización. |
| Silo | Calculadora por conos (1, 2, 3 e intermedio): alto → m³ y t. Geometría y densidad en Capacidad máxima (`SILO_ANGULO`, `SILO_H1`, `SILO_H23`, `SILO_SEP`, `SILO_INTERMEDIO`, `DENSIDAD_SILO`). |
| Servidor | Extracción del silo con t/palada móvil de molienda (`F_SILO_VENTANA`, `F_SILO_MIN_PALADAS`) también en informes. Hoja Ajustes suma columnas unidad, cantidad, detalle. |

- Actualizar: `Code.gs`, `Informes.gs` (y `Acopios.gs` sin cambios), nueva versión de la implementación, `web/` (caché `tierra-cevil-v39`).

## v27 · Revisión simplificada: cruce talonarios ↔ balanza y controles en semáforo

| Cambio | Detalle |
|---|---|
| Cruce | Resumen (viajes, % cruzados, pesajes, sin cruzar), chips de errores probables (patente distinta, hora muy distinta, viaje sin patente, viaje sin pesaje, pesaje sin viaje, neto fuera de lo normal, falta importar balanza) y tira de días con barras viajes/pesajes. Tablero por día: viajes sin pesaje a la izquierda, pesajes sin viaje a la derecha, sugerencia 🤔 con «Asociar», selección de uno de cada lado → «Asociar». Cruzados y decisiones plegados. |
| Pendientes de balanza | «Falta importar balanza» solo para viajes posteriores al último pesaje importado (antes: posteriores al último pesaje del mismo día). |
| Carga de viajes | Recuadro de cruce del día: pesadas sin viaje y viajes sin pesada, con acceso a Revisión filtrada por ese día. |
| Controles | Semáforo (rojo / amarillo / sugerencias / en orden) filtrable y tarjetas por sector; el detalle abre en ventana con «Ir a revisar». |

- Actualizar: solo `web/` (caché `tierra-cevil-v40`). Apps Script sin cambios desde v26.

## v28 · Revisión por tickets, Balance por nodo, Inicio con dato/estimado y menú de edición a la derecha

| Cambio | Detalle |
|---|---|
| Revisión | Lo principal son los tickets de balanza sin talonario: lista a la izquierda; al elegir uno, 1) viajes del mismo camión (±1 día; libres primero, los ya cruzados muestran con qué ticket), 2) viajes sin ticket en horario parecido con otras patentes (caracteres distintos resaltados) con «Es este viaje» o «Corregir patente del ticket», 3) cargar el talonario que falta o «No es un viaje». Viajes sin ticket, diferencias, cruzados y decisiones quedan plegados. |
| Tablero › Balance | Selector Playa / Silo: resumen, gráfico diario, evolución del stock (con capacidad, ajustes y vistos buenos), ajustes y detalle de un nodo a la vez. |
| Gráficos grandes | Corregido: la clase `.lg` de la leyenda de Revisión (v27) achicaba los gráficos «Evolución de stocks» y «Conciliación diaria». |
| Inicio › Abastecimiento | Grilla con filas por unidad (camiones/viajes, paladas, toneladas) y columnas Cantera → VIAJES A CEVIL → desde cantera / desde excavaciones (ancho proporcional) → Balanza → Ingreso a playa. Cada valor marcado DATO o ESTIMADO. Comparaciones gráficas: camiones de cantera ↔ viajes desde cantera, tickets ↔ viajes de talonarios e ingreso a playa dato vs estimado. |
| Encabezado | Cargar, Revisión, Liquidación y Configuración a la derecha. |

- Actualizar: solo `web/` (caché `tierra-cevil-v41`). Apps Script sin cambios desde v26.

## v29 · Inicio en cascada, acopios por sector y mezcla

| Cambio | Detalle |
|---|---|
| Inicio › Abastecimiento | Cascada en toneladas: cargado en cantera − viajes internos = cantera → CEVIL + excavaciones (+ otros) = viajes a CEVIL ± diferencia con la balanza = llega a CEVIL − rechazos = ingreso a playa. Barras llenas = dato, rayadas = estimado. Cada columna abre su detalle (datos y cómo se estima). Barra dato vs estimado con leyenda fuera de la barra. |
| Tablero › Combustible | «Consumo diario por máquina» con columnas lado a lado. |
| Acopios › Ingresos | Elegir tickets ya no vuelve la lista arriba. «Orígenes sin sector» arriba: elegís el sector y queda como regla. Asignación a mano con «recordar el origen». Solo cuenta como pendiente lo posterior al último ajuste. |
| Acopios › Sectores | Cada sector define qué orígenes recibe (un origen va a un solo sector) y uno se marca como «mezcla y consumo». Al guardar se crea el acopio del sector si falta; al agotar un acopio se abre otro con las mismas reglas. |
| Acopios › Mezcla y consumo | La proporción (receta) se elige por sector. Turnos de molienda sin proporción se descuentan del sector de mezcla. |
| Servidor | Sectores suma columnas `origenes` y `mezcla`; acción `origenSector`. |

- Actualizar: `Code.gs` y `Acopios.gs` (Informes.gs sin cambios desde v26), nueva versión de la implementación, `web/` (caché `tierra-cevil-v42`).

## v30 · Acopios en una sola pantalla, mezcla como consumo proporcional y editor de plano por arrastre

| Cambio | Detalle |
|---|---|
| Mezcla | El sector de mezcla y consumo no tiene stock propio: cada palada al cajón de molienda se descuenta de los sectores puros según la proporción vigente (o de uno solo, si así se define desde una fecha). La proporción se elige por sector; al agotar un acopio, la proporción sigue en el nuevo acopio del mismo sector. |
| Pantalla única | Plano + panel: mezcla para molienda, camiones sin sector (asignar origen → sector) y lista de sectores; al tocar un sector, su detalle (stock, ingresos, consumo, calidad, orígenes que recibe). Plegados abajo: camiones que ingresaron, salidas e historial, foto inicial. |
| Editor de plano | Herramientas Pintar (arrastrar), Rectángulo, Mover (sector completo) y Borrar; color y nombre por sector; marca de sector de mezcla. Funciona con mouse y pantalla táctil. |
| Servidor | `guardarReceta` acepta componentes por sector; el sector de mezcla sin orígenes no crea acopio; se quitó el consumo por defecto del sector de mezcla; `continuarRecetas_` al agotar. |

- Actualizar: `Acopios.gs` (y `Code.gs` de la v29 si no se subió), nueva versión de la implementación, `web/` (caché `tierra-cevil-v43`).

## v31 · Velocidad de carga

| Cambio | Detalle |
|---|---|
| Jornada de cantera | Pide solo tramos y horómetros (`jornada` con `partes: ['tramos']`); antes leía además viajes, pesajes, Informe de Producción y calidad, y esperaba un `rango` de 21 días completo para los patrones de horario. Los patrones se actualizan en segundo plano cada 12 h. Error → mensaje con «Reintentar». |
| Copiar día anterior | Una sola consulta de tramos de 10 días (antes hasta 10 consultas completas). |
| Viajes / Molienda / Revisión | Piden solo lo que usan (`viajes,pesajes` / `molienda,silo` / cruce sin combustible ni molienda). |
| Calidad | No espera al cálculo de acopios (máx. 2,5 s; completa en segundo plano). |
| Resumen | Tras guardar, las pantallas usan el resumen anterior y lo actualizan en segundo plano. |
| Cliente | Memoria de 1–5 min para lecturas repetidas, sin consultas duplicadas en paralelo; límite de 90 s con aviso claro. |
| Servidor | `jornada_` y `rango_` aceptan `partes` (sin `partes` devuelven todo, como antes). |

- Actualizar: `Code.gs`, nueva versión de la implementación, `web/` (caché `tierra-cevil-v44`).

## v32 · Fluidez: pantalla al instante, caché del servidor por área e informes en segundo plano

| Cambio | Detalle |
|---|---|
| Jornada de cantera | Se abre al instante con lo último guardado en el equipo (o vacía con los horómetros conocidos) y se verifica con el servidor por detrás. Si el servidor tarda o falla, se puede cargar igual. Al guardar vuelve a Cargar (no abre el día completo). |
| Caché del servidor | Guardar algo ya no borra todo: solo el área tocada (cantera, viajes, balanza, molienda, gasoil, acopios). El índice de viajes (47.000 filas) se actualiza leyendo solo las filas nuevas. |
| Precalentado | Disparador cada 10 min (`precalentar`) que mantiene listos el resumen, el índice de viajes y la jornada. Se instala solo con la primera consulta de la versión nueva. |
| Informes automáticos | Se encolan y se envían 1 minuto después (`procesarColaInformes`): guardar ya no espera el armado y envío del correo. |
| Borrado de jornada | En bloques (`deleteRows`) en lugar de fila por fila. |
| Diagnóstico | Cada respuesta informa versión y milisegundos; las consultas de más de 8 s quedan en la hoja `Rendimiento`. Si el servidor no está actualizado, el admin ve un aviso. |

- Actualizar: `Code.gs` (Informes.gs y Acopios.gs sin cambios), **nueva versión de la implementación**, `web/` (caché `tierra-cevil-v45`).
