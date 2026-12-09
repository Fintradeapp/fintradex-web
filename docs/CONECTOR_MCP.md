# Conector MCP de FintradeX (solo lectura)

Permite que Claude (claude.ai, escritorio, móvil o Claude Code) **lea** la cuenta de práctica del alumno.
No tiene ninguna herramienta que escriba: no crea ni cancela órdenes, no cierra posiciones, no añade
capital, no cambia el perfil y no se conecta a cuentas reales.

## Herramientas

| Herramienta | Qué devuelve |
|---|---|
| `resumen_cuenta` | Valor, efectivo, disponible, garantías, flotante, capital aportado, rentabilidad |
| `ver_posiciones` | Posiciones abiertas con precio actual, flotante, stops y tipo de precio |
| `ver_ordenes_pendientes` | Órdenes en cola o condicionales |
| `ver_operaciones` | Historial (1–200), filtrable por símbolo |
| `ver_estadisticas` | Las métricas de la pestaña Estadísticas, por valor y por producto |
| `ver_diario` | Entradas del diario (1–100) |
| `ver_evolucion` | Serie del valor de la cuenta (≤120 puntos) |
| `consultar_precios` | Bid/ask de hasta 20 símbolos, con origen simulado o real (BCE diario) |
| `listar_instrumentos` | Catálogo del simulador |

Todas llevan `readOnlyHint: true`. Lee siempre la **cuenta principal** (no las carteras de retos).
No devuelve el email.

## Claves

- Se crean en **Mi cuenta › Conectar con Claude**. Máximo 5 activas por persona.
- Formato `fxmcp_` + 43 caracteres aleatorios (32 bytes). En la base de datos (`fx.claves_mcp`) solo se
  guarda el **hash SHA-256**; la clave completa se muestra una vez.
- Límite: 300 peticiones por hora y clave (respuesta 429 al superarlo).
- Revocación inmediata desde Mi cuenta (respuesta 401 a partir de ese momento).

## Dirección

- `POST https://fintradex-web.vercel.app/api/mcp` con `Authorization: Bearer <clave>` (Claude Code).
- `POST https://fintradex-web.vercel.app/api/mcp/<clave>` para clientes que solo admiten una URL
  (conectores personalizados de Claude). Riesgo: la clave forma parte de la URL y puede quedar en
  registros de acceso; por eso es de solo lectura, revocable y limitada.

Protocolo: MCP «Streamable HTTP» sin estado, respuestas JSON (sin SSE; `GET` responde 405).
Versiones aceptadas: 2025-11-25, 2025-06-18, 2025-03-26, 2024-11-05.

## Configuración

**Claude (web/escritorio/móvil):** Personalizar › Conectores › + Añadir conector personalizado →
nombre «FintradeX», URL con la clave, sin OAuth.

**Claude Code:**
```bash
claude mcp add --transport http fintradex https://fintradex-web.vercel.app/api/mcp --header "Authorization: Bearer <clave>"
```

## Pruebas realizadas (9/12/2026, entorno local)

- Cliente oficial `@modelcontextprotocol/sdk` 1.32.2: conexión por URL y por cabecera, las 9 herramientas.
- Claude Code `claude mcp list`: «Connected».
- Datos idénticos a los de la web (valor, flotante, posiciones, órdenes, operaciones, diario).
- 30 llamadas sin cambios en órdenes ni operaciones. Herramienta inexistente (`crear_orden`) → error -32602.
- Clave falsa, sin clave o revocada → 401; límite por hora → 429; otra persona no ve ni revoca tus claves.
- `tests/mcp.test.ts` (vitest).

Migración: `supabase/013_conector_mcp.sql` (incluida en `INSTALAR_TODO.sql`).
