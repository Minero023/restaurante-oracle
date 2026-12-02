// Cambia esta URL por tu túnel de Cloudflare cuando subas a Vercel
const API_URL = 'https://conflict-notification-turner-roof.trycloudflare.com/api';
let usuario = null;
let carrito = [];
let consultaActual = '';

// Estado de dividir factura
let divItemsPendientes = [];
let divFacturasTemp = [];
let divClienteActual = null;

async function api(path, opts = {}) {
  const res = await fetch(API_URL + path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error en el servidor');
  return data;
}

function toggleAuth(esReg) {
  document.getElementById('loginBox').classList.toggle('hidden', esReg);
  document.getElementById('regBox').classList.toggle('hidden', !esReg);
  document.getElementById('authTitle').textContent = esReg ? 'Registro de Cliente' : 'Iniciar Sesión';
}

async function login() {
  try {
    usuario = await api('/login', {
      method: 'POST',
      body: JSON.stringify({ usuario: logUser.value, password: logPass.value })
    });
    iniciarSesionUI();
  } catch (e) { alert(e.message); }
}

async function registrar() {
  try {
    usuario = await api('/registro', {
      method: 'POST',
      body: JSON.stringify({ cedula: regCedula.value, nombre: regNombre.value, correo: regCorreo.value, password: regPass.value })
    });
    alert('Registrado como CLIENTE');
    iniciarSesionUI();
  } catch (e) { alert(e.message); }
}

function logout() {
  usuario = null; carrito = [];
  document.getElementById('topbar').classList.add('hidden');
  ocultarSecciones();
  document.getElementById('sec-auth').classList.remove('hidden');
}

function iniciarSesionUI() {
  document.getElementById('sec-auth').classList.add('hidden');
  document.getElementById('topbar').classList.remove('hidden');
  document.getElementById('userInfo').textContent = `${usuario.NOMBRE} (${usuario.NOMBRE_ROL})`;

  const nav = document.getElementById('navButtons');
  nav.innerHTML = `
    <button onclick="verSeccion('sec-tienda');cargarCategorias()">Tienda</button>
    <button onclick="verSeccion('sec-carrito');renderCarrito()">Carrito (<span id="cartCount">0</span>)</button>
    <button onclick="verSeccion('sec-historial');cargarHistorial()">Mi Historial</button>
  `;
  if (usuario.NOMBRE_ROL === 'EMPLEADO' || usuario.NOMBRE_ROL === 'GERENTE') {
    nav.innerHTML += `
      <button onclick="verSeccion('sec-gestion');cargarGestion()">Catálogo / IVA / Desc</button>
      <button onclick="abrirConsulta('kardex')">Kardex</button>
      <button onclick="abrirConsulta('ventas')">Ventas</button>
      <button onclick="abrirConsulta('usuarios')">Usuarios</button>
      <button onclick="abrirConsulta('reporte')">Reporte del Día</button>
    `;
  }
  verSeccion('sec-tienda');
  cargarCategorias();
}

function ocultarSecciones() {
  document.querySelectorAll('main > section').forEach(s => s.classList.add('hidden'));
}
function verSeccion(id) {
  ocultarSecciones();
  document.getElementById(id).classList.remove('hidden');
}

// ==================== TIENDA ====================
async function cargarCategorias() {
  document.getElementById('tiendaTitle').textContent = 'Categorías de Productos';
  document.getElementById('btnVolverCat').classList.add('hidden');
  const prods = await api('/productos');
  document.getElementById('tiendaGrid').innerHTML = prods.map(p => `
    <div class="card clickable" onclick="cargarSubproductos(${p.ID_PRODUCTO}, '${p.NOMBRE}')">
      <h3>${p.NOMBRE}</h3>
      <p style="color:var(--muted)">${p.DESCRIPCION || ''}</p>
      <div>
        <span class="badge">IVA ${p.IVA_PORCENTAJE}%</span>
        ${p.DESCUENTO_ACTIVO ? `<span class="badge">-${p.DESCUENTO_PORCENTAJE}% OFF</span>` : ''}
      </div>
    </div>
  `).join('');
}

async function cargarSubproductos(idProd, nombreProd) {
  document.getElementById('tiendaTitle').textContent = `Subproductos de ${nombreProd}`;
  document.getElementById('btnVolverCat').classList.remove('hidden');
  const subs = await api('/subproductos?id_producto=' + idProd);
  document.getElementById('tiendaGrid').innerHTML = subs.map(s => `
    <div class="card">
      <h3>${s.NOMBRE}</h3>
      <p style="color:var(--muted)">Stock: ${s.STOCK}</p>
      <div>Sin IVA: $${s.PRECIO_BASE.toFixed(2)}</div>
      <div>Con IVA (${s.IVA_PORCENTAJE}%): ${s.DESCUENTO_ACTIVO ? `<span class="strike">$${s.PRECIO_CON_IVA.toFixed(2)}</span>` : `<strong>$${s.PRECIO_CON_IVA.toFixed(2)}</strong>`}</div>
      ${s.DESCUENTO_ACTIVO ? `<div style="color:#4ade80">Descuento ${s.DESCUENTO_PORCENTAJE}% → <strong>$${s.PRECIO_FINAL.toFixed(2)}</strong></div>` : ''}
      <button onclick='agregarCarrito(${JSON.stringify(s)})' ${s.STOCK <= 0 ? 'disabled' : ''}>Agregar al Carrito</button>
    </div>
  `).join('');
}

// ==================== CARRITO ====================
function agregarCarrito(sub) {
  const ex = carrito.find(i => i.ID_SUBPRODUCTO === sub.ID_SUBPRODUCTO);
  if (ex) ex.cantidad++;
  else carrito.push({ ...sub, cantidad: 1 });
  document.getElementById('cartCount').textContent = carrito.reduce((a, b) => a + b.cantidad, 0);
}

function vaciarCarrito() {
  carrito = [];
  document.getElementById('cartCount').textContent = 0;
  renderCarrito();
}

function renderCarrito() {
  if (!carrito.length) {
    document.getElementById('carritoLista').innerHTML = '<p>El carrito está vacío.</p>';
    document.getElementById('carritoTotal').textContent = '';
    return;
  }
  let total = 0;
  document.getElementById('carritoLista').innerHTML = carrito.map((c, idx) => {
    const sub = c.PRECIO_FINAL * c.cantidad;
    total += sub;
    return `<div class="split-item">
      <span style="flex:1">${c.NOMBRE} x${c.cantidad} ($${c.PRECIO_FINAL.toFixed(2)} c/u) = <strong>$${sub.toFixed(2)}</strong></span>
      <button class="danger" onclick="carrito.splice(${idx},1);renderCarrito()">Quitar</button>
    </div>`;
  }).join('');
  document.getElementById('carritoTotal').textContent = `Total estimado a pagar: $${total.toFixed(2)}`;
}

async function comprarNormal() {
  if (!carrito.length) return alert('Carrito vacío');
  try {
    const res = await api('/facturar-lote', {
      method: 'POST',
      body: JSON.stringify({
        facturas: [{
          id_usuario: usuario.ID_USUARIO,
          items: carrito.map(c => ({ id_subproducto: c.ID_SUBPRODUCTO, cantidad: c.cantidad }))
        }]
      })
    });
    alert('Factura generada #' + res.facturas_generadas.join(', '));
    vaciarCarrito();
  } catch (e) { alert(e.message); }
}

// ==================== DIVIDIR FACTURA ====================
function iniciarDivision() {
  if (!carrito.length) return alert('Carrito vacío');
  divItemsPendientes = [];
  let uid = 1;
  carrito.forEach(c => {
    for (let i = 0; i < c.cantidad; i++) {
      divItemsPendientes.push({ uid: uid++, ID_SUBPRODUCTO: c.ID_SUBPRODUCTO, NOMBRE: c.NOMBRE, PRECIO_FINAL: c.PRECIO_FINAL });
    }
  });
  divFacturasTemp = [];
  divClienteActual = { ID_USUARIO: usuario.ID_USUARIO, NOMBRE: usuario.NOMBRE };
  verSeccion('sec-dividir');
  renderDivision();
}

function renderDivision() {
  const esPrimero = divFacturasTemp.length === 0;
  document.getElementById('divClienteNuevoBox').classList.toggle('hidden', esPrimero || divClienteActual !== null);
  document.getElementById('divTurnoInfo').textContent = divClienteActual
    ? `Pagando ahora: ${divClienteActual.NOMBRE}`
    : 'Ingresa la cédula del siguiente cliente para continuar';

  document.getElementById('divItemsLista').innerHTML = divItemsPendientes.map(it => `
    <label class="split-item">
      <input type="checkbox" class="chk-div" value="${it.uid}">
      <span>${it.NOMBRE} — $${it.PRECIO_FINAL.toFixed(2)}</span>
    </label>
  `).join('');
}

async function buscarCedulaDivision() {
  const ced = document.getElementById('divCedula').value.trim();
  if (!ced) return;
  const r = await api('/verificar-cedula/' + ced);
  document.getElementById('divPassBox').classList.toggle('hidden', !r.existe);
  document.getElementById('divRegBox').classList.toggle('hidden', r.existe);
  if (r.existe) document.getElementById('divSaludoExiste').textContent = `Usuario encontrado: ${r.nombre}. Ingresa su contraseña:`;
}

async function validarPassDivision() {
  try {
    const u = await api('/validar-cedula-pass', {
      method: 'POST',
      body: JSON.stringify({ cedula: divCedula.value.trim(), password: divPass.value })
    });
    divClienteActual = u;
    divPass.value = ''; divCedula.value = '';
    document.getElementById('divPassBox').classList.add('hidden');
    renderDivision();
  } catch (e) { alert(e.message); }
}

async function registrarEnDivision() {
  try {
    const u = await api('/registro', {
      method: 'POST',
      body: JSON.stringify({
        cedula: divCedula.value.trim(),
        nombre: divRegNombre.value,
        correo: divRegCorreo.value,
        password: divRegPass.value
      })
    });
    divClienteActual = u;
    document.getElementById('divRegBox').classList.add('hidden');
    renderDivision();
  } catch (e) { alert(e.message); }
}

async function confirmarParteDivision() {
  if (!divClienteActual) return alert('Primero identifica al cliente de este turno.');
  const marcados = [...document.querySelectorAll('.chk-div:checked')].map(c => Number(c.value));
  if (!marcados.length) return alert('Selecciona al menos un subproducto.');

  const agrupado = {};
  divItemsPendientes.filter(i => marcados.includes(i.uid)).forEach(i => {
    agrupado[i.ID_SUBPRODUCTO] = (agrupado[i.ID_SUBPRODUCTO] || 0) + 1;
  });

  divFacturasTemp.push({
    id_usuario: divClienteActual.ID_USUARIO,
    items: Object.entries(agrupado).map(([id_subproducto, cantidad]) => ({ id_subproducto: Number(id_subproducto), cantidad }))
  });

  divItemsPendientes = divItemsPendientes.filter(i => !marcados.includes(i.uid));
  divClienteActual = null;

  if (divItemsPendientes.length === 0) {
    try {
      const res = await api('/facturar-lote', {
        method: 'POST',
        body: JSON.stringify({ facturas: divFacturasTemp })
      });
      alert(`¡Cuenta dividida con éxito! Facturas generadas: #${res.facturas_generadas.join(', #')}`);
      vaciarCarrito();
      verSeccion('sec-historial');
      cargarHistorial();
    } catch (e) { alert(e.message); }
  } else {
    renderDivision();
  }
}

function cancelarDivision() {
  divItemsPendientes = [];
  divFacturasTemp = [];
  divClienteActual = null;
  verSeccion('sec-carrito');
  renderCarrito();
}

// ==================== HISTORIAL PROPIO ====================
async function cargarHistorial() {
  const rows = await api('/historial/' + usuario.ID_USUARIO);
  document.getElementById('tblHistorial').innerHTML = rows.map(f => `
    <tr>
      <td>#${f.ID_FACTURA}</td><td>${new Date(f.FECHA).toLocaleString()}</td>
      <td>$${f.SUBTOTAL.toFixed(2)}</td><td>$${f.TOTAL_DESCUENTO.toFixed(2)}</td>
      <td>$${f.TOTAL_IVA.toFixed(2)}</td><td><strong>$${f.TOTAL_PAGAR.toFixed(2)}</strong></td>
      <td>${f.ID_GRUPO_DIVISION || 'Normal'}</td>
    </tr>
  `).join('');
}

// ==================== GESTIÓN (GERENTE Y EMPLEADO) ====================
async function cargarGestion() {
  const esGerente = usuario.NOMBRE_ROL === 'GERENTE';
  document.getElementById('boxCrearProd').classList.toggle('hidden', !esGerente);
  document.getElementById('boxCrearSub').classList.toggle('hidden', !esGerente);

  const prods = await api('/productos');
  document.getElementById('newSubProd').innerHTML = prods.map(p => `<option value="${p.ID_PRODUCTO}">${p.NOMBRE}</option>`).join('');
  document.getElementById('tblProductosAdmin').innerHTML = prods.map(p => `
    <tr>
      <td>${p.NOMBRE}</td>
      <td><input type="number" id="iva-${p.ID_PRODUCTO}" value="${p.IVA_PORCENTAJE}" style="width:70px"></td>
      <td><input type="number" id="desc-${p.ID_PRODUCTO}" value="${p.DESCUENTO_PORCENTAJE}" style="width:70px"></td>
      <td><select id="act-${p.ID_PRODUCTO}" style="width:80px"><option value="0" ${!p.DESCUENTO_ACTIVO?'selected':''}>No</option><option value="1" ${p.DESCUENTO_ACTIVO?'selected':''}>Sí</option></select></td>
      <td>
        <button onclick="guardarConfigProd(${p.ID_PRODUCTO})">Guardar</button>
        ${esGerente ? `<button class="danger" onclick="eliminarProd(${p.ID_PRODUCTO})">Eliminar</button>` : ''}
      </td>
    </tr>
  `).join('');

  const subs = await api('/subproductos');
  document.getElementById('tblSubAdmin').innerHTML = subs.map(s => `
    <tr>
      <td>${s.CATEGORIA}</td>
      <td>${esGerente ? `<input id="snom-${s.ID_SUBPRODUCTO}" value="${s.NOMBRE}">` : s.NOMBRE}</td>
      <td><input type="number" step="0.01" id="spre-${s.ID_SUBPRODUCTO}" value="${s.PRECIO_BASE}" style="width:80px"></td>
      <td>${esGerente ? `<input type="number" step="0.01" id="scos-${s.ID_SUBPRODUCTO}" value="${s.COSTO_UNITARIO}" style="width:80px">` : `$${s.COSTO_UNITARIO}`}</td>
      <td><input type="number" id="ssto-${s.ID_SUBPRODUCTO}" value="${s.STOCK}" style="width:70px"></td>
      <td>
        <button onclick="guardarSub(${s.ID_SUBPRODUCTO}, ${s.ID_PRODUCTO})">Guardar</button>
        ${esGerente ? `<button class="danger" onclick="eliminarSub(${s.ID_SUBPRODUCTO})">Eliminar</button>` : ''}
      </td>
    </tr>
  `).join('');
}

async function crearProducto() {
  await api('/productos', { method: 'POST', body: JSON.stringify({ nombre: newProdNom.value, descripcion: newProdDesc.value, iva: newProdIva.value }) });
  newProdNom.value = ''; cargarGestion();
}
async function guardarConfigProd(id) {
  await api(`/productos/${id}/config`, {
    method: 'PUT',
    body: JSON.stringify({ iva: document.getElementById('iva-'+id).value, descuento_pct: document.getElementById('desc-'+id).value, descuento_activo: document.getElementById('act-'+id).value })
  });
  alert('Configuración guardada'); cargarGestion();
}
async function eliminarProd(id) { await api('/productos/' + id, { method: 'DELETE' }); cargarGestion(); }

async function crearSubproducto() {
  await api('/subproductos', {
    method: 'POST',
    body: JSON.stringify({ id_producto: newSubProd.value, nombre: newSubNom.value, precio: newSubPrecio.value, costo: newSubCosto.value, stock: newSubStock.value, id_usuario: usuario.ID_USUARIO })
  });
  newSubNom.value = ''; cargarGestion();
}
async function guardarSub(id, idProd) {
  if (usuario.NOMBRE_ROL === 'GERENTE') {
    await api(`/subproductos/${id}/gerente`, {
      method: 'PUT',
      body: JSON.stringify({ id_producto: idProd, nombre: document.getElementById('snom-'+id).value, precio: document.getElementById('spre-'+id).value, costo: document.getElementById('scos-'+id).value, stock: document.getElementById('ssto-'+id).value, id_usuario: usuario.ID_USUARIO })
    });
  } else {
    await api(`/subproductos/${id}/empleado`, {
      method: 'PUT',
      body: JSON.stringify({ precio: document.getElementById('spre-'+id).value, stock: document.getElementById('ssto-'+id).value, id_usuario: usuario.ID_USUARIO })
    });
  }
  alert('Subproducto actualizado'); cargarGestion();
}
async function eliminarSub(id) { await api('/subproductos/' + id, { method: 'DELETE' }); cargarGestion(); }

// ==================== KARDEX, VENTAS, USUARIOS Y REPORTE ====================
function abrirConsulta(tipo) {
  consultaActual = tipo;
  verSeccion('sec-admin-consultas');
  document.getElementById('barraBusqueda').classList.toggle('hidden', tipo === 'reporte');
  const titulos = { kardex: 'Kardex', ventas: 'Historial de Ventas', usuarios: 'Usuarios Registrados', reporte: 'Reporte del Día' };
  document.getElementById('consultaTitle').textContent = titulos[tipo];
  ejecutarConsultaActual();
}

async function ejecutarConsultaActual() {
  const q = `?tipo=${busqTipo.value}&valor=${encodeURIComponent(busqValor.value)}`;
  const cont = document.getElementById('consultaContenido');

  if (consultaActual === 'kardex') {
    const rows = await api('/kardex' + q);
    cont.innerHTML = `<table><thead><tr><th>Fecha</th><th>Subproducto</th><th>Tipo</th><th>Cant.</th><th>Ant→Nuevo</th><th>Responsable</th><th>Rol</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td>${new Date(r.FECHA).toLocaleString()}</td><td>${r.SUBPRODUCTO}</td><td>${r.TIPO_MOVIMIENTO}</td><td>${r.CANTIDAD}</td><td>${r.STOCK_ANTERIOR} → ${r.STOCK_NUEVO}</td><td>${r.RESPONSABLE} (${r.CEDULA})</td><td>${r.NOMBRE_ROL}</td></tr>`).join('')}</tbody></table>`;
  } else if (consultaActual === 'ventas') {
    const rows = await api('/ventas' + q);
    cont.innerHTML = `<table><thead><tr><th>#</th><th>Fecha</th><th>Usuario</th><th>Cédula</th><th>Rol</th><th>Total</th><th>Ganancia</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td>${r.ID_FACTURA}</td><td>${new Date(r.FECHA).toLocaleString()}</td><td>${r.NOMBRE}</td><td>${r.CEDULA}</td><td>${r.NOMBRE_ROL}</td><td>$${r.TOTAL_PAGAR.toFixed(2)}</td><td>$${r.GANANCIA_TOTAL.toFixed(2)}</td></tr>`).join('')}</tbody></table>`;
  } else if (consultaActual === 'usuarios') {
    const rows = await api('/usuarios' + q);
    const esGerente = usuario.NOMBRE_ROL === 'GERENTE';
    cont.innerHTML = `<table><thead><tr><th>Cédula</th><th>Nombre</th><th>Correo</th><th>Rol</th>${esGerente?'<th>Cambiar Rol</th>':''}</tr></thead>
      <tbody>${rows.map(r => `<tr><td>${r.CEDULA}</td><td>${r.NOMBRE}</td><td>${r.CORREO}</td><td>${r.NOMBRE_ROL}</td>
        ${esGerente ? `<td><select onchange="cambiarRol(${r.ID_USUARIO}, this.value)">
          <option value="1" ${r.ID_ROL===1?'selected':''}>CLIENTE</option>
          <option value="2" ${r.ID_ROL===2?'selected':''}>EMPLEADO</option>
          <option value="3" ${r.ID_ROL===3?'selected':''}>GERENTE</option>
        </select></td>` : ''}</tr>`).join('')}</tbody></table>`;
  } else if (consultaActual === 'reporte') {
    const data = await api('/reporte-dia');
    cont.innerHTML = `
      <div class="grid" style="margin-bottom:16px">
        <div class="card"><span>Facturas Hoy</span><h2>${data.resumen.CANTIDAD_FACTURAS || 0}</h2></div>
        <div class="card"><span>Ventas del Día</span><h2>$${(data.resumen.TOTAL_VENTAS_DIA || 0).toFixed(2)}</h2></div>
        <div class="card"><span>Ganancias del Día</span><h2 style="color:#4ade80">$${(data.resumen.TOTAL_GANANCIAS_DIA || 0).toFixed(2)}</h2></div>
      </div>
      <table><thead><tr><th># Factura</th><th>Hora</th><th>Cliente</th><th>Total</th><th>Ganancia</th></tr></thead>
      <tbody>${data.detalle.map(d => `<tr><td>#${d.ID_FACTURA}</td><td>${d.HORA}</td><td>${d.CLIENTE}</td><td>$${d.TOTAL_PAGAR.toFixed(2)}</td><td>$${d.GANANCIA_TOTAL.toFixed(2)}</td></tr>`).join('')}</tbody></table>`;
  }
}

async function cambiarRol(idObj, nuevoRol) {
  await api('/usuarios/rol', { method: 'PUT', body: JSON.stringify({ id_gerente: usuario.ID_USUARIO, id_usuario_obj: idObj, nuevo_rol: nuevoRol }) });
  alert('Rol actualizado');
  ejecutarConsultaActual();
}