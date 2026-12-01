-- ============================================================================
-- ACTIVIDAD 12: JOIN Y CONSULTAS MULTITABLA
-- Proyecto: Sistema de Gestión y Facturación de Restaurante (Oracle 21c)
-- Esquema: USR_RESTAURANTE
-- Archivo: 03_consultas_join.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. TRES CONSULTAS CON INNER JOIN
-- ----------------------------------------------------------------------------

-- Consulta 1.1: Listado de usuarios activos junto con el nombre de su rol
SELECT 
    u.ID_USUARIO,
    u.CEDULA,
    u.NOMBRE AS NOMBRE_USUARIO,
    u.CORREO,
    r.NOMBRE_ROL,
    TO_CHAR(u.FECHA_REGISTRO, 'DD/MM/YYYY') AS FECHA_ALTA
FROM TBL_USUARIOS u
INNER JOIN TBL_ROLES r 
    ON u.ID_ROL = r.ID_ROL
WHERE u.ESTADO = 1
ORDER BY r.ID_ROL DESC, u.NOMBRE ASC;
-- Interpretación de resultados:
-- Permite verificar qué usuarios tienen acceso al sistema y qué nivel de permisos
-- (CLIENTE, EMPLEADO o GERENTE) posee cada cuenta activa.


-- Consulta 1.2: Catálogo de subproductos con su categoría padre, IVA y precio final
SELECT 
    p.NOMBRE AS CATEGORIA,
    s.NOMBRE AS SUBPRODUCTO,
    s.PRECIO_BASE AS PRECIO_SIN_IVA,
    p.IVA_PORCENTAJE AS IVA_PCT,
    p.DESCUENTO_PORCENTAJE AS DESC_PCT,
    ROUND(
        (s.PRECIO_BASE * (1 - CASE WHEN p.DESCUENTO_ACTIVO = 1 THEN p.DESCUENTO_PORCENTAJE / 100 ELSE 0 END))
        * (1 + p.IVA_PORCENTAJE / 100), 2
    ) AS PRECIO_FINAL_PUBLICO,
    s.STOCK
FROM TBL_SUBPRODUCTOS s
INNER JOIN TBL_PRODUCTOS p 
    ON s.ID_PRODUCTO = p.ID_PRODUCTO
WHERE s.ESTADO = 1 AND p.ESTADO = 1
ORDER BY p.NOMBRE, s.NOMBRE;
-- Interpretación de resultados:
-- Integra las reglas tributarias (IVA) y promocionales (descuentos por categoría)
-- definidas en TBL_PRODUCTOS con cada plato de TBL_SUBPRODUCTOS para mostrar el
-- precio real que visualiza el cliente en la tienda.


-- Consulta 1.3: Encabezados de facturas emitidas con identificación del pagador
SELECT 
    f.ID_FACTURA,
    TO_CHAR(f.FECHA, 'DD/MM/YYYY HH24:MI') AS FECHA_EMISION,
    u.CEDULA,
    u.NOMBRE AS CLIENTE_PAGADOR,
    f.SUBTOTAL,
    f.TOTAL_DESCUENTO,
    f.TOTAL_IVA,
    f.TOTAL_PAGAR,
    NVL(f.ID_GRUPO_DIVISION, 'PAGO INDIVIDUAL') AS MODALIDAD_PAGO
FROM TBL_FACTURA f
INNER JOIN TBL_USUARIOS u 
    ON f.ID_USUARIO = u.ID_USUARIO
ORDER BY f.ID_FACTURA DESC;
-- Interpretación de resultados:
-- Asocia cada comprobante de venta con la persona que asumió el pago, diferenciando
-- las compras individuales de aquellas generadas mediante división de cuenta.


-- ----------------------------------------------------------------------------
-- 2. DOS CONSULTAS CON LEFT JOIN
-- ----------------------------------------------------------------------------

-- Consulta 2.1: Todos los usuarios registrados y su volumen de compras (incluye usuarios sin compras)
SELECT 
    u.ID_USUARIO,
    u.CEDULA,
    u.NOMBRE,
    r.NOMBRE_ROL,
    COUNT(f.ID_FACTURA) AS CANTIDAD_FACTURAS,
    NVL(SUM(f.TOTAL_PAGAR), 0) AS MONTO_TOTAL_GASTADO
FROM TBL_USUARIOS u
INNER JOIN TBL_ROLES r 
    ON u.ID_ROL = r.ID_ROL
LEFT JOIN TBL_FACTURA f 
    ON u.ID_USUARIO = f.ID_USUARIO
WHERE u.ESTADO = 1
GROUP BY u.ID_USUARIO, u.CEDULA, u.NOMBRE, r.NOMBRE_ROL
ORDER BY MONTO_TOTAL_GASTADO DESC;
-- Interpretación de resultados:
-- Gracias al LEFT JOIN con TBL_FACTURA, se visualizan tanto los clientes frecuentes
-- como los usuarios registrados que aún no han realizado ningún consumo (valor 0).


-- Consulta 2.2: Todos los subproductos del menú y sus unidades vendidas (incluye platos sin rotación)
SELECT 
    p.NOMBRE AS CATEGORIA,
    s.NOMBRE AS SUBPRODUCTO,
    s.STOCK AS STOCK_ACTUAL,
    NVL(SUM(fd.CANTIDAD), 0) AS UNIDADES_VENDIDAS,
    NVL(SUM(fd.SUBTOTAL_LINEA), 0) AS INGRESO_GENERADO
FROM TBL_SUBPRODUCTOS s
INNER JOIN TBL_PRODUCTOS p 
    ON s.ID_PRODUCTO = p.ID_PRODUCTO
LEFT JOIN TBL_FACTURA_DETALLE fd 
    ON s.ID_SUBPRODUCTO = fd.ID_SUBPRODUCTO
WHERE s.ESTADO = 1
GROUP BY p.NOMBRE, s.NOMBRE, s.STOCK
ORDER BY UNIDADES_VENDIDAS DESC, s.NOMBRE ASC;
-- Interpretación de resultados:
-- Identifica platos estrella con alta salida y detecta subproductos con 0 ventas
-- para tomar decisiones de promoción o ajuste de inventario.


-- ----------------------------------------------------------------------------
-- 3. UNA CONSULTA CON TRES O MÁS TABLAS (6 TABLAS RELACIONADAS)
-- ----------------------------------------------------------------------------

-- Consulta 3.1: Detalle completo de facturación cruzando facturas, usuarios, roles, detalles, subproductos y categorías
SELECT 
    f.ID_FACTURA,
    TO_CHAR(f.FECHA, 'DD/MM/YYYY HH24:MI') AS FECHA,
    u.NOMBRE AS COMPRADOR,
    r.NOMBRE_ROL AS ROL_COMPRADOR,
    p.NOMBRE AS CATEGORIA,
    s.NOMBRE AS SUBPRODUCTO,
    fd.CANTIDAD,
    fd.PRECIO_UNITARIO,
    fd.DESCUENTO_PCT,
    fd.IVA_PCT,
    fd.SUBTOTAL_LINEA
FROM TBL_FACTURA f
INNER JOIN TBL_USUARIOS u 
    ON f.ID_USUARIO = u.ID_USUARIO
INNER JOIN TBL_ROLES r 
    ON u.ID_ROL = r.ID_ROL
INNER JOIN TBL_FACTURA_DETALLE fd 
    ON f.ID_FACTURA = fd.ID_FACTURA
INNER JOIN TBL_SUBPRODUCTOS s 
    ON fd.ID_SUBPRODUCTO = s.ID_SUBPRODUCTO
INNER JOIN TBL_PRODUCTOS p 
    ON s.ID_PRODUCTO = p.ID_PRODUCTO
ORDER BY f.ID_FACTURA DESC, fd.ID_DETALLE ASC;
-- Interpretación de resultados:
-- Reconstruye el desglose línea por línea de cada factura emitida en el restaurante,
-- conectando quién compró, qué rol tenía, a qué categoría pertenece el plato y
-- cuánto se cobró por cada ítem con sus respectivos impuestos y descuentos.


-- ----------------------------------------------------------------------------
-- 4. OPERACIÓN DE CONJUNTOS: UNION ALL
-- ----------------------------------------------------------------------------

-- Consulta 4.1: Bitácora unificada de eventos operativos (movimientos de Kardex + emisión de facturas)
SELECT 
    FECHA AS FECHA_EVENTO,
    'INVENTARIO (' || TIPO_MOVIMIENTO || ')' AS ORIGEN,
    MOTIVO AS DESCRIPCION,
    CANTIDAD AS VALOR_REFERENCIA
FROM TBL_KARDEX
UNION ALL
SELECT 
    FECHA AS FECHA_EVENTO,
    'FACTURACION' AS ORIGEN,
    'Factura #' || ID_FACTURA || ' emitida al usuario ID ' || ID_USUARIO AS DESCRIPCION,
    TOTAL_PAGAR AS VALOR_REFERENCIA
FROM TBL_FACTURA
ORDER BY FECHA_EVENTO DESC;
-- Interpretación de resultados:
-- Consolida en una sola línea de tiempo cronológica tanto los ajustes/salidas de
-- bodega registrados en TBL_KARDEX como los ingresos monetarios de TBL_FACTURA.


-- ----------------------------------------------------------------------------
-- 5. OPERACIÓN DE CONJUNTOS: INTERSECT Y EXCEPT
-- ----------------------------------------------------------------------------

-- Consulta 5.1 (INTERSECT): IDs de subproductos que tienen stock disponible Y además ya registran ventas
SELECT ID_SUBPRODUCTO
FROM TBL_SUBPRODUCTOS
WHERE STOCK > 0 AND ESTADO = 1
INTERSECT
SELECT DISTINCT ID_SUBPRODUCTO
FROM TBL_FACTURA_DETALLE;
-- Interpretación de resultados:
-- Obtiene únicamente los subproductos activos que cumplen simultáneamente dos
-- condiciones: tener demanda comprobada en facturas y contar con existencia física
-- para seguir vendiéndose.


-- Consulta 5.2 (MINUS / equivalente a EXCEPT en Oracle): Usuarios con rol CLIENTE sin compras
SELECT ID_USUARIO, CEDULA, NOMBRE
FROM TBL_USUARIOS
WHERE ID_ROL = 1 AND ESTADO = 1
MINUS
SELECT u.ID_USUARIO, u.CEDULA, u.NOMBRE
FROM TBL_USUARIOS u
INNER JOIN TBL_FACTURA f 
    ON u.ID_USUARIO = f.ID_USUARIO;
-- Interpretación de resultados:
-- Filtra el conjunto de clientes registrados restando aquellos que ya aparecen en
-- TBL_FACTURA, obteniendo la lista exacta de usuarios registrados sin consumos.


-- ----------------------------------------------------------------------------
-- 6. DOS CONSULTAS QUE RESPONDEN PREGUNTAS DE NEGOCIO DEL PROYECTO
-- ----------------------------------------------------------------------------

-- Pregunta de Negocio 1:
-- ¿Qué categorías de productos generan mayores ingresos brutos y mayor ganancia neta para el restaurante?
SELECT 
    p.NOMBRE AS CATEGORIA_PRODUCTO,
    COUNT(DISTINCT fd.ID_FACTURA) AS FACTURAS_PRESENTES,
    SUM(fd.CANTIDAD) AS PLATOS_VENDIDOS,
    SUM(fd.SUBTOTAL_LINEA) AS INGRESO_CON_IVA,
    ROUND(SUM(
        (fd.PRECIO_UNITARIO * fd.CANTIDAD * (1 - fd.DESCUENTO_PCT / 100)) 
        - (s.COSTO_UNITARIO * fd.CANTIDAD)
    ), 2) AS GANANCIA_NETA_ESTIMADA
FROM TBL_PRODUCTOS p
INNER JOIN TBL_SUBPRODUCTOS s 
    ON p.ID_PRODUCTO = s.ID_PRODUCTO
INNER JOIN TBL_FACTURA_DETALLE fd 
    ON s.ID_SUBPRODUCTO = fd.ID_SUBPRODUCTO
GROUP BY p.NOMBRE
ORDER BY GANANCIA_NETA_ESTIMADA DESC;
-- Interpretación de resultados:
-- Permite al gerente evaluar la rentabilidad real por línea de menú (Salchipapas,
-- Hamburguesas, etc.), descontando impuestos y costos de producción para decidir
-- dónde aplicar promociones sin comprometer el margen de ganancia.


-- Pregunta de Negocio 2:
-- ¿Cuántas cuentas fueron divididas entre varios clientes, cuántas facturas generó cada división y cuánto pagó el grupo?
SELECT 
    f.ID_GRUPO_DIVISION AS CODIGO_CUENTA_DIVIDIDA,
    COUNT(f.ID_FACTURA) AS FACTURAS_GENERADAS,
    COUNT(DISTINCT f.ID_USUARIO) AS CLIENTES_PARTICIPANTES,
    MIN(TO_CHAR(f.FECHA, 'DD/MM/YYYY HH24:MI')) AS FECHA_OPERACION,
    SUM(f.TOTAL_PAGAR) AS TOTAL_RECAUDADO_GRUPO,
    SUM(f.GANANCIA_TOTAL) AS GANANCIA_TOTAL_GRUPO
FROM TBL_FACTURA f
INNER JOIN TBL_USUARIOS u 
    ON f.ID_USUARIO = u.ID_USUARIO
WHERE f.ID_GRUPO_DIVISION IS NOT NULL
GROUP BY f.ID_GRUPO_DIVISION
ORDER BY FECHA_OPERACION DESC;
-- Interpretación de resultados:
-- Evalúa el uso de la funcionalidad de división de cuenta del sistema, mostrando
-- cuántas facturas individuales se derivaron de un mismo pedido compartido y el
-- monto total recaudado por cada mesa o grupo.