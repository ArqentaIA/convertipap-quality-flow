# Roadmap

## NIP independientes de Visor 1 y Visor 2
- [x] Separar los registros de Visor 1/2 y restaurar NIP anteriores de A/B sin tocar máquinas ni Visor 3.
- [x] 29 pruebas aprobadas; navegador sin sesión verifica Visor 1/2 y Monitor A/B: rechazan NIP del otro grupo, abren con el propio, conservan al recargar y piden al reabrir. Pantallas físicas y Configuración con sesión no comprobadas.
- [ ] Publicar la separación para que el sitio de planta use los NIP propios (espera publicación del Ing. Óscar).

## Edición sin límite y celdas auditadas
- [x] Retirar 36 h en bobina madre de Control de Calidad, Cortes e importadas; conservar 36 h en fuera de turno, permisos, motivos y concurrencia.
- [x] Marcar datos auditados, incluidos anteriores, en pantalla y Excel; agrupar eventos por rollo para no mezclar correcciones autorizadas en lote.
- [x] 28 pruebas aprobadas; adgral abre edición de 5429-7 antiguo, 5282-7 fuera de turno permanece bloqueado; reporte y Excel real muestran tres campos corregidos de 5429-7. No se editaron rollos ni se publicó.

## Vigencia FOR-CAL-05 en etiquetas
- [x] Aplicar solo a nuevos registros de Control de Calidad desde 13/11/2026 12:20:50 México; conservar FOR-CAL-04 y revisión original en anteriores y fuera de turno, sin cambiar QR, importadas, cintas ni datos operativos.
- [x] 14 pruebas aprobadas y tres encabezados revisados en navegador con lecturas simuladas: nuevo FOR-CAL-05, anterior y fuera de turno FOR-CAL-04; tres QR presentes. Sin registros nuevos, cambios de datos ni publicación.
- [x] Corrección pedida por el Ing. Óscar: la leyenda impresa conserva «Rev. 01» en ambos formatos (FOR-CAL-05 · Rev. 01); pruebas actualizadas y aprobadas.
- [ ] Verificar reimpresión con sesión real: no se pudo obtener sesión del solicitante; requiere iniciar sesión en la vista previa. Impresión física no comprobada.

## Tres carruseles de visores
- [x] Crear tres enlaces nuevos con secuencias MP-04/05, MP-06/07 y MP-01/04/05/06/07, una máquina por minuto; conservar enlaces y datos actuales sin cambiar permisos.
- [x] Cinco pruebas aprobadas; tres carruseles abiertos sin sesión/PIN, cambio real al minuto confirmado con datos de ambas plantas y pantallas revisadas; enlace anterior conservado, sin errores de pantalla. No publicado.

## Formato de etiqueta importada
- [x] Reutilizar el formato vigente de bobinas fabricadas sin lecturas de fabricación; conservar seis variables, datos del registro y tres QR propios.
- [x] Reimpresión real 00248-0 y tres QR decodificados; 23 pruebas aprobadas. Corregida declaración de papel que exportaba Carta en lugar de media carta; PDF revisado visualmente, sin escritura de datos ni cambios en producción. No publicado ni impresión física comprobada.

## SKU compartido en importadas
- [x] Completar únicamente SKU faltantes del mismo producto mediante confirmación del conteo y transacción auditada desde catálogo o asignación en rollo; conservar claves existentes y demás campos.
- [x] Con adgral: aviso PSK32 con 113 pendientes y cancelación sin cambios en ambas entradas; confirmar guardado de producto temporal, lectura posterior y etiqueta PDF. Prueba transaccional revertida cubre solo vacíos, claves existentes, otro producto, concurrencia, auditoría y permiso capturista. 10 pruebas unitarias aprobadas; 759 importadas, huellas de datos/SKU y totales de fabricación idénticos tras limpiar la prueba; visores sin cambios de código. No publicado ni repetido navegador con Karina/Sinay.

## Importadas en Edición de Bobina Madre
- [x] Mostrar bobinas -00 en la búsqueda con paginación propia y reutilizar la asignación auditada de SKU faltante sin ampliar edición histórica.
- [x] Verificado con adgral: 00248-00 encontrado, SKU confirmado SSK103132260 guardado y releído, etiqueta PDF generada, auditoría confirma los demás datos idénticos. Pruebas unitarias del permiso/SKU y 36 h; no se repitió navegador con Karina/Sinay. No publicado. Prueba SQL revertida no ejecutable por limitación del servicio de consultas.

## Consulta transversal de Bobinas Madre Imp y SKU
- [x] Revisar correspondencias y solicitar confirmación: PSK32=SSK103132260 autorizado; PHR31/PTC31 sin clave hasta captura de Calidad con aviso.
- [x] Verificar en navegador Karina (catálogo PSK32), Sinay (asignación individual real 00247-00 auditada), consulta y PDF/QR; ambos descargan reporte de 759 filas. jrivera consulta sin catálogo ni asignación. Totales de producción y huella de estado de visores idénticos antes/después; importadas sin enlaces de fabricación. No publicado ni impresión física verificada.
- [x] Autorizar consulta y cortes de importadas en ambas plantas, fuera de visores y reportes de fabricación.
- [x] Sin SKU mostrar «necesita atención Calidad SKU» y bloquear continuar; asignación individual solo Calidad/adgral, sin deducir ni completar masivamente correspondencias.
- [x] Implementar consulta por -00, detalle/historial/etiqueta y reporte independiente; 759 filas y SKU PSM33 verificados con adgral en navegador. Asignado individualmente a 00756-00 con bitácora; sin cortes reales ni cambios de producción. Pruebas de cortes/cierre/aislamiento revertidas y 7 pruebas unitarias aprobadas. No publicado; navegador Karina/Sinay e impresión física no verificados.
- [ ] Calidad debe capturar las claves autorizadas de PHR31 y PTC31: pendiente de dato real; aviso activo. PSK32 tiene referencia confirmada, sin asignación masiva a históricos.

## Bobinas Madre Imp — propuesta previa a implementación
- [x] Incorporar precisiones: nuevas capturas desde 00760-00, contador automático compartido, elección de estado por analista/Calidad, alta de proveedores por analistas, edición solo Calidad/adgral y SKU distinto con alerta sin bloqueo.
- [x] Validar Excel: 759 bobinas 1–759 sin duplicados; 622 folios numéricos y 137 -0; celda aislada 284 sin folio. Documentado en docs/bobinas-madre-imp-validacion.md.
- [x] Resolver numeración actualizada tras validación: todos los folios internos -00 con original respaldado; nuevas desde 00760-00 o después del máximo si ocupado; folios no anulables ni repetibles. Autorizados registros separados en la misma base, sin órdenes/límites ficticios.
- [x] Confirmar que todos los capturistas actuales pueden elegir estado y agregar proveedores únicamente en Bobinas Madre Imp; sin ampliar permisos de otros módulos.
- [x] Resolver administración de productos importados (Karina/Sinay/adgral) y edición (36 h desde captura). Histórico conserva fecha sin inventar hora/planta/turno/analista; QR requiere sesión por defecto.
- [x] Implementar módulo e importar 759 bobinas sin duplicados; captura/edición y permisos verificados con transacción autenticada y reversión total. Excel completo y etiqueta revisados; QR decodificados. 9 pruebas aprobadas y vista móvil comprobada. Verificación temporal retirada. No se publicó; impresión física y guardado desde pantalla con Karina/Sinay no certificados. Contador disponible 00760-00 según decisión posterior documentada.

## Código y trazabilidad SKU
- [x] Alinear validación de código con espacios y símbolos; verificar RPC autenticada: SKU en versión distinta permitido, misma versión bloqueada con mensaje claro.
- [x] Alinear SKU guardado en ambos módulos con etiqueta y QR; admitir SKU manual sin catálogo, hasta 64 caracteres; históricos operativos intactos.
- [x] Verificar con adgral alta/edición de QA_SKU+231026, captura en MP-10 del rollo 164-10 y lectura/reimpresión: SKU SSK101101285 igual al QR decodificado. 15 pruebas pasan. Campo manual fuera de turno visible; no se guardó allí ni se probó con Karina/Sinay. Producto temporal desactivado, rollo de pruebas conservado; app no publicada.

## Actualización de Variables de Calidad
- [x] Corregir guardado completo de límites y auditoría en una transacción con control de concurrencia; error PSK01 reproducido y corregido, Tensión RH 270/300/330 guardada únicamente en su borrador.
- [x] Conservar revisión/publicación y actualizar lecturas de ambos módulos y plantas con Realtime y respaldo de conexión, sin borrar valores ingresados.
- [x] Verificar con adgral guardado, revisión y publicación de producto temporal: cuatro capturas abiertas (ambos módulos × TLX/IXT) cambian 135/150/165 → 270/300/330 sin recarga, conservando el valor 150. Producto temporal desactivado; PSK01 real no publicado. Dos pruebas aprobadas, sin errores de pantalla. Cuentas Karina/Sinay no probadas; app aún no publicada.

## PSC01: variable RH duplicada
- [x] Retirar RH únicamente de los dos perfiles vigentes de PSC01, conservando Tensión RH; respaldo y motivo en bitácora. 1,937 muestras y 32,268 mediciones históricas sin cambios (huellas verificadas).
- [x] Verificar PSC01 MP-04 con administrador en Control de Calidad y Captura fuera de turno: Tensión RH visible, RH ausente; verificar ambos perfiles vigentes y prueba SQL de regresión.

## Reportes completos
- [x] Corregir consulta mensual: grupos de órdenes, páginas completas y periodo acotado.
- [x] Revisar y corregir el mismo riesgo en otros reportes sin alterar cálculos ni formatos.
- [x] Validar pruebas y septiembre en pantalla/Excel contra datos reales de ambas plantas; verificar aviso de error y bloqueo de exportación. Sin enviar correos.

## Revisión integral solicitada
- [x] Auditar reportes y descargas; corregir lecturas auxiliares y paginación de ejecutivo, anual, no conformes y mensual de bobinadoras sin cambiar cálculos.
- [x] Ampliar columnas de bobinadoras hasta C350; verificar los tres formatos y recalcular subtotales SAP en Excel sin errores.
- [x] Verificar producción dinámica julio/agosto/septiembre en ambas plantas contra pantalla, Excel y base; comprobar descargas anual/mensual, no conformes, general y consolidado con administrador. Sin enviar correos.
- [x] Probar bloqueo de descarga anual/mensual ante fallo de red y ejecutar pruebas de paginación y fechas. La verificación no certifica todos los reportes ni todos los periodos.
- [x] Alcance confirmado: cambiar solo el reporte independiente de capturas fuera de turno; otros reportes conservan sus reglas.
- [x] Ajustar reporte diario fuera de turno de 07:00 de la fecha seleccionada hasta cierre T3 a las 07:00 del día siguiente; verificar 06/10 en pantalla, Excel y base (3 registros TLX), pruebas y mensual sin cambios.
- [x] Crear y probar reporte independiente de capturas fuera de turno por día y mes, agrupado por fecha real de captura en México; sin modificar cierres ni históricos.
- [x] Ajustar solo el menú del reporte fuera de turno y descarga directa sin tabla en pantalla; Excel plano sin titulares. Descargas verificadas: diario 06/10 (3 registros TLX), mensual septiembre (211 registros); aviso ante fallo de red, menú compacto y 7 pruebas aprobadas. Sin cambiar capturas ni enviar correos.
- [x] Edición de bobina madre (Jefe de Calidad, ventana 24 h, ambos módulos de captura): menú bajo Control de Calidad, búsqueda por folio/fecha/máquina, edición con motivo y control de concurrencia, un evento por guardado (evento_id), impresión de etiqueta sin evento. Verificado con gcalidad@: edición real guardada y revertida, reporte muestra 1 bobina / 2 eventos.
- [x] REPORTE DE BOBINAS EDITADAS en Reportes: día/mes operativo 07:00→07:00 (inicio inclusivo, fin exclusivo), filtros planta/máquina/usuario/folio, resumen + detalle por evento, XLSX con hojas Resumen y Detalle. Solo usuarios con permiso de edición.

## Tensión RH en reportes
- [x] Sustituir la presentación de «RH (g/m²)» por los valores reales de «Tensión RH» en los reportes de Control de Calidad y Captura fuera de turno (alcance confirmado: ambos módulos), sin convertir unidades ni modificar mediciones históricas.
- [x] Revisar reportes con variables de calidad; 9 pruebas aprobadas. Excel General y Fuera de turno descargados con usuario de prueba: solo Tensión RH (g/in), 14299-4 = 553. Correos y visor no descargados en esta revisión.

- [x] Edición de posición de cintas en Cortes de Bobina: guardado conjunto, sin repetir posición en el rollo, 1–350; probado en base con reversión (rollo 14389-4). Pantalla no probada con sesión.
- [x] Explicar al usuario el consumo de base de datos de la aplicación (imagen-706)

## Cinco hallazgos críticos de seguridad
- [x] Correo de prueba: solo administrador y mensaje como texto; 2 pruebas aprobadas.
- [x] Máquinas: copia antigua del código de acceso vaciada (0 restantes; 5 códigos vigentes intactos en su tabla protegida).
- [x] Visores sin sesión (2 hallazgos): clave dentro del enlace (confirmado por el Ing. Óscar).
- [x] Lote de cintas de otra planta: Calidad solo su planta; administrador y gerente general conservan ambas (confirmado por el Ing. Óscar).
- [x] Lista de máquinas y especificaciones: lectura solo con rol asignado; capturista comprobado en ambas capturas y cuenta sin rol en cero.

## Alta de PSTK01 en Ixtapaluca (Sinay)
- [x] Diagnóstico: el código PSTK01 ya existe como producto desactivado (27/07/2026) y el alta rechaza códigos repetidos aunque estén inactivos; el catálogo es único para ambas plantas.
- [x] Decisión: alta con los valores de la hoja solo para Ixtapaluca.

## Alta PSTK01 21 G 260 CM solo Ixtapaluca
- [x] Registrado como «PSTK01 21 G 260 CM», SKU STK101101264, versión 1.0 vigente en MP-01; visto en ambas capturas como usuario IXT. Productos PSTK01 de Tlaxcala sin cambios.
- [ ] Espera respuesta: ocultarlo o no en la lista de captura de Tlaxcala (hoy TLX ve todo el catálogo).

## Visores con clave dentro del enlace
- [x] Monitores A/B: NIP en cada nueva apertura, enlaces sin clave y antiguos sin bypass; navegador verifica NIP correcto, recarga, rotación real al minuto y cierre/nueva apertura. 89 pruebas aprobadas; sin cambios de producción ni publicación. Configuración no revisada con sesión.
- [x] Clave en máquina, monitores y carruseles; probado sin sesión, con sesión IXT y rotación. Sin publicar.
- [x] PIN de Configuración: la pantalla de máquina o monitor abierta sin clave lo pide en cada apertura (máquinas sin enlace con clave); límite de intentos; 5 máquinas y 2 monitores probados. Sin publicar.
- [ ] Al publicar: teclear el PIN en máquinas y monitores A/B; Visor 1 con NIP de cuatro dígitos del Monitor A y Visor 2 del Monitor B; Visor 3 con enlace con clave. Configuración no revisada en pantalla: solo abre con adgral.

## Aclaración: NIP solo monitores A/B
- [x] Retirar el cambio de NIP de carruseles 1/2; los tres conservan enlace con clave, sin tocar máquinas ni A/B.
- [x] A/B probados sin sesión: NIP correcto, recarga y cierre/nueva apertura; tres carruseles sin formulario NIP. 20 pruebas aprobadas, incluidos enlaces válidos y límites por carrusel. Sin publicar ni probar televisiones físicas.

## NIP carrusel MP-04 → MP-05
- [x] Carrusel 1 reutiliza NIP A, sin acceso por enlace antiguo; carruseles 2/3 intactos.
- [x] 21 pruebas automáticas aprobadas; campo activo, enlace antiguo sin bypass y regresión de A/B y MP-04 verificados.
- [x] Completar verificación de rotación real y nueva apertura.
- [ ] Publicación pendiente para pantallas de planta.

## NIP de cuatro dígitos en Visor 1 y Visor 2
- [x] Ambos enlaces piden exactamente cuatro dígitos; Visor 1 usa A y Visor 2 B. No cambiar monitores ni máquinas individuales.
- [x] Ambos verificados sin sesión: cuatro dígitos, NIP incorrecto rechazado, recarga, cierre/nueva apertura y rotación real al minuto. Campos de A/B y cinco máquinas conservados, Visor 3 sin NIP. 98 pruebas automáticas aprobadas; sin publicar ni probar televisiones físicas.

## Monitores A/B sin NIP
- [x] Monitores A/B abren en automático con la clave de su enlace; solo Visor 1/2 (y las máquinas individuales, sin cambios) piden NIP.
- [ ] Publicar y colocar en las pantallas los enlaces completos de A/B.
