const API_SALES_URL = '/api/sales';
const API_CLIENTS_URL = '/api/clients';
const API_PRODUCTS_URL = '/api/products'; 

let productsCache = [];
let saleIdToDelete = null;

// VARIABLES PARA PAGINACIÓN DE VENTAS
let allSalesData = []; 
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
        const limitSelect = document.getElementById('limitSelect');
        const prevBtn = document.getElementById('prevBtn');
        const nextBtn = document.getElementById('nextBtn');

        // Buscador
        searchBtn.addEventListener('click', () => {
            const query = searchInput.value.trim();
            if (query) {
                loadSales(query);
                clearBtn.classList.remove('hidden');
            }
        });

        // Limpiar búsqueda
        clearBtn.addEventListener('click', () => {
            searchInput.value = '';
            loadSales();
            clearBtn.classList.add('hidden');
        });

        // Cambiar cantidad de registros
        if (limitSelect) {
            limitSelect.addEventListener('change', (e) => {
                itemsPerPage = parseInt(e.target.value);
                currentPage = 1; 
                renderSalesTable();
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
            deleteModal.classList.add('hidden');
            saleIdToDelete = null;
        });

        document.getElementById('confirmDeleteBtn')?.addEventListener('click', async () => {
            if (!saleIdToDelete) return;
            deleteModal.classList.add('hidden');
            try {
                const response = await fetch(`${API_SALES_URL}/${saleIdToDelete}`, { method: 'DELETE' });
                if (response.ok) {
                    showMessage('Venta y detalle eliminados correctamente', 'success');
                    loadSales();
                } else {
                    showMessage('Error al eliminar la venta', 'error');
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
        initSaleForm();
        document.getElementById('addProductBtn').addEventListener('click', addProductRow);
        saleForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await saveSale();
        });
    }
});

// --- FUNCIONES DEL LISTADO Y PAGINACIÓN ---
async function loadSales(query = '') {
    const tbody = document.getElementById('salesTableBody');
    tbody.innerHTML = '<tr><td colspan="7" class="loading">Cargando...</td></tr>';
    try {
        const url = query ? `${API_SALES_URL}?q=${encodeURIComponent(query)}` : API_SALES_URL;
        const res = await fetch(url);
        const json = await res.json();
        
        if (json.ok && json.data.length > 0) {
            allSalesData = json.data; // Guardar datos para paginar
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
        if(pageInfo) pageInfo.textContent = '0 resultados';
        if(prevBtn) prevBtn.disabled = true;
        if(nextBtn) nextBtn.disabled = true;
        return;
    }

    // Cálculos de Paginación
    const totalPages = Math.ceil(allSalesData.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    
    // Extraer ventas de la página actual
    const salesToShow = allSalesData.slice(startIndex, endIndex);

    tbody.innerHTML = '';
    salesToShow.forEach(s => {
        const dateStr = new Date(s.sold_at).toLocaleDateString();
        const totalFormated = parseFloat(s.total_amount || 0).toLocaleString('es-CO');
        tbody.innerHTML += `
            <tr>
                <td>${dateStr}</td>
                <td>${s.client_name}</td>
                <td>${s.document_number}</td>
                <td>${s.payment_method}</td>
                <td>${s.total_products || 0}</td>
                <td>$${totalFormated}</td>
                <td class="actions">
                    <button onclick="confirmDeleteSale(${s.id})" class="btn-delete">Anular</button>
                </td>
            </tr>
        `;
    });

    if(pageInfo) pageInfo.innerHTML = `Pág ${currentPage} de ${totalPages} (Total: ${allSalesData.length})`;
    if(prevBtn) prevBtn.disabled = currentPage === 1;
    if(nextBtn) nextBtn.disabled = currentPage === totalPages;
}

function confirmDeleteSale(id) {
    saleIdToDelete = id;
    document.getElementById('deleteModal').classList.remove('hidden');
}

// --- FUNCIONES DEL FORMULARIO DE NUEVA VENTA ---
async function initSaleForm() {
    try {
        const resClient = await fetch(API_CLIENTS_URL);
        const jsonClient = await resClient.json();
        const clientSelect = document.getElementById('client_id');
        clientSelect.innerHTML = '<option value="">Seleccione un cliente...</option>';
        if (jsonClient.ok) {
            jsonClient.data.forEach(c => {
                const name = c.full_name || `${c.first_name} ${c.last_name}`;
                clientSelect.innerHTML += `<option value="${c.id}">${c.document_number} - ${name}</option>`;
            });
        }
    } catch (e) { console.error('Error al cargar clientes'); }

    try {
        const resProd = await fetch(API_PRODUCTS_URL);
        if (resProd.ok) {
            const jsonProd = await resProd.json();
            productsCache = jsonProd.data; 
        } else throw new Error();
    } catch (e) {
        productsCache = [
            { id: 1, name: 'Bravecto 10kg', sale_price: 85000 },
            { id: 2, name: 'NexGard Spectra', sale_price: 65000 },
            { id: 3, name: 'Correa Retráctil 5m', sale_price: 35000 },
            { id: 4, name: 'Arena para Gatos 10kg', sale_price: 45000 }
        ];
    }
    addProductRow();
}

function addProductRow() {
    const tbody = document.getElementById('detailsBody');
    const tr = document.createElement('tr');
    tr.className = 'product-row';

    let options = '<option value="">Seleccione...</option>';
    productsCache.forEach(p => {
        options += `<option value="${p.id}" data-price="${p.sale_price}">${p.name}</option>`;
    });

    tr.innerHTML = `
        <td><select class="prod-select" required>${options}</select></td>
        <td><input type="number" class="prod-price" readonly value="0"></td>
        <td><input type="number" class="prod-qty" min="1" value="1" required></td>
        <td><input type="number" class="prod-subtotal" readonly value="0"></td>
        <td><button type="button" class="btn-delete btn-remove-row">X</button></td>
    `;

    const select = tr.querySelector('.prod-select');
    const priceInput = tr.querySelector('.prod-price');
    const qtyInput = tr.querySelector('.prod-qty');
    const subtotalInput = tr.querySelector('.prod-subtotal');

    select.addEventListener('change', function() {
        const selectedOption = this.options[this.selectedIndex];
        priceInput.value = selectedOption.getAttribute('data-price') || 0;
        updateSubtotal();
    });

    qtyInput.addEventListener('input', updateSubtotal);

    function updateSubtotal() {
        const p = parseFloat(priceInput.value) || 0;
        const q = parseInt(qtyInput.value) || 0;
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
    document.querySelectorAll('.prod-subtotal').forEach(input => {
        total += parseFloat(input.value) || 0;
    });
    document.getElementById('saleTotal').textContent = total.toLocaleString('es-CO');
}

async function saveSale() {
    const errorAlert = document.getElementById('errorAlert');
    errorAlert.classList.add('hidden');
    
    const clientId = document.getElementById('client_id').value;
    const paymentMethod = document.getElementById('payment_method').value;
    const rows = document.querySelectorAll('.product-row');

    if (!clientId || !paymentMethod) return showError('Seleccione cliente y método de pago.');
    if (rows.length === 0) return showError('Debe agregar al menos un producto a la venta.');

    const payload = {
        client_id: parseInt(clientId),
        payment_method: paymentMethod,
        items: []
    };

    let hasError = false;
    rows.forEach(row => {
        const prodId = row.querySelector('.prod-select').value;
        const price = row.querySelector('.prod-price').value;
        const qty = row.querySelector('.prod-qty').value;
        if (!prodId || qty <= 0) hasError = true;
        payload.items.push({
            product_id: parseInt(prodId),
            unit_price: parseFloat(price),
            quantity: parseInt(qty)
        });
    });

    if (hasError) return showError('Complete todos los productos y cantidades correctamente.');

    document.getElementById('saveBtn').disabled = true;

    try {
        const response = await fetch(API_SALES_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const json = await response.json();
        if (response.ok) {
            window.location.href = 'sales.html'; 
        } else {
            showError(json.message || 'Error al guardar la venta');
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