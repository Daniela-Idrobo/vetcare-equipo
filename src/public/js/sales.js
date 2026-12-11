// =====================================================================
//  VetCare - Equipo 5 (Frontend Módulo de Ventas)
//  Maneja el listado de ventas (sales.html) con búsqueda por cliente
//  o documento y filtro por fecha, y el formulario de nueva venta con
//  selectores personalizados .custom-select, precio unitario
//  bloqueado según producto elegido, mensajes de error individuales y
//  autoocultamiento de mensajes de éxito.
// =====================================================================

(function () {
    const API_SALES_URL = '/api/sales';
    const API_CLIENTS_URL = '/api/clients';
    const API_PRODUCTS_URL = '/api/products';

    let allSalesData = [];
    let availableProducts = [];
    let currentPage = 1;
    let itemsPerPage = 1000;
    let saleIdToCancel = null;
    let searchDebounceTimer = null;
    let saleAlertTimeoutId = null;

    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function parseLocalDate(rawDate) {
        if (!rawDate) return null;
        if (rawDate instanceof Date) {
            return Number.isNaN(rawDate.getTime()) ? null : rawDate;
        }
        const str = String(rawDate).trim();
        const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
        if (dateOnlyMatch) {
            const y = Number(dateOnlyMatch[1]);
            const m = Number(dateOnlyMatch[2]) - 1;
            const d = Number(dateOnlyMatch[3]);
            const localDate = new Date(y, m, d);
            return Number.isNaN(localDate.getTime()) ? null : localDate;
        }
        const parsed = new Date(str);
        return Number.isNaN(parsed.getTime()) ? null : parsed;
    }

    function toIsoDate(rawDate) {
        const d = parseLocalDate(rawDate);
        if (!d) return '';
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function formatDate(rawDate) {
        const d = parseLocalDate(rawDate);
        if (!d) return '-';
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        return `${day}/${month}/${year}`;
    }

    function formatMoney(amount) {
        const num = Number(amount);
        return Number.isFinite(num) ? `$${num.toLocaleString('es-CO')}` : '$0';
    }

    function formatNumberPlain(amount) {
        const num = Number(amount);
        return Number.isFinite(num)
            ? num.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : '0.00';
    }

    document.addEventListener('DOMContentLoaded', () => {
        initMobileMenu();

        const isSalesList = document.getElementById('salesTableBody') !== null;
        const isSaleForm = document.getElementById('saleForm') !== null;

        if (isSalesList) {
            initSalesListPage();
        }

        if (isSaleForm) {
            initSaleFormPage();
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
    // Historial de ventas (sales.html)
    // ---------------------------------------------------------------------
    function initSalesListPage() {
        const searchInput = document.getElementById('searchInput');
        const searchBtn = document.getElementById('searchBtn');
        const clearBtn = document.getElementById('clearSearchBtn');
        const dateFilter = document.getElementById('dateFilter');

        function applySalesFilters() {
            const query = searchInput?.value.trim() || '';
            const dateVal = dateFilter?.value || '';

            loadSales(query, dateVal);

            if (query || dateVal) {
                clearBtn?.classList.remove('hidden');
            } else {
                clearBtn?.classList.add('hidden');
            }
        }

        if (searchInput) {
            searchInput.addEventListener('input', () => {
                clearTimeout(searchDebounceTimer);
                searchDebounceTimer = setTimeout(applySalesFilters, 200);
            });

            searchInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    clearTimeout(searchDebounceTimer);
                    applySalesFilters();
                }
            });
        }

        if (searchBtn) {
            searchBtn.addEventListener('click', () => {
                clearTimeout(searchDebounceTimer);
                applySalesFilters();
            });
        }

        if (dateFilter) {
            dateFilter.addEventListener('change', applySalesFilters);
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
                loadSales('', '');
            });
        }

        initLimitDropdown();
        initPaginationButtons();
        initCancelSaleModal();

        const pendingMessage = sessionStorage.getItem('saleFlashMessage');
        if (pendingMessage) {
            sessionStorage.removeItem('saleFlashMessage');
            const messageBox = document.getElementById('messageBox');
            showSaleAlert(messageBox, pendingMessage, 'success');
        }

        loadSales('', '');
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
            closeAllCustomSelects();
            if (!isOpen) {
                limitMenu.classList.remove('hidden');
                limitDropdown.classList.add('open');
                limitTrigger.setAttribute('aria-expanded', 'true');
            }
        });

        limitMenu.querySelectorAll('.custom-select-option').forEach((option) => {
            option.addEventListener('click', (e) => {
                e.stopPropagation();
                itemsPerPage = parseInt(option.dataset.value, 10) || 1000;
                currentPage = 1;
                limitLabel.textContent = option.textContent.trim();

                limitMenu.querySelectorAll('.custom-select-option').forEach((opt) => opt.classList.remove('selected'));
                option.classList.add('selected');

                closeAllCustomSelects();
                renderSalesTable();
            });
        });

        document.addEventListener('click', closeAllCustomSelects);
    }

    function initPaginationButtons() {
        document.getElementById('prevBtn')?.addEventListener('click', () => {
            if (currentPage > 1) {
                currentPage--;
                renderSalesTable();
            }
        });

        document.getElementById('nextBtn')?.addEventListener('click', () => {
            const totalPages = Math.ceil(allSalesData.length / itemsPerPage);
            if (currentPage < totalPages) {
                currentPage++;
                renderSalesTable();
            }
        });
    }

    function initCancelSaleModal() {
        const confirmCancelBtn = document.getElementById('confirmCancelBtn');
        const closeCancelBtn = document.getElementById('closeCancelBtn');
        const cancelModal = document.getElementById('cancelModal');

        confirmCancelBtn?.addEventListener('click', async () => {
            if (!saleIdToCancel) return;
            await executeCancelSale(saleIdToCancel);
            closeCancelModal();
        });

        closeCancelBtn?.addEventListener('click', closeCancelModal);

        cancelModal?.addEventListener('click', (e) => {
            if (e.target === cancelModal) {
                closeCancelModal();
            }
        });
    }

    async function loadSales(query = '', date = '') {
        const tableBody = document.getElementById('salesTableBody');
        if (!tableBody) return;

        tableBody.innerHTML = '<tr><td colspan="7" class="loading">Cargando...</td></tr>';

        try {
            const params = new URLSearchParams();
            if (query) params.set('q', query);
            if (date) params.set('date', date);
            const qs = params.toString();
            const url = qs ? `${API_SALES_URL}?${qs}` : API_SALES_URL;

            const response = await fetch(url);
            const json = await response.json().catch(() => ({}));

            if (response.ok && json.ok && Array.isArray(json.data)) {
                let rows = json.data;
                if (date) {
                    rows = rows.filter((s) => toIsoDate(s.sold_at) === date);
                }

                const cleanQ = query.trim().toLowerCase();
                if (cleanQ) {
                    rows = rows.filter((s) => {
                        const clientMatch = String(s.client_name ?? '').toLowerCase().includes(cleanQ);
                        const docMatch = String(s.document_number ?? '').toLowerCase().includes(cleanQ);
                        const payMatch = String(s.payment_method ?? '').toLowerCase().includes(cleanQ);
                        return clientMatch || docMatch || payMatch;
                    });
                }

                allSalesData = rows;
                currentPage = 1;
                renderSalesTable();
            } else {
                allSalesData = [];
                renderSalesTable(json.message || 'No se pudieron cargar las ventas.');
            }
        } catch (error) {
            console.error('Error al cargar ventas:', error);
            allSalesData = [];
            renderSalesTable('Error al conectar con el servidor.');
        }
    }

    function renderSalesTable(errorMessage = null) {
        const tableBody = document.getElementById('salesTableBody');
        const pageInfo = document.getElementById('pageInfo');
        const prevBtn = document.getElementById('prevBtn');
        const nextBtn = document.getElementById('nextBtn');

        if (!tableBody) return;

        if (allSalesData.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="7" class="text-center">${escapeHtml(errorMessage || 'No hay ventas registradas que coincidan con el filtro.')}</td></tr>`;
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

        tableBody.innerHTML = '';

        salesToShow.forEach((sale) => {
            const saleId = Number(sale.id) || 0;
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td class="nowrap-cell">${escapeHtml(formatDate(sale.sold_at))}</td>
                <td>${escapeHtml(sale.client_name)}</td>
                <td class="nowrap-cell">${escapeHtml(sale.document_number)}</td>
                <td class="nowrap-cell">${escapeHtml(sale.payment_method)}</td>
                <td class="center-col">${Number(sale.total_products) || 0}</td>
                <td class="num-col"><strong>${escapeHtml(formatMoney(sale.total_amount))}</strong></td>
                <td class="actions-cell">
                    <button type="button" class="btn-delete" onclick="openCancelSaleModal(${saleId})">Anular</button>
                </td>
            `;
            tableBody.appendChild(tr);
        });

        if (pageInfo) {
            pageInfo.innerHTML = `Pág ${currentPage} de ${totalPages} <span class="hide-mobile">(Total: ${allSalesData.length})</span>`;
        }
        if (prevBtn) prevBtn.disabled = currentPage <= 1;
        if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
    }

    window.openCancelSaleModal = function (id) {
        saleIdToCancel = id;
        const cancelModal = document.getElementById('cancelModal');
        if (cancelModal) cancelModal.classList.remove('hidden');
    };

    function closeCancelModal() {
        saleIdToCancel = null;
        const cancelModal = document.getElementById('cancelModal');
        if (cancelModal) cancelModal.classList.add('hidden');
    }

    async function executeCancelSale(id) {
        const messageBox = document.getElementById('messageBox');
        try {
            const response = await fetch(`${API_SALES_URL}/${id}`, { method: 'DELETE' });
            const json = await response.json().catch(() => ({}));

            if (response.ok && json.ok) {
                showSaleAlert(messageBox, json.message || 'Venta anulada correctamente.', 'success');
                const query = document.getElementById('searchInput')?.value.trim() || '';
                const dateVal = document.getElementById('dateFilter')?.value || '';
                loadSales(query, dateVal);
            } else {
                showSaleAlert(messageBox, json.message || 'No se pudo anular la venta.', 'error');
            }
        } catch (error) {
            console.error('Error al anular venta:', error);
            showSaleAlert(messageBox, 'Error de conexión al intentar anular la venta.', 'error');
        }
    }

    // ---------------------------------------------------------------------
    // Formulario de nueva venta (form-sale.html)
    // ---------------------------------------------------------------------
    function closeAllCustomSelects(exceptDropdown = null) {
        document.querySelectorAll('.custom-select').forEach((dropdown) => {
            if (dropdown === exceptDropdown) return;
            dropdown.classList.remove('open');
            dropdown.querySelector('.custom-select-menu')?.classList.add('hidden');
            dropdown.querySelector('.custom-select-trigger')?.setAttribute('aria-expanded', 'false');
        });
    }

    async function initSaleFormPage() {
        initPaymentDropdown();
        await Promise.all([loadClientsDropdown(), loadProductsCatalog()]);

        const addProductBtn = document.getElementById('addProductBtn');
        const saleForm = document.getElementById('saleForm');

        addProductBtn?.addEventListener('click', () => addSaleItemRow());

        addSaleItemRow();

        saleForm?.addEventListener('submit', async (e) => {
            e.preventDefault();
            await handleCreateSaleSubmit();
        });

        document.addEventListener('click', () => closeAllCustomSelects());
    }

    function initPaymentDropdown() {
        const dropdown = document.getElementById('paymentDropdown');
        const trigger = document.getElementById('payment_method_trigger');
        const menu = document.getElementById('paymentMenu');
        const label = document.getElementById('paymentLabel');
        const hiddenInput = document.getElementById('payment_method');

        if (!dropdown || !trigger || !menu || !label || !hiddenInput) return;

        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            const willOpen = menu.classList.contains('hidden');
            closeAllCustomSelects(dropdown);
            if (willOpen) {
                menu.classList.remove('hidden');
                dropdown.classList.add('open');
                trigger.setAttribute('aria-expanded', 'true');
            }
        });

        menu.querySelectorAll('.custom-select-option').forEach((option) => {
            option.addEventListener('click', (e) => {
                e.stopPropagation();
                const value = option.dataset.value || '';
                hiddenInput.value = value;
                label.textContent = option.textContent.trim();

                menu.querySelectorAll('.custom-select-option').forEach((opt) => opt.classList.remove('selected'));
                option.classList.add('selected');

                closeAllCustomSelects();
            });
        });
    }

    async function loadClientsDropdown() {
        const dropdown = document.getElementById('clientDropdown');
        const trigger = document.getElementById('client_id_trigger');
        const menu = document.getElementById('clientMenu');
        const label = document.getElementById('clientLabel');
        const hiddenInput = document.getElementById('client_id');
        const errorAlert = document.getElementById('errorAlert');

        if (!dropdown || !trigger || !menu || !label || !hiddenInput) return;

        try {
            const res = await fetch(API_CLIENTS_URL);
            const json = await res.json().catch(() => ({}));

            if (!res.ok || !json.ok || !Array.isArray(json.data)) {
                label.textContent = 'Error al cargar clientes';
                showSaleAlert(errorAlert, json.message || 'No se pudieron cargar los clientes.', 'error');
                return;
            }

            menu.innerHTML = '';

            if (json.data.length === 0) {
                label.textContent = 'Sin clientes registrados';
                return;
            }

            label.textContent = 'Seleccione un cliente...';

            json.data.forEach((c) => {
                const fullName = `${c.first_name || ''} ${c.last_name || ''}`.trim();
                const li = document.createElement('li');
                li.className = 'custom-select-option';
                li.setAttribute('role', 'option');
                li.dataset.value = String(c.id);
                li.textContent = `${fullName} (${c.document_number})`;

                li.addEventListener('click', (e) => {
                    e.stopPropagation();
                    hiddenInput.value = String(c.id);
                    label.textContent = li.textContent;

                    menu.querySelectorAll('.custom-select-option').forEach((opt) => opt.classList.remove('selected'));
                    li.classList.add('selected');

                    closeAllCustomSelects();
                });

                menu.appendChild(li);
            });

            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                const willOpen = menu.classList.contains('hidden');
                closeAllCustomSelects(dropdown);
                if (willOpen) {
                    menu.classList.remove('hidden');
                    dropdown.classList.add('open');
                    trigger.setAttribute('aria-expanded', 'true');
                }
            });
        } catch (error) {
            console.error('Error cargando clientes para venta:', error);
            label.textContent = 'Error de conexión';
            showSaleAlert(errorAlert, 'Error de conexión al cargar los clientes.', 'error');
        }
    }

    async function loadProductsCatalog() {
        const errorAlert = document.getElementById('errorAlert');
        try {
            const res = await fetch(API_PRODUCTS_URL);
            const json = await res.json().catch(() => ({}));
            if (res.ok && json.ok && Array.isArray(json.data)) {
                availableProducts = json.data;
            } else {
                showSaleAlert(errorAlert, json.message || 'No se pudo cargar el catálogo de productos.', 'error');
            }
        } catch (error) {
            console.error('Error cargando productos para venta:', error);
            showSaleAlert(errorAlert, 'Error de conexión al cargar los productos.', 'error');
        }
    }

    function addSaleItemRow() {
        const tbody = document.getElementById('detailsBody');
        if (!tbody) return;

        const tr = document.createElement('tr');
        tr.className = 'sale-item-row';

        const productOptionsHtml = availableProducts
            .map((p) => {
                const price = Number(p.sale_price) || 0;
                return `<li class="custom-select-option" role="option" data-value="${Number(p.id)}" data-price="${price}">${escapeHtml(p.name)} (${escapeHtml(formatMoney(price))})</li>`;
            })
            .join('');

        tr.innerHTML = `
            <td>
                <input type="hidden" class="item-product-id" value="">
                <div class="custom-select form-custom-select item-product-dropdown">
                    <button type="button" class="custom-select-trigger item-product-trigger" aria-expanded="false">
                        <span class="custom-select-label item-product-label">Seleccione producto...</span>
                        <span class="arrow">▼</span>
                    </button>
                    <ul class="custom-select-menu hidden item-product-menu" role="listbox">
                        ${productOptionsHtml}
                    </ul>
                </div>
            </td>
            <td>
                <input type="number" class="item-price readonly-price" value="0" readonly tabindex="-1">
            </td>
            <td>
                <input type="number" class="item-quantity" min="1" step="1" value="1">
            </td>
            <td class="item-subtotal"><strong>$0.00</strong></td>
            <td>
                <button type="button" class="btn-delete remove-item-btn">Quitar</button>
            </td>
        `;

        const productInput = tr.querySelector('.item-product-id');
        const productDropdown = tr.querySelector('.item-product-dropdown');
        const productTrigger = tr.querySelector('.item-product-trigger');
        const productLabel = tr.querySelector('.item-product-label');
        const productMenu = tr.querySelector('.item-product-menu');
        const priceInput = tr.querySelector('.item-price');
        const qtyInput = tr.querySelector('.item-quantity');
        const removeBtn = tr.querySelector('.remove-item-btn');

        productTrigger?.addEventListener('click', (e) => {
            e.stopPropagation();
            const willOpen = productMenu?.classList.contains('hidden');
            closeAllCustomSelects(productDropdown);
            if (willOpen && productMenu && productDropdown) {
                productMenu.classList.remove('hidden');
                productDropdown.classList.add('open');
                productTrigger.setAttribute('aria-expanded', 'true');
            }
        });

        productMenu?.querySelectorAll('.custom-select-option').forEach((option) => {
            option.addEventListener('click', (e) => {
                e.stopPropagation();
                const prodId = option.dataset.value || '';
                const defaultPrice = Number(option.dataset.price);

                if (productInput) productInput.value = prodId;
                if (productLabel) productLabel.textContent = option.textContent.trim();
                if (priceInput && Number.isFinite(defaultPrice) && defaultPrice >= 0) {
                    priceInput.value = String(defaultPrice);
                }

                productMenu.querySelectorAll('.custom-select-option').forEach((opt) => opt.classList.remove('selected'));
                option.classList.add('selected');

                closeAllCustomSelects();
                recalculateSaleTotals();
            });
        });

        qtyInput?.addEventListener('input', recalculateSaleTotals);

        removeBtn?.addEventListener('click', () => {
            tr.remove();
            recalculateSaleTotals();
        });

        tbody.appendChild(tr);
        recalculateSaleTotals();
    }

    function recalculateSaleTotals() {
        let grandTotal = 0;

        document.querySelectorAll('#detailsBody .sale-item-row').forEach((row) => {
            const qty = Math.max(0, Number(row.querySelector('.item-quantity')?.value) || 0);
            const price = Math.max(0, Number(row.querySelector('.item-price')?.value) || 0);
            const subtotal = qty * price;
            grandTotal += subtotal;

            const subtotalCell = row.querySelector('.item-subtotal');
            if (subtotalCell) {
                subtotalCell.innerHTML = `<strong>$${escapeHtml(formatNumberPlain(subtotal))}</strong>`;
            }
        });

        const totalEl = document.getElementById('saleTotal');
        if (totalEl) {
            totalEl.textContent = formatNumberPlain(grandTotal);
        }
    }

    async function handleCreateSaleSubmit() {
        const errorAlert = document.getElementById('errorAlert');
        errorAlert?.classList.add('hidden');

        const clientId = Number(document.getElementById('client_id')?.value);
        const paymentMethod = document.getElementById('payment_method')?.value.trim() || '';

        if (!clientId) {
            showSaleAlert(errorAlert, 'Debes seleccionar un cliente para registrar la venta.', 'error');
            return;
        }

        if (!paymentMethod) {
            showSaleAlert(errorAlert, 'Debes seleccionar un método de pago.', 'error');
            return;
        }

        const rows = Array.from(document.querySelectorAll('#detailsBody .sale-item-row'));
        if (rows.length === 0) {
            showSaleAlert(errorAlert, 'Debes agregar al menos un producto al detalle de la venta.', 'error');
            return;
        }

        const items = [];
        for (const row of rows) {
            const productId = Number(row.querySelector('.item-product-id')?.value);
            const quantity = Number(row.querySelector('.item-quantity')?.value);
            const unitPrice = Number(row.querySelector('.item-price')?.value);

            if (!productId) {
                showSaleAlert(errorAlert, 'Debes seleccionar un producto en cada fila del detalle.', 'error');
                return;
            }

            if (!Number.isInteger(quantity) || quantity <= 0) {
                showSaleAlert(errorAlert, 'La cantidad de cada producto debe ser mayor a 0.', 'error');
                return;
            }

            items.push({
                product_id: productId,
                quantity,
                unit_price: Number.isFinite(unitPrice) && unitPrice >= 0 ? unitPrice : 0,
            });
        }

        try {
            const response = await fetch(API_SALES_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    client_id: clientId,
                    payment_method: paymentMethod,
                    items,
                }),
            });
            const json = await response.json().catch(() => ({}));

            if (response.ok && json.ok) {
                sessionStorage.setItem('saleFlashMessage', 'Venta registrada correctamente.');
                window.location.href = '/sales.html';
            } else {
                showSaleAlert(errorAlert, json.message || 'No se pudo registrar la venta.', 'error');
            }
        } catch (error) {
            console.error('Error al registrar venta:', error);
            showSaleAlert(errorAlert, 'Error de conexión al registrar la venta.', 'error');
        }
    }

    function showSaleAlert(box, message, type = 'error', durationMs = 2000) {
        if (!box) return;
        if (saleAlertTimeoutId) {
            clearTimeout(saleAlertTimeoutId);
            saleAlertTimeoutId = null;
        }

        box.textContent = message;
        box.className = `alert ${type === 'success' ? 'alert-success' : 'alert-danger'}`;
        box.classList.remove('hidden');

        if (type === 'success' && durationMs > 0) {
            saleAlertTimeoutId = setTimeout(() => {
                box.classList.add('hidden');
                saleAlertTimeoutId = null;
            }, durationMs);
        }
    }
})();