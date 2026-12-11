// =====================================================================
//  VetCare - Equipo 5 (Frontend Módulo de Reportes)
//  Maneja pestañas agrupadas por módulo, búsqueda dinámica, rango de
//  fechas con validación de rango inválido, filtros específicos por
//  reporte, ordenamiento por columna, resumen superior, paginación,
//  gráficas automáticas (barras o torta) e impresión/PDF.
// =====================================================================

const API_REPORTS_URL = '/api/reports';

const CHART_PALETTE = [
    '#005f73',
    '#0a9396',
    '#94d2bd',
    '#e9d8a6',
    '#ee9b00',
    '#ca6702',
    '#bb3e03',
    '#0077b6',
    '#48cae4',
    '#52b788',
];

let activeReportKey = 'client-purchases';
let rawReportRows = [];
let filteredReportRows = [];
let currentPage = 1;
let itemsPerPage = 1000;
let searchDebounceTimer = null;
let isChartVisible = false;
let sortState = { colIndex: null, direction: 'asc' };

const REPORTS_CONFIG = {
    'client-purchases': {
        title: '¿Qué clientes han comprado productos, en qué fecha y qué categoría de producto fue?',
        subtitle: 'Filtra por cliente o producto, rango de fechas o categoría.',
        placeholder: 'Buscar cliente o producto...',
        endpoint: '/clients/purchases',
        filters: ['dateRange', 'category'],
        chart: {
            type: 'pie',
            title: 'Compras por categoría de producto',
            badge: 'Gráfica de torta · Categorías',
            buildSeries: (rows) => aggregateCounts(rows, (r) => r.category_name || 'Sin categoría'),
        },
        headers: [
            { label: 'Cliente', sortValue: (r) => `${r.first_name || ''} ${r.last_name || ''}`.trim().toLowerCase() },
            { label: 'Fecha', className: 'center-col', sortValue: (r) => toIsoDate(r.sold_at) },
            { label: 'Producto', sortValue: (r) => String(r.product_name || '').toLowerCase() },
            { label: 'Categoría', sortValue: (r) => String(r.category_name || '').toLowerCase() },
        ],
        renderRow: (r) => `
            <td>${escapeHtml(`${r.first_name || ''} ${r.last_name || ''}`.trim())}</td>
            <td class="center-col">${escapeHtml(formatDate(r.sold_at))}</td>
            <td>${escapeHtml(r.product_name)}</td>
            <td>${escapeHtml(r.category_name)}</td>
        `,
        matches: (r, { q, dateFrom, dateTo, category }) => {
            const fullName = `${r.first_name || ''} ${r.last_name || ''}`.toLowerCase();
            const prod = String(r.product_name || '').toLowerCase();
            const cat = String(r.category_name || '');
            const rowDate = toIsoDate(r.sold_at);

            if (q && !fullName.includes(q) && !prod.includes(q) && !cat.toLowerCase().includes(q)) return false;
            if (dateFrom && (!rowDate || rowDate < dateFrom)) return false;
            if (dateTo && (!rowDate || rowDate > dateTo)) return false;
            if (category && cat !== category) return false;
            return true;
        },
        summarize: () => [],
    },
    'clients-no-appointments': {
        title: '¿Qué clientes están registrados en el sistema pero nunca han agendado una cita para ninguna de sus mascotas?',
        subtitle: 'Filtra por documento, nombre del cliente o nombre de la mascota.',
        placeholder: 'Buscar documento, cliente o mascota...',
        endpoint: '/clients/without-appointments',
        filters: [],
        chart: {
            type: 'bar',
            title: 'Mascotas registradas por cliente sin citas',
            badge: 'Gráfica de barras · Por cliente',
            isCount: true,
            buildSeries: (rows) =>
                rows.map((r) => ({
                    label: `${r.first_name || ''} ${r.last_name || ''}`.trim() || 'Cliente',
                    value: r.pet_name ? String(r.pet_name).split(',').length : 0,
                })),
        },
        headers: [
            { label: 'Documento', className: 'center-col', sortValue: (r) => String(r.document_number || '') },
            { label: 'Cliente', sortValue: (r) => `${r.first_name || ''} ${r.last_name || ''}`.trim().toLowerCase() },
            { label: 'Mascota(s)', sortValue: (r) => String(r.pet_name || '').toLowerCase() },
        ],
        renderRow: (r) => `
            <td class="center-col">${escapeHtml(r.document_number)}</td>
            <td>${escapeHtml(`${r.first_name || ''} ${r.last_name || ''}`.trim())}</td>
            <td>${escapeHtml(r.pet_name || '-')}</td>
        `,
        matches: (r, { q }) => {
            if (!q) return true;
            const doc = String(r.document_number || '').toLowerCase();
            const fullName = `${r.first_name || ''} ${r.last_name || ''}`.toLowerCase();
            const pet = String(r.pet_name || '').toLowerCase();
            return doc.includes(q) || fullName.includes(q) || pet.includes(q);
        },
        summarize: (rows) => [`Clientes sin citas: ${rows.length.toLocaleString('es-CO')}`],
    },
    'pets-by-city': {
        title: '¿Cuántas mascotas hay registradas por cada ciudad de cliente y cuál es su peso promedio?',
        subtitle: 'Filtra por ciudad para revisar el total de mascotas y el peso promedio.',
        placeholder: 'Buscar ciudad...',
        endpoint: '/clients/pets-by-city',
        filters: [],
        chart: {
            type: 'bar',
            title: 'Total de mascotas por ciudad',
            badge: 'Gráfica de barras · Mascotas por ciudad',
            isCount: true,
            buildSeries: (rows) =>
                rows.map((r) => ({
                    label: r.city || 'Sin ciudad',
                    value: Number(r.total_pets) || 0,
                })),
        },
        headers: [
            { label: 'Ciudad', sortValue: (r) => String(r.city || '').toLowerCase() },
            { label: 'Total Mascotas', className: 'num-col', sortValue: (r) => Number(r.total_pets) || 0 },
            { label: 'Peso Promedio (kg)', className: 'num-col', sortValue: (r) => Number(r.avg_weight_kg) || 0 },
        ],
        renderRow: (r) => `
            <td>${escapeHtml(r.city)}</td>
            <td class="num-col"><strong>${Number(r.total_pets) || 0}</strong></td>
            <td class="num-col">${escapeHtml(r.avg_weight_kg ?? '-')}</td>
        `,
        matches: (r, { q }) => {
            if (!q) return true;
            return String(r.city || '').toLowerCase().includes(q);
        },
        summarize: (rows) => {
            const totalPets = rows.reduce((acc, r) => acc + (Number(r.total_pets) || 0), 0);
            return [`Total mascotas: ${totalPets.toLocaleString('es-CO')}`];
        },
    },
    'top-spenders': {
        title: '¿Qué clientes han gastado más de $500.000 en total en la tienda de la clínica?',
        subtitle: 'Filtra por cédula o nombre del cliente, o ajusta el monto mínimo acumulado (mínimo $500.000).',
        placeholder: 'Buscar cédula o cliente...',
        endpoint: '/clients/top-spenders',
        defaultMinAmount: 500000,
        minAllowedAmount: 500000,
        filters: ['minAmount'],
        chart: {
            type: 'bar',
            title: 'Total gastado por cliente',
            badge: 'Gráfica de barras · Gasto ($)',
            isMoney: true,
            buildSeries: (rows) =>
                rows.map((r) => ({
                    label: `${r.first_name || ''} ${r.last_name || ''}`.trim() || 'Cliente',
                    value: Number(r.total_spent) || 0,
                })),
        },
        headers: [
            { label: 'Documento', className: 'center-col', sortValue: (r) => String(r.document_number || '') },
            { label: 'Cliente', sortValue: (r) => `${r.first_name || ''} ${r.last_name || ''}`.trim().toLowerCase() },
            { label: 'Total Gastado', className: 'num-col', sortValue: (r) => Number(r.total_spent) || 0 },
        ],
        renderRow: (r) => `
            <td class="center-col">${escapeHtml(r.document_number || '-')}</td>
            <td>${escapeHtml(`${r.first_name || ''} ${r.last_name || ''}`.trim())}</td>
            <td class="num-col"><strong>${escapeHtml(formatMoney(r.total_spent))}</strong></td>
        `,
        matches: (r, { q, minAmount }) => {
            const doc = String(r.document_number || '').toLowerCase();
            const fullName = `${r.first_name || ''} ${r.last_name || ''}`.toLowerCase();
            const spent = Number(r.total_spent) || 0;
            const effectiveMin = Number.isFinite(minAmount) ? Math.max(minAmount, 500000) : 500000;
            if (q && !doc.includes(q) && !fullName.includes(q)) return false;
            if (spent < effectiveMin) return false;
            return true;
        },
        summarize: (rows) => {
            const total = rows.reduce((acc, r) => acc + (Number(r.total_spent) || 0), 0);
            return [`Suma total gastado: ${formatMoney(total)}`];
        },
    },
    'sales-traceability': {
        title: '¿Qué productos se han vendido, en qué fecha, a qué cliente y cuál fue el proveedor de ese producto?',
        subtitle: 'Filtra por cliente, producto o proveedor, o por rango de fechas.',
        placeholder: 'Buscar cliente, producto o proveedor...',
        endpoint: '/sales/traceability',
        filters: ['dateRange'],
        chart: {
            type: 'pie',
            title: 'Unidades vendidas por proveedor',
            badge: 'Gráfica de torta · Por proveedor',
            isCount: true,
            buildSeries: (rows) =>
                aggregateSums(rows, (r) => r.supplier_name || 'Sin proveedor', (r) => Number(r.quantity) || 0),
        },
        headers: [
            { label: 'Fecha', className: 'center-col', sortValue: (r) => toIsoDate(r.sold_at) },
            { label: 'Cliente', sortValue: (r) => String(r.client_name || '').toLowerCase() },
            { label: 'Producto', sortValue: (r) => String(r.product_name || '').toLowerCase() },
            { label: 'Cantidad', className: 'num-col', sortValue: (r) => Number(r.quantity) || 0 },
            { label: 'Proveedor', sortValue: (r) => String(r.supplier_name || '').toLowerCase() },
        ],
        renderRow: (r) => `
            <td class="center-col">${escapeHtml(formatDate(r.sold_at))}</td>
            <td>${escapeHtml(r.client_name)}</td>
            <td>${escapeHtml(r.product_name)}</td>
            <td class="num-col">${Number(r.quantity) || 0}</td>
            <td>${escapeHtml(r.supplier_name)}</td>
        `,
        matches: (r, { q, dateFrom, dateTo }) => {
            const client = String(r.client_name || '').toLowerCase();
            const prod = String(r.product_name || '').toLowerCase();
            const sup = String(r.supplier_name || '').toLowerCase();
            const rowDate = toIsoDate(r.sold_at);

            if (q && !client.includes(q) && !prod.includes(q) && !sup.includes(q)) return false;
            if (dateFrom && (!rowDate || rowDate < dateFrom)) return false;
            if (dateTo && (!rowDate || rowDate > dateTo)) return false;
            return true;
        },
        summarize: (rows) => {
            const qty = rows.reduce((acc, r) => acc + (Number(r.quantity) || 0), 0);
            return [`Unidades vendidas: ${qty.toLocaleString('es-CO')}`];
        },
    },
    'unsold-products': {
        title: '¿Qué productos del catálogo están disponibles en inventario pero nunca se han vendido?',
        subtitle: 'El stock corresponde a las unidades disponibles actualmente en inventario (stock mínimo desde 1).',
        placeholder: 'Buscar producto...',
        endpoint: '/sales/unsold-products',
        minAllowedStock: 1,
        filters: ['minStock'],
        chart: {
            type: 'bar',
            title: 'Stock actual de productos sin vender',
            badge: 'Gráfica de barras · Stock actual',
            isCount: true,
            buildSeries: (rows) =>
                rows.map((r) => ({
                    label: r.product_name || 'Producto',
                    value: Number(r.stock) || 0,
                })),
        },
        headers: [
            { label: 'Producto', sortValue: (r) => String(r.product_name || '').toLowerCase() },
            { label: 'Stock Actual', className: 'num-col', sortValue: (r) => Number(r.stock) || 0 },
            { label: 'Precio Venta', className: 'num-col', sortValue: (r) => Number(r.sale_price) || 0 },
        ],
        renderRow: (r) => `
            <td>${escapeHtml(r.product_name)}</td>
            <td class="num-col"><strong>${Number(r.stock) || 0}</strong></td>
            <td class="num-col">${escapeHtml(formatMoney(r.sale_price))}</td>
        `,
        matches: (r, { q, minStock }) => {
            const prod = String(r.product_name || '').toLowerCase();
            const stock = Number(r.stock) || 0;
            if (q && !prod.includes(q)) return false;
            if (Number.isFinite(minStock) && minStock >= 1 && stock < minStock) return false;
            return true;
        },
        summarize: (rows) => {
            const totalStock = rows.reduce((acc, r) => acc + (Number(r.stock) || 0), 0);
            return [`Stock total disponible: ${totalStock.toLocaleString('es-CO')} uds.`];
        },
    },
    'product-performance': {
        title: '¿Cuál es el volumen total vendido y el precio promedio de venta histórico para cada producto?',
        subtitle: 'Filtra por nombre de producto para consultar unidades vendidas y precio promedio.',
        placeholder: 'Buscar producto...',
        endpoint: '/sales/product-performance',
        filters: [],
        chart: {
            type: 'bar',
            title: 'Unidades vendidas por producto',
            badge: 'Gráfica de barras · Unidades vendidas',
            isCount: true,
            buildSeries: (rows) =>
                rows.map((r) => ({
                    label: r.product_name || 'Producto',
                    value: Number(r.total_units_sold) || 0,
                })),
        },
        headers: [
            { label: 'Producto', sortValue: (r) => String(r.product_name || '').toLowerCase() },
            { label: 'Unidades Vendidas', className: 'num-col', sortValue: (r) => Number(r.total_units_sold) || 0 },
            { label: 'Precio Promedio', className: 'num-col', sortValue: (r) => Number(r.average_selling_price) || 0 },
        ],
        renderRow: (r) => `
            <td>${escapeHtml(r.product_name)}</td>
            <td class="num-col"><strong>${Number(r.total_units_sold) || 0}</strong></td>
            <td class="num-col">${escapeHtml(formatMoney(r.average_selling_price))}</td>
        `,
        matches: (r, { q }) => {
            if (!q) return true;
            return String(r.product_name || '').toLowerCase().includes(q);
        },
        summarize: (rows) => {
            const units = rows.reduce((acc, r) => acc + (Number(r.total_units_sold) || 0), 0);
            return [`Total unidades vendidas: ${units.toLocaleString('es-CO')}`];
        },
    },
    'high-value-sales': {
        title: '¿Cuáles son las facturas (ventas) mayoristas o de alto valor que incluyen más de 3 productos diferentes o cuyo total supere los $200.000?',
        subtitle: 'Filtra por cliente, rango de fechas o monto mínimo de la factura (mínimo $200.000).',
        placeholder: 'Buscar cliente...',
        endpoint: '/sales/high-value',
        defaultMinAmount: 200000,
        minAllowedAmount: 200000,
        filters: ['dateRange', 'minAmount'],
        chart: {
            type: 'bar',
            title: 'Valor total por factura de alto valor',
            badge: 'Gráfica de barras · Total venta ($)',
            isMoney: true,
            buildSeries: (rows) =>
                rows.map((r) => ({
                    label: r.client_name || 'Cliente',
                    value: Number(r.sale_total_value) || 0,
                })),
        },
        headers: [
            { label: 'Cliente', sortValue: (r) => String(r.client_name || '').toLowerCase() },
            { label: 'Fecha', className: 'center-col', sortValue: (r) => toIsoDate(r.sold_at) },
            { label: 'Productos Distintos', className: 'num-col', sortValue: (r) => Number(r.distinct_products_bought) || 0 },
            { label: 'Total Venta', className: 'num-col', sortValue: (r) => Number(r.sale_total_value) || 0 },
        ],
        renderRow: (r) => `
            <td>${escapeHtml(r.client_name)}</td>
            <td class="center-col">${escapeHtml(formatDate(r.sold_at))}</td>
            <td class="num-col">${Number(r.distinct_products_bought) || 0}</td>
            <td class="num-col"><strong>${escapeHtml(formatMoney(r.sale_total_value))}</strong></td>
        `,
        matches: (r, { q, dateFrom, dateTo, minAmount }) => {
            const client = String(r.client_name || '').toLowerCase();
            const total = Number(r.sale_total_value) || 0;
            const rowDate = toIsoDate(r.sold_at);
            const effectiveMin = Number.isFinite(minAmount) ? Math.max(minAmount, 200000) : 200000;

            if (q && !client.includes(q)) return false;
            if (dateFrom && (!rowDate || rowDate < dateFrom)) return false;
            if (dateTo && (!rowDate || rowDate > dateTo)) return false;
            if (total < effectiveMin) return false;
            return true;
        },
        summarize: (rows) => {
            const totalSales = rows.reduce((acc, r) => acc + (Number(r.sale_total_value) || 0), 0);
            return [`Suma total ventas: ${formatMoney(totalSales)}`];
        },
    },
};

function aggregateCounts(rows, labelFn) {
    return aggregateSums(rows, labelFn, () => 1);
}

function aggregateSums(rows, labelFn, valFn) {
    const map = new Map();
    rows.forEach((r) => {
        const key = String(labelFn(r) || 'Sin dato').trim();
        const prev = map.get(key) || 0;
        map.set(key, prev + (Number(valFn(r)) || 0));
    });
    return Array.from(map.entries()).map(([label, value]) => ({ label, value }));
}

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

function formatDate(rawDate) {
    const d = parseLocalDate(rawDate);
    if (!d) return '-';
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
}

function toIsoDate(rawDate) {
    const d = parseLocalDate(rawDate);
    if (!d) return '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function formatMoney(rawAmount) {
    const num = Number(rawAmount);
    return Number.isFinite(num) ? `$${num.toLocaleString('es-CO')}` : '$0';
}

function formatMetricValue(val, cfgChart) {
    if (cfgChart?.isMoney) return formatMoney(val);
    return Number(val).toLocaleString('es-CO');
}

function showReportWarning(msg) {
    const box = document.getElementById('messageBox');
    if (!box) return;
    box.textContent = msg;
    box.className = 'alert alert-error';
    box.classList.remove('hidden');
}

function hideReportWarning() {
    const box = document.getElementById('messageBox');
    if (!box) return;
    box.classList.add('hidden');
    box.textContent = '';
}

function validateAndAdjustMinAmount({ adjustIfBelow = false } = {}) {
    const cfg = REPORTS_CONFIG[activeReportKey];
    const minAmountInput = document.getElementById('reportMinAmountFilter');
    if (!cfg || !minAmountInput || typeof cfg.minAllowedAmount !== 'number') {
        return { belowFloor: false, message: '' };
    }

    const raw = minAmountInput.value.trim();
    if (raw === '') {
        if (adjustIfBelow) {
            minAmountInput.value = String(cfg.minAllowedAmount);
        }
        return { belowFloor: false, message: '' };
    }

    const num = Number(raw);
    if (!Number.isFinite(num) || num < cfg.minAllowedAmount) {
        const formattedFloor = formatMoney(cfg.minAllowedAmount);
        if (adjustIfBelow) {
            minAmountInput.value = String(cfg.minAllowedAmount);
        }
        return {
            belowFloor: true,
            message: `El monto mínimo para este reporte no puede ser inferior a ${formattedFloor}.`,
        };
    }

    return { belowFloor: false, message: '' };
}

function validateAndAdjustMinStock({ adjustIfBelow = false } = {}) {
    const cfg = REPORTS_CONFIG[activeReportKey];
    const minStockInput = document.getElementById('reportMinStockFilter');
    if (!cfg || !minStockInput || typeof cfg.minAllowedStock !== 'number') {
        return { belowFloor: false, message: '' };
    }

    const raw = minStockInput.value.trim();
    if (raw === '') {
        return { belowFloor: false, message: '' };
    }

    const num = Number(raw);
    if (!Number.isFinite(num) || num < cfg.minAllowedStock) {
        if (adjustIfBelow) {
            minStockInput.value = String(cfg.minAllowedStock);
        }
        return {
            belowFloor: true,
            message: `El stock mínimo para este reporte no puede ser cero ni negativo (mínimo ${cfg.minAllowedStock} unidad).`,
        };
    }

    return { belowFloor: false, message: '' };
}

document.addEventListener('DOMContentLoaded', () => {
    const menuToggle = document.getElementById('menuToggle');
    const mainNav = document.getElementById('mainNav');

    if (menuToggle && mainNav) {
        menuToggle.addEventListener('click', () => {
            mainNav.classList.toggle('show');
            menuToggle.classList.toggle('open');
        });
    }

    document.querySelectorAll('.report-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const key = btn.dataset.report;
            if (!key || !REPORTS_CONFIG[key]) return;

            activeReportKey = key;
            sortState = { colIndex: null, direction: 'asc' };
            document.querySelectorAll('.report-tab-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');

            resetReportFiltersForActive();
            loadActiveReport();
        });
    });

    const chartToggleBtn = document.getElementById('chartToggleBtn');
    const closeChartBtn = document.getElementById('closeChartBtn');
    const printPdfBtn = document.getElementById('printPdfBtn');

    chartToggleBtn?.addEventListener('click', () => {
        isChartVisible = !isChartVisible;
        document.getElementById('reportChartPanel')?.classList.toggle('hidden', !isChartVisible);
        if (isChartVisible) {
            renderActiveReportChart();
        }
    });

    closeChartBtn?.addEventListener('click', () => {
        isChartVisible = false;
        document.getElementById('reportChartPanel')?.classList.add('hidden');
    });

    printPdfBtn?.addEventListener('click', () => window.print());

    const searchInput = document.getElementById('searchInput');
    const searchBtn = document.getElementById('searchBtn');
    const clearBtn = document.getElementById('clearSearchBtn');
    const dateFromInput = document.getElementById('reportDateFrom');
    const dateToInput = document.getElementById('reportDateTo');
    const categorySelect = document.getElementById('reportCategoryFilter');
    const minAmountInput = document.getElementById('reportMinAmountFilter');
    const minStockInput = document.getElementById('reportMinStockFilter');

    const triggerFilterUpdate = (adjustOnCommit = false) => {
        if (adjustOnCommit) {
            validateAndAdjustMinAmount({ adjustIfBelow: true });
            validateAndAdjustMinStock({ adjustIfBelow: true });
        }
        applyClientSideFilters();
        updateClearButtonVisibility();
    };

    searchInput?.addEventListener('input', () => {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => triggerFilterUpdate(false), 200);
    });

    searchInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            clearTimeout(searchDebounceTimer);
            triggerFilterUpdate(true);
        }
    });

    searchBtn?.addEventListener('click', () => {
        clearTimeout(searchDebounceTimer);
        triggerFilterUpdate(true);
    });

    dateFromInput?.addEventListener('change', () => triggerFilterUpdate(false));
    dateToInput?.addEventListener('change', () => triggerFilterUpdate(false));
    categorySelect?.addEventListener('change', () => triggerFilterUpdate(false));

    minAmountInput?.addEventListener('blur', () => {
        triggerFilterUpdate(true);
    });

    minAmountInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            clearTimeout(searchDebounceTimer);
            triggerFilterUpdate(true);
        }
    });

    minAmountInput?.addEventListener('input', () => {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => triggerFilterUpdate(false), 200);
    });

    minStockInput?.addEventListener('blur', () => {
        triggerFilterUpdate(true);
    });

    minStockInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            clearTimeout(searchDebounceTimer);
            triggerFilterUpdate(true);
        }
    });

    minStockInput?.addEventListener('input', () => {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => triggerFilterUpdate(false), 200);
    });

    clearBtn?.addEventListener('click', () => {
        resetReportFiltersForActive();
        clearBtn.classList.add('hidden');
        applyClientSideFilters();
    });

    initLimitDropdown();
    initPaginationButtons();

    resetReportFiltersForActive();
    loadActiveReport();
});

function configureFilterInputsForActiveReport() {
    const cfg = REPORTS_CONFIG[activeReportKey];
    const searchInput = document.getElementById('searchInput');
    const extraContainer = document.getElementById('extraFilters');
    const dateFromGroup = document.getElementById('dateFromGroup');
    const dateToGroup = document.getElementById('dateToGroup');
    const categoryGroup = document.getElementById('categoryGroup');
    const minAmountGroup = document.getElementById('minAmountGroup');
    const minAmountInput = document.getElementById('reportMinAmountFilter');
    const minStockGroup = document.getElementById('minStockGroup');
    const minStockInput = document.getElementById('reportMinStockFilter');

    if (searchInput) {
        searchInput.placeholder = cfg.placeholder || 'Buscar...';
    }

    if (minAmountInput) {
        minAmountInput.min = '0';
        const minFloor = typeof cfg.minAllowedAmount === 'number' ? cfg.minAllowedAmount : 200000;
        minAmountInput.placeholder = `Ej. ${minFloor}`;
    }

    if (minStockInput) {
        minStockInput.min = typeof cfg.minAllowedStock === 'number' ? String(cfg.minAllowedStock) : '1';
        minStockInput.placeholder = 'Ej. 5';
    }

    const activeFilters = new Set(cfg.filters || []);

    dateFromGroup?.classList.toggle('hidden', !activeFilters.has('dateRange'));
    dateToGroup?.classList.toggle('hidden', !activeFilters.has('dateRange'));
    categoryGroup?.classList.toggle('hidden', !activeFilters.has('category'));
    minAmountGroup?.classList.toggle('hidden', !activeFilters.has('minAmount'));
    minStockGroup?.classList.toggle('hidden', !activeFilters.has('minStock'));

    if (extraContainer) {
        extraContainer.classList.toggle('hidden', activeFilters.size === 0);
    }
}

function resetReportFiltersForActive() {
    const cfg = REPORTS_CONFIG[activeReportKey];
    const searchInput = document.getElementById('searchInput');
    const dateFromInput = document.getElementById('reportDateFrom');
    const dateToInput = document.getElementById('reportDateTo');
    const categorySelect = document.getElementById('reportCategoryFilter');
    const minAmountInput = document.getElementById('reportMinAmountFilter');
    const minStockInput = document.getElementById('reportMinStockFilter');

    if (searchInput) searchInput.value = '';
    if (dateFromInput) {
        dateFromInput.value = '';
        dateFromInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (dateToInput) {
        dateToInput.value = '';
        dateToInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (categorySelect) categorySelect.value = '';
    if (minStockInput) minStockInput.value = '';

    if (minAmountInput) {
        minAmountInput.value = cfg.defaultMinAmount ? String(cfg.defaultMinAmount) : '';
    }

    clearDateRangeInvalidState();
    hideReportWarning();
    configureFilterInputsForActiveReport();
    document.getElementById('clearSearchBtn')?.classList.add('hidden');
}

function setDateRangeInvalidState(isInvalid) {
    const fromEl = document.getElementById('reportDateFrom');
    const toEl = document.getElementById('reportDateTo');
    [fromEl, toEl].forEach((el) => {
        if (!el) return;
        el.classList.toggle('date-invalid', isInvalid);
        const wrapper = el.closest('.vetcare-date-wrapper');
        wrapper?.querySelector('.vetcare-date-input')?.classList.toggle('date-invalid', isInvalid);
    });
}

function clearDateRangeInvalidState() {
    setDateRangeInvalidState(false);
}

function populateCategoriesFromRows(rows) {
    const categorySelect = document.getElementById('reportCategoryFilter');
    if (!categorySelect) return;

    const currentValue = categorySelect.value;
    const categories = Array.from(
        new Set(rows.map((r) => String(r.category_name || '').trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, 'es'));

    categorySelect.innerHTML = '<option value="">Todas las categorías</option>';
    categories.forEach((cat) => {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = cat;
        if (cat === currentValue) opt.selected = true;
        categorySelect.appendChild(opt);
    });
}

function updateClearButtonVisibility() {
    const clearBtn = document.getElementById('clearSearchBtn');
    if (!clearBtn) return;

    const cfg = REPORTS_CONFIG[activeReportKey];
    const q = document.getElementById('searchInput')?.value.trim() || '';
    const dateFrom = document.getElementById('reportDateFrom')?.value || '';
    const dateTo = document.getElementById('reportDateTo')?.value || '';
    const category = document.getElementById('reportCategoryFilter')?.value || '';
    const minAmount = document.getElementById('reportMinAmountFilter')?.value.trim() || '';
    const minStock = document.getElementById('reportMinStockFilter')?.value.trim() || '';

    const isDefaultMinAmount =
        cfg?.defaultMinAmount !== undefined && minAmount === String(cfg.defaultMinAmount);

    const hasAnyFilter = Boolean(
        q || dateFrom || dateTo || category || (minAmount && !isDefaultMinAmount) || minStock
    );
    clearBtn.classList.toggle('hidden', !hasAnyFilter);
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

            renderReportTable();
            if (isChartVisible) renderActiveReportChart();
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
            renderReportTable();
        }
    });

    document.getElementById('nextBtn')?.addEventListener('click', () => {
        const totalPages = Math.ceil(filteredReportRows.length / itemsPerPage);
        if (currentPage < totalPages) {
            currentPage++;
            renderReportTable();
        }
    });
}

function renderReportHeaders(headers) {
    const thead = document.getElementById('reportTableHead');
    if (!thead) return;

    const tr = document.createElement('tr');
    headers.forEach((h, idx) => {
        const th = document.createElement('th');
        th.className = `sortable-th ${h.className || ''}`.trim();
        let indicator = '';
        if (sortState.colIndex === idx) {
            indicator = sortState.direction === 'asc' ? ' ▲' : ' ▼';
        }
        th.textContent = `${h.label}${indicator}`;
        th.title = 'Clic para ordenar';

        if (typeof h.sortValue === 'function') {
            th.addEventListener('click', () => {
                if (sortState.colIndex === idx) {
                    sortState.direction = sortState.direction === 'asc' ? 'desc' : 'asc';
                } else {
                    sortState.colIndex = idx;
                    sortState.direction = 'asc';
                }
                applyClientSideFilters();
            });
        }

        tr.appendChild(th);
    });

    thead.innerHTML = '';
    thead.appendChild(tr);
}

function updateReportSummary() {
    const cfg = REPORTS_CONFIG[activeReportKey];
    const countEl = document.getElementById('reportCountText');
    const metricsEl = document.getElementById('reportMetricsText');

    if (countEl) {
        const totalFiltered = filteredReportRows.length;
        const totalRaw = rawReportRows.length;
        countEl.innerHTML = totalFiltered === totalRaw
            ? `<strong>${totalFiltered}</strong> registros`
            : `<strong>${totalFiltered}</strong> de ${totalRaw} registros`;
    }

    if (metricsEl && cfg?.summarize) {
        const metrics = cfg.summarize(filteredReportRows);
        metricsEl.innerHTML = metrics.map((m) => `<span>${escapeHtml(m)}</span>`).join('');
    }
}

async function loadActiveReport() {
    const cfg = REPORTS_CONFIG[activeReportKey];
    if (!cfg) return;

    const titleEl = document.getElementById('reportTitle');
    const subtitleEl = document.getElementById('reportSubtitle');
    const tbody = document.getElementById('reportTableBody');

    if (titleEl) titleEl.textContent = cfg.title;
    if (subtitleEl) subtitleEl.textContent = cfg.subtitle || '';

    renderReportHeaders(cfg.headers);
    if (tbody) {
        tbody.innerHTML = `<tr><td colspan="${cfg.headers.length}" class="loading">Cargando...</td></tr>`;
    }

    try {
        const res = await fetch(`${API_REPORTS_URL}${cfg.endpoint}`);
        const json = await res.json().catch(() => ({}));

        if (res.ok && json.ok && Array.isArray(json.data)) {
            rawReportRows = json.data;
            if (cfg.filters?.includes('category')) {
                populateCategoriesFromRows(rawReportRows);
            }
            applyClientSideFilters();
        } else {
            rawReportRows = [];
            filteredReportRows = [];
            renderReportTable(json.message || 'No se pudieron cargar los datos del reporte.');
        }
    } catch (err) {
        console.error('Error al cargar reporte:', err);
        rawReportRows = [];
        filteredReportRows = [];
        renderReportTable('Error de conexión con el servidor.');
    }
}

function applyClientSideFilters() {
    const cfg = REPORTS_CONFIG[activeReportKey];
    if (!cfg) return;

    const q = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
    const dateFrom = document.getElementById('reportDateFrom')?.value || '';
    const dateTo = document.getElementById('reportDateTo')?.value || '';
    const category = document.getElementById('reportCategoryFilter')?.value || '';
    const minAmountRaw = document.getElementById('reportMinAmountFilter')?.value.trim() || '';
    const minStockRaw = document.getElementById('reportMinStockFilter')?.value.trim() || '';

    const minAmount = minAmountRaw !== '' ? Number(minAmountRaw) : NaN;
    const minStock = minStockRaw !== '' ? Number(minStockRaw) : NaN;

    const minAmountCheck = validateAndAdjustMinAmount({ adjustIfBelow: false });
    const minStockCheck = validateAndAdjustMinStock({ adjustIfBelow: false });
    const invalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

    if (invalidDateRange) {
        setDateRangeInvalidState(true);
        showReportWarning('Rango de fechas inválido: la fecha "Desde" no puede ser posterior a la fecha "Hasta".');
        filteredReportRows = [];
    } else if (minAmountCheck.belowFloor) {
        clearDateRangeInvalidState();
        showReportWarning(minAmountCheck.message);
        filteredReportRows = [];
    } else if (minStockCheck.belowFloor) {
        clearDateRangeInvalidState();
        showReportWarning(minStockCheck.message);
        filteredReportRows = [];
    } else {
        clearDateRangeInvalidState();
        hideReportWarning();
        filteredReportRows = rawReportRows.filter((row) =>
            cfg.matches(row, { q, dateFrom, dateTo, category, minAmount, minStock })
        );

        if (sortState.colIndex !== null && cfg.headers[sortState.colIndex]?.sortValue) {
            const getter = cfg.headers[sortState.colIndex].sortValue;
            const factor = sortState.direction === 'asc' ? 1 : -1;
            filteredReportRows = [...filteredReportRows].sort((a, b) => {
                const va = getter(a);
                const vb = getter(b);
                if (typeof va === 'number' && typeof vb === 'number') {
                    return (va - vb) * factor;
                }
                return String(va).localeCompare(String(vb), 'es') * factor;
            });
        }
    }

    currentPage = 1;
    renderReportHeaders(cfg.headers);
    updateReportSummary();
    renderReportTable(
        invalidDateRange
            ? 'Corrige el rango de fechas para ver los registros.'
            : minAmountCheck.belowFloor
                ? `${minAmountCheck.message} Ajusta el monto o sal del campo para restablecerlo.`
                : minStockCheck.belowFloor
                    ? `${minStockCheck.message} Ingresa 1 o más, o sal del campo para restablecerlo.`
                    : null
    );
    if (isChartVisible) {
        renderActiveReportChart();
    }
}

function renderReportTable(customMessage = null) {
    const cfg = REPORTS_CONFIG[activeReportKey];
    const tbody = document.getElementById('reportTableBody');
    const pageInfo = document.getElementById('pageInfo');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    if (!cfg || !tbody) return;

    const cols = cfg.headers.length;

    if (filteredReportRows.length === 0) {
        tbody.innerHTML = `<tr><td colspan="${cols}" class="text-center">${escapeHtml(customMessage || 'No hay registros para mostrar con los filtros actuales.')}</td></tr>`;
        if (pageInfo) pageInfo.textContent = '0 resultados';
        if (prevBtn) prevBtn.disabled = true;
        if (nextBtn) nextBtn.disabled = true;
        return;
    }

    const totalPages = Math.ceil(filteredReportRows.length / itemsPerPage);
    if (currentPage > totalPages) currentPage = totalPages;

    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const rowsToShow = filteredReportRows.slice(startIndex, endIndex);

    tbody.innerHTML = '';
    rowsToShow.forEach((row) => {
        const tr = document.createElement('tr');
        tr.innerHTML = cfg.renderRow(row);
        tbody.appendChild(tr);
    });

    if (pageInfo) {
        pageInfo.innerHTML = `Pág ${currentPage} de ${totalPages} <span class="hide-mobile">(Total: ${filteredReportRows.length})</span>`;
    }
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
}

// ---------------------------------------------------------------------
// Gráfica dinámica (Barras o Torta)
// ---------------------------------------------------------------------
function renderActiveReportChart() {
    const cfg = REPORTS_CONFIG[activeReportKey];
    const canvas = document.getElementById('reportCanvas');
    const legendEl = document.getElementById('reportChartLegend');
    const titleEl = document.getElementById('reportChartTitle');
    const badgeEl = document.getElementById('reportChartTypeBadge');

    if (!cfg?.chart || !canvas || !legendEl) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rowsForChart =
        itemsPerPage < filteredReportRows.length
            ? filteredReportRows.slice(0, itemsPerPage)
            : filteredReportRows;

    const series = cfg.chart.buildSeries(rowsForChart).filter((item) => Number.isFinite(item.value) && item.value > 0);

    if (titleEl) titleEl.textContent = cfg.chart.title;
    if (badgeEl) badgeEl.textContent = cfg.chart.badge;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    legendEl.innerHTML = '';

    if (series.length === 0) {
        ctx.fillStyle = '#64748b';
        ctx.font = '14px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('No hay datos numéricos para graficar con los filtros actuales.', canvas.width / 2, canvas.height / 2);
        return;
    }

    const limitedSeries = series.slice(0, 10);

    if (cfg.chart.type === 'pie') {
        drawPieChart(ctx, canvas, legendEl, limitedSeries, cfg.chart);
    } else {
        drawBarChart(ctx, canvas, legendEl, limitedSeries, cfg.chart);
    }
}

function drawPieChart(ctx, canvas, legendEl, series, cfgChart) {
    const total = series.reduce((acc, s) => acc + s.value, 0);
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const radius = Math.min(cx, cy) - 24;

    let startAngle = -Math.PI / 2;

    series.forEach((item, idx) => {
        const sliceAngle = (item.value / total) * Math.PI * 2;
        const endAngle = startAngle + sliceAngle;
        const color = CHART_PALETTE[idx % CHART_PALETTE.length];

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, startAngle, endAngle);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        const pct = ((item.value / total) * 100).toFixed(1);
        const legendRow = document.createElement('div');
        legendRow.className = 'report-legend-item';
        legendRow.innerHTML = `
            <span class="report-legend-swatch" style="background:${color}"></span>
            <span>${escapeHtml(item.label)}: <strong>${escapeHtml(formatMetricValue(item.value, cfgChart))}</strong> (${pct}%)</span>
        `;
        legendEl.appendChild(legendRow);

        startAngle = endAngle;
    });
}

function drawBarChart(ctx, canvas, legendEl, series, cfgChart) {
    const padLeft = 44;
    const padRight = 14;
    const padTop = 26;
    const padBottom = 56;
    const chartW = canvas.width - padLeft - padRight;
    const chartH = canvas.height - padTop - padBottom;
    const maxVal = Math.max(...series.map((s) => s.value), 1);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padLeft, padTop);
    ctx.lineTo(padLeft, padTop + chartH);
    ctx.lineTo(padLeft + chartW, padTop + chartH);
    ctx.stroke();

    const slotW = chartW / series.length;
    const barW = Math.min(40, Math.max(14, slotW * 0.52));

    series.forEach((item, idx) => {
        const barH = (item.value / maxVal) * (chartH - 12);
        const x = padLeft + idx * slotW + (slotW - barW) / 2;
        const y = padTop + chartH - barH;
        const color = CHART_PALETTE[idx % CHART_PALETTE.length];

        ctx.fillStyle = color;
        ctx.fillRect(x, y, barW, barH);

        ctx.fillStyle = '#005f73';
        ctx.font = 'bold 10.5px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(formatMetricValue(item.value, cfgChart), x + barW / 2, y - 5);

        const shortLabel = item.label.length > 9 ? `${item.label.slice(0, 8)}…` : item.label;
        ctx.fillStyle = '#334155';
        ctx.font = '10.5px "Segoe UI", sans-serif';
        ctx.fillText(shortLabel, x + barW / 2, padTop + chartH + 16);

        const legendRow = document.createElement('div');
        legendRow.className = 'report-legend-item';
        legendRow.innerHTML = `
            <span class="report-legend-swatch" style="background:${color}"></span>
            <span>${escapeHtml(item.label)}: <strong>${escapeHtml(formatMetricValue(item.value, cfgChart))}</strong></span>
        `;
        legendEl.appendChild(legendRow);
    });
}