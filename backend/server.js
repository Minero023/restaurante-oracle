const express = require('express');
const cors = require('cors');
const { getConnection, fetchCursor, oracledb } = require('./db');

const app = express();
app.use(cors());
const path = require('path');
app.use(express.static(path.join(__dirname, '../frontend')));
app.use(express.json());

// ==================== SEGURIDAD (PKG_SEGURIDAD) ====================
app.post('/api/login', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const { usuario, password } = req.body;
    const r = await conn.execute(
      `BEGIN PKG_SEGURIDAD.SP_LOGIN(:u, :p, :cur); END;`,
      { u: usuario, p: password, cur: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR } }
    );
    const rows = await fetchCursor(r.outBinds.cur);
    if (!rows.length) return res.status(401).json({ error: 'Credenciales incorrectas' });
    res.json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.post('/api/registro', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const { cedula, nombre, correo, password } = req.body;
    const r = await conn.execute(
      `BEGIN PKG_SEGURIDAD.SP_REGISTRAR(:c, :n, :m, :p, :id); END;`,
      { c: cedula, n: nombre, m: correo, p: password, id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER } }
    );
    res.json({ ID_USUARIO: r.outBinds.id, CEDULA: cedula, NOMBRE: nombre, CORREO: correo, ID_ROL: 1, NOMBRE_ROL: 'CLIENTE' });
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.get('/api/verificar-cedula/:cedula', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const r = await conn.execute(
      `BEGIN PKG_SEGURIDAD.SP_VERIFICAR_CEDULA(:c, :ex, :nom); END;`,
      {
        c: req.params.cedula,
        ex: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
        nom: { dir: oracledb.BIND_OUT, type: oracledb.STRING, maxSize: 100 }
      }
    );
    res.json({ existe: r.outBinds.ex > 0, nombre: r.outBinds.nom });
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.post('/api/validar-cedula-pass', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const { cedula, password } = req.body;
    const r = await conn.execute(
      `BEGIN PKG_SEGURIDAD.SP_VALIDAR_CEDULA_PASS(:c, :p, :cur); END;`,
      { c: cedula, p: password, cur: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR } }
    );
    const rows = await fetchCursor(r.outBinds.cur);
    if (!rows.length) return res.status(401).json({ error: 'Contraseña incorrecta' });
    res.json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.get('/api/usuarios', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const { tipo = 'TODOS', valor = '' } = req.query;
    const r = await conn.execute(
      `BEGIN PKG_SEGURIDAD.SP_BUSCAR_USUARIOS(:t, :v, :cur); END;`,
      { t: tipo, v: valor || null, cur: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR } }
    );
    res.json(await fetchCursor(r.outBinds.cur));
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.put('/api/usuarios/rol', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const { id_gerente, id_usuario_obj, nuevo_rol } = req.body;
    await conn.execute(
      `BEGIN PKG_SEGURIDAD.SP_CAMBIAR_ROL(:g, :u, :r); END;`,
      { g: Number(id_gerente), u: Number(id_usuario_obj), r: Number(nuevo_rol) }
    );
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

// ==================== CATÁLOGO (PKG_CATALOGO) ====================
app.get('/api/productos', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const r = await conn.execute(
      `BEGIN PKG_CATALOGO.SP_LISTAR_PRODUCTOS(:cur); END;`,
      { cur: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR } }
    );
    res.json(await fetchCursor(r.outBinds.cur));
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.post('/api/productos', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const { nombre, descripcion, iva } = req.body;
    await conn.execute(
      `BEGIN PKG_CATALOGO.SP_CREAR_PRODUCTO(:n, :d, :i); END;`,
      { n: nombre, d: descripcion || '', i: Number(iva || 15) }
    );
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.put('/api/productos/:id/config', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const { iva, descuento_pct, descuento_activo } = req.body;
    await conn.execute(
      `BEGIN PKG_CATALOGO.SP_CONFIG_IVA_DESC_PRODUCTO(:id, :i, :dp, :da); END;`,
      { id: Number(req.params.id), i: Number(iva), dp: Number(descuento_pct), da: Number(descuento_activo) }
    );
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.delete('/api/productos/:id', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    await conn.execute(`BEGIN PKG_CATALOGO.SP_ELIMINAR_PRODUCTO(:id); END;`, { id: Number(req.params.id) });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.get('/api/subproductos', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const idProd = req.query.id_producto ? Number(req.query.id_producto) : null;
    const r = await conn.execute(
      `BEGIN PKG_CATALOGO.SP_LISTAR_SUBPRODUCTOS(:p, :cur); END;`,
      { p: idProd, cur: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR } }
    );
    res.json(await fetchCursor(r.outBinds.cur));
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.post('/api/subproductos', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const { id_producto, nombre, descripcion, precio, costo, stock, id_usuario } = req.body;
    await conn.execute(
      `BEGIN PKG_CATALOGO.SP_CREAR_SUBPRODUCTO(:ip, :n, :d, :pr, :co, :st, :u); END;`,
      { ip: Number(id_producto), n: nombre, d: descripcion || '', pr: Number(precio), co: Number(costo || 0), st: Number(stock), u: Number(id_usuario) }
    );
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.put('/api/subproductos/:id/gerente', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const { id_producto, nombre, descripcion, precio, costo, stock, id_usuario } = req.body;
    await conn.execute(
      `BEGIN PKG_CATALOGO.SP_MODIFICAR_SUBPRODUCTO_GERENTE(:id, :ip, :n, :d, :pr, :co, :st, :u); END;`,
      { id: Number(req.params.id), ip: Number(id_producto), n: nombre, d: descripcion || '', pr: Number(precio), co: Number(costo || 0), st: Number(stock), u: Number(id_usuario) }
    );
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.put('/api/subproductos/:id/empleado', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const { precio, stock, id_usuario } = req.body;
    await conn.execute(
      `BEGIN PKG_CATALOGO.SP_MODIFICAR_SUBPRODUCTO_EMPLEADO(:id, :pr, :st, :u); END;`,
      { id: Number(req.params.id), pr: Number(precio), st: Number(stock), u: Number(id_usuario) }
    );
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.delete('/api/subproductos/:id', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    await conn.execute(`BEGIN PKG_CATALOGO.SP_ELIMINAR_SUBPRODUCTO(:id); END;`, { id: Number(req.params.id) });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

// ==================== VENTAS, KARDEX Y REPORTES (PKG_VENTAS) ====================
app.post('/api/facturar-lote', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const { facturas } = req.body;
    const grupo = facturas.length > 1 ? 'DIV-' + Date.now() : null;
    const ids = [];

    for (const fac of facturas) {
      const cab = await conn.execute(
        `BEGIN PKG_VENTAS.SP_CREAR_FACTURA_CABECERA(:u, :g, :id); END;`,
        { u: Number(fac.id_usuario), g: grupo, id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER } },
        { autoCommit: false }
      );
      const idFac = cab.outBinds.id;
      ids.push(idFac);

      for (const it of fac.items) {
        await conn.execute(
          `BEGIN PKG_VENTAS.SP_AGREGAR_DETALLE_FACTURA(:f, :s, :c, :uk); END;`,
          { f: idFac, s: Number(it.id_subproducto), c: Number(it.cantidad), uk: Number(fac.id_usuario) },
          { autoCommit: false }
        );
      }
    }
    await conn.commit();
    res.json({ ok: true, facturas_generadas: ids, grupo });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: e.message });
  } finally { if (conn) await conn.close(); }
});

app.get('/api/historial/:idUsuario', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const r = await conn.execute(
      `BEGIN PKG_VENTAS.SP_HISTORIAL_CLIENTE(:u, :cur); END;`,
      { u: Number(req.params.idUsuario), cur: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR } }
    );
    res.json(await fetchCursor(r.outBinds.cur));
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.get('/api/ventas', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const { tipo = 'TODOS', valor = '' } = req.query;
    const r = await conn.execute(
      `BEGIN PKG_VENTAS.SP_BUSCAR_VENTAS(:t, :v, :cur); END;`,
      { t: tipo, v: valor || null, cur: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR } }
    );
    res.json(await fetchCursor(r.outBinds.cur));
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.get('/api/kardex', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const { tipo = 'TODOS', valor = '' } = req.query;
    const r = await conn.execute(
      `BEGIN PKG_VENTAS.SP_BUSCAR_KARDEX(:t, :v, :cur); END;`,
      { t: tipo, v: valor || null, cur: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR } }
    );
    res.json(await fetchCursor(r.outBinds.cur));
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.get('/api/reporte-dia', async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const r = await conn.execute(
      `BEGIN PKG_VENTAS.SP_REPORTE_DIA(:res, :det); END;`,
      {
        res: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR },
        det: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR }
      }
    );
    const resumen = await fetchCursor(r.outBinds.res);
    const detalle = await fetchCursor(r.outBinds.det);
    res.json({ resumen: resumen[0] || {}, detalle });
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.listen(process.env.PORT || 3001, () => {
  console.log(`Servidor Oracle Restaurante corriendo en http://localhost:${process.env.PORT || 3001}`);
});