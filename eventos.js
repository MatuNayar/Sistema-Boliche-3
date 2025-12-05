// src/modules/eventos.js
const EventosModule = {
    init: function(container) {
        this.render(container);
    },

    render: function(container) {
        const events = AppStorage.get('events') || [];
        
        container.innerHTML = `
            <div class="view-header">
                <h1>📅 Gestión de Eventos</h1>
                <button class="action-btn" onclick="EventosModule.createEventPrompt()">+ Nuevo Evento</button>
            </div>
            <div class="bars-list-section">
                ${events.map(e => `
                    <div class="event-card ${e.activo ? 'event-active' : ''}">
                        <div>
                            <h3>${e.nombre} ${e.activo ? '<span class="status-badge status-active">ACTIVO</span>' : ''}</h3>
                            <small>${AppUtils.formatDate(e.fecha)} - ${e.descripcion || 'Sin descripción'}</small>
                        </div>
                        <div>
                            ${!e.activo ? `<button class="action-btn btn-edit" onclick="EventosModule.setActive('${e.id}')">Activar</button>` : ''}
                            <button class="action-btn btn-delete" onclick="EventosModule.deleteEvent('${e.id}')">Eliminar</button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    },

    createEventPrompt: function() {
        const nombre = prompt("Nombre del Evento:");
        if(!nombre) return;
        const fecha = prompt("Fecha (YYYY-MM-DD):", new Date().toISOString().split('T')[0]);
        
        const newEvent = {
            id: AppUtils.generateUUID(),
            nombre,
            fecha: new Date(fecha).toISOString(),
            descripcion: '',
            activo: false,
            createdAt: new Date().toISOString()
        };

        const events = AppStorage.get('events') || [];
        // Si es el primero, hacerlo activo
        if(events.length === 0) newEvent.activo = true;
        
        events.push(newEvent);
        AppStorage.set('events', events);
        AppUtils.logAction('SYSTEM', 'EVENTOS', 'CREAR', `Evento creado: ${nombre}`);
        
        // Refrescar vista actual
        const content = document.getElementById('mainContent');
        this.render(content);
    },

    setActive: function(id) {
        let events = AppStorage.get('events') || [];
        events.forEach(e => e.activo = (e.id === id));
        AppStorage.set('events', events);
        AppUtils.logAction('SYSTEM', 'EVENTOS', 'ACTIVAR', `Evento activo cambiado a ID: ${id}`);
        this.render(document.getElementById('mainContent'));
    },
    
    deleteEvent: function(id) {
        if(!confirm("¿Eliminar evento?")) return;
        let events = AppStorage.get('events') || [];
        events = events.filter(e => e.id !== id);
        AppStorage.set('events', events);
        this.render(document.getElementById('mainContent'));
    },

    getActiveEvent: function() {
        const events = AppStorage.get('events') || [];
        return events.find(e => e.activo) || null;
    }
};