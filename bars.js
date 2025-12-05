// src/modules/bars.js

const BarsModule = {
    currentEditId: null,

    /**
     * Inicializa el módulo en el contenedor dado
     * @param {HTMLElement} container 
     * @param {Object} user Usuario actual para validar permisos
     */
    init: function(container, user) {
        // Verificar permisos básicos (Capa extra de seguridad)
        if (!['Administrador', 'Socio', 'Encargado'].includes(user.role)) {
            container.innerHTML = '<div class="alert-danger">Acceso Denegado</div>';
            return;
        }

        this.currentEditId = null; // Resetear estado
        this.renderLayout(container, user);
        this.renderList(user);
    },

    /**
     * Renderiza la estructura HTML base
     */
    renderLayout: function(container, user) {
        const canEdit = user.role === 'Administrador';
        
        container.innerHTML = `
            <div class="view-header">
                <h1>Gestión de Bares</h1>
            </div>
            
            <div class="bars-module-container" id="barsModule">
                ${canEdit ? `
                <div class="bars-form-section">
                    <h3 class="section-title">Crear / Editar Barra</h3>
                    <form id="barsForm">
                        <div class="form-group">
                            <label>Nombre de la Barra</label>
                            <input type="text" id="barName" placeholder="Ej: Barra VIP" required autocomplete="off">
                        </div>
                        <div class="form-group">
                            <label>Ubicación</label>
                            <input type="text" id="barLocation" placeholder="Ej: Primer piso, lado derecho" required>
                        </div>
                        <div class="form-group">
                            <label>Estado</label>
                            <select id="barStatus">
                                <option value="active">Activo</option>
                                <option value="inactive">Inactivo</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <button type="submit" class="btn-primary" id="btnSaveBar">Guardar Barra</button>
                            <button type="button" class="btn-primary" id="btnCancelEdit" style="background-color: #95a5a6; display:none; margin-top:10px;">Cancelar</button>
                        </div>
                    </form>
                </div>
                ` : ''}

                <div class="bars-list-section" style="${!canEdit ? 'flex: 100%;' : ''}">
                    <h3 class="section-title">Listado de Bares</h3>
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Nombre</th>
                                <th>Ubicación</th>
                                <th>Estado</th>
                                ${canEdit ? '<th>Acciones</th>' : ''}
                            </tr>
                        </thead>
                        <tbody id="barsTableBody">
                            <!-- Filas dinámicas -->
                        </tbody>
                    </table>
                </div>
            </div>
        `;

        if (canEdit) {
            document.getElementById('barsForm').addEventListener('submit', (e) => this.handleSubmit(e, user));
            document.getElementById('btnCancelEdit').addEventListener('click', () => this.resetForm());
        }
    },

    /**
     * Renderiza la tabla de bares desde localStorage
     */
    renderList: function(user) {
        const tbody = document.getElementById('barsTableBody');
        const bars = AppStorage.get('bars') || [];
        const canEdit = user.role === 'Administrador';

        tbody.innerHTML = '';

        if (bars.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4">No hay bares registrados.</td></tr>';
            return;
        }

        bars.forEach(bar => {
            const tr = document.createElement('tr');
            
            const badgeClass = bar.estado === 'active' ? 'status-active' : 'status-inactive';
            const statusLabel = bar.estado === 'active' ? 'ACTIVO' : 'INACTIVO';

            let actionsHtml = '';
            if (canEdit) {
                actionsHtml = `
                    <td>
                        <button class="action-btn btn-edit" onclick="BarsModule.prepareEdit('${bar.id}')">Editar</button>
                        <button class="action-btn btn-delete" onclick="BarsModule.deleteBar('${bar.id}', '${user.id}')">Eliminar</button>
                    </td>
                `;
            }

            tr.innerHTML = `
                <td><strong>${bar.nombre}</strong></td>
                <td>${bar.ubicacion}</td>
                <td><span class="status-badge ${badgeClass}">${statusLabel}</span></td>
                ${actionsHtml}
            `;
            tbody.appendChild(tr);
        });
    },

    /**
     * Maneja el envío del formulario (Crear o Editar)
     */
    handleSubmit: function(e, user) {
        e.preventDefault();
        
        const name = document.getElementById('barName').value.trim();
        const location = document.getElementById('barLocation').value.trim();
        const status = document.getElementById('barStatus').value;

        const bars = AppStorage.get('bars') || [];

        // Validación: Nombre único
        const duplicate = bars.find(b => b.nombre.toLowerCase() === name.toLowerCase() && b.id !== this.currentEditId);
        if (duplicate) {
            alert('Error: Ya existe una barra con ese nombre.');
            return;
        }

        if (this.currentEditId) {
            // EDITAR
            const index = bars.findIndex(b => b.id === this.currentEditId);
            if (index !== -1) {
                bars[index].nombre = name;
                bars[index].ubicacion = location;
                bars[index].estado = status;
                
                AppStorage.set('bars', bars);
                AppUtils.logAction(user.id, 'BARES', 'EDITAR_BAR', `Se editó la barra: ${name} (ID: ${this.currentEditId})`);
            }
        } else {
            // CREAR
            const newBar = {
                id: AppUtils.generateUUID(),
                nombre: name,
                ubicacion: location,
                estado: status,
                creadoEn: new Date().toISOString()
            };
            bars.push(newBar);
            AppStorage.set('bars', bars);
            AppUtils.logAction(user.id, 'BARES', 'CREAR_BAR', `Se creó la barra: ${name} (ID: ${newBar.id})`);
            
            // Crear caja automática para la barra
            this.createBoxForBar(newBar.id);
        }

        this.resetForm();
        this.renderList(user);
    },

    /**
     * Prepara el formulario para editar
     */
    prepareEdit: function(id) {
        const bars = AppStorage.get('bars') || [];
        const bar = bars.find(b => b.id === id);

        if (bar) {
            this.currentEditId = id;
            document.getElementById('barName').value = bar.nombre;
            document.getElementById('barLocation').value = bar.ubicacion;
            document.getElementById('barStatus').value = bar.estado;
            
            const btnSave = document.getElementById('btnSaveBar');
            btnSave.textContent = 'Actualizar Barra';
            btnSave.style.backgroundColor = '#f39c12';
            
            document.getElementById('btnCancelEdit').style.display = 'inline-block';
        }
    },

    /**
     * Elimina un bar
     */
    deleteBar: function(id, userId) {
        if (!confirm('¿Estás seguro de eliminar esta barra? Los registros históricos se mantendrán, pero no se podrá operar con ella.')) {
            return;
        }

        let bars = AppStorage.get('bars') || [];
        const barToDelete = bars.find(b => b.id === id);

        if (barToDelete) {
            bars = bars.filter(b => b.id !== id);
            AppStorage.set('bars', bars);
            AppUtils.logAction(userId, 'BARES', 'ELIMINAR_BAR', `Se eliminó la barra: ${barToDelete.nombre}`);
            
            // Necesitamos pasar el usuario para volver a renderizar. 
            // Como deleteBar se llama desde onclick global, recuperamos el usuario del storage.
            const currentUser = AppStorage.get('currentUser');
            this.renderList(currentUser);
        }
    },

    /**
     * Resetea el formulario
     */
    resetForm: function() {
        this.currentEditId = null;
        document.getElementById('barsForm').reset();
        
        const btnSave = document.getElementById('btnSaveBar');
        btnSave.textContent = 'Guardar Barra';
        btnSave.style.backgroundColor = ''; // Volver al color original (CSS)
        
        document.getElementById('btnCancelEdit').style.display = 'none';
    },

    /**
     * Crea una caja asociada automáticamente al crear una barra
     */
    createBoxForBar: function(barId) {
        const boxes = AppStorage.get('cajas') || [];
        const newBox = {
            id: 'caja_' + AppUtils.generateUUID().split('-')[0],
            barraId: barId,
            montoInicial: 0,
            ingresos: 0,
            egresos: 0
        };
        boxes.push(newBox);
        AppStorage.set('cajas', boxes);
    }
};