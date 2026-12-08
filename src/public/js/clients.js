const API_URL = '/api/clients';
let clientIdToDelete = null;

// VARIABLES PARA PAGINACIÓN
let allClientsData = [];
let currentPage = 1;
let itemsPerPage = 1000;

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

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
        const limitDropdown = document.getElementById('limitDropdown');
        const limitTrigger = document.getElementById('limitTrigger');
        const limitMenu = document.getElementById('limitMenu');
        const limitLabel = document.getElementById('limitLabel');
        const prevBtn = document.getElementById('prevBtn');
        const nextBtn = document.getElementById('nextBtn');

        // Buscar
        if (searchBtn && searchInput) {
            searchBtn.addEventListener('click', () => {
                const query = searchInput.value.trim();
                if (query) {
                    loadClients(query);
                    clearBtn?.classList.remove('hidden');
                }
            });

            searchInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    searchBtn.click();
                }
            });
        }

        // Limpiar búsqueda
        if (clearBtn && searchInput) {
            clearBtn.addEventListener('click', () => {
                searchInput.value = '';
                loadClients();
                clearBtn.classList.add('hidden');
            });
        }

        // Selector personalizado de cantidad de registros por página
        if (limitDropdown && limitTrigger && limitMenu && limitLabel) {
            limitTrigger.addEventListener('click', (e) => {
                e.stopPropagation();
                const isOpen = !limitMenu.classList.contains('hidden');
                limitMenu.classList.toggle('hidden', isOpen);
                limitDropdown.classList.toggle('open', !isOpen);
                limitTrigger.setAttribute('aria-expanded', String(!isOpen));
            });

            limitMenu.querySelectorAll('.custom-select-option').forEach((option) => {
                option.addEventListener('click', (e) => {
                    e.stopPropagation();
                    itemsPerPage = parseInt(option.dataset.value, 10) || 1000;
                    currentPage = 1;
                    limitLabel.textContent = option.textContent.trim();

                    limitMenu.querySelectorAll('.custom-select-option').forEach((opt) => {
                        opt.classList.remove('selected');
                    });
                    option.classList.add('selected');

                    limitMenu.classList.add('hidden');
                    limitDropdown.classList.remove('open');
                    limitTrigger.setAttribute('aria-expanded', 'false');

                    renderClientsTable();
                });
            });

            document.addEventListener('click', () => {
                limitMenu.classList.add('hidden');
                limitDropdown.classList.remove('open');
                limitTrigger.setAttribute('aria-expanded', 'false');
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
            deleteModal?.classList.add('hidden');
            clientIdToDelete = null;
        });

        document.getElementById('confirmDeleteBtn')?.addEventListener('click', async () => {
            if (!clientIdToDelete) return;
            deleteModal?.classList.add('hidden');
            try {
                const response = await fetch(`${API_URL}/${clientIdToDelete}`, { method: 'DELETE' });
                const json = await response.json().catch(() => ({}));
                if (response.ok) {
                    showMessage(json.message || 'Cliente eliminado correctamente', 'success');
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
            const pageTitle = document.getElementById('pageTitle');
            if (pageTitle) pageTitle.textContent = 'Editar Cliente';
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

        if (response.ok && json.ok && Array.isArray(json.data) && json.data.length > 0) {
            allClientsData = json.data;
            currentPage = 1;
            renderClientsTable();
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

    if (allClientsData.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="7" class="text-center">No se encontraron clientes.</td></tr>';
        if (pageInfo) pageInfo.textContent = '0 resultados';
        if (prevBtn) prevBtn.disabled = true;
        if (nextBtn) nextBtn.disabled = true;
        return;
    }

    const totalPages = Math.ceil(allClientsData.length / itemsPerPage);
    if (currentPage > totalPages) currentPage = totalPages;

    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const clientsToShow = allClientsData.slice(startIndex, endIndex);

    tableBody.innerHTML = '';
    clientsToShow.forEach((client) => {
        const row = document.createElement('tr');
        const fullName = client.full_name || `${client.first_name} ${client.last_name}`;
        row.innerHTML = `
            <td>${escapeHtml(client.document_number)}</td>
            <td>${escapeHtml(fullName)}</td>
            <td>${escapeHtml(client.phone || '-')}</td>
            <td>${escapeHtml(client.email || '-')}</td>
            <td>${escapeHtml(client.city || '-')}</td>
            <td><strong>${Number(client.total_pets) || 0}</strong></td>
            <td class="actions">
                <a href="form.html?id=${encodeURIComponent(client.id)}" class="btn-edit">Editar</a>
                <button type="button" onclick="deleteClient(${Number(client.id)})" class="btn-delete">Eliminar</button>
            </td>
        `;
        tableBody.appendChild(row);
    });

    if (pageInfo) {
        pageInfo.innerHTML = `Pág ${currentPage} de ${totalPages} <span class="hide-mobile">(Total: ${allClientsData.length})</span>`;
    }
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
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
        const json = await response.json().catch(() => ({}));

        if (response.ok && json.ok && json.data) {
            const c = json.data;
            document.getElementById('document_number').value = c.document_number || '';
            document.getElementById('first_name').value = c.first_name || '';
            document.getElementById('last_name').value = c.last_name || '';
            document.getElementById('phone').value = c.phone || '';
            document.getElementById('email').value = c.email || '';
            document.getElementById('address').value = c.address || '';
            document.getElementById('city').value = c.city || '';
        } else {
            showError(json.message || 'No se pudo cargar la información del cliente.');
        }
    } catch (error) {
        showError('Error al cargar los datos del cliente');
    }
}

async function saveClient(id) {
    const errorAlert = document.getElementById('errorAlert');
    if (errorAlert) errorAlert.classList.add('hidden');

    const documentNumber = document.getElementById('document_number').value.trim();
    const firstName = document.getElementById('first_name').value.trim();
    const lastName = document.getElementById('last_name').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const email = document.getElementById('email').value.trim();
    const address = document.getElementById('address').value.trim();
    const city = document.getElementById('city').value.trim();

    if (!documentNumber || !firstName || !lastName || !phone || !city) {
        showError('Documento, nombres, apellidos, teléfono y ciudad son obligatorios.');
        return;
    }

    const payload = {
        document_number: documentNumber,
        first_name: firstName,
        last_name: lastName,
        phone,
        email: email || null,
        address: address || null,
        city
    };

    const method = id ? 'PUT' : 'POST';
    const fetchUrl = id ? `${API_URL}/${id}` : API_URL;
    const saveBtn = document.getElementById('saveBtn');

    if (saveBtn) saveBtn.disabled = true;

    try {
        const response = await fetch(fetchUrl, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const json = await response.json().catch(() => ({}));

        if (response.ok) {
            window.location.href = 'index.html';
        } else {
            showError(json.message || 'Error al guardar el cliente');
            if (saveBtn) saveBtn.disabled = false;
        }
    } catch (e) {
        showError('Error de conexión con el servidor.');
        if (saveBtn) saveBtn.disabled = false;
    }
}

function showError(msg) {
    const alertBox = document.getElementById('errorAlert');
    if (alertBox) {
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