// src/modules/rrpp.js
const RRPPModule = {
    init: function(container) {
        this.render(container);
    },

    render: function(container) {
        const rrpps = AppStorage.get('rrpp') || [];
        
        container.innerHTML = `
            <div class="view-header">
                <h1>👥 RRPP (Relaciones Públicas)</h1>
                <button class="action-btn" onclick="RRPPModule.createPrompt()">+ Nuevo RRPP</button>
            </div>
            <table class="data-table">
                <thead><tr><th>Nombre</th><th>Comisión Entrada</th><th>Comisión Consumo</th><th>Acciones</th></tr></thead>
                <tbody>
                    ${rrpps.map(r => `
                        <tr>
                            <td>${r.nombre}</td>
                            <td>$${r.comisionPorEntrada}</td>
                            <td>$${r.comisionPorConsumicion}</td>
                            <td><button class="action-btn btn-delete" onclick="RRPPModule.delete('${r.id}')">Borrar</button></td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    },

    createPrompt: function() {
        const nombre = prompt("Nombre del RRPP:");
        if(!nombre) return;
        
        const newRRPP = {
            id: AppUtils.generateUUID(),
            nombre,
            comisionFija: 0,
            comisionPorEntrada: 100, // Default
            comisionPorConsumicion: 50,
            eventosAsignados: []
        };
        
        const rrpps = AppStorage.get('rrpp') || [];
        rrpps.push(newRRPP);
        AppStorage.set('rrpp', rrpps);
        AppUtils.logAction('SYSTEM', 'RRPP', 'CREAR', `RRPP creado: ${nombre}`);
        this.render(document.getElementById('mainContent'));
    },

    delete: function(id) {
        if(!confirm("Eliminar RRPP?")) return;
        let rrpps = AppStorage.get('rrpp') || [];
        rrpps = rrpps.filter(r => r.id !== id);
        AppStorage.set('rrpp', rrpps);
        this.render(document.getElementById('mainContent'));
    }
};