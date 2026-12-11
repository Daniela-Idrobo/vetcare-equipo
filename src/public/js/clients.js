// =====================================================================
//  VetCare - Equipo 5 (Frontend Módulo de Clientes)
//  Maneja el listado con búsqueda dinámica (debounce), filtro por fecha,
//  paginación, mensajes de confirmación con autoocultamiento, modal de
//  eliminación y formulario de creación/edición (bloqueando la edición
//  del documento y pidiendo verificación al crear).
// =====================================================================

const API_URL = '/api/clients';

let allClientsData = [];
let currentPage = 1;
let itemsPerPage = 1000;
let clientIdToDelete = null;
let pendingClientPayload = null;
let searchDebounceTimer = null;
let alertTimeoutId = null;

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function toIsoDate(rawDate) {
    if (!rawDate) return '';
    if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
        const y = rawDate.getFullYear();
        const m = String(rawDate.getMonth() + 1).padStart(2, '0');
        const d = String(rawDate.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }
    const str = String(rawDate).trim();
    const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(str);
    if (isoMatch) return isoMatch[1];

    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return str.slice(0, 10);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function formatDate(rawDate) {
    if (!rawDate) return '-';
    if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
        const d = String(rawDate.getDate()).padStart(2, '0');
        const m = String(rawDate.getMonth() + 1).padStart(2, '0');
        const y = rawDate.getFullYear();
        return `${d}/${m}/${y}`;
    }
    const str = String(rawDate).trim();
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
    if (isoMatch) {
        return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
    }
    const d = new Date(rawDate);
    return Number.isNaN(d.getTime()) ? str : d.toLocaleDateString('es-CO');
}

document.addEventListener('DOMContentLoaded', () => {
    initMobileMenu();

    const isListPage = document.getElementById('clientsTableBody') !== null;
    const isFormPage = document.getElementById('clientForm') !== null;

    if (isListPage) {
        initClientsListPage();
    }

    if (isFormPage) {
        initClientFormPage();
    }
});

// ---------------------------------------------------------------------
// Menú de navegación responsivo en móviles
// ---------------------------------------------------------------------
function initMobileMenu() {
    const menuToggle = document.getElementById('menuToggle');
    const mainNav = document.getElementById('mainNav');

    if (menuToggle && mainNav) {
        menuToggle.addEventListener('click', () => {
            mainNav.classList.toggle('show');
            menuToggle.classList.toggle('open');
        });
    }
}

// ---------------------------------------------------------------------
// Lógica de la página de listado (index.html)
// ---------------------------------------------------------------------
function initClientsListPage() {
    const searchInput = document.getElementById('searchInput');
    const searchBtn = document.getElementById('searchBtn');
    const clearBtn = document.getElementById('clearSearchBtn');
    const dateFilter = document.getElementById('dateFilter');

    function applyFilters() {
        const query = searchInput?.value.trim() || '';
        const dateVal = dateFilter?.value || '';

        loadClients(query, dateVal);

        if (query || dateVal) {
            clearBtn?.classList.remove('hidden');
        } else {
            clearBtn?.classList.add('hidden');
        }
    }

    if (searchInput) {
        searchInput.addEventListener('input', () => {
            clearTimeout(searchDebounceTimer);
            searchDebounceTimer = setTimeout(applyFilters, 200);
        });

        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                clearTimeout(searchDebounceTimer);
                applyFilters();
            }
        });
    }

    if (searchBtn) {
        searchBtn.addEventListener('click', () => {
            clearTimeout(searchDebounceTimer);
            applyFilters();
        });
    }

    if (dateFilter) {
        dateFilter.addEventListener('change', applyFilters);
    }

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            clearTimeout(searchDebounceTimer);
            if (searchInput) searchInput.value = '';
            if (dateFilter) {
                dateFilter.value = '';
                dateFilter.setAttribute('value', '');
                const displayInput = dateFilter
                    .closest('.vetcare-date-wrapper')
                    ?.querySelector('.vetcare-date-input');
                if (displayInput) {
                    displayInput.value = '';
                    displayInput.classList.remove('date-invalid');
                }
                dateFilter.classList.remove('date-invalid');
            }
            clearBtn.classList.add('hidden');
            loadClients('', '');
        });
    }

    initLimitDropdown();
    initPaginationButtons();
    initDeleteModal();

    const pendingMessage = sessionStorage.getItem('clientFlashMessage');
    if (pendingMessage) {
        sessionStorage.removeItem('clientFlashMessage');
        const messageBox = document.getElementById('messageBox');
        showAlert(messageBox, pendingMessage, 'success');
    }

    loadClients('', '');
}

function initLimitDropdown() {
    const limitDropdown = document.getElementById('limitDropdown');
    const limitTrigger = document.getElementById('limitTrigger');
    const limitMenu = document.getElementById('limitMenu');
    const limitLabel = document.getElementById('limitLabel');

    if (!limitDropdown || !limitTrigger || !limitMenu || !limitLabel) return;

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

            limitMenu.querySelectorAll('.custom-select-option').forEach((opt) => opt.classList.remove('selected'));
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

function initPaginationButtons() {
    document.getElementById('prevBtn')?.addEventListener('click', () => {
        if (currentPage > 1) {
            currentPage--;
            renderClientsTable();
        }
    });

    document.getElementById('nextBtn')?.addEventListener('click', () => {
        const totalPages = Math.ceil(allClientsData.length / itemsPerPage);
        if (currentPage < totalPages) {
            currentPage++;
            renderClientsTable();
        }
    });
}

function initDeleteModal() {
    const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
    const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
    const deleteModal = document.getElementById('deleteModal');

    confirmDeleteBtn?.addEventListener('click', async () => {
        if (!clientIdToDelete) return;
        await executeDeleteClient(clientIdToDelete);
        closeDeleteModal();
    });

    cancelDeleteBtn?.addEventListener('click', closeDeleteModal);

    deleteModal?.addEventListener('click', (e) => {
        if (e.target === deleteModal) {
            closeDeleteModal();
        }
    });
}

async function loadClients(query = '', date = '') {
    const tableBody = document.getElementById('clientsTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '<tr><td colspan="8" class="loading">Cargando...</td></tr>';

    try {
        const params = new URLSearchParams();
        if (query) params.set('q', query);
        if (date) params.set('date', date);
        const qs = params.toString();
        const url = qs ? `${API_URL}?${qs}` : API_URL;

        const response = await fetch(url);
        const json = await response.json().catch(() => ({}));

        if (response.ok && json.ok && Array.isArray(json.data)) {
            let rows = json.data;
            if (date) {
                rows = rows.filter((c) => toIsoDate(c.created_at) === date);
            }

            allClientsData = rows.slice().sort((a, b) =>
                new Date(b.created_at) - new Date(a.created_at) || b.id - a.id
            );
            currentPage = 1;
            renderClientsTable();
        } else {
            allClientsData = [];
            renderClientsTable(json.message || 'No se pudieron cargar los clientes.');
        }
    } catch (error) {
        console.error('Error al cargar clientes:', error);
        tableBody.innerHTML = '<tr><td colspan="8" class="text-center text-danger">Error al conectar con el servidor.</td></tr>';
    }
}

function renderClientsTable(errorMessage = null) {
    const tableBody = document.getElementById('clientsTableBody');
    const pageInfo = document.getElementById('pageInfo');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');

    if (!tableBody) return;

    if (allClientsData.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="8" class="text-center">${escapeHtml(errorMessage || 'No hay clientes registrados que coincidan con el filtro.')}</td></tr>`;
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
        const fullName = `${client.first_name || ''} ${client.last_name || ''}`.trim();
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="nowrap-cell">${escapeHtml(formatDate(client.created_at))}</td>
            <td class="nowrap-cell">${escapeHtml(client.document_number)}</td>
            <td>${escapeHtml(fullName)}</td>
            <td class="nowrap-cell">${escapeHtml(client.phone)}</td>
            <td>${escapeHtml(client.email || '-')}</td>
            <td class="nowrap-cell">${escapeHtml(client.city)}</td>
            <td class="text-center"><strong>${Number(client.total_pets) || 0}</strong></td>
            <td class="actions-cell">
                <a href="/form.html?id=${encodeURIComponent(client.id)}" class="btn-edit">Editar</a>
                <button type="button" class="btn-delete" onclick="openDeleteModal(${Number(client.id)}, '${escapeHtml(fullName)}')">Eliminar</button>
            </td>
        `;
        tableBody.appendChild(tr);
    });

    if (pageInfo) {
        pageInfo.innerHTML = `Pág ${currentPage} de ${totalPages} <span class="hide-mobile">(Total: ${allClientsData.length})</span>`;
    }
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
}

window.openDeleteModal = function (id, name) {
    clientIdToDelete = id;
    const deleteModal = document.getElementById('deleteModal');
    const deleteClientName = document.getElementById('deleteClientName');
    if (deleteClientName) deleteClientName.textContent = name || 'este cliente';
    if (deleteModal) deleteModal.classList.remove('hidden');
};

function closeDeleteModal() {
    clientIdToDelete = null;
    const deleteModal = document.getElementById('deleteModal');
    if (deleteModal) deleteModal.classList.add('hidden');
}

async function executeDeleteClient(id) {
    const messageBox = document.getElementById('messageBox');
    try {
        const response = await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
        const json = await response.json().catch(() => ({}));

        if (response.ok && json.ok) {
            showAlert(messageBox, json.message || 'Cliente eliminado correctamente.', 'success');
            const query = document.getElementById('searchInput')?.value.trim() || '';
            const dateVal = document.getElementById('dateFilter')?.value || '';
            loadClients(query, dateVal);
        } else {
            showAlert(messageBox, json.message || 'No se pudo eliminar el cliente.', 'error');
        }
    } catch (error) {
        console.error('Error al eliminar cliente:', error);
        showAlert(messageBox, 'Error de conexión al intentar eliminar el cliente.', 'error');
    }
}

// ---------------------------------------------------------------------
// Lógica del formulario de crear / editar cliente (form.html)
// ---------------------------------------------------------------------
function initClientFormPage() {
    const params = new URLSearchParams(window.location.search);
    const clientId = params.get('id');
    const form = document.getElementById('clientForm');
    const pageTitle = document.getElementById('pageTitle');
    const docInput = document.getElementById('document_number');

    const confirmDocModal = document.getElementById('confirmDocModal');
    const confirmDocBtn = document.getElementById('confirmDocBtn');
    const cancelDocBtn = document.getElementById('cancelDocBtn');

    if (clientId) {
        if (pageTitle) pageTitle.textContent = 'Editar Cliente';
        if (docInput) {
            docInput.disabled = true;
            docInput.readOnly = true;
        }
        loadClientForEdit(clientId);
    }

    form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        await handleClientFormSubmit(clientId);
    });

    confirmDocBtn?.addEventListener('click', async () => {
        if (!pendingClientPayload) return;
        const payloadToSave = pendingClientPayload;
        closeConfirmDocModal();
        await saveClientRequest(null, payloadToSave);
    });

    cancelDocBtn?.addEventListener('click', closeConfirmDocModal);

    confirmDocModal?.addEventListener('click', (e) => {
        if (e.target === confirmDocModal) {
            closeConfirmDocModal();
        }
    });
}

function openConfirmDocModal(documentNumber, payload) {
    pendingClientPayload = payload;
    const modal = document.getElementById('confirmDocModal');
    const docValueEl = document.getElementById('confirmDocValue');
    if (docValueEl) docValueEl.textContent = documentNumber;
    if (modal) modal.classList.remove('hidden');
}

function closeConfirmDocModal() {
    pendingClientPayload = null;
    const modal = document.getElementById('confirmDocModal');
    if (modal) modal.classList.add('hidden');
}

async function loadClientForEdit(id) {
    const errorBox = document.getElementById('errorBox');
    try {
        const response = await fetch(`${API_URL}/${id}`);
        const json = await response.json().catch(() => ({}));

        if (!response.ok || !json.ok || !json.data) {
            showAlert(errorBox, json.message || 'No se pudo cargar la información del cliente.', 'error');
            return;
        }

        const c = json.data;
        setValue('document_number', c.document_number);
        setValue('first_name', c.first_name);
        setValue('last_name', c.last_name);
        setValue('phone', c.phone);
        setValue('email', c.email || '');
        setValue('address', c.address || '');
        setValue('city', c.city);
    } catch (error) {
        console.error('Error al cargar cliente para editar:', error);
        showAlert(errorBox, 'Error de conexión al cargar los datos del cliente.', 'error');
    }
}

async function handleClientFormSubmit(clientId) {
    const errorBox = document.getElementById('errorBox');
    errorBox?.classList.add('hidden');

    const payload = {
        document_number: getValue('document_number'),
        first_name: getValue('first_name'),
        last_name: getValue('last_name'),
        phone: getValue('phone'),
        email: getValue('email'),
        address: getValue('address'),
        city: getValue('city'),
    };

    if ((!clientId && !payload.document_number) || !payload.first_name || !payload.last_name || !payload.phone || !payload.city) {
        showAlert(errorBox, 'Por favor completa los campos obligatorios (documento, nombres, apellidos, teléfono y ciudad).', 'error');
        return;
    }

    if (!clientId) {
        openConfirmDocModal(payload.document_number, payload);
        return;
    }

    await saveClientRequest(clientId, payload);
}

async function saveClientRequest(clientId, payload) {
    const errorBox = document.getElementById('errorBox');
    const url = clientId ? `${API_URL}/${clientId}` : API_URL;
    const method = clientId ? 'PUT' : 'POST';

    try {
        const response = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        const json = await response.json().catch(() => ({}));

        if (response.ok && json.ok) {
            sessionStorage.setItem(
                'clientFlashMessage',
                clientId ? 'Cliente actualizado correctamente.' : 'Cliente creado correctamente.'
            );
            window.location.href = '/index.html';
        } else {
            showAlert(errorBox, json.message || 'No se pudo guardar el cliente.', 'error');
        }
    } catch (error) {
        console.error('Error al guardar cliente:', error);
        showAlert(errorBox, 'Error de conexión al guardar los datos del cliente.', 'error');
    }
}

function getValue(id) {
    return document.getElementById(id)?.value.trim() || '';
}

function setValue(id, val) {
    const el = document.getElementById(id);
    if (el) el.value = val ?? '';
}

function showAlert(box, message, type = 'error', durationMs = 1000) {
    if (!box) return;
    if (alertTimeoutId) {
        clearTimeout(alertTimeoutId);
        alertTimeoutId = null;
    }

    box.textContent = message;
    box.className = `alert ${type === 'success' ? 'alert-success' : 'alert-error'}`;
    box.classList.remove('hidden');

    if (type === 'success' && durationMs > 0) {
        alertTimeoutId = setTimeout(() => {
            box.classList.add('hidden');
            alertTimeoutId = null;
        }, durationMs);
    }
}