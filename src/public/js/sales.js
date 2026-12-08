const API_SALES_URL = '/api/sales';
const API_CLIENTS_URL = '/api/clients';
const API_PRODUCTS_URL = '/api/products';

let productsCache = [];
let saleIdToDelete = null;
let productRowCounter = 0;

// VARIABLES PARA PAGINACIÓN DE VENTAS
let allSalesData = [];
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

    const salesTableBody = document.getElementById('salesTableBody');
    const saleForm = document.getElementById('saleForm');

    // ==========================================
    // LÓGICA: LISTADO DE VENTAS (sales.html)
    // ==========================================
    if (salesTableBody) {
        loadSales();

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

        // Buscador
        if (searchBtn && searchInput) {
            searchBtn.addEventListener('click', () => {
                const query = searchInput.value.trim();
                if (query) {
                    loadSales(query);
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
                loadSales();
                clearBtn.classList.add('hidden');
            });
        }

        // Selector personalizado de cantidad de registros
        if (limitDropdown && limitTrigger && limitMenu && limitLabel) {
            limitTrigger.addEventListener('click', (e) => {
                e.stopPropagation();
                const isOpen = !limitMenu.classList.contains('hidden');
                closeAllCustomSelects(isOpen ? null : 'limitDropdown');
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

                    renderSalesTable();
                });
            });

            document.addEventListener('click', () => {
                closeAllCustomSelects();
            });
        }

        // Botón Anterior
        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                if (currentPage > 1) {
                    currentPage--;
                    renderSalesTable();
                }
            });
        }

        // Botón Siguiente
        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                const totalPages = Math.ceil(allSalesData.length / itemsPerPage);
                if (currentPage < totalPages) {
                    currentPage++;
                    renderSalesTable();
                }
            });
        }

        // Modal de Eliminación
        const deleteModal = document.getElementById('deleteModal');
        document.getElementById('cancelDeleteBtn')?.addEventListener('click', () => {
            deleteModal?.classList.add('hidden');
            saleIdToDelete = null;
        });

        document.getElementById('confirmDeleteBtn')?.addEventListener('click', async () => {
            if (!saleIdToDelete) return;
            deleteModal?.classList.add('hidden');
            try {
                const response = await fetch(`${API_SALES_URL}/${saleIdToDelete}`, { method: 'DELETE' });
                const json = await response.json().catch(() => ({}));
                if (response.ok) {
                    showMessage(json.message || 'Venta y detalle anulado correctamente', 'success');
                    loadSales();
                } else {
                    showMessage(json.message || 'Error al eliminar la venta', 'error');
                }
            } catch (error) {
                showMessage('Error de conexión', 'error');
            } finally {
                saleIdToDelete = null;
            }
        });
    }

    // ==========================================
    // LÓGICA: FORMULARIO DE VENTA (form-sale.html)
    // ==========================================
    if (saleForm) {
        initPaymentDropdown();
        initSaleForm();

        document.getElementById('addProductBtn')?.addEventListener('click', addProductRow);

        // Delegación para abrir/cerrar y seleccionar opciones en combos de productos
        const detailsBody = document.getElementById('detailsBody');
        detailsBody?.addEventListener('click', (e) => {
            const optionEl = e.target.closest('.custom-select-option');
            if (optionEl) {
                e.stopPropagation();
                const dropdown = optionEl.closest('.custom-select');
                const row = optionEl.closest('.product-row');
                const menu = dropdown?.querySelector('.custom-select-menu');
                const trigger = dropdown?.querySelector('.custom-select-trigger');
                const label = dropdown?.querySelector('.custom-select-label');

                const value = optionEl.dataset.value || '';
                const price = parseFloat(optionEl.dataset.price) || 0;
                const text = optionEl.textContent.trim();

                if (label) label.textContent = text;
                if (row) {
                    const prodIdInput = row.querySelector('.prod-id');
                    const priceInput = row.querySelector('.prod-price');
                    const qtyInput = row.querySelector('.prod-qty');
                    const subtotalInput = row.querySelector('.prod-subtotal');

                    if (prodIdInput) prodIdInput.value = value;
                    if (priceInput) priceInput.value = price;

                    const qty = parseInt(qtyInput?.value, 10) || 0;
                    if (subtotalInput) subtotalInput.value = price * qty;
                    calculateTotalSale();
                }

                menu?.querySelectorAll('.custom-select-option').forEach((opt) => {
                    opt.classList.remove('selected');
                });
                optionEl.classList.add('selected');

                menu?.classList.add('hidden');
                dropdown?.classList.remove('open');
                trigger?.setAttribute('aria-expanded', 'false');
                return;
            }

            const triggerEl = e.target.closest('.custom-select-trigger');
            if (triggerEl) {
                e.stopPropagation();
                const dropdown = triggerEl.closest('.custom-select');
                const menu = dropdown?.querySelector('.custom-select-menu');
                if (!dropdown || !menu) return;

                const isOpen = !menu.classList.contains('hidden');
                closeAllCustomSelects(isOpen ? null : dropdown.id);
                menu.classList.toggle('hidden', isOpen);
                dropdown.classList.toggle('open', !isOpen);
                triggerEl.setAttribute('aria-expanded', String(!isOpen));
            }
        });

        saleForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await saveSale();
        });

        document.addEventListener('click', (e) => {
            if (!e.target.closest('.custom-select')) {
                closeAllCustomSelects();
            }
        });
    }
});

// --- UTILIDADES PARA COMBOS PERSONALIZADOS ---
function closeAllCustomSelects(exceptId = null) {
    document.querySelectorAll('.custom-select').forEach((dropdown) => {
        if (exceptId && dropdown.id === exceptId) return;
        const menu = dropdown.querySelector('.custom-select-menu');
        const trigger = dropdown.querySelector('.custom-select-trigger');
        menu?.classList.add('hidden');
        dropdown.classList.remove('open');
        trigger?.setAttribute('aria-expanded', 'false');
    });
}

function bindCustomDropdown({ dropdownId, triggerId, menuId, labelId, hiddenInputId, onSelect }) {
    const dropdown = document.getElementById(dropdownId);
    const trigger = document.getElementById(triggerId);
    const menu = document.getElementById(menuId);
    const label = document.getElementById(labelId);
    const hiddenInput = hiddenInputId ? document.getElementById(hiddenInputId) : null;

    if (!dropdown || !trigger || !menu || !label) return;

    trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = !menu.classList.contains('hidden');
        closeAllCustomSelects(isOpen ? null : dropdownId);
        menu.classList.toggle('hidden', isOpen);
        dropdown.classList.toggle('open', !isOpen);
        trigger.setAttribute('aria-expanded', String(!isOpen));
    });

    menu.querySelectorAll('.custom-select-option').forEach((option) => {
        option.addEventListener('click', (e) => {
            e.stopPropagation();
            const value = option.dataset.value || '';
            const text = option.textContent.trim();

            if (hiddenInput) hiddenInput.value = value;
            label.textContent = text;

            menu.querySelectorAll('.custom-select-option').forEach((opt) => {
                opt.classList.remove('selected');
            });
            option.classList.add('selected');

            menu.classList.add('hidden');
            dropdown.classList.remove('open');
            trigger.setAttribute('aria-expanded', 'false');

            if (typeof onSelect === 'function') {
                onSelect(option);
            }
        });
    });
}

function initPaymentDropdown() {
    bindCustomDropdown({
        dropdownId: 'paymentDropdown',
        triggerId: 'payment_method_trigger',
        menuId: 'paymentMenu',
        labelId: 'paymentLabel',
        hiddenInputId: 'payment_method'
    });
}

// --- FUNCIONES DEL LISTADO Y PAGINACIÓN ---
async function loadSales(query = '') {
    const tbody = document.getElementById('salesTableBody');
    tbody.innerHTML = '<tr><td colspan="7" class="loading">Cargando...</td></tr>';
    try {
        const url = query ? `${API_SALES_URL}?q=${encodeURIComponent(query)}` : API_SALES_URL;
        const res = await fetch(url);
        const json = await res.json();

        if (res.ok && json.ok && Array.isArray(json.data) && json.data.length > 0) {
            allSalesData = json.data;
            currentPage = 1;
            renderSalesTable();
        } else {
            allSalesData = [];
            renderSalesTable();
        }
    } catch (error) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-danger">Error de conexión con el servidor.</td></tr>';
    }
}

function renderSalesTable() {
    const tbody = document.getElementById('salesTableBody');
    const pageInfo = document.getElementById('pageInfo');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');

    if (allSalesData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center">No hay ventas registradas.</td></tr>';
        if (pageInfo) pageInfo.textContent = '0 resultados';
        if (prevBtn) prevBtn.disabled = true;
        if (nextBtn) nextBtn.disabled = true;
        return;
    }

    const totalPages = Math.ceil(allSalesData.length / itemsPerPage);
    if (currentPage > totalPages) currentPage = totalPages;

    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const salesToShow = allSalesData.slice(startIndex, endIndex);

    tbody.innerHTML = '';
    salesToShow.forEach((s) => {
        const dateStr = s.sold_at ? new Date(s.sold_at).toLocaleDateString('es-CO') : '-';
        const totalFormated = (Number(s.total_amount) || 0).toLocaleString('es-CO');
        tbody.innerHTML += `
            <tr>
                <td>${escapeHtml(dateStr)}</td>
                <td>${escapeHtml(s.client_name)}</td>
                <td>${escapeHtml(s.document_number)}</td>
                <td>${escapeHtml(s.payment_method)}</td>
                <td>${Number(s.total_products) || 0}</td>
                <td>$${escapeHtml(totalFormated)}</td>
                <td class="actions">
                    <button type="button" onclick="confirmDeleteSale(${Number(s.id)})" class="btn-delete">Anular</button>
                </td>
            </tr>
        `;
    });

    if (pageInfo) {
        pageInfo.innerHTML = `Pág ${currentPage} de ${totalPages} <span class="hide-mobile">(Total: ${allSalesData.length})</span>`;
    }
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
}

function confirmDeleteSale(id) {
    saleIdToDelete = id;
    document.getElementById('deleteModal')?.classList.remove('hidden');
}

// --- FUNCIONES DEL FORMULARIO DE NUEVA VENTA ---
async function initSaleForm() {
    const clientMenu = document.getElementById('clientMenu');
    const clientLabel = document.getElementById('clientLabel');

    try {
        const resClient = await fetch(API_CLIENTS_URL);
        const jsonClient = await resClient.json();
        if (clientMenu && clientLabel) {
            clientMenu.innerHTML = '';
            clientLabel.textContent = 'Seleccione un cliente...';
            if (jsonClient.ok && Array.isArray(jsonClient.data)) {
                jsonClient.data.forEach((c) => {
                    const name = c.full_name || `${c.first_name} ${c.last_name}`;
                    const li = document.createElement('li');
                    li.className = 'custom-select-option';
                    li.dataset.value = c.id;
                    li.textContent = `${c.document_number} - ${name}`;
                    clientMenu.appendChild(li);
                });
            }
            bindCustomDropdown({
                dropdownId: 'clientDropdown',
                triggerId: 'client_id_trigger',
                menuId: 'clientMenu',
                labelId: 'clientLabel',
                hiddenInputId: 'client_id'
            });
        }
    } catch (e) {
        if (clientLabel) clientLabel.textContent = 'Error al cargar clientes';
        console.error('Error al cargar clientes');
    }

    try {
        const resProd = await fetch(API_PRODUCTS_URL);
        const jsonProd = await resProd.json();
        if (resProd.ok && jsonProd.ok && Array.isArray(jsonProd.data)) {
            productsCache = jsonProd.data;
        } else {
            productsCache = [];
            showError('No se pudieron cargar los productos desde la base de datos.');
        }
    } catch (e) {
        console.error('Error al cargar productos:', e);
        productsCache = [];
        showError('Error de conexión al consultar los productos.');
    }

    addProductRow();
}

function addProductRow() {
    const tbody = document.getElementById('detailsBody');
    if (!tbody) return;

    productRowCounter += 1;
    const rowDropdownId = `prodDropdown_${productRowCounter}`;
    const rowTriggerId = `prodTrigger_${productRowCounter}`;
    const rowMenuId = `prodMenu_${productRowCounter}`;
    const rowLabelId = `prodLabel_${productRowCounter}`;

    const tr = document.createElement('tr');
    tr.className = 'product-row';

    let optionsHtml = '';
    if (productsCache.length > 0) {
        productsCache.forEach((p) => {
            optionsHtml += `<li class="custom-select-option" data-value="${escapeHtml(p.id)}" data-price="${Number(p.sale_price) || 0}">${escapeHtml(p.name)}</li>`;
        });
    } else {
        optionsHtml = `<li class="custom-select-option" data-value="" data-price="0">Sin productos disponibles</li>`;
    }

    tr.innerHTML = `
        <td>
            <input type="hidden" class="prod-id" value="">
            <div class="custom-select form-custom-select" id="${rowDropdownId}">
                <button type="button" class="custom-select-trigger" id="${rowTriggerId}" aria-expanded="false">
                    <span class="custom-select-label" id="${rowLabelId}">Seleccione...</span>
                    <span class="arrow">▼</span>
                </button>
                <ul class="custom-select-menu hidden" id="${rowMenuId}" role="listbox">${optionsHtml}</ul>
            </div>
        </td>
        <td><input type="number" class="prod-price" readonly value="0"></td>
        <td><input type="number" class="prod-qty" min="1" value="1" required></td>
        <td><input type="number" class="prod-subtotal" readonly value="0"></td>
        <td><button type="button" class="btn-delete btn-remove-row">X</button></td>
    `;

    const priceInput = tr.querySelector('.prod-price');
    const qtyInput = tr.querySelector('.prod-qty');
    const subtotalInput = tr.querySelector('.prod-subtotal');

    qtyInput.addEventListener('input', updateSubtotal);

    function updateSubtotal() {
        const p = parseFloat(priceInput.value) || 0;
        const q = parseInt(qtyInput.value, 10) || 0;
        subtotalInput.value = p * q;
        calculateTotalSale();
    }

    tr.querySelector('.btn-remove-row').addEventListener('click', () => {
        tr.remove();
        calculateTotalSale();
    });

    tbody.appendChild(tr);
}

function calculateTotalSale() {
    let total = 0;
    document.querySelectorAll('.prod-subtotal').forEach((input) => {
        total += parseFloat(input.value) || 0;
    });
    const saleTotalEl = document.getElementById('saleTotal');
    if (saleTotalEl) saleTotalEl.textContent = total.toLocaleString('es-CO');
}

async function saveSale() {
    const errorAlert = document.getElementById('errorAlert');
    errorAlert?.classList.add('hidden');

    const clientId = parseInt(document.getElementById('client_id').value, 10);
    const paymentMethod = document.getElementById('payment_method').value.trim();
    const rows = document.querySelectorAll('.product-row');

    if (!Number.isInteger(clientId) || clientId <= 0 || !paymentMethod) {
        return showError('Seleccione cliente y método de pago.');
    }
    if (rows.length === 0) {
        return showError('Debe agregar al menos un producto a la venta.');
    }

    const items = [];
    let hasError = false;

    rows.forEach((row) => {
        const prodId = parseInt(row.querySelector('.prod-id').value, 10);
        const price = parseFloat(row.querySelector('.prod-price').value);
        const qty = parseInt(row.querySelector('.prod-qty').value, 10);

        if (!Number.isInteger(prodId) || prodId <= 0 || !Number.isInteger(qty) || qty <= 0 || !Number.isFinite(price) || price < 0) {
            hasError = true;
            return;
        }

        items.push({
            product_id: prodId,
            unit_price: price,
            quantity: qty
        });
    });

    if (hasError || items.length === 0) {
        return showError('Complete todos los productos y cantidades válidas (mayores a 0).');
    }

    const payload = {
        client_id: clientId,
        payment_method: paymentMethod,
        items
    };

    const saveBtn = document.getElementById('saveBtn');
    if (saveBtn) saveBtn.disabled = true;

    try {
        const response = await fetch(API_SALES_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const json = await response.json().catch(() => ({}));
        if (response.ok) {
            window.location.href = 'sales.html';
        } else {
            showError(json.message || 'Error al guardar la venta');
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