// src/modules/scanner.js
const ScannerModule = {
    init: function(container) {
        this.render(container);
    },

    render: function(container) {
        const event = EventosModule.getActiveEvent();
        
        container.innerHTML = `
            <div class="view-header">
                <h1>📷 Escáner de Puerta</h1>
            </div>
            
            <div class="scanner-container">
                ${event ? `<h2>Evento: ${event.nombre}</h2>` : '<h2 style="color:red">⛔ NO HAY EVENTO ACTIVO</h2>'}
                
                <input type="text" id="qrInput" class="scanner-input" placeholder="Haz clic y escanea..." autofocus autocomplete="off">
                <p><small>Presiona Enter tras escanear</small></p>

                <div id="scanResult" class="scan-result-box">Esperando lectura...</div>
            </div>

            <div class="bars-list-section">
                <h3>Últimos Escaneos</h3>
                <ul id="scanLogList" style="list-style:none; padding:0;"></ul>
            </div>
        `;

        if(event) {
            const input = document.getElementById('qrInput');
            input.focus();
            input.addEventListener('keypress', (e) => {
                if(e.key === 'Enter') {
                    this.processScan(input.value.trim());
                    input.value = '';
                }
            });
            // Mantener foco
            document.addEventListener('click', () => input.focus());
        }
    },

    processScan: function(qrCode) {
        if(!qrCode) return;

        const resultBox = document.getElementById('scanResult');
        const tickets = AppStorage.get('tickets') || [];
        const event = EventosModule.getActiveEvent();
        const user = AppStorage.get('currentUser');

        // 1. Buscar Entrada
        const ticket = tickets.find(t => t.codigoQR === qrCode);

        // Reset clases
        resultBox.className = 'scan-result-box';

        // Validaciones
        if(!ticket) {
            this.showResult("❌ ENTRADA INEXISTENTE", "scan-error");
            AppUtils.logAction(user.id, 'SCANNER', 'INVALIDO', `QR no encontrado: ${qrCode}`);
            return;
        }

        if(ticket.eventoId !== event.id) {
            this.showResult("⚠️ OTRO EVENTO", "scan-warning");
            return;
        }

        if(ticket.estado === 'usada') {
            const hora = AppUtils.formatDate(ticket.usedAt);
            this.showResult(`⛔ YA USADA (${hora})`, "scan-error");
            return;
        }

        if(ticket.estado === 'anulada') {
            this.showResult("🚫 ENTRADA ANULADA", "scan-error");
            return;
        }

        // --- VALIDACIÓN EXITOSA ---
        
        // 1. Actualizar Ticket
        ticket.estado = 'usada';
        ticket.usedAt = new Date().toISOString();
        AppStorage.set('tickets', tickets); // Guardar cambios

        // 2. Procesar Consumo (Si aplica)
        let consumoMsg = "";
        if(ticket.tipoEntrada === 'vip') {
            // Ejemplo: VIP incluye 1 Fernet. 
            // Descontar de "central" (o barra asignada al usuario si es cajero)
            this.triggerConsumption(user, 'p1', 1); // p1 = Fernet en seed
            consumoMsg = "+ CONSUMO ENTREGADO";
        }

        // 3. UI y Log
        this.showResult(`✅ VÁLIDA: ${ticket.tipoEntrada.toUpperCase()} ${consumoMsg}`, "scan-success");
        AppUtils.logAction(user.id, 'SCANNER', 'INGRESO', `Ticket ID ${ticket.id} (${ticket.tipoEntrada}) validado.`);
        
        this.addToLogList(qrCode, "OK");
    },

    showResult: function(msg, cssClass) {
        const box = document.getElementById('scanResult');
        box.textContent = msg;
        box.className = `scan-result-box ${cssClass}`;
    },

    triggerConsumption: function(user, productId, qty) {
        // Descontar inventario automáticamente
        let inventory = AppStorage.get('inventory') || [];
        // Intentar descontar de la barra del usuario, sino de 'central'
        const locId = user.barraId || 'central'; 
        
        const item = inventory.find(i => i.locationId === locId && i.productId === productId);
        if(item) {
            item.quantity -= qty;
            AppStorage.set('inventory', inventory);
            // Log movimiento
            let m = AppStorage.get('inventory_movements') || [];
            m.push({
                id: AppUtils.generateUUID(),
                timestamp: new Date().toISOString(),
                userId: user.id,
                type: 'salida',
                productId: productId,
                amount: qty,
                fromLocationId: locId,
                toLocationId: null,
                note: 'Consumo por Entrada VIP'
            });
            AppStorage.set('inventory_movements', m);
        }
    },

    addToLogList: function(qr, status) {
        const list = document.getElementById('scanLogList');
        const li = document.createElement('li');
        li.innerHTML = `<strong>${new Date().toLocaleTimeString()}</strong> - ${qr} - ${status}`;
        list.prepend(li);
        if(list.children.length > 10) list.lastChild.remove();
    }
};