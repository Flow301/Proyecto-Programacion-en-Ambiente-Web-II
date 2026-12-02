# Requerimientos funcionales

Este documento traduce el enunciado oficial del proyecto al contexto de flota vehicular. El enunciado es la fuente de verdad: si algo aquí lo contradice, manda el enunciado y corregimos este archivo.

Cada módulo de la sección 7 del enunciado tiene el mismo orden: objetivo, campos, acciones, validaciones y reglas de negocio, permisos por rol y avance en que se entrega. Donde el enunciado es ambiguo, dejamos escrita nuestra interpretación con la marca *Decisión del equipo*, para poder justificarla en la defensa.

Las fórmulas y criterios que debemos sustentar (mantenimiento preventivo, selección de proveedor, codificación y paleta) están en [decisiones técnicas](decisiones-tecnicas.md). Los estados y sus transiciones están en la [matriz de estados](matriz-estados.md), y las tablas y tipos en el [modelo de datos](modelo-datos.md).

## Roles

Usamos exactamente los nombres del enunciado, sin adaptarlos al contexto:

- **Administrador:** gestión total del sistema: flota, catálogos, usuarios, técnicos, repuestos, proveedores y órdenes. Acceso completo a reportes e historial.
- **Coordinador/Técnico:** gestión operativa de las órdenes en el taller: diagnóstico, ejecución, repuestos usados, horas y cambios de estado. No administra catálogos ni usuarios.
- **Solicitante/Consulta:** reporta necesidades de mantenimiento (por ejemplo, un supervisor de ruta), crea solicitudes y consulta el estado de sus órdenes y de los vehículos. No edita catálogos, no aprueba órdenes ni modifica información técnica.

Los permisos no son solo visuales: la API valida el rol en cada endpoint protegido.

---

## 7.1 Gestión de Activos (vehículos)

**Objetivo.** Mantener un inventario centralizado y actualizado de los vehículos de la flota: camiones, buses, pickups y similares.

**Campos.**

- Código único, generado por el sistema con el patrón `PREFIJO-0001`: prefijo de la categoría más un consecutivo por prefijo. No cambia nunca.
- Nombre descriptivo de la unidad.
- Descripción.
- Fecha de adquisición.
- Valor de referencia, en colones.
- Estado actual: Operativo, En Mantenimiento, Fuera de Servicio o Dado de Baja.
- Imagen representativa.
- Categoría.
- Atributos propios del contexto: placa, marca, modelo, año, kilometraje actual y kilometraje del último mantenimiento preventivo.
- Intervalo de mantenimiento preventivo propio, en km. Es opcional y, si existe, reemplaza al de la categoría.

**Acciones.**

- Registrar, consultar (listado paginado con imagen y detalle), actualizar y dar de baja un vehículo.
- Cargar y actualizar la imagen representativa.
- Cambiar manualmente el estado: a Fuera de Servicio, de Fuera de Servicio a Operativo, y a Dado de Baja.
- Consultar el historial de estados del vehículo.

**Validaciones y reglas de negocio.**

- El código y la placa son únicos en el sistema.
- *Decisión del equipo:* la placa solo admite letras, números y guiones entre ellos, por ejemplo `CL-284731`.
- *Decisión del equipo:* el año de fabricación no puede ser posterior al año actual, y la fecha de adquisición no puede ser anterior al año de fabricación.
- La categoría debe existir.
- Un vehículo nunca se elimina físicamente. "Dar de baja" lo pasa al estado Dado de Baja; así se conservan sus órdenes y su historial, que no se puede borrar.
- Todo vehículo nace en estado Operativo.
- El paso a En Mantenimiento y el regreso a Operativo los hace el sistema según las órdenes; ningún usuario los ejecuta directamente. Ver la [matriz de estados](matriz-estados.md).
- Los cambios a Fuera de Servicio y Dado de Baja son acciones exclusivas del Administrador y no requieren una orden.
- *Decisión del equipo:* el Administrador puede devolver un vehículo de Fuera de Servicio a Operativo. Dado de Baja es un estado final.
- *Decisión del equipo:* el Administrador no puede cambiar el estado a mano mientras el vehículo tenga una orden En Ejecución o En Espera de Repuesto. Si pudiera, el sistema pisaría su cambio al cerrarse la orden.
- *Decisión del equipo:* no se puede dar de baja un vehículo con órdenes abiertas; primero se completan o se cancelan.
- Un vehículo En Mantenimiento no admite una nueva orden abierta, salvo que sea de un tipo de naturaleza Emergencia. Se valida al crear la orden (ver 7.5).
- El kilometraje nunca disminuye, y el kilometraje del último preventivo no puede ser mayor que el actual. Después del registro, el kilometraje solo cambia con una lectura de uso (ver 7.9); el PUT del vehículo no lo modifica.
- La imagen debe ser JPG, PNG o WebP y pesar como máximo 2 MB.
- *Decisión del equipo:* la imagen se guarda en Cloudinary y el vehículo guarda su URL (Investigación Aplicada, tema 5). Se carga y se reemplaza, pero no se quita sin poner otra: el enunciado pide cargar y actualizar. Al reemplazarla, la anterior se borra de Cloudinary después de guardar la nueva.
- Todo cambio de estado, incluido el registro inicial, genera una entrada en el historial (ver 7.8).

**Permisos.**

- Administrador: CRUD completo y cambios manuales de estado.
- Coordinador/Técnico: consulta.
- Solicitante/Consulta: consulta. El listado no le muestra el filtro por categoría, porque la consulta de categorías es solo para Administrador y Coordinador.

**Avance.** El CRUD, la imagen, el código, la baja lógica, los cambios manuales con su historial y todas las validaciones van en el Avance 1. Los cambios automáticos provocados por las órdenes van en el Avance 2.

---

## 7.2 Categoría de Activo

**Objetivo.** Clasificar los vehículos (por ejemplo: pickup, camión liviano, camión pesado, bus urbano, microbús) y definir los parámetros de mantenimiento preventivo de cada tipo.

**Campos.**

- Nombre.
- Descripción.
- Prefijo para el código de los vehículos, de tres letras.
- Regla de mantenimiento preventivo: variable de control (de la lista `GET api/Catalogo/variables-control`), intervalo en la unidad de esa variable (km) y porcentaje de aviso: desde qué porcentaje del intervalo el vehículo se considera "Próximo".
- Calculado: cantidad de vehículos de la categoría.

**Acciones.** Registrar, consultar, actualizar y eliminar una categoría.

**Validaciones y reglas de negocio.**

- El nombre y el prefijo son únicos.
- El intervalo es mayor que cero y el porcentaje de aviso va de 1 a 99.
- La variable de control debe existir (400 si no). *Decisión del equipo:* en flota vehicular la única variable de uso real es el kilometraje, así que el catálogo tiene solo "Kilometraje (km)"; se elige de una lista para que el formulario no tenga datos fijos y para que agregar otra variable no cambie la estructura.
- No se puede eliminar una categoría con vehículos asociados, aunque estén dados de baja. Si no tiene vehículos, se elimina físicamente.
- *Decisión del equipo:* el prefijo no se puede cambiar si la categoría ya tiene vehículos, porque sus códigos ya se generaron con ese prefijo.

**Permisos.**

- Administrador: CRUD completo.
- Coordinador/Técnico: consulta.
- Solicitante/Consulta: sin acceso.

**Avance.** Avance 1.

---

## 7.3 Técnicos y Especialidades

**Objetivo.** Administrar el personal técnico del taller y sus competencias. Un técnico puede tener varias especialidades y una especialidad puede tenerla varios técnicos.

**Campos.**

- Técnico: nombre completo, identificación (cédula), teléfono, correo, disponibilidad (disponible o no disponible), tarifa por hora en colones y estado activo o inactivo.
- Especialidad: nombre y descripción (por ejemplo: motores diésel, frenos, sistema eléctrico, suspensión y dirección).
- Por cada especialidad que posee un técnico: nivel de certificación y fecha desde la que la posee.

**Acciones.**

- Registrar, consultar, actualizar y eliminar técnicos y especialidades.
- Asociar y desasociar especialidades a un técnico.
- Consultar técnicos disponibles filtrando por especialidad.

**Validaciones y reglas de negocio.**

- La identificación del técnico es única, y el nombre de la especialidad también.
- No se puede asociar la misma especialidad dos veces al mismo técnico.
- La fecha de certificación no puede ser futura y la tarifa por hora es mayor que cero.
- *Decisión del equipo:* el enunciado pide CRUD completo (secciones 3 y 11), pero en 7.3 solo lista registrar, consultar y actualizar. Para técnicos, eliminar es inactivar, porque sus horas y asignaciones deben conservarse. Una especialidad se elimina físicamente solo si no tiene técnicos ni tipos de mantenimiento asociados; si los tiene, la operación se rechaza.
- *Decisión del equipo:* el técnico y el usuario del sistema son entidades separadas. Los técnicos no inician sesión; el Coordinador registra sus horas.
- *Decisión del equipo:* la disponibilidad la marca el Administrador (vacaciones, incapacidad). Solo se asignan técnicos activos y disponibles.
- *Decisión del equipo:* un técnico asignado a una orden En Ejecución o En Espera de Repuesto no se puede inactivar (409, con los códigos de esas órdenes): la orden quedaría con alguien que ya no está en el taller. Un técnico inactivo se puede reactivar con sus datos y especialidades (`GET api/Tecnico/inactivos` y `POST api/Tecnico/{id}/reactivar`, solo Administrador).
- Un técnico solo puede asignarse a una orden si posee la especialidad que requiere el tipo de mantenimiento (ver 7.7). El nivel de certificación se muestra para ayudar a elegir, pero no bloquea la asignación: el enunciado solo exige poseer la especialidad.

**Permisos.**

- Administrador: CRUD completo y asociación de especialidades.
- Coordinador/Técnico: consulta.
- Solicitante/Consulta: sin acceso.

**Avance.** Avance 1. La validación de especialidad al asignar técnicos va en el Avance 2, junto con 7.7.

---

## 7.4 Repuestos y Proveedores

**Objetivo.** Controlar el inventario de repuestos e insumos de la flota, considerando que un repuesto puede venir de varios proveedores con precios y tiempos de entrega distintos.

**Campos.**

- Repuesto: código, nombre, unidad de medida, stock actual, stock mínimo, costo unitario en colones y estado activo o inactivo.
- Proveedor: nombre, cédula jurídica, persona de contacto, teléfono, correo, dirección, condiciones generales y estado activo o inactivo.
- Por cada proveedor que suministra un repuesto: precio ofrecido y tiempo de entrega estimado en días.

**Acciones.**

- Registrar, consultar, actualizar y eliminar repuestos y proveedores.
- Asociar un repuesto a uno o varios proveedores con sus condiciones, modificarlas y desasociarlos.
- Registrar entradas de stock.
- Consultar los repuestos con stock por debajo del mínimo.
- Consultar el proveedor recomendado para un repuesto.

**Validaciones y reglas de negocio.**

- El código del repuesto y la cédula jurídica del proveedor son únicos.
- El stock no puede ser negativo bajo ninguna circunstancia. Lo validamos en el servicio y además con una restricción `CHECK` en la tabla.
- *Decisión del equipo:* el enunciado no define el costo del repuesto, pero el detalle de la orden exige "costo unitario al momento del uso". Por eso el repuesto tiene un costo unitario que mantiene el Administrador y que se copia al detalle cuando se usa.
- *Decisión del equipo:* no hay módulo de compras. El stock inicial se indica al crear el repuesto; después solo sube con "registrar entrada" (cantidad mayor que cero) y solo baja por el consumo en órdenes. No se edita el número a mano, para no pisar un descuento que esté haciendo una orden al mismo tiempo.
- El stock mínimo es mayor o igual que cero; el costo y el precio son mayores que cero; el tiempo de entrega es de al menos 1 día.
- No se puede asociar el mismo proveedor dos veces al mismo repuesto.
- "Por debajo del mínimo" significa stock actual menor que el stock mínimo.
- Para elegir proveedor, el sistema calcula un puntaje ponderado de tiempo de entrega y precio. La fórmula y su justificación están en [decisiones técnicas](decisiones-tecnicas.md).
  - Solo participan proveedores activos.
  - En empate gana el más barato.
  - Si hay un solo proveedor, ese es el recomendado; si no hay ninguno, la respuesta lo indica.
  - La recomendación es de apoyo, no genera compras. También se muestra cuando una orden queda esperando ese repuesto.
- *Decisión del equipo:* eliminar repuestos y proveedores es inactivar, porque sus datos aparecen en órdenes y asociaciones.

**Permisos.**

- Administrador: CRUD completo, asociaciones y entradas de stock.
- Coordinador/Técnico: consulta (incluye stock bajo el mínimo y proveedor recomendado) y registro de uso en órdenes (ver 7.6).
- Solicitante/Consulta: sin acceso.

**Avance.** Avance 1, incluido el proveedor recomendado. El consumo de stock en órdenes va en el Avance 2.

---

## 7.5 Orden de Mantenimiento (proceso principal)

**Objetivo.** Gestionar el ciclo de vida completo de una solicitud de mantenimiento sobre un vehículo.

**Campos.**

- Código de orden, generado con el patrón `OM-AAAA-00001` (año de la solicitud y consecutivo).
- Vehículo relacionado.
- Tipo de mantenimiento.
- Motivo de la solicitud.
- Usuario solicitante.
- Fecha de solicitud.
- Prioridad: Baja, Media, Alta o Crítica. Se elige al crear la solicitud (Media si no se indica, como pide el enunciado del Avance 2 en 4.4) y el diagnóstico la puede cambiar.
- Diagnóstico y kilometraje registrado en el diagnóstico.
- Fecha programada y fecha de cierre.
- Costo de repuestos, costo de mano de obra y costo total.
- Estado actual.

**Catálogo de tipos de mantenimiento.** *Decisión del equipo:* el enunciado usa "tipo" para dos cosas: la emergencia ("orden de tipo emergencia") y la especialidad ("la especialidad requerida por el tipo de mantenimiento"). Por eso cada tipo tiene un nombre, una naturaleza (Preventivo, Correctivo o Emergencia) y la especialidad que requiere. Por ejemplo: "Servicio preventivo por kilometraje" es Preventivo y requiere mecánica general; "Reparación de frenos" es Correctivo y requiere frenos; "Auxilio por avería en ruta" es Emergencia y requiere mecánica general. El catálogo se carga con los seeders y los tres roles lo consultan en `GET api/Catalogo/tipos-mantenimiento` (ver [Catálogos de consulta](#catálogos-de-consulta)).

**Acciones.**

- Crear una solicitud.
- Consultar órdenes: listado paginado y detalle.
- Editar una solicitud mientras está Solicitada.
- Diagnosticar.
- Aprobar o rechazar.
- Iniciar la ejecución asignando técnicos.
- Registrar repuestos y horas.
- Reanudar una orden en espera.
- Completar.
- Cancelar, con observación opcional.
- Consultar el historial de estados de la orden.

**Validaciones y reglas de negocio.**

- Toda orden queda vinculada a un único vehículo existente. *Decisión del equipo:* no se crean órdenes para vehículos Dado de Baja; para vehículos Fuera de Servicio sí, porque así se repara una unidad dañada. El vehículo sigue Fuera de Servicio durante y después de la orden, porque el sistema no sobrescribe un estado administrativo (enunciado Avance 2, 5.3); el Administrador lo devuelve a Operativo cuando corresponda.
- Si el vehículo está En Mantenimiento, solo se puede crear una orden cuyo tipo sea de naturaleza Emergencia.
  - *Decisión del equipo:* el enunciado habla de una "nueva" orden, así que se valida al crear; las órdenes que ya estaban abiertas siguen su curso.
  - La misma regla se vuelve a validar cada vez que cambia el tipo de una orden (al editar la solicitud o al corregirlo en el diagnóstico). Si no, una orden creada como emergencia sobre un vehículo En Mantenimiento podría pasar a ser correctiva y saltarse el bloqueo.
- Toda orden nace en estado Solicitada.
- Cada cambio de estado se valida contra la [matriz de transiciones](matriz-estados.md). Una transición no permitida se rechaza con una excepción de negocio propia, no con un error genérico.
- Cada cambio de estado genera automáticamente su registro en el historial, con observación opcional.
- En el diagnóstico, el Coordinador confirma o cambia la prioridad y registra el kilometraje del vehículo.
  - Ese kilometraje no puede ser menor que el actual del vehículo, y al registrarlo actualiza el del vehículo y queda como una lectura de uso con el código de la orden.
  - *Decisión del equipo:* en el diagnóstico el Coordinador también puede corregir el tipo de mantenimiento.
- Al aprobar, el Administrador fija la fecha programada. Es obligatoria y no puede estar en el pasado.
- Iniciar la ejecución exige asignar al menos un técnico (ver 7.7).
- Solo se completa una orden sin repuestos pendientes y con al menos un técnico con horas registradas.
- El costo total combina el detalle de repuestos y la mano de obra:
  - Costo de repuestos: suma de los subtotales del detalle.
  - Costo de mano de obra: horas por tarifa de cada técnico.
  - Mientras la orden está abierta, los costos se calculan en vivo.
  - La tarifa de cada técnico se toma al asignarlo y queda guardada en la asignación (enunciado Avance 2, 5.4), así un cambio posterior de su tarifa no altera la orden.
  - Al completar, o al cancelar una orden que tuvo ejecución, se guardan los tres costos.
- La fecha de cierre se registra en cualquier estado final: Completada, Cancelada o Rechazada.
- Al completar una orden de naturaleza Preventivo, el kilometraje del último preventivo del vehículo (la lectura base) pasa a ser su kilometraje actual (la última lectura).
- Una orden nunca se elimina físicamente; para eso existe Cancelar, disponible desde cualquier estado no final.
- El usuario responsable (solicitante, quien cambia el estado) se toma siempre del token, nunca del cuerpo de la petición.

**Permisos.**

- Administrador: crear, consultar todas, editar mientras está Solicitada, aprobar o rechazar, y cancelar.
- Coordinador/Técnico: consultar todas, diagnosticar, iniciar ejecución, registrar repuestos y horas, reanudar, completar y cancelar. No crea órdenes.
  - *Decisión del equipo:* la tabla de la sección 11 no lista cancelar para este rol, pero la sección 6 le asigna los "cambios de estado" de la gestión operativa. Cancelar una orden que el taller no puede ejecutar es parte de esa gestión.
- Solicitante/Consulta: crear y consultar solo las suyas. Ve el estado y el historial, pero no repuestos, horas ni costos. Una orden ajena responde 403 (enunciado del Avance 2, 5.3); el filtro de "solo las suyas" va en la consulta del backend.

**Listado y detalle (enunciado del Avance 2, 3.4 y 5.3).**

- El listado se filtra por estado (uno o varios: `?idEstadoOrden=1&idEstadoOrden=3`, así abre la bandeja del Coordinador con Solicitada, Aprobada, En Ejecución y En Espera de Repuesto) y por vehículo (`?idActivo=`). Cada fila trae los días en el estado actual.
- El detalle es la pantalla central del proceso. Además de los datos y costos, trae: categoría y estado del vehículo, especialidad requerida, días en el estado actual, total de horas, cantidad de técnicos, la tabla de técnicos con horas y costo, los repuestos consumidos y pendientes, y las **acciones disponibles**.
- *Decisión del equipo:* las acciones disponibles salen de la misma matriz de transiciones que valida cada cambio, para el rol del usuario del token. Se suman las acciones que no cambian el estado (editar en Solicitada para el Administrador; asignar técnicos, registrar horas y registrar repuestos En Ejecución para el Coordinador). "Reanudar" solo aparece cuando ya hay stock para todos los pendientes. El frontend dibuja solo esos botones y nunca decide qué transición es válida.
- Al crear la solicitud se elige la prioridad; si no se indica, queda Media.

**Avance.** El modelo completo, crear y consultar van en el Avance 1, con la validación del vehículo, del bloqueo por En Mantenimiento y del código. El resto del ciclo de vida va en el Avance 2.

---

## 7.6 Detalle de Repuestos Utilizados

**Objetivo.** Registrar qué repuestos e insumos se usaron en una orden.

**Campos.**

- Detalle: repuesto, cantidad, costo unitario al momento del uso, subtotal y fecha de registro.
- Pendientes: repuesto y cantidad que no se pudo surtir.

**Acciones.**

- Registrar uno o varios repuestos usados en una orden.
- Consultar el detalle de repuestos de una orden.

**Validaciones y reglas de negocio.**

- Solo se registran repuestos con la orden En Ejecución. El repuesto debe estar activo y la cantidad debe ser mayor que cero.
- Si una misma petición trae varias líneas del mismo repuesto, se suman en una sola antes de procesarlas.
- Antes de registrar se valida el stock disponible.
- Si alcanza, se crea la línea con el costo unitario vigente y se descuenta el stock en la misma operación.
- Si no alcanza:
  - *Decisión del equipo:* la línea completa queda como pendiente, sin surtidos parciales.
  - La orden pasa automáticamente a En Espera de Repuesto.
  - La API responde con el nuevo estado y un mensaje que indica qué falta. No hay stock negativo ni fallo silencioso.
- Al reanudar la orden, todos los pendientes deben tener stock. Se descuentan en una sola operación y la orden vuelve a En Ejecución; si falta algo, la reanudación se rechaza indicando qué repuesto falta.
- *Decisión del equipo:* cancelar una orden no devuelve el stock automáticamente y sus costos quedan registrados. Si las piezas no se llegaron a instalar, el Administrador registra una entrada.

**Permisos.**

- Coordinador/Técnico: registrar y consultar.
- Administrador: consultar.
- Solicitante/Consulta: sin acceso.

**Avance.** Las tablas van en el Avance 1 y las operaciones en el Avance 2.

---

## 7.7 Asignación de Técnicos a la Orden

**Objetivo.** Registrar qué técnicos participaron en una orden y cuántas horas dedicó cada uno, como base del costo de mano de obra y de la carga técnica.

**Campos.** Técnico, fecha de asignación, horas trabajadas y tarifa aplicada (la del técnico al momento de asignarlo).

**Acciones.**

- Asignar uno o varios técnicos a una orden.
- Registrar las horas de cada técnico asignado.
- Consultar técnicos y horas de una orden.

**Validaciones y reglas de negocio.**

- *Decisión del equipo:* la sección 8 dice que los técnicos se asignan antes de iniciar y la 7.7 que se asignan a una orden En Ejecución. Iniciar la ejecución recibe al menos un técnico y hace las dos cosas en una sola operación; mientras la orden siga En Ejecución se pueden agregar más.
- Solo se asigna un técnico que posea la especialidad requerida por el tipo de mantenimiento de la orden, y que esté activo y disponible.
- Un técnico no se asigna dos veces a la misma orden.
- Solo se registran horas en una orden En Ejecución. Cada registro se suma a las horas del técnico en esa orden y debe ser mayor que cero y de como máximo 24 horas.
- Las horas por la tarifa de cada técnico determinan el costo de mano de obra (ver 7.5).

**Permisos.**

- Coordinador/Técnico: asignar técnicos y registrar horas.
- Administrador: consulta.
- Solicitante/Consulta: sin acceso.

**Avance.** Las tablas van en el Avance 1 y las operaciones en el Avance 2.

---

## 7.8 Historial de Estados

**Objetivo.** Mantener la trazabilidad completa de los cambios de estado de los vehículos y de las órdenes.

**Campos.** Estado anterior, estado nuevo, fecha y hora del cambio, usuario responsable y observación opcional. Llevamos dos historiales separados: uno de vehículos y otro de órdenes. En el del vehículo, cada cambio automático trae el código de la orden que lo provocó.

**Acciones.**

- Consultar el historial de estados de un vehículo (`GET api/Activo/{id}/historial/{pageNumber}/{pageSize}`).
- Consultar el historial de estados de una orden (`GET api/OrdenMantenimiento/{id}/historial/{pageNumber}/{pageSize}`).
- Los dos van del cambio más reciente al más antiguo y paginados (enunciado del Avance 2, 5.7).

**Validaciones y reglas de negocio.**

- El registro se genera automáticamente en cada cambio de estado real. No existe ningún endpoint para insertarlo, editarlo ni eliminarlo.
- El historial es de solo lectura para todos los roles.
- *Decisión del equipo:* al crear un vehículo o una orden se registra su estado inicial, con estado anterior vacío, porque la línea de tiempo del vehículo debe ir desde su registro.
- Si el estado no cambia de verdad, no se registra nada. Por ejemplo, un vehículo que ya estaba En Mantenimiento por otra orden.
- El usuario responsable es quien ejecutó la acción que provocó el cambio, también cuando el cambio del vehículo es automático.
- Los registros que cargan los seeders son coherentes con el estado de cada orden sembrada.

**Permisos.**

- Administrador: consulta completa.
- Coordinador/Técnico: consulta completa.
- Solicitante/Consulta: solo el historial de sus órdenes y de los vehículos relacionados con ellas.

**Avance.** El enunciado evalúa el historial en el Avance 2. Adelantamos al Avance 1 el historial de vehículos (registro inicial y cambios manuales) con su consulta, y el registro inicial de cada orden. Las transiciones de la orden, los cambios automáticos del vehículo y la vista en el frontend van en el Avance 2.

---

## 7.9 Mantenimiento Preventivo

**Objetivo.** Anticipar el mantenimiento de cada vehículo según su uso real, medido en kilometraje.

**Campos.**

- En la categoría: variable de control (Kilometraje, en km), umbral (intervalo) y porcentaje de aviso.
- En el vehículo: lectura actual (kilometraje actual), lectura base (kilometraje del último preventivo) e intervalo propio opcional.
- Lecturas de uso: kilometraje, fecha, usuario y, si la tomó un diagnóstico, la orden.
- Calculados en el backend: uso acumulado, porcentaje del umbral consumido y estado preventivo.

**Acciones.**

- Configurar la regla por categoría o por vehículo.
- Registrar una lectura de uso de un vehículo y consultar sus lecturas (`POST` y `GET api/Activo/{id}/lecturas`).
- Evaluar bajo demanda qué vehículos cumplen o están próximos a cumplir su umbral.
- Generar una orden preventiva a partir de una sugerencia.

**Validaciones y reglas de negocio.**

- Cada vehículo queda Vencido, Próximo, Al día o Sin lecturas según la fórmula de [decisiones técnicas](decisiones-tecnicas.md). Si el vehículo tiene intervalo propio, ese reemplaza al de la categoría.
- *Decisión del equipo:* la variable es solo el kilometraje, sin combinarla con tiempo, y el aviso es al 90 % del umbral.
- *Decisión del equipo:* "bajo demanda" significa que se calcula en cada consulta, sin procesos programados.
- El kilometraje solo cambia con una lectura de uso (la acción del Administrador o el diagnóstico de una orden). Una lectura menor que la anterior, o con fecha futura o anterior a la última, se rechaza con 400.
- Se evalúan los vehículos Operativos y En Mantenimiento, del mayor al menor porcentaje. Se excluyen los Fuera de Servicio y Dado de Baja, y generar su orden preventiva se rechaza con 409.
- Un vehículo sin lecturas registradas se muestra como "Sin lecturas" y no se evalúa como Al día.
- Si el vehículo ya tiene una orden preventiva abierta, aparece como "Orden en curso", con el enlace a esa orden, y no se sugiere otra.
- *Decisión del equipo:* si el vehículo está En Mantenimiento, aparece como "En taller" y no se sugiere la orden: crearla se rechazaría, porque una orden preventiva no es de emergencia (ver 7.5). Se sugiere cuando el vehículo vuelva a Operativo.
- *Decisión del equipo:* el sistema sugiere y el Administrador confirma. La orden generada nace Solicitada, con un tipo de naturaleza Preventivo, el Administrador como solicitante, prioridad Alta si el vehículo está Vencido (Media si está Próximo) y el motivo con la lectura y el porcentaje.
- Al completarse una orden preventiva, la lectura actual pasa a ser la nueva lectura base y el vehículo vuelve a Al día (ver 7.5).
- Al generar la orden, el vehículo se vuelve a evaluar: si ya no se sugiere (otra orden, otro kilometraje), se rechaza con 409 indicando por qué. El tipo debe ser de naturaleza Preventivo y, si el Administrador no escribe un motivo, se arma con la lectura y el porcentaje de la evaluación.

**Permisos.**

- Administrador: configurar reglas, ejecutar la evaluación y generar órdenes.
- Coordinador/Técnico: consulta de alertas.
- Solicitante/Consulta: sin acceso.

**Avance.** Los parámetros en categoría y vehículo van en el Avance 1. La evaluación, las alertas y la generación de órdenes van en el Avance 2.

---

## 7.10 Gestión de Usuarios y Roles

**Objetivo.** Administrar las cuentas de acceso y sus roles, para que cada usuario autenticado tenga solo los permisos de su rol.

**Campos.** Nombre completo, nombre de usuario (login), correo, contraseña (guardada como hash), rol, estado activo o inactivo, fecha de creación y fecha del último acceso.

**Acciones.**

- Registrar, consultar, actualizar, desactivar y reactivar usuarios.
- Asignar o cambiar el rol.
- Iniciar sesión con credenciales válidas y obtener un token JWT.
- Consultar el perfil del usuario autenticado.
- Cambiar la contraseña propia (cualquier rol).
- Resetear la contraseña de otro usuario (Administrador).
- Cerrar sesión.
- Mostrar solo las pantallas y opciones de menú del rol autenticado.

**Endpoints.**

| Método | Ruta | Quién | Qué hace |
|---|---|---|---|
| POST | `api/Auth/login` | Público | Valida las credenciales y devuelve el token, su expiración y el usuario. Bloquea al usuario 5 minutos tras 5 intentos fallidos (429). |
| GET | `api/Auth/perfil` | Cualquier rol | Datos del usuario del token. |
| PUT | `api/Auth/clave` | Cualquier rol | Cambia la contraseña propia; pide la actual. |
| GET | `api/Usuario` | Administrador | Lista todos los usuarios, incluidos los inactivos. |
| GET | `api/Usuario/{pageNumber}/{pageSize}` | Administrador | Lista paginada, con filtros opcionales `?idRol=` y `?estado=`. Cada usuario trae `tieneActividad`. |
| GET | `api/Usuario/{id}` | Administrador | Detalle. |
| GET | `api/Usuario/roles` | Administrador | Los tres roles, para el formulario. |
| POST | `api/Usuario` | Administrador | Registra un usuario con su contraseña inicial. |
| PUT | `api/Usuario/{id}` | Administrador | Actualiza nombre, login y correo. |
| PUT | `api/Usuario/{id}/rol` | Administrador | Cambia el rol. |
| PUT | `api/Usuario/{id}/clave` | Administrador | Resetea la contraseña sin pedir la actual. |
| DELETE | `api/Usuario/{id}` | Administrador | Desactiva (baja lógica). |
| POST | `api/Usuario/{id}/reactivar` | Administrador | Reactiva. |

El cierre de sesión no tiene endpoint: el cliente descarta el token.

**Validaciones y reglas de negocio.**

- El nombre de usuario y el correo son únicos.
- La contraseña nunca se guarda en texto plano: usamos `PasswordHasher` (PBKDF2 con *salt*).
- La contraseña tiene entre 8 y 100 caracteres al crear, cambiar o resetear.
- Los usuarios nunca se eliminan físicamente, solo se desactivan, porque tienen actividad registrada (órdenes, cambios de estado).
- Un usuario inactivo no puede iniciar sesión aunque sus credenciales sean correctas.
  - El login responde 401 con el mismo mensaje si el usuario no existe, está inactivo o la contraseña es incorrecta, para no revelar qué cuentas existen.
  - Tras 5 intentos fallidos seguidos, ese usuario queda bloqueado 5 minutos desde el último intento: el login responde 429, aunque la contraseña sea la correcta. Los demás usuarios no se ven afectados, y un usuario inexistente recibe el mismo trato para no revelar qué cuentas existen. Un login correcto reinicia la cuenta de fallos.
  - Caso borde: un token emitido antes de la desactivación sigue siendo válido hasta que expira. `api/Auth/perfil` sí responde 401 a ese usuario, y los servicios que validan al usuario responsable lo rechazan.
  - Caso borde: si se cambia el rol de un usuario con sesión abierta, su token conserva el rol anterior hasta que expira. El nuevo rol aplica desde su siguiente inicio de sesión.
- Cambio de la contraseña propia:
  - Siempre sobre el usuario del token, nunca sobre otro.
  - Pide la contraseña actual. Si no coincide, responde 400 (no 401, porque el cliente trata el 401 como sesión vencida).
  - La nueva debe ser distinta de la actual.
- El reseteo por el Administrador no pide la contraseña actual y funciona también sobre usuarios inactivos.
- Caso borde: cambiar o resetear la contraseña no invalida el token vigente; sigue sirviendo hasta que expira.
- El token dura 60 minutos, va firmado con HMAC-SHA256 y lleva el id (`sub`), el login (`name`) y el rol (`role`) del usuario. No hay refresh token.
- Todo endpoint pide token salvo `api/Auth/login`: responde 401 si no hay token o es inválido, y 403 si el rol no tiene permiso.
- El usuario responsable de cada acción sale del token, nunca del cuerpo de la petición.
- El seeder crea al menos un Administrador (`admin`).
- *Decisión del equipo:* no se puede desactivar ni quitarle el rol al último Administrador activo, para que el sistema nunca quede sin acceso administrativo.
- El Administrador no puede desactivarse a sí mismo ni quitarse su propio rol de Administrador, aunque haya otros (409, enunciado del Avance 2, 5.1).
- Campo calculado `tieneActividad`: el usuario solicitó órdenes, hizo cambios de estado o registró lecturas. Indica que solo se puede desactivar.
- El último acceso se actualiza en cada inicio de sesión. El cierre de sesión se hace del lado del cliente, descartando el token.

**Permisos.**

- Administrador: CRUD completo, asignación de roles y reseteo de contraseñas.
- Coordinador/Técnico: sin acceso, salvo iniciar y cerrar su propia sesión, consultar su perfil y cambiar su propia contraseña.
- Solicitante/Consulta: sin acceso, salvo iniciar y cerrar su propia sesión, consultar su perfil y cambiar su propia contraseña.

**Avance.** Todo el módulo va en el Avance 1, porque el profesor lo pidió para esa entrega: entidades y seed, CRUD, login con JWT, cambio y reseteo de contraseña, y autorización por rol en todos los endpoints. En el Avance 2 solo se suman las pantallas de React.

---

## Catálogos de consulta

**Objetivo.** Los formularios del frontend necesitan las opciones de los catálogos fijos. Como la sección 15 del enunciado prohíbe datos fijos en React, salen de la API.

*Decisión del equipo:* estos catálogos los cargan los seeders y no se administran desde el sistema: el enunciado no los pide como módulo y cambiarlos alteraría reglas de negocio (por ejemplo, la naturaleza Emergencia o los estados de la matriz). Por eso solo tienen consulta.

| Método | Ruta | Quién | Para qué |
|---|---|---|---|
| GET | `api/Catalogo/tipos-mantenimiento` | Cualquier rol | Solicitar, editar y diagnosticar una orden. Trae la naturaleza y la especialidad requerida. |
| GET | `api/Catalogo/prioridades` | Cualquier rol | Diagnosticar; ordenadas de la más baja a la más urgente. |
| GET | `api/Catalogo/niveles-certificacion` | Administrador y Coordinador/Técnico | Asociar una especialidad a un técnico. El Solicitante no tiene acceso al módulo de técnicos. |
| GET | `api/Catalogo/estados-orden` | Cualquier rol | Filtros y etiquetas de estado; marca los estados finales. |
| GET | `api/Catalogo/estados-activo` | Cualquier rol | Filtros, etiquetas y el cambio manual de estado del vehículo. |
| GET | `api/Catalogo/variables-control` | Cualquier rol | La lista "Variable de control" del formulario de categoría, con su unidad. |

Los roles salen de `api/Usuario/roles` (solo Administrador), junto con el resto de la gestión de usuarios.

**Avance.** Avance 2.

---

## Proceso principal de la orden (sección 8)

La orden recorre este camino:

1. **Solicitada:** la crea un Solicitante o el Administrador.
2. **Diagnosticada:** el Coordinador la revisa y define alcance, prioridad y kilometraje.
3. **Aprobada** con fecha programada, o **Rechazada:** lo decide el Administrador.
4. **En Ejecución:** el Coordinador asigna técnicos e inicia el trabajo, y el vehículo Operativo pasa a En Mantenimiento. Uno Fuera de Servicio conserva ese estado.
5. **En Espera de Repuesto:** pasa sola si falta stock; vuelve a En Ejecución cuando el Coordinador la reanuda con stock suficiente.
6. **Completada:** el Coordinador la cierra, se congelan los costos y el vehículo vuelve a Operativo.

Además, la orden puede **cancelarse** desde cualquier estado no final.

*Decisión del equipo:* la matriz de la sección 9 no incluye cancelar desde En Espera de Repuesto, pero la sección 8 permite cancelar "en cualquier punto previo al cierre". Como la matriz es un mínimo, agregamos esa transición.

*Decisión del equipo:* el vehículo vuelve a Operativo solo cuando ninguna otra de sus órdenes está En Ejecución o En Espera de Repuesto. Si una orden se cancela antes de ejecutarse, el vehículo conserva su estado.

El detalle de cada transición, su rol y sus efectos está en la [matriz de estados](matriz-estados.md).

## Reportes y dashboard (sección 10)

**Combinación escogida para el Avance 2 (enunciado del Avance 2, 5.9): Dashboard general (familia A) + Costos por orden (familia B).** Solo se evalúan esos dos; los otros dos quedan descritos abajo como referencia del enunciado general, pero no se implementan. La justificación está en [decisiones técnicas](decisiones-tecnicas.md#5-reportes-escogidos).

Todos los totales, conteos y promedios se calculan en el backend con consultas LINQ que agregan varias tablas. El frontend solo los muestra.

- **Dashboard** (Administrador): es la vista principal al ingresar. Muestra:
  - la cantidad de órdenes por estado;
  - los vehículos con preventivo vencido o próximo a vencer;
  - los repuestos con stock bajo el mínimo.
  - Endpoint: `GET api/Dashboard`. Trae todos los estados (también los que tienen 0 órdenes) con un `GroupBy` por estado que cuenta las órdenes y busca la solicitud más antigua; el total de órdenes y las abiertas; los conteos de Vencidos y Próximos con las 10 alertas de mayor porcentaje; y los repuestos bajo el mínimo con su faltante y su proveedor recomendado.
- **Reporte de costos por orden** (Administrador y Coordinador/Técnico): `GET api/Reporte/costos-orden/{idOrden}` (404 si la orden no existe). Se abre con el botón "Reporte de costos" del detalle de la orden.
  - Encabezado de la orden; repuestos consumidos con el costo unitario al momento del uso y su subtotal; los pendientes aparte, sin sumar.
  - Mano de obra por técnico (horas, tarifa registrada y costo), con el total de horas y de mano de obra.
  - Costo total con la etiqueta "Costo final" (Completada) o "Costo acumulado a la fecha" (abierta), y la proporción de repuestos y de mano de obra.
  - Comparación con las órdenes Completadas del mismo tipo y prioridad (sin contar la consultada): cantidad comparada, costo promedio, diferencia en monto y en porcentaje, e indicador Por debajo / Dentro / Por encima.
  - *Decisión del equipo:* la tolerancia es ±15 % del promedio (ver [decisiones técnicas](decisiones-tecnicas.md#5-reportes-escogidos)). Sin órdenes comparables, el indicador dice "Sin órdenes comparables".
- **Reporte de historial de un vehículo** y **reporte de carga técnica**: no se implementan en el Avance 2 (no entran en la combinación escogida).

**Avance.** Avance 2.

## Interfaz y experiencia de usuario (sección 12)

Todo esto corresponde al Avance 2.

- **Navegación y sesión.**
  - El menú muestra solo lo que corresponde al rol e indica la sección activa.
  - Dentro de cada pantalla, el usuario tampoco ve acciones ni datos que su rol no puede usar: por ejemplo, el Coordinador/Técnico no ve Aprobar ni Rechazar, y el Solicitante/Consulta no ve repuestos, horas ni costos. Se ocultan, no solo se deshabilitan, porque el enunciado pide que no se vean.
  - En todas las pantallas se ven el usuario autenticado, su rol y la opción de cerrar sesión.
  - Si el token expira o es inválido, la aplicación vuelve al login con un mensaje explicativo.
- **Estados.**
  - El flujo de la orden se ve con un indicador de progreso o etiquetas de estado.
  - Los estados de orden y de vehículo usan el mismo lenguaje visual y siempre combinan color con ícono y texto.
- **Formularios.**
  - Validan en el cliente antes de enviar, sin reemplazar la validación del servidor.
  - El botón de envío se deshabilita mientras la operación está en curso.
  - Dar de baja un vehículo, rechazar o cancelar una orden y desactivar un usuario piden confirmación explícita.
- **Retroalimentación.**
  - Hay un indicador de carga en cada operación contra la API.
  - Cada operación muestra un mensaje de éxito o un error comprensible, nunca un código HTTP crudo.
- **Listados.**
  - El listado de vehículos muestra la imagen.
  - Las alertas de stock bajo y de preventivo se ven en el dashboard sin navegar.
  - Hay una vista de historial desde el detalle de cada vehículo y de cada orden.
  - Las listas vacías o los filtros sin resultados muestran un mensaje claro.
  - Los listados extensos se paginan igual que en el backend.
- **Diseño.** La interfaz es usable en escritorio y tablet, y aplica de forma consistente la paleta definida en [decisiones técnicas](decisiones-tecnicas.md).

## Restricciones transversales

- El frontend no muestra datos simulados ni fijos: toda la información viene de nuestra API, a través de EF Core, desde SQL Server. Los datos de prueba solo entran por seeders o migraciones.
- React consume exclusivamente nuestra API REST.
- Totales, conteos y promedios se calculan en el backend con LINQ.
- No usamos paquetes NuGet ni npm deprecados, sin mantenimiento o con vulnerabilidades conocidas.
- Toda transición de estado no permitida se rechaza con una excepción de negocio propia.

## Fuera de alcance

Salvo que el profesor lo pida, no implementamos:

- órdenes de compra;
- devoluciones ni ajustes de inventario distintos de las entradas;
- edición o eliminación del detalle de repuestos de una orden;
- lecturas de odómetro como entidad propia;
- refresh tokens ni revocación de tokens;
- notificaciones;
- procesos programados.

---

## Checklist de cobertura por avance

Un módulo cuenta como cubierto solo si funciona de punta a punta y sin errores: CRUD completo, relaciones operativas, validaciones y reglas de negocio de ese avance. Un módulo a medias no cuenta. Si un avance queda por debajo del 50 % de cobertura real, se califica con 0 y no tiene defensa.

### Avance 1 — semana 7

Los ítems marcados *(adelanto)* el enunciado los evalúa en el Avance 2, porque son historial automático o reglas del flujo de estados. Los hacemos antes porque el modelo ya los soporta, pero no cuentan para la cobertura del Avance 1: si falta tiempo, son los primeros en posponerse.

**Base técnica**

- [x] Solución con las capas de clase: Domain, Infrastructure, Application, Shared y WebAPI.
- [x] Migraciones aplicadas en SQL Server con todas las tablas del modelo, incluidas las de la orden.
- [x] Seeders: catálogos con `HasData`, administrador con `MasterSeeder` y datos de flota con `DevelopmentSeeder`, con 8 a 12 registros por tabla principal.
- [x] Manejo global de excepciones con respuestas claras en español.
- [x] Validaciones de entrada en todos los DTO de creación y edición.
- [x] Listados paginados con el total de registros.
- [x] API documentada y probada en Scalar.

**Activos**

- [x] CRUD completo, con baja lógica (Dado de Baja).
- [x] Código `PREFIJO-0001` generado, único e inmutable; placa única.
- [x] Carga y actualización de la imagen, con validación de tipo y tamaño.
- [x] Cambios manuales del Administrador con sus restricciones.
- [x] Historial del vehículo (registro inicial y cambios manuales) y su consulta. *(adelanto)*
- [x] Kilometraje que nunca disminuye.

**Categorías**

- [x] CRUD completo, con nombre y prefijo únicos y parámetros de preventivo validados.
- [x] No se elimina una categoría con vehículos ni se cambia su prefijo si tiene vehículos.

**Técnicos y especialidades**

- [X] CRUD de técnicos con inactivación e identificación única.
- [X] CRUD de especialidades, sin eliminar las que tienen relaciones.
- [X] Asociar y desasociar especialidades con nivel y fecha, sin duplicados.
- [X] Consulta de técnicos disponibles por especialidad.

**Repuestos y proveedores**

- [x] CRUD de repuestos con inactivación, código único y stock nunca negativo.
- [x] CRUD de proveedores con inactivación y cédula jurídica única.
- [x] Asociación repuesto–proveedor con precio y tiempo de entrega, sin duplicados.
- [x] Registro de entradas de stock.
- [x] Consulta de repuestos bajo el mínimo.
- [x] Proveedor recomendado por puntaje ponderado.

**Orden de mantenimiento**

- [x] Modelo completo: orden, tipos, prioridades, detalle, pendientes, asignaciones e historial.
- [x] Crear solicitud en estado Solicitada con código `OM-AAAA-00001`.
- [x] Registro inicial de la orden en su historial. *(adelanto)*
- [x] Validación de vehículo existente y no dado de baja, tipo existente y solicitante activo.
- [x] Bloqueo por En Mantenimiento, salvo naturaleza Emergencia. *(adelanto)*
- [x] Consulta de órdenes: listado paginado y detalle.

**Usuarios y seguridad**

- [x] Entidades Usuario y Rol con seed del administrador y de usuarios de los tres roles.
- [x] Login con JWT, logout del lado del cliente y actualización del último acceso.
- [x] Usuario inactivo sin acceso.
- [x] Perfil del usuario autenticado y cambio de la contraseña propia para todos los roles.
- [x] CRUD de usuarios con desactivación, reactivación y asignación de rol.
- [x] Reseteo de contraseña por el Administrador.
- [x] Protección del último Administrador activo.
- [x] Autorización por rol en todos los endpoints, con 401 y 403.
- [x] Solicitante/Consulta ve solo sus órdenes y el historial de los vehículos relacionados con ellas.
- [x] El usuario responsable sale del token en todos los endpoints.

### Avance 2 — semana 13

**Ciclo de vida de la orden**

- [x] Diagnosticar, aprobar, rechazar, iniciar, reanudar, completar y cancelar según la matriz y los roles.
- [x] Excepción de negocio propia en toda transición no permitida.
- [x] Edición solo en estado Solicitada.
- [x] Cambios automáticos del vehículo a En Mantenimiento y de vuelta a Operativo, con sus casos borde.
- [x] Kilometraje en el diagnóstico y reinicio del contador al completar una preventiva.
- [x] Lecturas de uso con su historial (registrar y consultar).
- [x] Costos en vivo y congelados al cierre.

**Detalle de repuestos**

- [x] Registro con validación de stock y descuento en la misma operación.
- [x] Paso automático a En Espera de Repuesto con pendientes y mensaje claro.
- [x] Reanudación que consume los pendientes o se rechaza indicando qué falta.

**Asignación de técnicos**

- [x] Asignación con validación de especialidad, actividad y disponibilidad.
- [x] Registro de horas solo En Ejecución.
- [x] Costo de mano de obra con la tarifa tomada al asignar el técnico.

**Historial**

- [x] Historial automático de órdenes y de los cambios automáticos del vehículo.
- [x] Solo lectura para todos los roles y visible desde el detalle en el frontend.

**Mantenimiento preventivo**

- [x] Evaluación bajo demanda por porcentaje del umbral, con estados Vencido, Próximo, Al día y Sin lecturas.
- [x] Exclusión de vehículos Fuera de Servicio y dados de baja, y detección de órdenes preventivas en curso.
- [x] Generación de la orden preventiva confirmada por el Administrador.

**Reportes y dashboard**

- [x] Combinación declarada: Dashboard general + Costos por orden.
- [x] Dashboard del Administrador (`api/Dashboard`).
- [x] Reporte de costos por orden (`api/Reporte/costos-orden/{idOrden}`), con el botón "Reporte de costos" del detalle de la orden.

**API del Avance 2 (enunciado del Avance 2, 3.4 y 5)**

- [x] Detalle de la orden con técnicos, repuestos, días en el estado, total de horas y acciones disponibles.
- [x] Listado de órdenes filtrado por estado (uno o varios) y por vehículo.
- [x] Historial de órdenes y vehículos del más reciente al más antiguo, paginado; el del vehículo con el código de la orden.
- [x] Usuarios: filtros por rol y estado, `tieneActividad` y bloqueo para desactivarse o quitarse el rol a sí mismo.
- [x] Filtros de vehículos (categoría y estado) y técnicos (especialidad y disponibilidad); cantidad de vehículos por categoría y de especialidades por técnico.
- [x] Repuestos con faltante e indicador de stock bajo, y filtro "Stock bajo el mínimo" paginado.
- [x] Prioridad al crear la solicitud (Media por defecto).

**Frontend**

- [x] Catálogos de consulta en la API para llenar los formularios.
- [x] React consumiendo la API en todos los módulos, sin datos fijos.
- [x] Menú y pantallas según el rol, y manejo de token expirado.
- [x] Requerimientos de interfaz de la sección 12.
- [x] Paleta de colores aplicada de forma consistente.
