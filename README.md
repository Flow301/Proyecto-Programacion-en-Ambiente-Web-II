# SGMA — Sistema de Gestión de Mantenimiento de Activos

**Contexto: flota vehicular.** Proyecto del curso ISW-621 Programación en Ambiente Web II, carrera de Ingeniería del Software, UTN Sede Central.

> El avance de cada módulo se registra en la [checklist de cobertura](docs/requerimientos.md#checklist-de-cobertura-por-avance).

## Equipo

- **Integrante A:** Sebastian Araya Mejias
- **Integrante B:** Rachel Oviedo Carvajal

## Qué hace el sistema

SGMA gestiona el mantenimiento de los vehículos de una flota. Mantiene el inventario de unidades, el personal técnico con sus especialidades, los repuestos con sus proveedores y el ciclo de vida completo de cada orden de mantenimiento, desde la solicitud hasta el cierre.

Además:

- registra automáticamente el historial de estados de cada vehículo y de cada orden;
- controla el stock de repuestos y nunca permite que quede negativo;
- calcula el costo de cada orden con los repuestos usados y las horas de los técnicos;
- anticipa el mantenimiento preventivo según el kilometraje real de cada unidad, no solo por fechas fijas.

## Contexto: flota vehicular

- **Activos:** camiones, buses, pickups y vehículos similares. Cada unidad tiene un código interno, sus datos de identificación y su kilometraje.
- **Variable de uso:** el kilometraje. Cada categoría de vehículo define cada cuántos kilómetros corresponde el mantenimiento preventivo y con cuánta anticipación avisar (ver [decisiones técnicas](docs/decisiones-tecnicas.md)).
- **Roles**, con los nombres del enunciado:
  - **Administrador:** gestiona la flota, los catálogos y los usuarios; aprueba o rechaza órdenes, configura el mantenimiento preventivo y consulta los reportes.
  - **Coordinador/Técnico:** el personal del taller; diagnostica, ejecuta y cierra órdenes, asigna técnicos y registra repuestos y horas.
  - **Solicitante/Consulta:** quien reporta la necesidad de mantenimiento, por ejemplo un supervisor de ruta; crea solicitudes y consulta sus órdenes y los vehículos.

## Proceso principal

Una orden nace **Solicitada**. El taller la **diagnostica** y el Administrador la **aprueba** o la **rechaza**. Al pasar a **En Ejecución**, el vehículo cambia solo a *En Mantenimiento* (si estaba *Fuera de Servicio*, conserva ese estado); cuando la orden se **completa**, vuelve a *Operativo*. Si durante la ejecución falta stock de un repuesto, la orden pasa sola a **En Espera de Repuesto** hasta que haya disponibilidad. Antes del cierre, la orden puede **cancelarse**.

### Matriz de transiciones final

Es la que aplica la API (`MatrizTransicionesOrden`). Cualquier transición que no esté aquí, o pedida por otro rol, se rechaza con una excepción de negocio propia (409) o con 403. El detalle de cada condición y efecto está en la [matriz de estados](docs/matriz-estados.md).

| Estado actual | Transición | Rol autorizado | Condición / efecto automático |
|---|---|---|---|
| — | Solicitada | Administrador, Solicitante/Consulta | Vehículo existente y no Dado de Baja; si está En Mantenimiento, solo tipo Emergencia. Prioridad Media si no se indica. |
| Solicitada | Diagnosticada | Coordinador/Técnico | Diagnóstico, prioridad y kilometraje (no menor que el actual; queda como lectura de uso). |
| Diagnosticada | Aprobada | Administrador | Fecha programada obligatoria, no anterior a hoy. |
| Diagnosticada | Rechazada | Administrador | Estado final, con fecha de cierre; observación opcional. |
| Aprobada | En Ejecución (iniciar) | Coordinador/Técnico | Al menos un técnico con la especialidad requerida, activo y disponible; cada asignación guarda la tarifa del técnico. El vehículo Operativo pasa a En Mantenimiento; uno Fuera de Servicio conserva su estado. |
| En Ejecución | En Espera de Repuesto | Automática | Al registrar un repuesto sin stock suficiente: la línea queda pendiente y no se descuenta nada. |
| En Espera de Repuesto | En Ejecución (reanudar) | Coordinador/Técnico | Solo si ya hay stock para todos los pendientes; se descuentan en ese momento. |
| En Ejecución | Completada | Coordinador/Técnico | Sin repuestos pendientes y con al menos un técnico con horas. Fija los costos y la fecha de cierre; el vehículo vuelve a Operativo si no tiene otra orden en curso. Si es preventiva, la lectura actual pasa a ser la base. |
| Solicitada, Diagnosticada o Aprobada | Cancelada | Administrador, Coordinador/Técnico | Fecha de cierre; observación opcional. El vehículo conserva su estado. |
| En Ejecución o En Espera de Repuesto | Cancelada | Administrador, Coordinador/Técnico | Se congelan los costos de lo consumido, se eliminan los pendientes y el stock consumido no se devuelve. El vehículo vuelve a Operativo si no tiene otra orden en curso. |

Es más restrictiva que la mínima del enunciado en un punto: crear la orden queda para el Administrador y el Solicitante/Consulta. Agrega cancelar desde En Espera de Repuesto, que el enunciado general permite "en cualquier punto previo al cierre". Cada cambio deja su registro en el historial, con el usuario del token, en la misma transacción.

## Entregas

**Avance 1 (semana 7) — entregado.** API sin frontend con el CRUD de activos, categorías, técnicos, especialidades, repuestos y proveedores; relaciones 1:N y N:N; migraciones y seeders; validaciones; manejo global de excepciones; creación y consulta de órdenes de mantenimiento; y gestión de usuarios con login JWT, cambio y reseteo de contraseña y autorización por rol en todos los endpoints.

**Avance 2 (semana 13, entrega final) — completo.** Ciclo de vida completo de la orden, frontend en React para los tres roles, historial visible, mantenimiento preventivo, reportes y dashboard. Cada punto está marcado en la checklist de los [requerimientos](docs/requerimientos.md#avance-2--semana-13).

**Reportes escogidos para el Avance 2:** Dashboard general (familia A) + Costos por orden (familia B). La justificación está en las [decisiones técnicas](docs/decisiones-tecnicas.md#5-reportes-escogidos).

## Stack

- **Backend:** ASP.NET Core 10 Web API.
- **ORM:** Entity Framework Core 10 con entidades en código, migraciones y seeders (el enfoque que el curso llama *Model First*).
- **Base de datos:** SQL Server Developer, instancia local.
- **Mapeo entidad–DTO:** Mapster.
- **Documentación de la API:** OpenAPI y Scalar.
- **Contraseñas:** `PasswordHasher` de ASP.NET Core Identity (hash PBKDF2 con *salt*).
- **Autenticación:** JWT con roles (`Microsoft.AspNetCore.Authentication.JwtBearer`).
- **Frontend:** React 19 con JavaScript, sin TypeScript, creado con Vite, React Router para las rutas, Tailwind CSS con componentes de shadcn/ui, íconos de lucide y formularios con React Hook Form y Zod (las mismas herramientas del proyecto base del curso, con nuestra paleta).
- **Control de versiones:** Git y GitHub.

Las versiones exactas y las reglas sobre dependencias están en [convenciones](docs/convenciones.md).

> El enunciado indica GitLab como repositorio; trabajamos en GitHub con la autorización del profesor.

## Arquitectura y estructura del repositorio

Seguimos la organización de capas y los patrones vistos en clase (Clean Architecture): repositorios y servicios con interfaz e implementación, DTO de lista y de detalle, Mapster para el mapeo y seeders en tres niveles.

```
.
├── README.md
├── .gitignore
├── docs/                         Documentación del proyecto
├── backend/                      API en ASP.NET Core
│   ├── SGMA.slnx
│   ├── SGMA.Domain/              Entities/ y DTO/
│   ├── SGMA.Infrastructure/      Data/ (AppDbContext y Seed/), Interfaces/, Implementation/ y Migrations/
│   ├── SGMA.Application/         Interfaces/, Implementation/ y Mapper/
│   ├── SGMA.Shared/              Excepciones de negocio y constantes compartidas
│   └── SGMA.WebAPI/              Controllers/, Handlers/, Security/, Program.cs, appsettings.json y wwwroot/imagenes/
└── frontend/                     React con Vite (detalle en la sección Frontend)
```

Qué hace cada proyecto y a cuáles referencia:

- **`SGMA.Domain`:** entidades del dominio y DTO. No referencia a ningún otro proyecto.
- **`SGMA.Infrastructure`:** acceso a datos con EF Core: `AppDbContext`, configuración de tablas, seeders, repositorios y migraciones. Referencia a Domain.
- **`SGMA.Application`:** servicios con las reglas de negocio y configuración de Mapster. Referencia a Domain, Infrastructure y Shared.
- **`SGMA.Shared`:** excepciones de negocio y constantes que usan Application y WebAPI. No referencia a ningún otro proyecto.
- **`SGMA.WebAPI`:** controladores, manejo global de excepciones, generación y validación del JWT, configuración e imágenes de los activos. Referencia a Application, Domain, Infrastructure y Shared.

## Frontend

Una aplicación de una sola página (SPA) en React que consume la API; no tiene datos fijos: todo, incluidos los catálogos de las listas, viene de la API. La paleta, los colores e íconos de cada estado y las decisiones de usabilidad están en las [decisiones técnicas](docs/decisiones-tecnicas.md).

### Pantallas por rol

Cada rol ve en el menú solo lo suyo, y una pantalla de otro rol escrita a mano en la barra de direcciones muestra "Acceso no autorizado". La API valida el rol de todos modos en cada endpoint.

| Rol | Al ingresar | Pantallas |
|-----|-------------|-----------|
| Administrador | Dashboard | Órdenes (con todas sus acciones de aprobación), Preventivo, Vehículos, Repuestos, Categorías, Técnicos, Especialidades, Proveedores, Usuarios y Reporte de costos de cada orden. Es el único que registra, edita, inactiva y da de baja. |
| Coordinador/Técnico | Bandeja del taller (órdenes Solicitadas, Aprobadas, En Ejecución y En Espera) | Órdenes (diagnosticar, iniciar, técnicos, horas, repuestos, reanudar, completar), alertas de Preventivo, Reporte de costos y consulta de Vehículos, Repuestos y catálogos. |
| Solicitante/Consulta | Mis solicitudes | Sus solicitudes (registrar y seguir su avance) y consulta de Vehículos. |

Los tres roles cambian su propia contraseña desde la opción "Cambiar contraseña" del menú que se abre al tocar su nombre en la barra superior.

### Organización de `frontend/src`

```
src/
├── api/api.js          Único módulo que llama a la API (fetch, token, errores y sesión vencida)
├── context/            AuthProvider: la sesión y el usuario conectado
├── services/           Una función por endpoint, agrupadas por módulo (ordenService, activoService…)
├── pages/              Una carpeta por módulo: listado, detalle y formulario de cada uno
├── components/
│   ├── layout/         Barra superior, menú lateral por rol (menu.js) e inicio de cada rol
│   ├── shared/         Piezas propias reutilizables: TablaPaginada, BadgeEstado, ProgresoOrden, diálogos, formularios…
│   └── ui/             Componentes base de shadcn/ui
├── hooks/              useCarga (carga, error y reintento), useFiltrosUrl (filtros y página en la URL) y useRol
├── schemas/            Validaciones con Zod, las mismas reglas que los DTO de la API
└── utils/              Formatos (fechas dd/mm/aaaa, colones, km), avisos y errores de la API en los formularios
```

Convenciones que siguen todas las pantallas:

- Los formularios validan con Zod antes de enviar y muestran junto a cada campo los errores que devuelve la API (400 con errores por campo, 409 de datos repetidos).
- Lo irreversible (eliminar, inactivar, dar de baja, rechazar, cancelar) pide confirmación. Mientras la API responde, el botón queda deshabilitado con su indicador de progreso.
- Las acciones de una orden son exactamente las que la API devuelve en `accionesDisponibles` para el rol y el estado: el frontend no decide ninguna transición.
- Los filtros y la página de cada listado quedan en la URL, así que "Volver" regresa al listado tal como estaba.

### Cómo se inicia sesión desde React

1. La pantalla de login (`pages/Login.jsx`) valida el usuario y la contraseña con Zod y llama a `iniciarSesion` del `AuthProvider`.
2. `iniciarSesion` envía `POST api/Auth/login`. Si la API responde con éxito, guarda en `localStorage` (clave `sgma.sesion`) el token, su fecha de expiración y el usuario con su rol.
3. La aplicación lleva al usuario a la pantalla que había pedido antes del login o, si no pidió ninguna, al inicio de su rol. Si el login falla, muestra el mensaje de la API sin borrar lo escrito y deja el cursor en la contraseña.
4. Desde ahí, `api/api.js` agrega `Authorization: Bearer <token>` a cada petición.
5. La sesión se cierra sola cuando el token vence (60 minutos) o cuando la API responde 401: la aplicación vuelve al login con el aviso "Su sesión expiró, ingrese nuevamente". "Cerrar sesión" borra la sesión y los avisos de la pantalla; no hay endpoint de cierre porque el token no se guarda en el servidor.

## Cómo levantar el proyecto

### Requisitos

- Windows 10 u 11 y Git.
- SDK de .NET 10.
- Visual Studio 2026 con la carga de trabajo de ASP.NET y desarrollo web, o VS Code con C# Dev Kit. Visual Studio 2022 no soporta oficialmente proyectos `net10.0`.
- SQL Server Developer, instancia por defecto en `localhost`, con autenticación de Windows. SQL Server Management Studio es opcional.
- Herramienta `dotnet-ef` versión 10:

  ```powershell
  dotnet tool install --global dotnet-ef --version 10.0.*
  # Si ya estaba instalada una versión anterior:
  dotnet tool update --global dotnet-ef --version 10.0.*
  ```

- Node.js 26.4 o superior, con npm.

### 1. Clonar el repositorio

```powershell
git clone <URL-del-repositorio>
cd <carpeta-del-repositorio>
```

### 2. Configurar los secretos locales

Cada uno guarda su cadena de conexión, la contraseña del administrador inicial, la clave de firma del JWT y las claves de Cloudinary en *User Secrets*, fuera del repositorio. Así `appsettings.json` es igual para los dos y ningún secreto llega a GitHub.

```powershell
cd backend
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Database=SGMA;Trusted_Connection=True;TrustServerCertificate=True" --project SGMA.WebAPI
dotnet user-secrets set "Seed:AdminPassword" "<contraseña-del-admin>" --project SGMA.WebAPI
dotnet user-secrets set "Jwt:Key" "<clave-aleatoria-de-al-menos-32-caracteres>" --project SGMA.WebAPI
dotnet user-secrets set "Cloudinary:CloudName" "<cloud-name>" --project SGMA.WebAPI
dotnet user-secrets set "Cloudinary:ApiKey" "<api-key>" --project SGMA.WebAPI
dotnet user-secrets set "Cloudinary:ApiSecret" "<api-secret>" --project SGMA.WebAPI
```

- `TrustServerCertificate=True` es necesario porque la instancia local usa un certificado autofirmado.
- `Jwt:Key` firma los tokens. Cualquier texto aleatorio de 32 caracteres o más sirve, y cada uno puede tener la suya. Para generar una en PowerShell: `$b = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)`.
- Las imágenes de los vehículos se guardan en Cloudinary (ver las [convenciones](docs/convenciones.md)). El proyecto usa una sola cuenta, y cada integrante tiene su propia API Key en ella (*Settings → API Keys → Generate New API Key*): si una se filtra, se desactiva solo esa. El Cloud name es el mismo para los dos. Los valores se escriben sin los `< >` de los ejemplos.
- Los secretos quedan en `%APPDATA%\Microsoft\UserSecrets\`, en la carpeta del `UserSecretsId` de `SGMA.WebAPI`. Para revisarlos: `dotnet user-secrets list --project SGMA.WebAPI`.

### 3. Crear la base de datos

Desde `backend/`:

```powershell
dotnet ef database update --project SGMA.Infrastructure --startup-project SGMA.WebAPI
```

Este comando crea la base `SGMA`, aplica las migraciones y ejecuta los seeders en este orden:

1. **Catálogos** (`HasData`): estados, roles y demás valores fijos; viajan dentro de las migraciones.
2. **Administrador inicial** (`MasterSeeder`): usuario `admin` con la contraseña del paso 2, guardada como hash.
3. **Datos de demostración** (`DevelopmentSeeder`): vehículos, técnicos, repuestos, proveedores y órdenes de ejemplo. Solo se cargan en ambiente Development, que es el que usan las herramientas de EF en nuestras máquinas.

Los seeders revisan si sus datos ya existen, así que volver a ejecutar el comando no duplica nada. Para empezar desde cero:

```powershell
dotnet ef database drop --force --project SGMA.Infrastructure --startup-project SGMA.WebAPI
dotnet ef database update --project SGMA.Infrastructure --startup-project SGMA.WebAPI
```

### 4. Ejecutar la API

```powershell
dotnet dev-certs https --trust   # solo la primera vez
dotnet run --project SGMA.WebAPI --launch-profile https
```

La documentación interactiva queda en `https://localhost:<puerto>/scalar/v1`. El puerto aparece en la consola y en `SGMA.WebAPI/Properties/launchSettings.json`.

Todos los endpoints piden token, salvo el login. Para probarlos en Scalar:

1. Ejecutar `POST /api/Auth/login` con un usuario de prueba, por ejemplo `{ "login": "admin", "clave": "<contraseña-del-admin>" }`.
2. Copiar el valor de `data.token` de la respuesta.
3. Pegarlo en la sección de autenticación (**Bearer**) de Scalar. Desde ese momento, Scalar lo envía en el encabezado `Authorization: Bearer <token>` de cada petición.

El token dura 60 minutos. Sin token, la API responde 401; con un rol sin permiso, 403. Para probar otro rol, se repite el login con ese usuario.

### 5. Ejecutar el frontend

Con la API corriendo en el perfil `https` (paso 4):

```powershell
cd frontend
npm install
npm run dev
```

La aplicación queda en `http://localhost:5173`. La URL de la API está en `frontend/.env.development` (`VITE_API_URL`); si se cambia el puerto de Vite, hay que agregar el origen nuevo en `Cors:AllowedOrigins` de `appsettings.json`.

El token del login se guarda en el navegador. Cuando vence (60 minutos) o la API responde 401, la aplicación cierra la sesión y vuelve al login.

### Usuarios de prueba

El usuario `admin` tiene el rol Administrador y su contraseña es la que cada uno configuró en `Seed:AdminPassword`.

En ambiente Development, el `DevelopmentSeeder` crea además estos usuarios, todos con la contraseña de desarrollo `Demo2026!` (definida en `DemoData`; es pública a propósito y no existe fuera de Development):

- `lvargas` y `asolis`: Coordinador/Técnico.
- `cjimenez`, `mcastro`, `jchaves` y `rmendez`: Solicitante/Consulta.
- `drojas`: Solicitante/Consulta, **inactiva**, para probar que un usuario inactivo no inicia sesión.

### Problemas frecuentes

- **`Falta la configuración Seed:AdminPassword` al ejecutar la API o un comando de EF:** falta el secreto del paso 2.
- **`Falta la configuración Jwt:Key` al ejecutar la API o un comando de EF:** falta el secreto del paso 2, o la clave tiene menos de 32 caracteres.
- **`Falta la configuración Cloudinary:CloudName, Cloudinary:ApiKey o Cloudinary:ApiSecret` al ejecutar la API:** falta alguna de las tres claves de Cloudinary del paso 2.
- **502 al subir la imagen de un vehículo:** Cloudinary rechazó la subida o no respondió. Revisar la conexión a internet y que la API Key y el API Secret sean los de la cuenta del proyecto y estén activos.
- **401 en todos los endpoints de Scalar:** falta pegar el token del login, o ya pasaron sus 60 minutos.
- **Error de certificado al conectar con SQL Server:** la cadena de conexión debe incluir `TrustServerCertificate=True`.
- **La API se cierra al arrancar con un error de conexión (`Error Number:2`):** el servicio de SQL Server está detenido, algo común después de reiniciar si su inicio es manual. Se inicia desde *Servicios* de Windows (`SQL Server (MSSQLSERVER)`) o con `Start-Service MSSQLSERVER` en un PowerShell como administrador.
- **`Unable to create a 'DbContext'` al usar `dotnet ef`:** el comando debe ejecutarse desde `backend/` con `--project` y `--startup-project`, como en el paso 3.
- **Advertencia `NETSDK1233` al compilar:** la solución debe abrirse con Visual Studio 2026.

## Documentación

- [Requerimientos](docs/requerimientos.md): módulos, campos, reglas de negocio, permisos por rol y checklist de cobertura por avance.
- [Modelo de datos](docs/modelo-datos.md): entidades, relaciones, restricciones de unicidad y datos de los seeders.
- [Matriz de estados](docs/matriz-estados.md): estados de la orden y del activo, transiciones, roles y efectos automáticos.
- [Decisiones técnicas](docs/decisiones-tecnicas.md): mantenimiento preventivo, selección de proveedor, codificación de activos y paleta de colores.
- [Convenciones](docs/convenciones.md): versiones, capas, nombres, ramas y mensajes de commit.
- [Plan de trabajo](docs/plan-trabajo.md): tareas por semana e integrante hasta la semana 13.

## Cómo trabajamos

- Trabajamos los dos en la rama `develop`; `main` solo recibe versiones estables.
- Cuando terminamos una funcionalidad grande, y como mínimo una vez por semana, integramos `develop` en `main` con un merge directo (`git merge --no-ff develop`), sin pull request ni revisión obligatoria.
- Cada uno hace sus propios commits desde su cuenta, con mensajes en español y en presente, por ejemplo `Agrega validación de stock en CrearOrden`.
- El detalle está en [convenciones](docs/convenciones.md).
