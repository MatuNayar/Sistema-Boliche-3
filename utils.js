// src/utils.js
const AppUtils = {
    generateUUID: function() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    },

    formatDate: function(date) {
        const d = new Date(date);
        if (isNaN(d.getTime())) return "Fecha inválida";
        const pad = (n) => n.toString().padStart(2, '0');
        return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    },

    formatCurrency: function(amount) {
        return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(amount);
    },

    logAction: function(userId, modulo, accion, detalle) {
        const currentLogs = AppStorage.get('logs') || [];
        const newLog = {
            id: this.generateUUID(),
            timestamp: new Date().toISOString(),
            timestampReadable: this.formatDate(new Date()),
            userId: userId,
            modulo: modulo,
            accion: accion,
            detalle: detalle
        };
        currentLogs.push(newLog);
        AppStorage.set('logs', currentLogs);
        console.log(`[LOG] ${modulo}: ${detalle}`);
    }
};