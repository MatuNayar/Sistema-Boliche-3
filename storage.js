// src/storage.js

/* 
 * Wrapper para LocalStorage.
 * Al no usar módulos, definimos una constante global.
 */
const AppStorage = {
    /**
     * Obtiene un valor parseado desde localStorage
     * @param {string} key 
     * @returns {any} El valor parseado o null si no existe
     */
    get: function(key) {
        try {
            const item = localStorage.getItem(key);
            return item ? JSON.parse(item) : null;
        } catch (e) {
            console.error(`Error obteniendo clave ${key}:`, e);
            return null;
        }
    },

    /**
     * Guarda un valor en localStorage stringificándolo
     * @param {string} key 
     * @param {any} value 
     */
    set: function(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (e) {
            console.error(`Error guardando clave ${key}:`, e);
        }
    },

    /**
     * Elimina una clave específica
     * @param {string} key 
     */
    remove: function(key) {
        localStorage.removeItem(key);
    },

    /**
     * Borra todo el localStorage
     */
    clearAll: function() {
        localStorage.clear();
    }
};