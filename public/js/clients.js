const API_URL = '/api/clients';
let clientIdToDelete = null;

// VARIABLES PARA PAGINACIÓN
let allClientsData = []; 
let currentPage = 1;
let itemsPerPage = 5;

document.addEventListener('DOMContentLoaded', () => {
    // === LÓGICA DEL MENÚ HAMBURGUESA MÓVIL ===
    const menuToggle = document.getElementById('menuToggle');
    const mainNav = document.getElementById('mainNav');
    
    if (menuToggle && mainNav) {
        menuToggle.addEventListener('click', () => {
            mainNav.classList.toggle('show');
            menuToggle.classList.toggle('open');
        });
    }

    const tableBody = document.getElementById('clientsTableBody');
    const form = document.getElementById('clientForm');

    // === LÓGICA PARA INDEX.HTML (LISTADO Y BÚSQUEDA) ===
    if (tableBody) {
        loadClients();

        const searchBtn = document.getElementById('searchBtn');
        const clearBtn = document.getElementById('clearSearchBtn');
        const searchInput = document.getElementById('searchInput');
        
        // Elementos de Paginación
        const limitSelect = document.getElementById('limitSelect');
        const prevBtn = document.getElementById('prevBtn');
        const nextBtn = document.getElementById('nextBtn');

        // Buscar
        searchBtn.addEventListener('click', () => {
            const query = searchInput.value.trim();
            if (query) {
                loadClients(query);
                clearBtn.classList.remove('hidden');
            }
        });

        // Limpiar búsqueda
        clearBtn.addEventListener('click', () => {
            searchInput.value = '';
            loadClients();
            clearBtn.classList.add('hidden');
        });

        // Cambiar cantidad de registros por página
        if (limitSelect) {
            limitSelect.addEventListener('change', (e) => {
                itemsPerPage = parseInt(e.target.value);
                currentPage = 1; // Volver a la primera página
                renderClientsTable();
            });
        }

        // Botón Anterior
        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                if (currentPage > 1) {
                    currentPage--;
                    renderClientsTable();
                }
            });
        }

        // Botón Siguiente
        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                const totalPages = Math.ceil(allClientsData.length / itemsPerPage);
                if (currentPage < totalPages) {
                    currentPage++;
                    renderClientsTable();
                }
            });
        }

        // Modal de Eliminación
        const deleteModal = document.getElementById('deleteModal');
        document.getElementById('cancelDeleteBtn')?.addEventListener('click', () => {
            deleteModal.classList.add('hidden');
            clientIdToDelete = null;
        });

        document.getElementById('confirmDeleteBtn')?.addEventListener('click', async () => {
            if (!clientIdToDelete) return;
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
                showMessage('Error al conectar con el servidor', 'error');
            } finally {
                clientIdToDelete = null;
            }
        });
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

// 1. OBTENER DATOS DEL BACKEND Y GUARDARLOS
async function loadClients(query = '') {
    const tableBody = document.getElementById('clientsTableBody');
    tableBody.innerHTML = '<tr><td colspan="7" class="loading">Cargando...</td></tr>';
    
    try {
        const url = query ? `${API_URL}?q=${encodeURIComponent(query)}` : API_URL;
        const response = await fetch(url);
        const json = await response.json();

        if (json.ok && json.data.length > 0) {
            allClientsData = json.data; // Guardamos todos los datos
            currentPage = 1; // Reseteamos a la página 1
            renderClientsTable(); // Llamamos a la función que dibuja el "pedazo"
        } else {
            allClientsData = [];
            renderClientsTable();
        }
    } catch (error) {
        console.error('Error al cargar clientes:', error);
        tableBody.innerHTML = '<tr><td colspan="7" class="text-center text-danger">Error al conectar con el servidor.</td></tr>';
    }
}

// 2. DIBUJAR SOLO LA PÁGINA ACTUAL EN LA TABLA
function renderClientsTable() {
    const tableBody = document.getElementById('clientsTableBody');
    const pageInfo = document.getElementById('pageInfo');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');

    // Si no hay datos
    if (allClientsData.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="7" class="text-center">No se encontraron clientes.</td></tr>';
        if(pageInfo) pageInfo.textContent = '0 resultados';
        if(prevBtn) prevBtn.disabled = true;
        if(nextBtn) nextBtn.disabled = true;
        return;
    }

    // Cálculos de Paginación
    const totalPages = Math.ceil(allClientsData.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    
    // Cortar el array para obtener solo los clientes de esta página
    const clientsToShow = allClientsData.slice(startIndex, endIndex);

    tableBody.innerHTML = '';
    clientsToShow.forEach(client => {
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

    // Actualizar Textos y Botones
    if(pageInfo) pageInfo.innerHTML = `Pág ${currentPage} de ${totalPages} (Total: ${allClientsData.length})`;
    if(prevBtn) prevBtn.disabled = currentPage === 1;
    if(nextBtn) nextBtn.disabled = currentPage === totalPages;
}

function deleteClient(id) {
    clientIdToDelete = id;
    const deleteModal = document.getElementById('deleteModal');
    if (deleteModal) deleteModal.classList.remove('hidden');
}

// --- FUNCIONES DEL FORMULARIO DE CLIENTES ---
async function loadClientForEdit(id) {
    try {
        const response = await fetch(`${API_URL}/${id}`);
        const json = await response.json();
        
        if (json.ok && json.data) {
            const c = json.data;
            document.getElementById('document_number').value = c.document_number;
            document.getElementById('first_name').value = c.first_name;
            document.getElementById('last_name').value = c.last_name;
            document.getElementById('phone').value = c.phone || '';
            document.getElementById('email').value = c.email || '';
            document.getElementById('address').value = c.address || '';
            document.getElementById('city').value = c.city;
        }
    } catch (error) {
        showError('Error al cargar los datos del cliente');
    }
}

async function saveClient(id) {
    const errorAlert = document.getElementById('errorAlert');
    if (errorAlert) errorAlert.classList.add('hidden');
    
    const payload = {
        document_number: document.getElementById('document_number').value,
        first_name: document.getElementById('first_name').value,
        last_name: document.getElementById('last_name').value,
        phone: document.getElementById('phone').value,
        email: document.getElementById('email').value,
        address: document.getElementById('address').value,
        city: document.getElementById('city').value
    };

    const method = id ? 'PUT' : 'POST';
    const fetchUrl = id ? `${API_URL}/${id}` : API_URL;

    document.getElementById('saveBtn').disabled = true;

    try {
        const response = await fetch(fetchUrl, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const json = await response.json();
        
        if (response.ok) {
            window.location.href = 'index.html'; 
        } else {
            showError(json.message || 'Error al guardar el cliente');
            document.getElementById('saveBtn').disabled = false;
        }
    } catch (e) {
        showError('Error de conexión con el servidor.');
        document.getElementById('saveBtn').disabled = false;
    }
}

function showError(msg) {
    const alertBox = document.getElementById('errorAlert');
    if(alertBox) {
        alertBox.textContent = msg;
        alertBox.classList.remove('hidden');
    }
}

function showMessage(text, type) {
    const box = document.getElementById('messageBox');
    if (!box) return;
    box.textContent = text;
    box.className = `alert alert-${type}`;
    box.classList.remove('hidden');
    setTimeout(() => box.classList.add('hidden'), 5000);
}