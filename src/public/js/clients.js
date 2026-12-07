const API_URL = '/api/clients';

// Variable global para almacenar qué cliente se va a eliminar
let clientIdToDelete = null;

document.addEventListener('DOMContentLoaded', () => {
    const tableBody = document.getElementById('clientsTableBody');
    const form = document.getElementById('clientForm');

    // === LÓGICA PARA INDEX.HTML (LISTADO, BÚSQUEDA Y MODAL) ===
    if (tableBody) {
        loadClients();

        const searchBtn = document.getElementById('searchBtn');
        const clearBtn = document.getElementById('clearSearchBtn');
        const searchInput = document.getElementById('searchInput');

        searchBtn.addEventListener('click', () => {
            const query = searchInput.value.trim();
            if (query) {
                loadClients(query);
                clearBtn.classList.remove('hidden');
            }
        });

        clearBtn.addEventListener('click', () => {
            searchInput.value = '';
            loadClients();
            clearBtn.classList.add('hidden');
        });

        // Configuración de los botones del modal de eliminación
        const deleteModal = document.getElementById('deleteModal');
        const confirmBtn = document.getElementById('confirmDeleteBtn');
        const cancelBtn = document.getElementById('cancelDeleteBtn');

        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => {
                deleteModal.classList.add('hidden'); // Ocultar modal
                clientIdToDelete = null; // Limpiar variable
            });
        }

        if (confirmBtn) {
            confirmBtn.addEventListener('click', async () => {
                if (!clientIdToDelete) return;
                
                // Ocultar el modal inmediatamente después de hacer clic
                deleteModal.classList.add('hidden');
                
                try {
                    const response = await fetch(`${API_URL}/${clientIdToDelete}`, { method: 'DELETE' });
                    const json = await response.json();

                    if (response.ok) {
                        showMessage('Cliente eliminado correctamente', 'success');
                        loadClients();
                    } else {
                        showMessage(json.message || 'Error al eliminar el cliente', 'error');
                    }
                } catch (error) {
                    console.error('Error al eliminar:', error);
                    showMessage('Error al conectar con el servidor', 'error');
                } finally {
                    clientIdToDelete = null; // Limpiar variable
                }
            });
        }
    }

    // === LÓGICA PARA FORM.HTML (CREAR / EDITAR) ===
    if (form) {
        const urlParams = new URLSearchParams(window.location.search);
        const id = urlParams.get('id');

        if (id) {
            document.getElementById('pageTitle').textContent = 'Editar Cliente';
            loadClientForEdit(id);
        }

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await saveClient(id);
        });
    }
});

// Obtener clientes y dibujarlos en la tabla
async function loadClients(query = '') {
    const tableBody = document.getElementById('clientsTableBody');
    tableBody.innerHTML = '<tr><td colspan="7" class="loading">Cargando...</td></tr>';
    
    try {
        const url = query ? `${API_URL}?q=${encodeURIComponent(query)}` : API_URL;
        const response = await fetch(url);
        const json = await response.json();

        if (json.ok && json.data.length > 0) {
            tableBody.innerHTML = '';
            json.data.forEach(client => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${client.document_number}</td>
                    <td>${client.full_name || client.first_name + ' ' + client.last_name}</td>
                    <td>${client.phone || '-'}</td>
                    <td>${client.email || '-'}</td>
                    <td>${client.city}</td>
                    <td><strong>${client.total_pets || 0}</strong></td>
                    <td class="actions">
                        <a href="form.html?id=${client.id}" class="btn-edit">Editar</a>
                        <button onclick="deleteClient(${client.id})" class="btn-delete">Eliminar</button>
                    </td>
                `;
                tableBody.appendChild(row);
            });
        } else {
            tableBody.innerHTML = '<tr><td colspan="7" class="text-center">No se encontraron clientes.</td></tr>';
        }
    } catch (error) {
        console.error('Error al cargar clientes:', error);
        tableBody.innerHTML = '<tr><td colspan="7" class="text-center text-danger">Error al conectar con el servidor.</td></tr>';
    }
}

// Función que abre el modal (se llama desde el botón "Eliminar" en cada fila)
function deleteClient(id) {
    clientIdToDelete = id; // Guardar el ID
    const deleteModal = document.getElementById('deleteModal');
    if (deleteModal) {
        deleteModal.classList.remove('hidden'); // Mostrar modal
    }
}

// Cargar datos de un cliente existente en el formulario
async function loadClientForEdit(id) {
    try {
        const response = await fetch(`${API_URL}/${id}`);
        const json = await response.json();

        if (response.ok && json.data) {
            const client = json.data;
            document.getElementById('clientId').value = client.id;
            document.getElementById('document_number').value = client.document_number;
            document.getElementById('first_name').value = client.first_name;
            document.getElementById('last_name').value = client.last_name;
            document.getElementById('phone').value = client.phone || '';
            document.getElementById('email').value = client.email || '';
            document.getElementById('address').value = client.address || '';
            document.getElementById('city').value = client.city;
        } else {
            alert('No se pudo cargar la información del cliente.');
            window.location.href = 'index.html';
        }
    } catch (error) {
        console.error('Error:', error);
    }
}

// Crear o Editar el cliente (POST o PUT)
async function saveClient(id) {
    const errorAlert = document.getElementById('errorAlert');
    errorAlert.classList.add('hidden');
    document.getElementById('saveBtn').disabled = true;

    const clientData = {
        document_number: document.getElementById('document_number').value,
        first_name: document.getElementById('first_name').value,
        last_name: document.getElementById('last_name').value,
        phone: document.getElementById('phone').value,
        email: document.getElementById('email').value,
        address: document.getElementById('address').value,
        city: document.getElementById('city').value
    };

    const method = id ? 'PUT' : 'POST';
    const url = id ? `${API_URL}/${id}` : API_URL;

    try {
        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(clientData)
        });

        const json = await response.json();

        if (response.ok) {
            window.location.href = 'index.html';
        } else {
            errorAlert.textContent = json.message || 'Ocurrió un error al guardar.';
            errorAlert.classList.remove('hidden');
            document.getElementById('saveBtn').disabled = false;
        }
    } catch (error) {
        console.error('Error al guardar:', error);
        errorAlert.textContent = 'Error de conexión con el servidor.';
        errorAlert.classList.remove('hidden');
        document.getElementById('saveBtn').disabled = false;
    }
}

// Función auxiliar para mostrar mensajes (ej: éxito al borrar)
function showMessage(text, type) {
    const box = document.getElementById('messageBox');
    if (!box) return;
    box.textContent = text;
    box.className = `alert alert-${type}`;
    box.classList.remove('hidden');
    setTimeout(() => box.classList.add('hidden'), 5000);
}