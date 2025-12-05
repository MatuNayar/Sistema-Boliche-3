// src/modules/entradas.js
const EntradasModule = {
    init: function(container) {
        this.render(container);
    },

    render: function(container) {
        const event = EventosModule.getActiveEvent();
        const eventName = event ? event.nombre : "NINGUNO ACTIVO";
        const rrpps = AppStorage.get('rrpp') || [];

        container.innerHTML = `
            <div class="view-header">
                <h1>🎫 Gestión de Entradas</h1>
                <span class="status-badge status-active">Evento: ${eventName}</span>
            </div>
            
            <div class="bars-module-container">
                <!-- Generador -->
                <div class="bars-form-section">
                    <h3>Generar Entradas</h3>
                    ${!event ? '<p class="error-msg" style="display:block">Active un evento primero.</p>' : ''}
                    <form id="genTicketsForm">
                        <div class="form-group">
                            <label>Tipo</label>
                            <select id="tkType">
                                <option value="general">General ($2000)</option>
                                <option value="vip">VIP + Consumo ($5000)</option>
                                <option value="anticipada">Anticipada ($1500)</option>
                                <option value="free">Free Pass ($0)</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Cantidad</label>
                            <input type="number" id="tkQty" value="1" min="1" max="500">
                        </div>
                        <div class="form-group">
                            <label>Asignar a RRPP (Opcional)</label>
                            <select id="tkRrpp">
                                <option value="">-- Sin RRPP --</option>
                                ${rrpps.map(r => `<option value="${r.id}">${r.nombre}</option>`).join('')}
                            </select>
                        </div>
                        <button type="submit" class="btn-primary" ${!event ? 'disabled' : ''}>Generar Lote</button>
                    </form>
                </div>

                <!-- Listado Rápido -->
                <div class="bars-list-section">
                    <h3>Últimos Lotes Generados</h3>
                    <div id="ticketsRecentList"></div>
                    <button class="action-btn btn-export" onclick="EntradasModule.downloadCSV()">📥 Descargar CSV Todo</button>
                </div>
            </div>
        `;

        if(event) {
            document.getElementById('genTicketsForm').addEventListener('submit', (e) => this.generateBatch(e));
        }
    },

    generateBatch: function(e) {
        e.preventDefault();
        const event = EventosModule.getActiveEvent();
        if(!event) return alert("No hay evento activo");

        const type = document.getElementById('tkType').value;
        const qty = parseInt(document.getElementById('tkQty').value);
        const rrppId = document.getElementById('tkRrpp').value || null;
        const user = AppStorage.get('currentUser');

        // Precios hardcodeados para MVP (Ideal: configuración)
        const prices = { general: 2000, vip: 5000, anticipada: 1500, free: 0 };
        const price = prices[type];

        let newTickets = [];
        for(let i=0; i<qty; i++) {
            newTickets.push({
                id: AppUtils.generateUUID(),
                codigoQR: this.generateUniqueQR(),
                tipoEntrada: type,
                precio: price,
                rrppId: rrppId,
                eventoId: event.id,
                estado: 'emitida', // emitida | usada | anulada
                createdAt: new Date().toISOString(),
                usedAt: null
            });
        }

        const allTickets = AppStorage.get('tickets') || [];
        const updatedTickets = [...allTickets, ...newTickets];
        AppStorage.set('tickets', updatedTickets);

        AppUtils.logAction(user ? user.id : 'SYSTEM', 'ENTRADAS', 'GENERAR_LOTE', `Generadas ${qty} entradas tipo ${type}.`);
        
        alert(`Generadas ${qty} entradas correctamente.`);
        document.getElementById('genTicketsForm').reset();
    },

    generateUniqueQR: function() {
        // Simple hash aleatorio + timestamp base36
        return 'TK-' + Math.random().toString(36).substr(2, 6).toUpperCase() + '-' + Date.now().toString(36).toUpperCase();
    },

    downloadCSV: function() {
        const tickets = AppStorage.get('tickets') || [];
        if(tickets.length === 0) return alert("No hay entradas.");
        
        let csv = "ID,QR,Tipo,Precio,Estado,EventoID,RRPP_ID\n";
        tickets.forEach(t => {
            csv += `${t.id},${t.codigoQR},${t.tipoEntrada},${t.precio},${t.estado},${t.eventoId},${t.rrppId || ''}\n`;
        });
        
        const link = document.createElement("a");
        link.href = "data:text/csv;charset=utf-8," + encodeURI(csv);
        link.download = "entradas.csv";
        document.body.appendChild(link);
        link.click();
    }
};