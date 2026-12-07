# Radar de oportunidades — primera versión

Entrada: `/admin/comunidad?tab=radar` (pantalla inicial de Comunidad).

Funciona con reglas locales, sin SDK, credenciales, llamadas ni cargos de IA. La conexión de modelos se difirió por decisión del usuario. No hay procesos de búsqueda externos ni mensajes automáticos.

## Uso

1. Guardar en Mi perfil comercial una descripción como «Elaboro tortas. Necesito harina 0000 y huevos». El perfil puede seguir privado.
2. Abrir Radar: combina necesidades y ofertas propias con el texto guardado. Los datos manuales tienen prioridad. Las inferencias de fabricación se muestran como hipótesis con su frase de origen.
3. Las coincidencias se recalculan al abrir y cada 60 segundos mientras la pantalla permanece visible; también existe Actualizar. No hay análisis en segundo plano al cerrar la pantalla ni notificaciones push.
4. Revisar las sugerencias permite abrir el formulario correspondiente con el insumo preseleccionado. Guardar una necesidad sigue siendo privado. Preparar una oferta requiere elegir un producto; publicar conserva el flujo de consentimiento existente.
5. Los posibles proveedores provienen de ofertas publicadas y disponibles o de una oferta explícita en una descripción pública. Los posibles clientes requieren una solicitud explícita en su descripción publicada. No se deducen recetas de terceros ni se leen sus necesidades privadas.
6. Prioridad por entrega declarada, distancia aproximada y oferta publicada. El filtro por radio excluye negocios sin coordenadas. Para clientes, la cobertura se verifica desde las zonas de entrega propias hacia la localidad del cliente.
7. Ocultar dura mientras se mantiene montada la pantalla; no es una preferencia permanente. El guardado de proveedores sigue disponible en Buscar proveedores.
8. Ver ejemplo usa datos ficticios existentes y no expone acciones de contacto, guardado ni publicación.

## Privacidad y límites

- Sin cambios de esquema ni permisos: todas las consultas usan la sesión del usuario y las políticas RLS existentes. Las consultas del Radar solo obtienen perfiles publicados de otras tiendas activas. No se crean ni publican perfiles de demostración en la base.
- El texto se procesa localmente en la aplicación. Las señales derivadas no se escriben en tablas públicas. Publicar el perfil hace visible la descripción como ya ocurría en Comunidad.
- Catálogo cerrado de insumos y reglas conservadoras: harina 000 y 0000 son distintas; harina genérica y Otro no producen coincidencias. Los sinónimos y rubros no cubiertos se cargan manualmente. Negaciones ambiguas se omiten; no es comprensión completa del lenguaje.
- «Vendo tortas» no activa receta. La fabricación explícita puede sugerir harina 0000, huevos, azúcar y cajas, con exclusiones conservadoras para veganismo, sin TACC/gluten y materiales negados. No calcula cantidades ni formula recetas.
- Hasta 500 ofertas recientes y 200 perfiles publicados, con advertencia cuando se supera ese conjunto. Los filtros trabajan sobre ese conjunto; no es un motor exhaustivo a gran escala.
- Las coincidencias no garantizan intención actual, stock físico, precio mayorista ni cobertura. No se envían mensajes a terceros.

## Validación

`node scripts/test-community-radar.cjs` cubre extracción, variedades de harina, negaciones, restricciones, inferencias, prevalencia manual, disponibilidad, perfiles retirados y propios, privacidad de clientes, dirección de entrega y deduplicación. También se ejecutan las pruebas existentes de Comunidad, TypeScript, ESLint y build de producción.

La interacción autenticada en producción requiere una sesión de propietario o administrador; no se omite esa protección para pruebas.

## Próxima etapa de IA

Conectar un proveedor cuando se configure la cuenta de API. Mantener las señales privadas, salida estructurada validada contra catálogo, evidencia textual, caché por descripción, límites de gasto y publicación explícita. Reemplazar las reglas no debe convertir inferencias en hechos ni abrir acceso a datos privados de otros comercios.
