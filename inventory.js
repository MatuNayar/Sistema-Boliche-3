// src/modules/inventory.js

const InventoryModule = {
    container: null,
    currentUser: null,
    currentTab: 'stock', // stock | products | transfer | reports

    init: function(container, user) {
        this.container = container;
        this.currentUser = user;
        
        // Verificar permisos de acceso al módulo
        if (!this.canAccess(user)) {
            container.innerHTML = `<div class="alert-danger">⛔ Acceso Denegado: No tienes permisos de inventario.</div>`;
            return;
        }

        this.renderLayout();
    },

    canAccess: function(user) {
        if (['Administrador', 'Socio', 'Encargado'].includes(user.role)) return true;
        if (user.role === 'RRHH' && user.autorizadoInventario) return true;
        if (user.role === 'Cajero') return true; // Vista limitada
        return false;
    },

    canManageProducts: function() {
        return ['Administrador', 'Socio'].includes(this.currentUser.role);
    },

    canMoveStock: function() {
        return ['Administrador', 'Socio', 'Encargado'].includes(this.currentUser.role) || 
               (this.currentUser.role === 'RRHH' && this.currentUser.autorizadoInventario);
    },

    // --- RENDERIZADO GENERAL ---

    renderLayout: function() {
        const isManager = this.canManageProducts();
        const isMover = this.canMoveStock();
        const isCajero = this.currentUser.role === 'Cajero';

        this.container.innerHTML = `
            <div class="view-header">
                <h1>📦 Control de Inventario</h1>
            </div>

            <div class="module-tabs">
                <button class="tab-btn active" onclick="InventoryModule.switchTab('stock')">Stock Actual</button>
                ${isManager ? `<button class="tab-btn" onclick="InventoryModule.switchTab('products')">Productos</button>` : ''}
                ${isMover ? `<button class="tab-btn" onclick="InventoryModule.switchTab('transfer')">Transferencias</button>` : ''}
                <button class="tab-btn" onclick="InventoryModule.switchTab('reports')">Reportes</button>
            </div>

            <div id="invContent" class="tab-content active"></div>
        `;

        this.switchTab('stock');
    },

    switchTab: function(tabName) {
        this.currentTab = tabName;
        
        // Actualizar UI de Tabs
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
        const activeBtn = Array.from(document.querySelectorAll('.tab-btn')).find(b => b.textContent.toLowerCase().includes(tabName === 'transfer' ? 'transfer' : tabName === 'stock' ? 'stock' : tabName === 'products' ? 'prod' : 'rep'));
        if(activeBtn) activeBtn.classList.add('active');

        const content = document.getElementById('invContent');
        content.innerHTML = '';

        switch(tabName) {
            case 'stock': this.renderStockTab(content); break;
            case 'products': this.renderProductsTab(content); break;
            case 'transfer': this.renderTransferTab(content); break;
            case 'reports': this.renderReportsTab(content); break;
        }
    },

    // --- TAB 1: STOCK ACTUAL ---

    renderStockTab: function(container) {
        const locations = this.getLocations();
        
        // Si es cajero, forzar su barra (si tiene)
        let defaultLoc = 'deposito';
        if (this.currentUser.role === 'Cajero' && this.currentUser.barraId) {
            defaultLoc = this.currentUser.barraId;
        }

        container.innerHTML = `
            <div class="inventory-controls">
                <label>Ubicación:</label>
                <select id="stockLocationSelect" class="inv-select" onchange="InventoryModule.loadStockTable()">
                    ${locations.map(l => `<option value="${l.id}" ${l.id === defaultLoc ? 'selected' : ''}>${l.nombre}</option>`).join('')}
                </select>
                <input type="text" id="stockSearch" class="search-box" placeholder="Buscar producto..." onkeyup="InventoryModule.loadStockTable()">
            </div>
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Producto</th>
                        <th>Tipo</th>
                        <th>Marca</th>
                        <th>Cantidad</th>
                        <th>Unidad</th>
                        ${this.canMoveStock() ? '<th>Acciones</th>' : ''}
                    </tr>
                </thead>
                <tbody id="stockTableBody"></tbody>
            </table>
        `;
        this.loadStockTable();
    },

    loadStockTable: function() {
        const locationId = document.getElementById('stockLocationSelect').value;
        const search = document.getElementById('stockSearch').value.toLowerCase();
        const tbody = document.getElementById('stockTableBody');
        
        const inventory = AppStorage.get('inventory') || [];
        const products = AppStorage.get('products') || [];
        
        // Mapear inventario con datos de producto
        let items = products.map(p => {
            const entry = inventory.find(i => i.locationId === locationId && i.productId === p.id);
            return {
                ...p,
                quantity: entry ? entry.quantity : 0
            };
        });

        // Filtrar
        if (search) {
            items = items.filter(i => i.nombre.toLowerCase().includes(search) || i.marca.toLowerCase().includes(search));
        }

        tbody.innerHTML = items.map(item => {
            // Lógica de Semáforo
            let rowClass = 'stock-ok';
            if (item.quantity <= item.stockMinimo) rowClass = 'stock-critical';
            else if (item.quantity <= item.stockMinimo * 2) rowClass = 'stock-warning';

            return `
                <tr class="${rowClass}">
                    <td><strong>${item.nombre}</strong></td>
                    <td>${item.tipo}</td>
                    <td>${item.marca}</td>
                    <td>${item.quantity}</td>
                    <td>${item.unidad}</td>
                    ${this.canMoveStock() ? `
                    <td>
                        <button class="action-btn btn-adjust" onclick="InventoryModule.openAdjustModal('${item.id}', '${locationId}', '${item.nombre}')">Ajustar</button>
                    </td>` : ''}
                </tr>
            `;
        }).join('');
    },

    openAdjustModal: function(prodId, locId, prodName) {
        const reason = prompt(`Ajuste de stock para: ${prodName}\nIngrese el motivo (ej. Rotura, Error conteo):`);
        if (!reason) return;

        const qtyStr = prompt(`Ingrese la Cantidad REAL actual en esta ubicación:`);
        const realQty = parseFloat(qtyStr);
        
        if (isNaN(realQty) || realQty < 0) {
            alert("Cantidad inválida.");
            return;
        }

        // Calcular diferencia para el log
        const inventory = AppStorage.get('inventory') || [];
        const currentEntry = inventory.find(i => i.locationId === locId && i.productId === prodId);
        const oldQty = currentEntry ? currentEntry.quantity : 0;
        const diff = realQty - oldQty;

        if (diff === 0) return; // Sin cambios

        // Actualizar stock
        this.updateStock(locId, prodId, diff);

        // Registrar movimiento
        this.logMovement({
            type: 'ajuste',
            productId: prodId,
            amount: Math.abs(diff), // Cantidad absoluta movida/ajustada
            fromLocationId: locId, // El ajuste ocurre aquí
            toLocationId: null,
            note: `Ajuste manual: ${reason}. De ${oldQty} a ${realQty}.`
        });

        alert("Stock ajustado correctamente.");
        this.loadStockTable();
    },

    // --- TAB 2: GESTIÓN DE PRODUCTOS (CRUD) ---

    renderProductsTab: function(container) {
        container.innerHTML = `
            <div class="bars-module-container">
                <div class="bars-form-section">
                    <h3 class="section-title">Nuevo / Editar Producto</h3>
                    <form id="productForm">
                        <input type="hidden" id="prodId">
                        <div class="form-group">
                            <label>Nombre</label>
                            <input type="text" id="prodName" required>
                        </div>
                        <div class="form-group">
                            <label>Tipo</label>
                            <select id="prodType">
                                <option value="bebida">Bebida</option>
                                <option value="insumo">Insumo</option>
                                <option value="producto_final">Producto Final</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Marca</label>
                            <input type="text" id="prodBrand">
                        </div>
                        <div class="form-group">
                            <label>Unidad</label>
                            <select id="prodUnit">
                                <option value="unidad">Unidad</option>
                                <option value="ml">Mililitros (ml)</option>
                                <option value="lt">Litros</option>
                                <option value="kg">Kilogramos</option>
                                <option value="gr">Gramos</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Stock Mínimo (Alerta)</label>
                            <input type="number" id="prodMin" value="5" min="0">
                        </div>
                        <button type="submit" class="btn-primary">Guardar Producto</button>
                        <button type="button" class="btn-primary" style="background:#95a5a6; margin-top:5px" onclick="InventoryModule.renderProductsTab(document.getElementById('invContent'))">Cancelar</button>
                    </form>
                </div>
                <div class="bars-list-section">
                    <h3 class="section-title">Listado de Productos</h3>
                    <input type="text" id="prodListSearch" class="search-box" placeholder="Filtrar..." onkeyup="InventoryModule.loadProductList()">
                    <table class="data-table">
                        <thead><tr><th>Nombre</th><th>Marca</th><th>Min</th><th>Acciones</th></tr></thead>
                        <tbody id="prodListBody"></tbody>
                    </table>
                </div>
            </div>
        `;
        
        document.getElementById('productForm').addEventListener('submit', (e) => this.handleProductSubmit(e));
        this.loadProductList();
    },

    loadProductList: function() {
        const products = AppStorage.get('products') || [];
        const search = document.getElementById('prodListSearch').value.toLowerCase();
        const tbody = document.getElementById('prodListBody');

        const filtered = products.filter(p => p.nombre.toLowerCase().includes(search) || p.marca.toLowerCase().includes(search));

        tbody.innerHTML = filtered.map(p => `
            <tr>
                <td>${p.nombre} <small>(${p.tipo})</small></td>
                <td>${p.marca}</td>
                <td>${p.stockMinimo}</td>
                <td>
                    <button class="action-btn btn-edit" onclick="InventoryModule.editProduct('${p.id}')">Editar</button>
                    <button class="action-btn btn-delete" onclick="InventoryModule.deleteProduct('${p.id}')">Borrar</button>
                </td>
            </tr>
        `).join('');
    },

    handleProductSubmit: function(e) {
        e.preventDefault();
        const id = document.getElementById('prodId').value;
        const name = document.getElementById('prodName').value.trim();
        const type = document.getElementById('prodType').value;
        const brand = document.getElementById('prodBrand').value;
        const unit = document.getElementById('prodUnit').value;
        const min = parseInt(document.getElementById('prodMin').value);

        let products = AppStorage.get('products') || [];

        // Validar duplicados (Nombre + Marca)
        const duplicate = products.find(p => p.nombre.toLowerCase() === name.toLowerCase() && p.marca.toLowerCase() === brand.toLowerCase() && p.id !== id);
        if (duplicate) {
            alert("Ya existe un producto con ese nombre y marca.");
            return;
        }

        if (id) {
            // Editar
            const idx = products.findIndex(p => p.id === id);
            if (idx !== -1) {
                products[idx] = { ...products[idx], nombre: name, type, marca: brand, unidad: unit, stockMinimo: min };
                AppUtils.logAction(this.currentUser.id, 'INVENTARIO', 'EDITAR_PROD', `Editado: ${name}`);
            }
        } else {
            // Crear
            const newProd = {
                id: AppUtils.generateUUID(),
                nombre: name, tipo: type, marca: brand, unidad: unit, stockMinimo: min,
                precioBase: 0, createdAt: new Date().toISOString()
            };
            products.push(newProd);
            AppUtils.logAction(this.currentUser.id, 'INVENTARIO', 'CREAR_PROD', `Creado: ${name}`);
        }

        AppStorage.set('products', products);
        this.loadProductList();
        document.getElementById('productForm').reset();
        document.getElementById('prodId').value = '';
        alert("Producto guardado.");
    },

    editProduct: function(id) {
        const p = (AppStorage.get('products') || []).find(prod => prod.id === id);
        if(!p) return;
        document.getElementById('prodId').value = p.id;
        document.getElementById('prodName').value = p.nombre;
        document.getElementById('prodType').value = p.tipo;
        document.getElementById('prodBrand').value = p.marca;
        document.getElementById('prodUnit').value = p.unidad;
        document.getElementById('prodMin').value = p.stockMinimo;
    },

    deleteProduct: function(id) {
        if(!confirm("¿Eliminar producto? Esto no borrará el historial de movimientos.")) return;
        let products = AppStorage.get('products') || [];
        const prod = products.find(p => p.id === id);
        products = products.filter(p => p.id !== id);
        AppStorage.set('products', products);
        AppUtils.logAction(this.currentUser.id, 'INVENTARIO', 'ELIMINAR_PROD', `Eliminado: ${prod ? prod.nombre : id}`);
        this.loadProductList();
    },

    // --- TAB 3: TRANSFERENCIAS Y MOVIMIENTOS ---

    renderTransferTab: function(container) {
        const locations = this.getLocations();
        const products = AppStorage.get('products') || [];

        container.innerHTML = `
            <div class="bars-module-container">
                <div class="bars-form-section">
                    <h3 class="section-title">Nueva Transferencia / Ingreso</h3>
                    <form id="transferForm">
                        <div class="form-group">
                            <label>Tipo de Movimiento</label>
                            <select id="moveType" onchange="InventoryModule.toggleLocations()">
                                <option value="transferencia">Transferencia (Ubicación -> Ubicación)</option>
                                <option value="ingreso">Ingreso de Mercadería (Proveedor -> Depósito)</option>
                                <option value="salida">Salida / Merma (Ubicación -> Basura)</option>
                            </select>
                        </div>
                        <div class="form-group" id="groupOrigin">
                            <label>Origen</label>
                            <select id="moveOrigin">${locations.map(l => `<option value="${l.id}">${l.nombre}</option>`).join('')}</select>
                        </div>
                        <div class="form-group" id="groupDest">
                            <label>Destino</label>
                            <select id="moveDest">${locations.map(l => `<option value="${l.id}">${l.nombre}</option>`).join('')}</select>
                        </div>
                        <div class="form-group">
                            <label>Producto</label>
                            <select id="moveProd">${products.map(p => `<option value="${p.id}">${p.nombre} (${p.marca})</option>`).join('')}</select>
                        </div>
                        <div class="form-group">
                            <label>Cantidad</label>
                            <input type="number" id="moveQty" min="1" required>
                        </div>
                        <div class="form-group">
                            <label>Nota</label>
                            <input type="text" id="moveNote" placeholder="Opcional">
                        </div>
                        <button type="submit" class="btn-primary btn-transfer">Ejecutar Movimiento</button>
                    </form>
                </div>
                <div class="bars-list-section">
                     <h3 class="section-title">Instrucciones</h3>
                     <p>Use "Transferencia" para mover stock entre barras y depósito.</p>
                     <p>Use "Ingreso" para agregar stock nuevo (compras).</p>
                     <p>Use "Salida" para mermas, vencimientos o consumos internos no vendidos.</p>
                </div>
            </div>
        `;
        document.getElementById('transferForm').addEventListener('submit', (e) => this.handleTransfer(e));
        this.toggleLocations(); // Init state
    },

    toggleLocations: function() {
        const type = document.getElementById('moveType').value;
        const groupOrigin = document.getElementById('groupOrigin');
        const groupDest = document.getElementById('groupDest');

        if (type === 'ingreso') {
            groupOrigin.style.display = 'none';
            groupDest.style.display = 'block';
        } else if (type === 'salida') {
            groupOrigin.style.display = 'block';
            groupDest.style.display = 'none';
        } else {
            groupOrigin.style.display = 'block';
            groupDest.style.display = 'block';
        }
    },

    handleTransfer: function(e) {
        e.preventDefault();
        const type = document.getElementById('moveType').value;
        const origin = document.getElementById('moveOrigin').value;
        const dest = document.getElementById('moveDest').value;
        const prodId = document.getElementById('moveProd').value;
        const qty = parseFloat(document.getElementById('moveQty').value);
        const note = document.getElementById('moveNote').value;

        if (isNaN(qty) || qty <= 0) return alert("Cantidad inválida");
        if (type === 'transferencia' && origin === dest) return alert("Origen y destino deben ser distintos");

        // Validar Stock en Origen (si aplica)
        if (type === 'transferencia' || type === 'salida') {
            const stock = this.getStock(origin, prodId);
            if (stock < qty) return alert(`Stock insuficiente en origen. Disponible: ${stock}`);
        }

        // Ejecutar cambios
        if (type === 'ingreso') {
            this.updateStock(dest, prodId, qty);
        } else if (type === 'salida') {
            this.updateStock(origin, prodId, -qty);
        } else { // Transferencia
            this.updateStock(origin, prodId, -qty);
            this.updateStock(dest, prodId, qty);
        }

        // Log movimiento
        this.logMovement({
            type: type,
            productId: prodId,
            amount: qty,
            fromLocationId: (type === 'ingreso') ? null : origin,
            toLocationId: (type === 'salida') ? null : dest,
            note: note
        });

        alert("Movimiento registrado con éxito.");
        document.getElementById('transferForm').reset();
        this.toggleLocations();
    },

    // --- TAB 4: REPORTES Y BACKUP ---

    renderReportsTab: function(container) {
        const logs = AppStorage.get('inventory_movements') || [];
        const products = AppStorage.get('products') || [];
        const locations = this.getLocations();

        // Ordenar logs descendente
        logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        const logsHtml = logs.slice(0, 50).map(log => {
            const prod = products.find(p => p.id === log.productId)?.nombre || 'Desconocido';
            const from = log.fromLocationId ? locations.find(l => l.id === log.fromLocationId)?.nombre : 'Ext.';
            const to = log.toLocationId ? locations.find(l => l.id === log.toLocationId)?.nombre : 'Ext.';
            
            return `<tr>
                <td>${AppUtils.formatDate(log.timestamp)}</td>
                <td>${log.type.toUpperCase()}</td>
                <td>${prod}</td>
                <td>${log.amount}</td>
                <td>${from} &rarr; ${to}</td>
                <td>${log.note || '-'}</td>
            </tr>`;
        }).join('');

        container.innerHTML = `
            <div class="inventory-controls">
                <h3>Últimos Movimientos</h3>
                <div style="flex-grow:1"></div>
                <button class="action-btn btn-export" onclick="InventoryModule.exportCSV()">📄 Exportar CSV</button>
                <button class="action-btn" style="background:#34495e; color:white;" onclick="InventoryModule.backupJSON()">💾 Backup JSON</button>
            </div>
            <table class="data-table">
                <thead><tr><th>Fecha</th><th>Tipo</th><th>Producto</th><th>Cant.</th><th>Trayecto</th><th>Nota</th></tr></thead>
                <tbody>${logsHtml}</tbody>
            </table>
        `;
    },

    // --- UTILS INTERNOS ---

    getLocations: function() {
        const bars = AppStorage.get('bars') || [];
        // Filtramos solo bares activos
        const activeBars = bars.filter(b => b.estado === 'active').map(b => ({ id: b.id, nombre: b.nombre }));
        return [{ id: 'deposito', nombre: 'Depósito Central' }, ...activeBars];
    },

    getStock: function(locId, prodId) {
        const inv = AppStorage.get('inventory') || [];
        const item = inv.find(i => i.locationId === locId && i.productId === prodId);
        return item ? item.quantity : 0;
    },

    updateStock: function(locId, prodId, delta) {
        let inv = AppStorage.get('inventory') || [];
        const idx = inv.findIndex(i => i.locationId === locId && i.productId === prodId);
        
        if (idx >= 0) {
            inv[idx].quantity += delta;
            // Evitar negativos por seguridad, aunque la UI ya valida
            if (inv[idx].quantity < 0) inv[idx].quantity = 0;
        } else if (delta > 0) {
            inv.push({ locationId: locId, productId: prodId, quantity: delta });
        }
        AppStorage.set('inventory', inv);
    },

    logMovement: function(data) {
        let movements = AppStorage.get('inventory_movements') || [];
        movements.push({
            id: AppUtils.generateUUID(),
            timestamp: new Date().toISOString(),
            userId: this.currentUser.id,
            ...data
        });
        AppStorage.set('inventory_movements', movements);
        AppUtils.logAction(this.currentUser.id, 'INVENTARIO', 'MOVIMIENTO', `${data.type} - Prod: ${data.productId} - Cant: ${data.amount}`);
    },

    // --- EXPORTACIÓN ---

    exportCSV: function() {
        const logs = AppStorage.get('inventory_movements') || [];
        if(logs.length === 0) return alert("No hay datos para exportar");

        let csvContent = "data:text/csv;charset=utf-8,ID,Fecha,Usuario,Tipo,ProductoID,Cantidad,Origen,Destino,Nota\n";
        logs.forEach(row => {
            csvContent += `${row.id},${row.timestamp},${row.userId},${row.type},${row.productId},${row.amount},${row.fromLocationId},${row.toLocationId},${row.note}\n`;
        });

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "movimientos_inventario.csv");
        document.body.appendChild(link);
        link.click();
    },

    backupJSON: function() {
        const backup = {
            products: AppStorage.get('products'),
            inventory: AppStorage.get('inventory'),
            movements: AppStorage.get('inventory_movements'),
            bars: AppStorage.get('bars')
        };
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backup));
        const link = document.createElement("a");
        link.setAttribute("href", dataStr);
        link.setAttribute("download", "backup_sistema_completo.json");
        document.body.appendChild(link);
        link.click();
    }
};