// =====================================================================
//  VetCare - Calendario Emergente Personalizado
//  Convierte inputs de tipo fecha en un selector estilizado con la
//  paleta de VetCare manteniendo el valor YYYY-MM-DD y disparando
//  el evento 'change' al seleccionar o limpiar.
// =====================================================================

(function () {
    const MONTHS_ES = [
        'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
        'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
    ];
    const WEEKDAYS_ES = ['DO', 'LU', 'MA', 'MI', 'JU', 'VI', 'SA'];

    let openPopup = null;

    function pad2(n) {
        return String(n).padStart(2, '0');
    }

    function toIsoFromParts(year, monthIndex, day) {
        return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
    }

    function parseIsoDate(isoStr) {
        if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) return null;
        const [y, m, d] = isoStr.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
        return dt;
    }

    function formatDisplayDate(isoStr) {
        const dt = parseIsoDate(isoStr);
        if (!dt) return '';
        return `${pad2(dt.getDate())}/${pad2(dt.getMonth() + 1)}/${dt.getFullYear()}`;
    }

    function closeOpenCalendar() {
        if (openPopup) {
            openPopup.classList.add('hidden');
            openPopup = null;
        }
    }

    function enhanceDateInput(dateInput) {
        if (!dateInput || dateInput.dataset.vetcareEnhanced === 'true') return;
        dateInput.dataset.vetcareEnhanced = 'true';

        // Mantenemos el input original oculto con type="date" para conservar su .value en YYYY-MM-DD
        dateInput.type = 'hidden';

        const wrapper = document.createElement('div');
        wrapper.className = 'vetcare-date-wrapper';
        if (dateInput.style.width === '100%') {
            wrapper.classList.add('full-width');
        }

        const displayInput = document.createElement('input');
        displayInput.type = 'text';
        displayInput.readOnly = true;
        displayInput.className = 'vetcare-date-input';
        displayInput.placeholder = 'dd/mm/aaaa';
        displayInput.title = dateInput.title || 'Seleccionar fecha';
        displayInput.setAttribute('aria-label', dateInput.getAttribute('aria-label') || 'Seleccionar fecha');

        const toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'vetcare-date-btn';
        toggleBtn.innerHTML = '<img src="/img/calendario.png" alt="Calendario" class="vetcare-date-icon">';
        toggleBtn.setAttribute('aria-label', 'Abrir calendario');

        const popup = document.createElement('div');
        popup.className = 'vetcare-calendar-popup hidden';

        const parent = dateInput.parentNode;
        parent.insertBefore(wrapper, dateInput);
        wrapper.appendChild(dateInput);
        wrapper.appendChild(displayInput);
        wrapper.appendChild(toggleBtn);
        wrapper.appendChild(popup);

        const now = new Date();
        let viewYear = now.getFullYear();
        let viewMonth = now.getMonth();

        function syncDisplayFromValue() {
            displayInput.value = formatDisplayDate(dateInput.value);
            const parsed = parseIsoDate(dateInput.value);
            if (parsed) {
                viewYear = parsed.getFullYear();
                viewMonth = parsed.getMonth();
            }
        }

        function setDateValue(newIso) {
            dateInput.value = newIso;
            syncDisplayFromValue();
            dateInput.dispatchEvent(new Event('change', { bubbles: true }));
        }

        function renderPopup() {
            const selectedIso = dateInput.value;
            const todayIso = toIsoFromParts(now.getFullYear(), now.getMonth(), now.getDate());

            const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
            const startWeekday = firstDayOfMonth.getDay();
            const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
            const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

            const cells = [];

            // Días del mes anterior
            for (let i = startWeekday - 1; i >= 0; i--) {
                const dayNum = daysInPrevMonth - i;
                const prevMonthDate = new Date(viewYear, viewMonth - 1, dayNum);
                const iso = toIsoFromParts(prevMonthDate.getFullYear(), prevMonthDate.getMonth(), dayNum);
                cells.push(`<button type="button" class="vetcare-cal-day muted" data-iso="${iso}">${dayNum}</button>`);
            }

            // Días del mes actual
            for (let d = 1; d <= daysInMonth; d++) {
                const iso = toIsoFromParts(viewYear, viewMonth, d);
                const classes = ['vetcare-cal-day'];
                if (iso === todayIso) classes.push('today');
                if (iso === selectedIso) classes.push('selected');
                cells.push(`<button type="button" class="${classes.join(' ')}" data-iso="${iso}">${d}</button>`);
            }

            // Completar hasta 42 celdas (6 semanas)
            const remaining = 42 - cells.length;
            for (let nextDay = 1; nextDay <= remaining; nextDay++) {
                const nextMonthDate = new Date(viewYear, viewMonth + 1, nextDay);
                const iso = toIsoFromParts(nextMonthDate.getFullYear(), nextMonthDate.getMonth(), nextDay);
                cells.push(`<button type="button" class="vetcare-cal-day muted" data-iso="${iso}">${nextDay}</button>`);
            }

            popup.innerHTML = `
                <div class="vetcare-cal-header">
                    <button type="button" class="vetcare-cal-nav-btn prev-month" aria-label="Mes anterior">‹</button>
                    <span class="vetcare-cal-title">${MONTHS_ES[viewMonth]} de ${viewYear}</span>
                    <button type="button" class="vetcare-cal-nav-btn next-month" aria-label="Mes siguiente">›</button>
                </div>
                <div class="vetcare-cal-weekdays">
                    ${WEEKDAYS_ES.map((w) => `<span>${w}</span>`).join('')}
                </div>
                <div class="vetcare-cal-days">
                    ${cells.join('')}
                </div>
                <div class="vetcare-cal-footer">
                    <button type="button" class="vetcare-cal-action clear">Borrar</button>
                    <button type="button" class="vetcare-cal-action today-btn">Hoy</button>
                </div>
            `;

            popup.querySelector('.prev-month')?.addEventListener('click', (e) => {
                e.stopPropagation();
                viewMonth--;
                if (viewMonth < 0) {
                    viewMonth = 11;
                    viewYear--;
                }
                renderPopup();
            });

            popup.querySelector('.next-month')?.addEventListener('click', (e) => {
                e.stopPropagation();
                viewMonth++;
                if (viewMonth > 11) {
                    viewMonth = 0;
                    viewYear++;
                }
                renderPopup();
            });

            popup.querySelectorAll('.vetcare-cal-day').forEach((btn) => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const pickedIso = btn.dataset.iso || '';
                    setDateValue(pickedIso);
                    closeOpenCalendar();
                });
            });

            popup.querySelector('.clear')?.addEventListener('click', (e) => {
                e.stopPropagation();
                setDateValue('');
                closeOpenCalendar();
            });

            popup.querySelector('.today-btn')?.addEventListener('click', (e) => {
                e.stopPropagation();
                viewYear = now.getFullYear();
                viewMonth = now.getMonth();
                setDateValue(todayIso);
                closeOpenCalendar();
            });
        }

        function openPopupToggle(e) {
            e.stopPropagation();
            const isAlreadyOpen = openPopup === popup && !popup.classList.contains('hidden');
            closeOpenCalendar();
            if (!isAlreadyOpen) {
                syncDisplayFromValue();
                renderPopup();
                popup.classList.remove('hidden');
                openPopup = popup;
            }
        }

        displayInput.addEventListener('click', openPopupToggle);
        toggleBtn.addEventListener('click', openPopupToggle);
        popup.addEventListener('click', (e) => e.stopPropagation());

        // Sincroniza si el código limpia el input con dateInput.value = ''
        const valueDescriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
        Object.defineProperty(dateInput, 'value', {
            get() {
                return valueDescriptor.get.call(dateInput);
            },
            set(val) {
                valueDescriptor.set.call(dateInput, val);
                syncDisplayFromValue();
            },
        });

        syncDisplayFromValue();
    }

    function initAllDatePickers() {
        document.querySelectorAll('input[type="date"]').forEach(enhanceDateInput);
    }

    document.addEventListener('DOMContentLoaded', initAllDatePickers);
    document.addEventListener('click', closeOpenCalendar);
    window.VetCareDatePicker = { enhance: enhanceDateInput, initAll: initAllDatePickers };
})();