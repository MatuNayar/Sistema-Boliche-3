// src/modules/caja.js

const CajaModule = {
    container: null,
    currentUser: null,
    cart: [],
    currentBarId: null,

    init: function(container, user) {
        this.container = container;
        this.currentUser = user;
        this.cart = [];

        // Validar permisos
        if (['RRPP', 'RRHH'].includes(user.role)) {
            container.innerHTML = `<div class="alert-danger">⛔ Acceso Denegado: Su rol no permite operar la caja.</div>`;
            return;
        }

        // Determinar barra
        const bars = AppStorage.get('bars') || [];
        // Si es cajero y tiene barra asignada, usar esa. Si no, permitir elegir (si es admin/encargado)
        if (user.role === 'Cajero' && user.barraId) {
            this.currentBarId = user.barraId;
        } else if (bars.length > 0) {
            this.currentBarId = bars[0].id; // Default primera
        }

        // Verificar Arqueo
        this.ensureArqueoActive();

        this.renderPOS();
    },

    ensureArqueoActive: function() {
        if (!this.currentBarId) return;
        
        let arqueos = AppStorage.get('arqueos') || [];
        const active = arqueos.find(a => a.usuarioId === this.currentUser.id && a.fechaCierre === null);

        if (!active) {
            const nuevoArqueo = {
                id: AppUtils.generateUUID(),
                usuarioId: this.currentUser.id,
                barraId: this.currentBarId,
                fechaInicio: new Date().toISOString(),
                fechaCierre: null,
                ventasTotales: 0,
                ingresosEfectivo: 0,
                ingresosQR: 0,
                ingresosTarjeta: 0
            };
            arqueos.push(nuevoArqueo);
            AppStorage.set('arqueos', arqueos);
            AppUtils.logAction(this.currentUser.id, 'CAJA', 'APERTURA_AUTO', `Arqueo iniciado automáticamente al entrar a Caja.`);
        }
    },

    // --- RENDERIZADO UI ---

    renderPOS: function() {
        const bars = AppStorage.get('bars') || [];
        const isLocked = (this.currentUser.role === 'Cajero' && this.currentUser.barraId);

        this.container.innerHTML = `
            <div class="view-header">
                <h1>📠 Punto de Venta</h1>
                <div>
                    <button class="action-btn" onclick="CajaModule.renderSalesHistory()">📜 Historial</button>
                    <button class="action-btn btn-delete" onclick="CajaModule.closeArqueoUI()">🔒 Cerrar Caja</button>
                </div>
            </div>

            <div class="pos-container">
                <!-- IZQUIERDA: Selección y Productos -->
                <div class="pos-left">
                    <div class="form-group" style="display:flex; gap:10px; align-items:center;">
                        <label>Barra:</label>
                        <select id="posBarSelect" class="inv-select" onchange="CajaModule.changeBar(this.value)" ${isLocked ? 'disabled' : ''}>
                            ${bars.map(b => `<option value="${b.id}" ${b.id === this.currentBarId ? 'selected' : ''}>${b.nombre}</option>`).join('')}
                        </select>
                        <input type="text" id="posSearch" class="search-box" placeholder="Buscar producto (Enter para agregar)..." onkeyup="CajaModule.filterProducts()">
                    </div>
                    
                    <h3>Productos Disponibles</h3>
                    <div id="posProductGrid" class="product-grid"></div>
                </div>

                <!-- DERECHA: Carrito y Totales -->
                <div class="pos-right">
                    <div class="cart-area">
                        <table class="cart-table">
                            <thead><tr><th>Prod</th><th>Cant</th><th>Sub</th><th>X</th></tr></thead>
                            <tbody id="cartBody"></tbody>
                        </table>
                    </div>
                    
                    <div class="pos-totals">
                        <div class="pos-row">
                            <span>Subtotal:</span> <span id="lblSubtotal">$0.00</span>
                        </div>
                        <div class="pos-row">
                            <span>Descuento (%):</span> 
                            <input type="number" id="txtDiscount" value="0" min="0" max="100" style="width:50px; text-align:right" onchange="CajaModule.updateTotals()">
                        </div>
                        <div class="pos-total-big">
                            TOTAL: <span id="lblTotal">$0.00</span>
                        </div>
                        
                        <div class="payment-methods">
                            <button class="btn-pay pay-cash" onclick="CajaModule.checkout('efectivo')">💵 EFECTIVO</button>
                            <button class="btn-pay pay-card" onclick="CajaModule.checkout('tarjeta')">💳 TARJETA</button>
                            <button class="btn-pay pay-qr" onclick="CajaModule.checkout('qr')">📱 QR</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        this.loadProductsGrid();
        
        // Listener para enter en búsqueda
        document.getElementById('posSearch').addEventListener('keypress', function (e) {
            if (e.key === 'Enter') {
                const term = e.target.value.toLowerCase();
                const products = AppStorage.get('products') || [];
                const found = products.find(p => p.nombre.toLowerCase().includes(term));
                if (found) {
                    CajaModule.addToCart(found.id);
                    e.target.value = '';
                    CajaModule.filterProducts();
                }
            }
        });
    },

    changeBar: function(newId) {
        this.currentBarId = newId;
        this.cart = []; // Limpiar carrito al cambiar de barra
        this.ensureArqueoActive();
        this.loadProductsGrid();
        this.renderCart();
    },

    loadProductsGrid: function() {
        const grid = document.getElementById('posProductGrid');
        const term = document.getElementById('posSearch') ? document.getElementById('posSearch').value.toLowerCase() : '';
        
        const products = AppStorage.get('products') || [];
        const inventory = AppStorage.get('inventory') || [];
        
        // Obtener stock para la barra actual
        const items = products.map(p => {
            const stockEntry = inventory.find(i => i.locationId === this.currentBarId && i.productId === p.id);
            return { ...p, stock: stockEntry ? stockEntry.quantity : 0 };
        });

        // Filtrar
        const filtered = items.filter(p => p.nombre.toLowerCase().includes(term));

        grid.innerHTML = filtered.map(p => {
            const stockClass = p.stock <= 0 ? 'color:red' : 'color:green';
            return `
            <div class="product-card" onclick="CajaModule.addToCart('${p.id}')">
                <h4>${p.nombre}</h4>
                <div class="stock" style="${stockClass}">Stock: ${p.stock}</div>
                <div class="price">$${p.precioBase || 1000}</div> <!-- Placeholder precio -->
            </div>
            `;
        }).join('');
    },

    filterProducts: function() {
        this.loadProductsGrid();
    },

    // --- LÓGICA DE CARRITO ---

    addToCart: function(productId) {
        // Validar Stock (Lectura rápida)
        const inventory = AppStorage.get('inventory') || [];
        const stockEntry = inventory.find(i => i.locationId === this.currentBarId && i.productId === productId);
        const currentStock = stockEntry ? stockEntry.quantity : 0;
        
        // Verificar cantidad ya en carrito
        const itemInCart = this.cart.find(i => i.productId === productId);
        const qtyInCart = itemInCart ? itemInCart.quantity : 0;

        if (currentStock <= qtyInCart) {
            alert("⚠️ Stock insuficiente en esta barra.");
            return;
        }

        const products = AppStorage.get('products');
        const product = products.find(p => p.id === productId);

        if (itemInCart) {
            itemInCart.quantity++;
        } else {
            this.cart.push({
                productId: product.id,
                name: product.nombre,
                price: product.precioBase || 1000, // Precio default para el ejemplo
                quantity: 1
            });
        }
        this.renderCart();
    },

    removeFromCart: function(productId) {
        const idx = this.cart.findIndex(i => i.productId === productId);
        if (idx > -1) {
            if (this.cart[idx].quantity > 1) this.cart[idx].quantity--;
            else this.cart.splice(idx, 1);
        }
        this.renderCart();
    },

    renderCart: function() {
        const tbody = document.getElementById('cartBody');
        tbody.innerHTML = this.cart.map(item => `
            <tr>
                <td>${item.name}</td>
                <td>
                    <button onclick="CajaModule.removeFromCart('${item.productId}')">-</button>
                    ${item.quantity}
                    <button onclick="CajaModule.addToCart('${item.productId}')">+</button>
                </td>
                <td>$${item.price * item.quantity}</td>
                <td><button style="color:red" onclick="CajaModule.cart.splice(CajaModule.cart.findIndex(x=>x.productId=='${item.productId}'),1); CajaModule.renderCart()">x</button></td>
            </tr>
        `).join('');
        this.updateTotals();
    },

    updateTotals: function() {
        const subtotal = this.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        let discountPct = parseFloat(document.getElementById('txtDiscount').value) || 0;
        
        // Validación de Descuento
        if (discountPct > 100) discountPct = 100;
        
        const discountAmount = (subtotal * discountPct) / 100;
        const total = subtotal - discountAmount;

        document.getElementById('lblSubtotal').textContent = AppUtils.formatCurrency(subtotal);
        document.getElementById('lblTotal').textContent = AppUtils.formatCurrency(total);

        return { subtotal, discountPct, discountAmount, total };
    },

    // --- PROCESAR VENTA (CHECKOUT) ---

    checkout: function(method) {
        if (this.cart.length === 0) return alert("El carrito está vacío.");

        const totals = this.updateTotals();
        
        // Regla de Descuento > 30%
        if (totals.discountPct > 30 && this.currentUser.role === 'Cajero') {
            const code = prompt("Descuento alto requiere autorización.\nIngrese código de administrador:");
            if (code !== '1234') return alert("Código incorrecto. Venta cancelada.");
        }

        if (!confirm(`Confirmar venta por ${AppUtils.formatCurrency(totals.total)} en ${method.toUpperCase()}?`)) return;

        // 1. Obtener datos frescos
        let inventory = AppStorage.get('inventory') || [];
        let arkeos = AppStorage.get('arqueos') || [];
        let sales = AppStorage.get('sales') || [];

        // 2. Arqueo Activo
        const activeArqueoIndex = arkeos.findIndex(a => a.usuarioId === this.currentUser.id && a.fechaCierre === null);
        if (activeArqueoIndex === -1) return alert("Error crítico: No hay arqueo activo.");

        // 3. Validar y Descontar Stock (Atómico)
        for (const item of this.cart) {
            const invIndex = inventory.findIndex(i => i.locationId === this.currentBarId && i.productId === item.productId);
            
            if (invIndex === -1 || inventory[invIndex].quantity < item.quantity) {
                alert(`Error: Stock insuficiente para ${item.name} durante el proceso final.`);
                return; // Abortar
            }
            // Descontar
            inventory[invIndex].quantity -= item.quantity;
        }

        // 4. Crear Objeto Venta
        const saleId = AppUtils.generateUUID();
        const sale = {
            id: saleId,
            items: this.cart.map(i => ({...i})),
            subtotal: totals.subtotal,
            discount: totals.discountAmount,
            total: totals.total,
            metodoPago: method,
            usuarioId: this.currentUser.id,
            barraId: this.currentBarId,
            arqueoId: arkeos[activeArqueoIndex].id,
            createdAt: new Date().toISOString()
        };

        // 5. Guardar Cambios
        sales.push(sale);
        
        // Actualizar Arqueo
        arkeos[activeArqueoIndex].ventasTotales += totals.total;
        if (method === 'efectivo') arkeos[activeArqueoIndex].ingresosEfectivo += totals.total;
        else if (method === 'qr') arkeos[activeArqueoIndex].ingresosQR += totals.total;
        else arkeos[activeArqueoIndex].ingresosTarjeta += totals.total;

        AppStorage.set('inventory', inventory);
        AppStorage.set('sales', sales);
        AppStorage.set('arqueos', arkeos);

        // 6. Log y Movimientos de Inventario
        AppUtils.logAction(this.currentUser.id, 'CAJA', 'VENTA', `Venta #${saleId.split('-')[0]} por ${totals.total}`);
        this.logSaleMovements(sale);

        // 7. Imprimir y Limpiar
        this.printTicket(sale);
        this.cart = [];
        this.renderCart();
        this.loadProductsGrid(); // Refrescar stocks visuales
    },

    logSaleMovements: function(sale) {
        let movements = AppStorage.get('inventory_movements') || [];
        sale.items.forEach(item => {
            movements.push({
                id: AppUtils.generateUUID(),
                timestamp: new Date().toISOString(),
                userId: this.currentUser.id,
                type: 'salida',
                productId: item.productId,
                amount: item.quantity,
                fromLocationId: this.currentBarId,
                toLocationId: null,
                note: `Venta #${sale.id.split('-')[0]}`
            });
        });
        AppStorage.set('inventory_movements', movements);
    },

    // --- IMPRESIÓN DE TICKET ---

    printTicket: function(sale) {
        const bars = AppStorage.get('bars');
        const barName = bars.find(b => b.id === sale.barraId)?.nombre || 'Barra';
        const date = AppUtils.formatDate(sale.createdAt);

        const ticketHTML = `
            <div class="ticket">
                <div class="ticket-header">
                    <h3>SISTEMA BAR</h3>
                    <p>${barName}</p>
                    <p>Ticket #${sale.id.split('-')[0]}</p>
                    <p>${date}</p>
                    <p>Cajero: ${this.currentUser.username}</p>
                </div>
                <table class="ticket-items">
                    <thead><tr><th>Cant</th><th>Desc</th><th>Importe</th></tr></thead>
                    <tbody>
                        ${sale.items.map(i => `
                            <tr class="ticket-row">
                                <td>${i.quantity}</td>
                                <td>${i.name}</td>
                                <td>$${i.price * i.quantity}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                <div class="ticket-footer">
                    <p>Subtotal: $${sale.subtotal}</p>
                    <p>Descuento: -$${sale.discount}</p>
                    <div class="ticket-total">TOTAL: $${sale.total}</div>
                    <p>Pago: ${sale.metodoPago.toUpperCase()}</p>
                </div>
                <p>¡Gracias por su compra!</p>
            </div>
        `;

        const printArea = document.getElementById('ticket-print-area');
        printArea.innerHTML = ticketHTML;
        window.print();
        
        // Limpiar área después de imprimir (timeout para dar tiempo al diálogo)
        setTimeout(() => { printArea.innerHTML = ''; }, 2000);
    },

    // --- CIERRE DE ARQUEO ---

    closeArqueoUI: function() {
        const arkeos = AppStorage.get('arqueos');
        const active = arkeos.find(a => a.usuarioId === this.currentUser.id && a.fechaCierre === null);
        
        if (!active) return alert("No hay arqueo activo para cerrar.");

        const counted = prompt(`Cierre de Caja.\nTotal Sistema: ${AppUtils.formatCurrency(active.ventasTotales)}\n\nIngrese el total de EFECTIVO contado en caja:`);
        if (counted === null) return;
        
        const realCash = parseFloat(counted);
        if (isNaN(realCash)) return alert("Monto inválido");

        const diff = realCash - active.ingresosEfectivo; // Diferencia solo en efectivo

        if (confirm(`¿Cerrar caja?\nDiferencia detectada: ${AppUtils.formatCurrency(diff)}`)) {
            // Actualizar Arqueo
            const idx = arkeos.indexOf(active);
            arkeos[idx].fechaCierre = new Date().toISOString();
            // Podríamos guardar 'realCash' y 'diff' si agregáramos esos campos al modelo de arqueo.
            
            AppStorage.set('arqueos', arkeos);
            AppUtils.logAction(this.currentUser.id, 'CAJA', 'CIERRE', `Caja cerrada. Ventas: ${active.ventasTotales}. Diff: ${diff}`);
            
            alert("Caja cerrada correctamente.");
            location.reload(); // Recargar para volver al login o dashboard
        }
    },

    // --- HISTORIAL VENTAS RAPIDO ---

    renderSalesHistory: function() {
        const sales = AppStorage.get('sales') || [];
        // Filtrar últimas 30
        const lastSales = sales.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 30);
        
        this.container.innerHTML = `
            <div class="view-header">
                <h1>Historial Ventas</h1>
                <button class="action-btn" onclick="CajaModule.renderPOS()">🔙 Volver a Caja</button>
            </div>
            <table class="data-table">
                <thead><tr><th>Hora</th><th>Items</th><th>Total</th><th>Pago</th><th>Barra</th></tr></thead>
                <tbody>
                    ${lastSales.map(s => {
                        const bar = (AppStorage.get('bars')||[]).find(b=>b.id===s.barraId)?.nombre || '?';
                        return `
                        <tr>
                            <td>${AppUtils.formatDate(s.createdAt)}</td>
                            <td>${s.items.length}</td>
                            <td>$${s.total}</td>
                            <td>${s.metodoPago}</td>
                            <td>${bar}</td>
                        </tr>`;
                    }).join('')}
                </tbody>
            </table>
            <button class="action-btn btn-export" style="margin-top:20px" onclick="CajaModule.exportSalesCSV()">Exportar CSV</button>
        `;
    },

    exportSalesCSV: function() {
        const sales = AppStorage.get('sales') || [];
        let csv = "ID,Fecha,Barra,Total,MetodoPago,Usuario\n";
        sales.forEach(s => {
            csv += `${s.id},${s.createdAt},${s.barraId},${s.total},${s.metodoPago},${s.usuarioId}\n`;
        });
        const link = document.createElement("a");
        link.href = "data:text/csv;charset=utf-8," + encodeURI(csv);
        link.download = "ventas.csv";
        document.body.appendChild(link);
        link.click();
    }
};