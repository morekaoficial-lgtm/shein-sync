# shein-sync

Integración **directa** de Moreka con **SHEIN** (sin intermediarios),
desplegada en el droplet de DigitalOcean (`/opt/shein-sync`, proceso PM2
`shein-sync`, escucha interna `127.0.0.1:3140`).

Decisión de Eduardo (24 dic 2026): conexión directa por la API oficial
(SHEIN Open Platform), no el puente de T1 Comercios. **Bsale manda**: Bsale es
el maestro de catálogo, precios y stock.

## Estado: ETAPA 1 — esqueleto

- `GET /health` responde el estado y si ya hay credenciales cargadas.
- `GET /auth/callback` y `POST /webhooks` existen como *stubs* (responden 501).
- **Sin credenciales todavía**: falta el registro de desarrollador, la revisión
  de la app por Shein y la autorización de la tienda (ver abajo).

## Ruta exacta de registro y autorización (documentación oficial de SHEIN Open Platform)

Portal: **SHEIN Open Platform** — `https://open.sheincorp.com`.

1. **Registro de desarrollador tipo «Seller Self-Developed»** *(requiere a
   Eduardo)*: crear la cuenta de desarrollador eligiendo el tipo
   **Seller Self-Developed** (vendedor que desarrolla para su propia tienda) y
   enviar la información del comercio que pide la plataforma (sale del panel de
   vendedor de Shein). ⚠️ **El tipo de desarrollador NO se puede cambiar una
   vez aprobado** — elegir bien. Shein revisa la cuenta y avisa el resultado
   por SMS/correo.
2. **Crear la aplicación**: consola → **Application Management** → crear app
   del tipo que corresponda al **modo de cooperación de la tienda**:
   **Self-Operated** o **Semi-Managed** (si la tienda opera en varios modos,
   es **una app por modo**). Nombre, ícono y descripción se muestran a los
   vendedores y **no se pueden editar tras enviar** — redactarlos con cuidado.
   ⚠️ **Pendiente de confirmar: el modo de cooperación de la tienda de
   Eduardo** (define el tipo de app y el host de API).
3. **Revisión de la app por Shein**: hasta que Shein aprueba la app **no hay
   App ID ni App Secret válidos**. Esperar la aprobación.
4. **Paquete de permisos API**: en el detalle de la app, verificar que el
   **API Permission Package** incluya pedidos, productos, inventario,
   postventa y devoluciones (normalmente se otorga con la aprobación; si no,
   **Apply for Permission Package**).
5. **Whitelist de IP** *(paso clave)*: agregar la IP pública del droplet,
   **`68.183.118.116`**, a la whitelist de IP de la app (consola de
   desarrollador → Development kit / IP whitelist). Shein **rechaza** llamadas
   de producción desde cualquier otra IP (error `openapi00002`). La IP del
   droplet es fija, así que cumple sin mantenimiento.
6. **Copiar App ID y App Secret** de la app aprobada → al `.env` del servidor
   (captura segura, nunca al repo).
7. **Autorización de la tienda** *(requiere a Eduardo, con la cuenta
   PRINCIPAL; las subcuentas no pueden autorizar)*: abrir el enlace de
   autorización de la app; Shein redirige al Redirect URL con un `tempToken`
   (**válido 10 minutos, un solo uso**). El servicio lo intercambia de
   inmediato en `/open-api/auth/get-by-token` por las llaves de la tienda:
   **`openKeyId`** y **`secretKey`** (esta última llega cifrada con el App
   Secret y el servicio la descifra una vez). Se guardan en el `.env`.
   - **Las llaves de tienda son permanentes**: Shein no documenta caducidad ni
     renovación. La autorización solo termina si se desvincula la app, se
     reinicia la llave, o se cierra la tienda.
8. **Webhooks**: en el detalle de la app → **Webhook Settings**, suscribir los
   eventos disponibles para el tipo de app (pedidos, revisión de productos…)
   cuando exista la ruta pública (etapa 2).

Host de API según el modo: `https://openapi.sheincorp.com` (Self-Operated y
Semi-Managed) · `https://openapi.sheincorp.cn` (Fully-Managed).
Toda llamada va firmada con las llaves de la tienda (openKeyId + secretKey).
Particularidades documentadas: las consultas de pedidos se hacen en ventanas
de **máximo 48 horas** y los horarios de la plataforma son **UTC+8**; los
**precios solo se pueden fijar en modo Self-Operated** (en Semi-Managed Shein
controla el precio).

## Flujo común (diseño — etapa 2, espejo del programa de Walmart)

**Pedidos Shein → Bsale**
1. Polling de pedidos nuevos por ventanas de 48 h (conversión de horarios
   UTC+8 → America/Mexico_City) y/o webhooks cuando estén suscritos.
2. Por cada pedido: crear **un documento en Bsale** con el detalle por SKU
   (SKU del marketplace = SKU de Bsale; SKU inexistente → excepción registrada,
   sin crear documentos a medias).
3. Idempotencia: marca de agua + registro de pedidos ya creados.
4. **Oficina destino: DECISIÓN PENDIENTE de Eduardo.** Los demás marketplaces
   (Walmart, Amazon) usan la **oficina 2 (Madero)**; se propone oficina 2, a
   confirmar.

**Bsale → Shein (precios y stock)**
1. Bsale manda: precios de la lista definida y stock de la oficina asignada,
   por SKU.
2. Actualización por la API de productos/inventario. Precios: solo si el modo
   es Self-Operated. Reportar solo cambios/errores.

## Credenciales (solo en `/opt/shein-sync/.env`, permisos 600)

| Variable | Qué es | Estado |
|---|---|---|
| `SHEIN_APP_ID` | App ID de la app aprobada | ⏳ falta (paso 6) |
| `SHEIN_APP_SECRET` | App Secret de la app | ⏳ falta (paso 6) |
| `SHEIN_OPEN_KEY_ID` | Llave permanente de la tienda | ⏳ falta (paso 7) |
| `SHEIN_SECRET_KEY` | Llave secreta permanente de la tienda | ⏳ falta (paso 7) |
| `SHEIN_MODE` | Modo de cooperación de la tienda | ⏳ por confirmar |
| `BSALE_API_TOKEN` | Token API de Bsale | ⏳ etapa 2 |
| `BSALE_OFFICE_ID` | Oficina destino en Bsale | ⏳ decisión de Eduardo |

## Operación

```bash
sudo pm2 status shein-sync
sudo pm2 logs shein-sync
curl http://127.0.0.1:3140/health
```
