// src/modules/estadisticasEntradas.js
const EstadisticasEntradasModule = {
    init: function(container) {
        this.render(container);
    },

    render: function(container) {
        const tickets = AppStorage.get('tickets') || [];
        const event = EventosModule.getActiveEvent();
        
        // Filtros básicos
        const eventTickets = event ? tickets.filter(t => t.eventoId === event.id) : tickets;
        
        const total = eventTickets.length;
        const used = eventTickets.filter(t => t.estado === 'usada').length;
        const types = {};
        eventTickets.forEach(t => types[t.tipoEntrada] = (types[t.tipoEntrada] || 0) + 1);

        // Ranking RRPP
        const rrpps = AppStorage.get('rrpp') || [];
        const rrppStats = rrpps.map(r => {
            const count = eventTickets.filter(t => t.rrppId === r.id).length;
            return { name: r.nombre, count };
        }).sort((a,b) => b.count - a.count);

        container.innerHTML = `
            <div class="view-header"><h1>📈 Estadísticas de Entradas</h1></div>

            <div class="stats-container">
                <div class="chart-box">
                    <h3>Totales (Evento Actual)</h3>
                    <h1 style="font-size:3rem; color:var(--primary-color)">${total}</h1>
                    <p>Emitidas</p>
                    <h2 style="color:var(--success)">${used} (${total > 0 ? Math.round(used/total*100) : 0}%)</h2>
                    <p>Ingresaron</p>
                </div>

                <div class="chart-box">
                    <h3>Por Tipo</h3>
                    <ul>
                        ${Object.keys(types).map(k => `<li><strong>${k.toUpperCase()}:</strong> ${types[k]}</li>`).join('')}
                    </ul>
                </div>

                <div class="chart-box">
                    <h3>Top RRPP</h3>
                    <ul>
                        ${rrppStats.slice(0, 5).map(r => `<li>${r.name}: <strong>${r.count}</strong></li>`).join('')}
                    </ul>
                </div>
            </div>

            <div class="chart-box" style="margin-top:20px;">
                <h3>Gráfico de Asistencia (Canvas)</h3>
                <canvas id="attendanceChart" width="400" height="100"></canvas>
            </div>
        `;

        setTimeout(() => this.drawChart(used, total - used), 100);
    },

    drawChart: function(used, pending) {
        const canvas = document.getElementById('attendanceChart');
        if(!canvas) return;
        const ctx = canvas.getContext('2d');
        
        // Simple barra horizontal
        const w = canvas.width;
        const h = canvas.height;
        const total = used + pending;
        if(total === 0) return;

        const usedW = (used / total) * w;
        
        ctx.fillStyle = '#27ae60';
        ctx.fillRect(0, 20, usedW, 60);
        
        ctx.fillStyle = '#ecf0f1';
        ctx.fillRect(usedW, 20, w - usedW, 60);

        ctx.fillStyle = '#333';
        ctx.font = "14px Arial";
        ctx.fillText(`INGRESARON: ${used}`, 10, 55);
        ctx.fillStyle = '#7f8c8d';
        ctx.fillText(`PENDIENTES: ${pending}`, usedW + 10, 55);
    }
};