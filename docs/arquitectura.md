# Arquitectura · Screaming architecture

Este proyecto usa **screaming architecture** (arquitectura que grita): al abrir `src/` se entiende
**de qué trata el producto**, no con qué tecnología está hecho. Cada carpeta de primer nivel es una
**funcionalidad del negocio**, y cada funcionalidad contiene todo lo suyo: modelo, SQL, API y pantalla.

> El término viene de Robert C. Martin: así como el plano de una casa "grita" *cocina*, *dormitorio*,
> *baño*, la estructura de un sistema debe gritar *ventas*, *inventario*, *clientes*, no
> *controllers*, *models*, *services*.

## Estructura de PrecioAlerta (H2.1)

La carpeta `src/` está organizada por funcionalidades del negocio de **Monitor de Precios (PrecioAlerta)** y no por capas técnicas (`controllers/`, `models/`, `services/` están prohibidas y verificadas automáticamente por `tests/unit/architecture.test.ts`):

```
src/
├── stores/                     ← Tiendas en línea monitoreadas (/api/stores)
│   ├── store.model.ts          tipos estrictos TypeScript + validación Zod
│   ├── store.repository.ts     SQL parametrizado sobre tabla stores
│   ├── store.routes.ts         CRUD HTTP de tiendas
│   ├── store.api.ts            cliente HTTP del frontend
│   └── store.view.ts           vista DOM segura (textContent)
├── products/                   ← Catálogo de productos e histórico de precios (/api/products)
│   ├── product.model.ts        tipos Product, PriceReading y esquemas Zod
│   ├── product.repository.ts   SQL parametrizado sobre products y price_history
│   ├── product.routes.ts       CRUD de productos y lecturas de precio (/:id/history)
│   ├── product.api.ts          cliente HTTP del frontend
│   └── product.view.ts         vista DOM segura del catálogo
├── alerts/                     ← Alertas por precio objetivo/umbral (/api/alerts)
│   ├── alert.model.ts          tipos Alert y esquemas Zod (AlertInput, AlertUpdateInput)
│   ├── alert.repository.ts     SQL parametrizado sobre alerts (con consistencia triggered_at)
│   ├── alert.routes.ts         CRUD HTTP de alertas y filtro ?pending=true
│   ├── alert.api.ts            cliente HTTP del frontend
│   └── alert.view.ts           vista DOM segura de alertas
├── tasks/                      ← Funcionalidad de ejemplo de la plantilla base
├── shared/                     ← Infraestructura reutilizable (sin dependencias de negocio)
│   ├── config.ts  db.ts  logger.ts  http-client.ts  operation-log.ts
│   ├── structures/             estructuras de datos propias (E3)
│   └── algorithms/             algoritmos de ordenamiento y búsqueda propios (E4)
└── app/                        ← Arranque: conecta las funcionalidades
    ├── server.ts               arranca la API y maneja señales (SIGINT, SIGTERM)
    ├── create-app.ts           monta /api/stores, /api/products, /api/alerts y /api/tasks
    └── web/                    index.html, main.ts, styles.css
```

## Cómo se ve en PrecioAlerta

Sin abrir un solo archivo interno, la raíz de `src/` comunica directamente el dominio del producto: **tiendas (`stores`)**, **productos e histórico (`products`)** y **alertas por umbral (`alerts`)**. Cada funcionalidad encapsula su contrato de datos (`*.model.ts`), su acceso SQL (`*.repository.ts`), su API Express (`*.routes.ts`), su cliente web (`*.api.ts`) y su vista (`*.view.ts`).

| Funcionalidad | Carpeta | Endpoint base | Tablas SQL |
| --- | --- | --- | --- |
| Tiendas monitoreadas | `src/stores/` | `/api/stores` | `stores` |
| Productos e histórico de precios | `src/products/` | `/api/products` | `products`, `price_history` |
| Alertas por umbral | `src/alerts/` | `/api/alerts` | `alerts` |

## Reglas

| Regla | Por qué |
| --- | --- |
| Una carpeta por funcionalidad, con nombre del negocio en inglés y en plural (`sales`, `appointments`) | La estructura cuenta qué hace el producto |
| Cada funcionalidad tiene su `*.model.ts` | Sus tipos son el contrato entre API, base de datos y pantalla |
| Prohibidas en `src/` las carpetas por capa técnica: `controllers`, `models`, `services`, `routes`, `views`, `utils`, `lib`, `server`, `web`… | Repartirían una funcionalidad en cinco lugares |
| `shared/` no importa nada de ninguna funcionalidad | Lo compartido no puede depender del negocio |
| Las funcionalidades no importan nada de `app/` | `app/` conecta las funcionalidades, no al revés |
| Una funcionalidad puede usar otra solo a través de su `*.model.ts` o su repositorio | Así el acoplamiento se ve y se controla |
| Las migraciones viven en `db/migrations/` | PostgreSQL necesita un único orden de migraciones |

`tests/unit/architecture.test.ts` comprueba estas reglas en cada `npm test` y en la CI. Si alguien crea
`src/controllers/`, la CI queda en rojo.

## Cómo agregar una funcionalidad nueva

1. Crea la carpeta: `src/sales/`.
2. `sale.model.ts`: tipos y esquema Zod.
3. Migración `db/migrations/00N_sales.sql` con sus tablas.
4. `sale.repository.ts`: el SQL.
5. `sale.routes.ts`: los endpoints. Móntalos en `src/app/create-app.ts`: `app.use('/api/sales', …)`.
6. `sale.api.ts` y `sale.view.ts`: la pantalla. Arráncala en `src/app/web/main.ts`.
7. Pruebas en `tests/integration/sales.api.test.ts`.

## Diagrama de flujo y dependencias

```mermaid
flowchart LR
  U[Navegador] -->|HTTP| W["app/web (main.ts)"]
  W --> VS["stores/*.view.ts · *.api.ts"]
  W --> VP["products/*.view.ts · *.api.ts"]
  W --> VA["alerts/*.view.ts · *.api.ts"]
  VS -->|fetch /api/stores| RS["stores/store.routes.ts"]
  VP -->|fetch /api/products| RP["products/product.routes.ts"]
  VA -->|fetch /api/alerts| RA["alerts/alert.routes.ts"]
  RS --> PS["stores/store.repository.ts"]
  RP --> PP["products/product.repository.ts"]
  RA --> PA["alerts/alert.repository.ts"]
  PS -->|SQL parametrizado| D[(PostgreSQL)]
  PP -->|SQL parametrizado| D
  PA -->|SQL parametrizado| D
  RS -. usa .-> S["shared/ (db · logger · http-client)"]
  RP -. usa .-> S
  RA -. usa .-> S
```

> Las reglas de dependencia (`src/shared` no importa funcionalidades, las funcionalidades no importan `src/app`, cada funcionalidad define su `*.model.ts` y no existen carpetas de capas técnicas) se verifican en cada ejecución con `tests/unit/architecture.test.ts`.
