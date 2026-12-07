# Comunidad TiendaSmart · primera versión

Acceso: `/admin/comunidad`, para propietarios y administradores de tiendas activas.

## Recorrido

1. Mi perfil comercial: roles combinables, provincia, localidad, barrio, reparto,
   retiro y venta mayorista/minorista. La publicación requiere una acción explícita.
2. Mis necesidades: insumos generales o vinculados a un producto de la misma tienda.
   Cantidad y unidad opcionales. Siempre privados en esta versión.
3. Ofrezco insumos: vincular un producto existente al catálogo común. Se conserva
   el producto y su stock. Presentación, compra mínima y condiciones independientes.
4. Buscar proveedores: insumo/texto, localidad o reparto, radio aproximado, mayorista
   y coincidencias con necesidades. Mostrar razones, sin prometer equivalencias de
   características ni cobertura logística verificada.
5. Proveedores guardados: favoritos privados por tienda. Consultas por WhatsApp con
   texto preparado; el usuario decide enviarlo. No implica un vínculo público aceptado.

Los productos tienen accesos a sus materiales y a su oferta de proveedor.

## Ubicación y coincidencias

Coordenadas opcionales redondeadas a dos decimales tanto en la aplicación como en
las restricciones de base. No se pide domicilio. La distancia es en línea recta,
no una ruta ni una garantía de entrega. Las zonas de reparto son declarativas.
El catálogo separa harina 0000 de harina 000. Solo coinciden identificadores de
insumo iguales. “Otro insumo” admite detalles, pero no genera sugerencias automáticas.

El directorio carga hasta las 500 ofertas más recientes y lo avisa si alcanza ese
límite. La búsqueda y los filtros se aplican al conjunto cargado. El ejemplo de
pastelería es estático, ficticio y sin acciones de contacto, guardado o compra.

## Datos y autorización

Migraciones aditivas aplicadas en orden:

- `database/community_v1.sql`
- `database/community_permissions.sql`
- `database/community_public_catalog.sql`

Tablas nuevas con RLS: `community_profiles`, `community_materials`, `community_needs`,
`community_offers`, `community_saved_suppliers`. Los datos propios se editan con
autorización de propietario/administrador y tienda activa. Las referencias compuestas
a productos impiden asociar un producto ajeno a necesidades u ofertas propias.

No se usa service role ni funciones SECURITY DEFINER. Las lecturas de las columnas
públicas de tiendas y de sus productos activos están disponibles también para
comerciantes autenticados. La columna antigua `analytics_api_key` no es legible por
ese rol; las claves siguen en `store_analytics_keys` con su autorización existente.

## Validación

- `node scripts/test-community.cjs`: 11 casos de distancia, redondeo, selección de
  insumos, prioridad, stock, contacto y ejemplo ficticio.
- `database/community_security_test.sql`: ejecutado contra Supabase, dentro de una
  transacción con fixtures que se revierten. Comprueba lectura/edición privada,
  asociación de productos, reasignación de tienda, catálogo protegido, publicación,
  coordenadas, producto inactivo, staff y acceso anónimo.
- `database/analytics_security_test.sql`: PASS. La aserción de deduplicación filtra
  el identificador del evento probado, porque los pedidos generan otros eventos.
- TypeScript, ESLint de los componentes nuevos y compilación Next de producción: PASS.

La vista previa visual local no fue accesible desde el navegador de verificación.
Pendiente comprobación interactiva desde una sesión autenticada del comerciante:
guardar y recargar perfil; agregar/editar/quitar una necesidad; publicar y retirar
una oferta; buscar desde otra tienda; guardar/quitar proveedor; revisar en móvil.

## Continuidad

Próxima etapa: alertas configurables ante nuevos proveedores compatibles y mejores
solicitudes de cotización. Esta versión no envía notificaciones ni mensajes automáticos.
Ante un rollback de interfaz, revertir el commit de la aplicación y conservar las
tablas para no perder los datos cargados por los comerciantes.
