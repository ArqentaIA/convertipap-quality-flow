# Architecture rules

- Report cell marks use scoped audit reads, not row flags.

- Resolve label format from persisted capture to preserve reprints.

- New operational carousel URLs use validated named sequences on the existing visor route and reuse its presentation/data access unchanged; legacy monitor query parameters retain their behavior to avoid disrupting installed displays.

- Evaluate sidebar visibility from the current authenticated account on each render; keep presentation-only navigation rules independently testable to avoid stale menus after session changes.

- Imported mother rolls use isolated `imp_*` quality records, gapless numbering and immutable source snapshots; never create manufacturing orders/specifications for imports. Authorized cuts link existing cinta lots explicitly to the imported UUID and cutting plant, with no manufacturing sample/product IDs; missing-SKU assignment is a separate audited Quality/admin action, not an exception for editing other historic fields. Import report/label reads use persisted snapshots and stay outside production totals and visors.
- Mother-roll SKU remains in the imported snapshot, while tape SKU remains in `pesajes_cintas.sku_sap` under the existing tape catalogue rules; never substitute one for the other because they identify different materials.
- Imported labels share the active manufactured-label presentation builder through a snapshot-only adapter; the imported branch never calls manufacturing trace enrichment or introduces specification limits, preserving source isolation while keeping print layout consistent.
- Imported-cut labels read the six mother variables from the lot's immutable `bobina_snapshot.valores`; reuse the tape label renderer and keep tape weight, SKU and QR sources separate from mother data.
- Mother-roll editing searches imports independently through authenticated `imp_*` reads with separate pagination and reuses the missing-SKU action and imported label; imports never enter the manufacturing edit modal, preserving source isolation.
- Imported SKU propagation previews a fingerprinted pending set and commits missing-only updates with per-roll audit in one authenticated RPC, including catalogue edits; stale confirmations fail atomically to prevent unapproved scope changes.

- Product code and SKU use shared client/server identifier schemas; catalog RPCs enforce cross-product SKU/version compatibility and roll labels/QR use the persisted sample SKU, never the current catalog SKU, to preserve traceability.

- Save specification limits as complete variable triples in one authenticated SECURITY INVOKER transaction, targeting the explicit draft ID with expected-value concurrency checks; audit and values must commit together to prevent partial saves and transient invalid ranges.
- Publishing invalidates capture specification queries locally and emits database Realtime changes; both capture modes share the subscription with polling/focus fallback and preserve entered values for unchanged variables.

- Report data reads must paginate in unique-key order and chunk large identifier filters, assembling every page before returning or exporting; transport limits must never become report totals.
- Report retrieval changes preserve existing weight sources, operational-day rules, plant authorization and export layouts; completeness fixes are not business-rule changes.
- Standalone late-capture reports filter the persisted late-capture flag and capture timestamp; daily windows follow the Mexico operational day through next-day T3 closure, monthly windows remain calendar-based, and other closing-report rules stay unchanged.
- Bobinadora exports extend position columns to the recorded maximum within the supported capture range; SAP-labelled weights remain numeric with display formats so Excel recalculation stays accurate.- Edición de bobina madre: `/calidad/edicion-bobina` reutiliza `qc_editar_rollo` (Calidad sin vencimiento; fuera de turno 36 h; búsqueda paginada de 200, motivo ≥10, observaciones ≥10); cada guardado agrupa sus campos con `qc_ediciones_rollo.evento_id` (legacy NULL se agrupa por muestra+usuario+minuto). El cliente envía `esperado` por medición para detectar conflictos de concurrencia. Reporte de bobinas editadas filtra por `created_at` de la edición con ventana operativa 07:00→07:00 (día y mes), nunca por fecha de producción.

- Al cambiar producto de un rollo (Edición de bobina madre), los datos originales se respaldan íntegros en `qc_cambios_producto_rollo` dentro de la misma transacción de `qc_editar_rollo`; variables no aplicables se retiran y las nuevas son opcionales.
- Gestión de productos en Variables de Calidad (editar versión/SKU, alta, eliminar=desactivar) pasa por RPC SECURITY DEFINER `catalogo_*` con permiso `puede_gestionar_catalogo_calidad`; altas y versiones nacen en borrador y respetan el flujo revisión→publicación.
- Edición en detalle de Cortes de Bobina usa RPC `pc_editar_cinta_corte` (permisos de `qc_edicion_permisos` + administrador, sin vencimiento); sustituye la cinta y sube `version_etiqueta` para que la etiqueta muestre «Ver N.0», conservando la original para trazabilidad.
- Catálogo SKU SAP de cintas se administra en `/pesaje/catalogo-sku` vía RPC `sku_cintas_guardar`/`sku_cintas_set_activo`; `sku_cintas_planta_gestion` define la planta gestionable (NULL en planta_codigo = compartido, solo administrador lo modifica); la captura sigue listando todas las claves por producto y autollena ancho útil desde `ancho_corte_cm`.
- Especificaciones con perfil por máquina (`perfil_key` + `producto_especificacion_maquinas`): el borrador hereda perfil y máquinas de su `borrador_de`, y `publicar_especificacion` solo hace obsoleta esa versión de origen; los valores del borrador los escriben Calidad autorizada/admin vía RLS solo en estado `borrador`, y el servidor falla si la actualización no afecta filas (nunca bitácora sin dato guardado).
- Imported-cut writes authorize via one shared DB helper matching the manufacturing cut rule (capturists + Quality/admin, per plant) so both flows grant the same operators.
- Tape position edits in Cortes de Bobina go through the batch RPC `pc_editar_cintas_corte_lote` (all changed tapes in one transaction, substitution + label version bump, position audited); single-tape `pc_editar_cinta_corte` stays for saves without position changes, because partial unique indexes on position forbid sequential swaps.
