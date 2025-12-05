// src/app.js - CÓDIGO CORREGIDO

document.addEventListener('DOMContentLoaded', function() {
    initApp();
});

function initApp() {
    console.log("--- Iniciando Sistema ---");
    initializeDatabase();

    const currentUser = AppStorage.get('currentUser');
    if (currentUser) {
        checkAndCreateArqueo(currentUser);
        renderMainLayout(currentUser);
        loadView('dashboard');
    } else {
        renderLogin();
    }
}

// ---------------------------------------------------------
// 1. BASE DE DATOS Y SEED
// ---------------------------------------------------------

function initializeDatabase() {
    const baseKeys = ['products', 'bars', 'inventory_movements', 'sales', 'entries', 'tables', 'logs', 'users', 'cajas', 'arqueos', 'inventory', 'tickets', 'events', 'rrpp'];
    
    baseKeys.forEach(key => {
        if (!AppStorage.get(key)) AppStorage.set(key, []);
    });

    // Validar integridad de bars (que sea array)
    if (!Array.isArray(AppStorage.get('bars'))) {
        AppStorage.set('bars', []);
    }

    // Seed Usuarios
    let users = AppStorage.get('users');
    if (!users || users.length === 0) {
        const seedUsers = [
            { id: 'u1', username: 'admin', password: '123', role: 'Administrador', autorizadoInventario: true, barraId: null },
            { id: 'u2', username: 'socio', password: '123', role: 'Socio', autorizadoInventario: true, barraId: null },
            { id: 'u3', username: 'encargado', password: '123', role: 'Encargado', autorizadoInventario: true, barraId: null },
            { id: 'u4', username: 'cajero1', password: '123', role: 'Cajero', autorizadoInventario: false, barraId: 'central' },
            { id: 'u5', username: 'rrpp1', password: '123', role: 'RRPP', autorizadoInventario: false, barraId: null },
            { id: 'u6', username: 'rrhh1', password: '123', role: 'RRHH', autorizadoInventario: false, barraId: null }
        ];
        AppStorage.set('users', seedUsers);
    }

    // Seed Barras
    let bars = AppStorage.get('bars');
    if (!bars || bars.length === 0) {
        const seedBars = [
            { id: 'central', nombre: 'Barra Central', ubicacion: 'Salón Principal', estado: 'active' },
            { id: 'vip', nombre: 'Barra VIP', ubicacion: 'Planta Alta', estado: 'active' },
            { id: 'terraza', nombre: 'Barra Terraza', ubicacion: 'Exterior', estado: 'active' }
        ];
        AppStorage.set('bars', seedBars);
    }

    // SEED PRODUCTOS E INVENTARIO
    let products = AppStorage.get('products');
    if (!products || products.length === 0) {
        console.log("Seeding Inventory...");
        const seedProds = [
            { id: 'p1', nombre: 'Fernet Branca', tipo: 'bebida', marca: 'Branca', unidad: 'lt', stockMinimo: 10, precioBase: 0 },
            { id: 'p2', nombre: 'Coca Cola', tipo: 'insumo', marca: 'Coca Cola', unidad: 'lt', stockMinimo: 20, precioBase: 0 },
            { id: 'p3', nombre: 'Hielo', tipo: 'insumo', marca: 'Rolito', unidad: 'kg', stockMinimo: 50, precioBase: 0 },
            { id: 'p4', nombre: 'Vodka', tipo: 'bebida', marca: 'Smirnoff', unidad: 'lt', stockMinimo: 5, precioBase: 0 },
            { id: 'p5', nombre: 'Energizante', tipo: 'bebida', marca: 'Speed', unidad: 'unidad', stockMinimo: 24, precioBase: 0 },
            { id: 'p6', nombre: 'Limones', tipo: 'insumo', marca: 'Fruta', unidad: 'kg', stockMinimo: 5, precioBase: 0 }
        ];
        AppStorage.set('products', seedProds);

        // Seed Stock Inicial
        const seedStock = [
            { locationId: 'deposito', productId: 'p1', quantity: 100 },
            { locationId: 'deposito', productId: 'p2', quantity: 200 },
            { locationId: 'deposito', productId: 'p4', quantity: 50 },
            { locationId: 'central', productId: 'p1', quantity: 5 }
        ];
        AppStorage.set('inventory', seedStock);
    } // <--- ERROR CORREGIDO: Faltaba esta llave de cierre

    // SEED EVENTOS
    let events = AppStorage.get('events');
    if(!events || events.length === 0) {
        const evId = 'ev1';
        events = [{
            id: evId,
            nombre: 'Fiesta Apertura',
            fecha: new Date().toISOString(),
            descripcion: 'Evento Inaugural',
            activo: true,
            createdAt: new Date().toISOString()
        }];
        AppStorage.set('events', events);

        // SEED RRPP
        const rrppSeed = [
            { id: 'r1', nombre: 'Juan Perez', comisionPorEntrada: 100, comisionPorConsumicion: 50, eventosAsignados: [] },
            { id: 'r2', nombre: 'Maria Gomez', comisionPorEntrada: 100, comisionPorConsumicion: 50, eventosAsignados: [] }
        ];
        AppStorage.set('rrpp', rrppSeed);

        // SEED ENTRADAS
        const tickets = [
            { id: 't1', codigoQR: 'TEST-GENERAL', tipoEntrada: 'general', precio: 2000, rrppId: null, eventoId: evId, estado: 'emitida', createdAt: new Date().toISOString() },
            { id: 't2', codigoQR: 'TEST-VIP', tipoEntrada: 'vip', precio: 5000, rrppId: 'r1', eventoId: evId, estado: 'emitida', createdAt: new Date().toISOString() },
            { id: 't3', codigoQR: 'TEST-USED', tipoEntrada: 'general', precio: 2000, rrppId: null, eventoId: evId, estado: 'usada', usedAt: new Date().toISOString(), createdAt: new Date().toISOString() }
        ];
        AppStorage.set('tickets', tickets);
    }
}

// ---------------------------------------------------------
// 2. LÓGICA DE ARQUEO
// ---------------------------------------------------------

function checkAndCreateArqueo(user) {
    if (['Cajero', 'Encargado'].includes(user.role)) {
        let barraId = user.barraId || (user.role === 'Encargado' ? 'central' : null);

        if (barraId) {
            const arqueos = AppStorage.get('arqueos') || [];
            const arqueoActivo = arqueos.find(a => a.usuarioId === user.id && a.fechaCierre === null);

            if (!arqueoActivo) {
                const nuevoArqueo = {
                    id: AppUtils.generateUUID(),
                    usuarioId: user.id,
                    barraId: barraId,
                    fechaInicio: new Date().toISOString(),
                    fechaCierre: null,
                    ventasTotales: 0,
                    ingresosEfectivo: 0,
                    ingresosQR: 0,
                    ingresosTarjeta: 0
                };
                arqueos.push(nuevoArqueo);
                AppStorage.set('arqueos', arqueos);
                AppUtils.logAction(user.id, 'CAJA', 'APERTURA', `Se inició arqueo automático en ${barraId}`);
            }
        }
    }
}

function getArqueoActivo(usuarioId) {
    const arqueos = AppStorage.get('arqueos') || [];
    return arqueos.find(a => a.usuarioId === usuarioId && a.fechaCierre === null);
}

// ---------------------------------------------------------
// 3. FUNCIONES HELPER
// ---------------------------------------------------------

function getMesas() { return AppStorage.get('tables') || []; }
function getBarras() { return AppStorage.get('bars') || []; }

function contarMesasPorEstado() {
    const mesas = getMesas();
    return {
        libres: mesas.filter(m => m.estado === 'libre').length,
        ocupadas: mesas.filter(m => m.estado === 'ocupada').length,
        reservadas: mesas.filter(m => m.estado === 'reservada').length,
        total: mesas.length
    };
}

// ---------------------------------------------------------
// 4. LOGIN & ROUTING
// ---------------------------------------------------------

function renderLogin() {
    const app = document.getElementById('app');
    app.innerHTML = `
        <div class="login-container">
            <div class="login-card">
                <h2>System Login</h2>
                <form id="loginForm">
                    <div class="form-group"><label>Usuario</label><input type="text" id="username" required></div>
                    <div class="form-group"><label>Contraseña</label><input type="password" id="password" required></div>
                    <p id="loginError" class="error-msg"></p>
                    <button type="submit" class="btn-primary">INGRESAR</button>
                </form>
            </div>
        </div>`;
    
    document.getElementById('loginForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const u = document.getElementById('username').value;
        const p = document.getElementById('password').value;
        const users = AppStorage.get('users');
        const found = users.find(user => user.username === u && user.password === p);
        
        if(found) {
            AppStorage.set('currentUser', found);
            checkAndCreateArqueo(found);
            renderMainLayout(found);
            loadView('dashboard');
        } else {
            document.getElementById('loginError').style.display = 'block';
            document.getElementById('loginError').textContent = 'Credenciales inválidas';
        }
    });
}

function renderMainLayout(user) {
    const app = document.getElementById('app');
    app.innerHTML = `
        <div class="main-layout">
            <nav class="sidebar">
                <div class="user-info"><h3>${user.username}</h3><small>${user.role}</small></div>
                <ul class="nav-links" id="navLinks"></ul>
                <div class="logout-container"><button id="btnLogout" class="btn-logout">Salir</button></div>
            </nav>
            <main class="content-area"><div id="mainContent"></div></main>
        </div>`;
    
    document.getElementById('btnLogout').addEventListener('click', () => {
        AppStorage.remove('currentUser');
        renderLogin();
    });
    generateSidebarButtons(user);
}

function generateSidebarButtons(user) {
    const list = document.getElementById('navLinks');
    list.innerHTML = ''; 
    const role = user.role;
    
    // DEFINICIÓN DE RUTAS
    const views = [
        {id:'dashboard', label:'Dashboard'},
        {id:'entradas', label:'Entradas & QR'},
        {id:'scanner', label:'📷 Escáner Puerta'}, 
        {id:'mesas', label:'Mesas'}, 
        {id:'gestion_bares', label:'Gestión de Bares'},
        {id:'inventory', label:'Inventario'},
        {id:'ventas', label:'Ventas'}, 
        {id:'caja', label:'Caja & Ventas'}, 
        {id:'eventos', label:'Eventos'},
        {id:'rrpp_admin', label:'Admin RRPP'}, // <--- ERROR CORREGIDO: Faltaba esta coma
        {id:'stats_entradas', label:'Stats Entradas'}
    ];
    
    let allowed = [];
    
    if (['Administrador', 'Socio'].includes(role)) {
        allowed = ['dashboard', 'entradas', 'scanner', 'caja', 'eventos', 'rrpp_admin', 'stats_entradas', 'inventory', 'gestion_bares', 'mesas', 'ventas'];
    } else if (role === 'Encargado') {
        allowed = ['dashboard', 'entradas', 'scanner', 'caja', 'inventory', 'mesas'];
    } else if (role === 'RRHH') {
        allowed = ['scanner'];
    } else if (role === 'RRPP') {
        allowed = ['stats_entradas']; 
    } else if (role === 'Cajero') {
        allowed = ['caja'];
    }

    views.forEach(v => {
        if(allowed.includes(v.id)) {
            const li = document.createElement('li');
            const btn = document.createElement('button');
            btn.textContent = v.label;
            btn.onclick = () => loadView(v.id);
            li.appendChild(btn);
            list.appendChild(li);
        }
    });
}

function loadView(viewName) {
    const user = AppStorage.get('currentUser');
    if(!user) return renderLogin();
    
    const container = document.getElementById('mainContent');
    
    document.querySelectorAll('.nav-links button').forEach(b => {
        b.classList.remove('active');
        if(viewName === 'dashboard' && b.textContent.includes('Dashboard')) b.classList.add('active');
        // Simple matching para otros botones
        else if(viewName !== 'dashboard' && b.textContent.toLowerCase().includes(viewName.substring(0,4))) b.classList.add('active');
    });

    switch (viewName) {
        case 'dashboard': renderDashboard(user, container); break;
        case 'caja': CajaModule.init(container, user); break;
        case 'inventory': InventoryModule.init(container, user); break;
        case 'gestion_bares': BarsModule.init(container, user); break;

        // NUEVAS RUTAS
        case 'eventos': EventosModule.init(container); break;
        case 'rrpp_admin': RRPPModule.init(container); break;
        case 'entradas': EntradasModule.init(container); break;
        case 'scanner': ScannerModule.init(container); break;
        case 'stats_entradas': EstadisticasEntradasModule.init(container); break;

        default: container.innerHTML = `<div class="view-header"><h1>${viewName}</h1></div><p>Módulo cargado.</p>`; break;
    }
}

// ---------------------------------------------------------
// 5. RENDERIZADO DEL DASHBOARD
// ---------------------------------------------------------

function renderDashboard(user, container) {
    const role = user.role;
    container.innerHTML = `<div class="view-header"><h1>Dashboard</h1><small>Rol: ${role}</small></div>`;
    
    const grid = document.createElement('div');
    grid.className = 'dashboard-grid';
    container.appendChild(grid);

    const mesasInfo = contarMesasPorEstado();
    const barras = getBarras();

    if (['Administrador', 'Socio', 'Encargado'].includes(role)) {
        grid.innerHTML += `
            <div class="card">
                <h3>Mesas Totales</h3>
                <div class="stat-value">${mesasInfo.total}</div>
                <div class="stat-detail">${mesasInfo.ocupadas} Ocupadas</div>
            </div>
            <div class="card">
                <h3>Bares Activos</h3>
                <div class="stat-value">${barras.filter(b => b.estado === 'active').length}</div>
            </div>
        `;
    } else {
        grid.innerHTML += `<p>Bienvenido al panel operativo.</p>`;
    }
}