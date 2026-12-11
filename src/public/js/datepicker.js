// =====================================================================
//  VetCare - Equipo 5 (Calendario emergente personalizado)
//  Reemplaza los input[type="date"] nativos por un selector en español
//  con combo box interno de Mes, flechas para el Año, bloqueo de días
//  futuros, formato dd/mm/aaaa y sincronización automática con YYYY-MM-DD.
// =====================================================================

(function () {
    const MONTHS_ES = [
        'Enero',
        'Febrero',
        'Marzo',
        'Abril',
        'Mayo',
        'Junio',
        'Julio',
        'Agosto',
        'Septiembre',
        'Octubre',
        'Noviembre',
        'Diciembre',
    ];

    const WEEKDAYS_ES = ['DO', 'LU', 'MA', 'MI', 'JU', 'VI', 'SA'];

    let activePopup = null;
    let activeWrapper = null;

    function getTodayDateOnly() {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }

    function parseIsoDate(isoStr) {
        if (!isoStr || typeof isoStr !== 'string') return null;
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoStr.trim());
        if (!match) return null;
        const year = Number(match[1]);
        const month = Number(match[2]) - 1;
        const day = Number(match[3]);
        const date = new Date(year, month, day);
        if (
            date.getFullYear() !== year ||
            date.getMonth() !== month ||
            date.getDate() !== day
        ) {
            return null;
        }
        return date;
    }

    function formatIsoDate(dateObj) {
        if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) return '';
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, '0');
        const d = String(dateObj.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function formatDisplayDate(dateObj) {
        if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) return '';
        const d = String(dateObj.getDate()).padStart(2, '0');
        const m = String(dateObj.getMonth() + 1).padStart(2, '0');
        const y = dateObj.getFullYear();
        return `${d}/${m}/${y}`;
    }

    function closeActivePopup() {
        if (activePopup) {
            activePopup.remove();
            activePopup = null;
        }
        if (activeWrapper) {
            activeWrapper.classList.remove('open');
            activeWrapper = null;
        }
    }

    function dispatchChangeEvents(inputEl) {
        inputEl.dispatchEvent(new Event('input', { bubbles: true }));
        inputEl.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function positionPopup(popup, anchorEl) {
        const rect = anchorEl.getBoundingClientRect();
        const popupWidth = 300;
        const margin = 8;

        let left = rect.left + window.scrollX;
        const maxLeft = window.scrollX + window.innerWidth - popupWidth - margin;
        if (left > maxLeft) left = Math.max(window.scrollX + margin, maxLeft);

        let top = rect.bottom + window.scrollY + 6;
        const estimatedHeight = 350;
        if (rect.bottom + estimatedHeight > window.innerHeight && rect.top > estimatedHeight) {
            top = rect.top + window.scrollY - estimatedHeight - 6;
        }

        popup.style.left = `${left}px`;
        popup.style.top = `${top}px`;
    }

    function openPopupForWrapper(wrapper) {
        const hiddenInput = wrapper.querySelector('input[type="date"]');
        const displayInput = wrapper.querySelector('.vetcare-date-input');
        if (!hiddenInput || !displayInput || hiddenInput.disabled) return;

        const isSameWrapper = activeWrapper === wrapper;
        closeActivePopup();
        if (isSameWrapper) return;

        const today = getTodayDateOnly();
        const todayTime = today.getTime();
        const parsedSelected = parseIsoDate(hiddenInput.value);
        const selectedDate =
            parsedSelected && parsedSelected.getTime() <= todayTime ? parsedSelected : null;

        let viewYear = selectedDate ? selectedDate.getFullYear() : today.getFullYear();
        let viewMonth = selectedDate ? selectedDate.getMonth() : today.getMonth();
        let isMonthPickerOpen = false;

        const popup = document.createElement('div');
        popup.className = 'vetcare-calendar-popup';
        popup.setAttribute('role', 'dialog');
        popup.setAttribute('aria-label', 'Seleccionar fecha');

        const header = document.createElement('div');
        header.className = 'vetcare-calendar-header';

        const prevMonthBtn = document.createElement('button');
        prevMonthBtn.type = 'button';
        prevMonthBtn.className = 'vetcare-calendar-nav';
        prevMonthBtn.innerHTML = '&lsaquo;';
        prevMonthBtn.title = 'Mes anterior';

        const monthComboBtn = document.createElement('button');
        monthComboBtn.type = 'button';
        monthComboBtn.className = 'vetcare-calendar-combo-btn';
        monthComboBtn.title = 'Elegir mes';

        const yearStepper = document.createElement('div');
        yearStepper.className = 'vetcare-calendar-year-stepper';

        const prevYearBtn = document.createElement('button');
        prevYearBtn.type = 'button';
        prevYearBtn.className = 'vetcare-calendar-mini-nav';
        prevYearBtn.innerHTML = '&lsaquo;';
        prevYearBtn.title = 'Año anterior';

        const yearLabel = document.createElement('span');
        yearLabel.className = 'vetcare-calendar-year-label';

        const nextYearBtn = document.createElement('button');
        nextYearBtn.type = 'button';
        nextYearBtn.className = 'vetcare-calendar-mini-nav';
        nextYearBtn.innerHTML = '&rsaquo;';
        nextYearBtn.title = 'Año siguiente';

        yearStepper.appendChild(prevYearBtn);
        yearStepper.appendChild(yearLabel);
        yearStepper.appendChild(nextYearBtn);

        const nextMonthBtn = document.createElement('button');
        nextMonthBtn.type = 'button';
        nextMonthBtn.className = 'vetcare-calendar-nav';
        nextMonthBtn.innerHTML = '&rsaquo;';
        nextMonthBtn.title = 'Mes siguiente';

        header.appendChild(prevMonthBtn);
        header.appendChild(monthComboBtn);
        header.appendChild(yearStepper);
        header.appendChild(nextMonthBtn);

        const bodyContainer = document.createElement('div');

        const footer = document.createElement('div');
        footer.className = 'vetcare-calendar-footer';

        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'vetcare-calendar-action clear';
        clearBtn.textContent = 'Borrar';

        const todayBtn = document.createElement('button');
        todayBtn.type = 'button';
        todayBtn.className = 'vetcare-calendar-action today';
        todayBtn.textContent = 'Hoy';

        footer.appendChild(clearBtn);
        footer.appendChild(todayBtn);

        popup.appendChild(header);
        popup.appendChild(bodyContainer);
        popup.appendChild(footer);

        function isAfterToday(dateObj) {
            return dateObj.getTime() > todayTime;
        }

        function clampViewToToday() {
            if (viewYear > today.getFullYear()) {
                viewYear = today.getFullYear();
                viewMonth = today.getMonth();
            } else if (viewYear === today.getFullYear() && viewMonth > today.getMonth()) {
                viewMonth = today.getMonth();
            }
        }

        function updateHeaderLabels() {
            clampViewToToday();
            monthComboBtn.innerHTML = `${MONTHS_ES[viewMonth]} <span class="combo-caret">▾</span>`;
            monthComboBtn.classList.toggle('active', isMonthPickerOpen);
            yearLabel.textContent = String(viewYear);

            const atOrAfterCurrentMonth =
                viewYear > today.getFullYear() ||
                (viewYear === today.getFullYear() && viewMonth >= today.getMonth());
            nextMonthBtn.disabled = atOrAfterCurrentMonth;
            nextYearBtn.disabled = viewYear >= today.getFullYear();
        }

        function renderMonthPicker() {
            bodyContainer.innerHTML = '';
            const grid = document.createElement('div');
            grid.className = 'vetcare-calendar-picker-grid';

            MONTHS_ES.forEach((mName, idx) => {
                const item = document.createElement('button');
                item.type = 'button';
                item.className = 'vetcare-calendar-picker-item';
                if (idx === viewMonth) item.classList.add('selected');

                const isFutureMonth =
                    viewYear > today.getFullYear() ||
                    (viewYear === today.getFullYear() && idx > today.getMonth());

                item.textContent = mName;
                if (isFutureMonth) {
                    item.disabled = true;
                    item.classList.add('disabled');
                } else {
                    item.addEventListener('click', (e) => {
                        e.stopPropagation();
                        viewMonth = idx;
                        isMonthPickerOpen = false;
                        renderView();
                    });
                }
                grid.appendChild(item);
            });

            bodyContainer.appendChild(grid);
        }

        function renderDaysGrid() {
            bodyContainer.innerHTML = '';

            const weekdaysRow = document.createElement('div');
            weekdaysRow.className = 'vetcare-calendar-weekdays';
            WEEKDAYS_ES.forEach((wd) => {
                const el = document.createElement('span');
                el.textContent = wd;
                weekdaysRow.appendChild(el);
            });

            const daysGrid = document.createElement('div');
            daysGrid.className = 'vetcare-calendar-days';

            const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
            const startWeekday = firstDayOfMonth.getDay();
            const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
            const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();
            const currentSelected = parseIsoDate(hiddenInput.value);

            for (let i = startWeekday - 1; i >= 0; i--) {
                const dayNum = daysInPrevMonth - i;
                const prevMonthDate = new Date(viewYear, viewMonth - 1, dayNum);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'vetcare-calendar-day other-month';
                btn.textContent = String(dayNum);

                if (isAfterToday(prevMonthDate)) {
                    btn.disabled = true;
                    btn.classList.add('disabled');
                } else {
                    btn.addEventListener('click', () => {
                        selectDate(prevMonthDate);
                    });
                }
                daysGrid.appendChild(btn);
            }

            for (let d = 1; d <= daysInMonth; d++) {
                const dateCandidate = new Date(viewYear, viewMonth, d);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'vetcare-calendar-day';
                btn.textContent = String(d);

                const isToday = dateCandidate.getTime() === todayTime;
                const isSelected =
                    currentSelected &&
                    dateCandidate.getTime() === currentSelected.getTime() &&
                    !isAfterToday(dateCandidate);

                if (isToday) btn.classList.add('today');
                if (isSelected) btn.classList.add('selected');

                if (isAfterToday(dateCandidate)) {
                    btn.disabled = true;
                    btn.classList.add('disabled');
                } else {
                    btn.addEventListener('click', () => {
                        selectDate(dateCandidate);
                    });
                }

                daysGrid.appendChild(btn);
            }

            const totalCells = daysGrid.children.length;
            const trailingCount = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
            for (let n = 1; n <= trailingCount; n++) {
                const nextMonthDate = new Date(viewYear, viewMonth + 1, n);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'vetcare-calendar-day other-month';
                btn.textContent = String(n);

                if (isAfterToday(nextMonthDate)) {
                    btn.disabled = true;
                    btn.classList.add('disabled');
                } else {
                    btn.addEventListener('click', () => {
                        selectDate(nextMonthDate);
                    });
                }
                daysGrid.appendChild(btn);
            }

            bodyContainer.appendChild(weekdaysRow);
            bodyContainer.appendChild(daysGrid);
        }

        function renderView() {
            updateHeaderLabels();
            if (isMonthPickerOpen) {
                renderMonthPicker();
            } else {
                renderDaysGrid();
            }
        }

        function selectDate(dateObj) {
            if (isAfterToday(dateObj)) return;
            hiddenInput.value = formatIsoDate(dateObj);
            displayInput.value = formatDisplayDate(dateObj);
            displayInput.classList.remove('date-invalid');
            hiddenInput.classList.remove('date-invalid');
            dispatchChangeEvents(hiddenInput);
            closeActivePopup();
        }

        monthComboBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            isMonthPickerOpen = !isMonthPickerOpen;
            renderView();
        });

        prevMonthBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            isMonthPickerOpen = false;
            viewMonth--;
            if (viewMonth < 0) {
                viewMonth = 11;
                viewYear--;
            }
            renderView();
        });

        nextMonthBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const atOrAfterCurrentMonth =
                viewYear > today.getFullYear() ||
                (viewYear === today.getFullYear() && viewMonth >= today.getMonth());
            if (atOrAfterCurrentMonth) return;

            isMonthPickerOpen = false;
            viewMonth++;
            if (viewMonth > 11) {
                viewMonth = 0;
                viewYear++;
            }
            renderView();
        });

        prevYearBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            isMonthPickerOpen = false;
            viewYear--;
            renderView();
        });

        nextYearBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (viewYear >= today.getFullYear()) return;
            isMonthPickerOpen = false;
            viewYear++;
            if (viewYear === today.getFullYear() && viewMonth > today.getMonth()) {
                viewMonth = today.getMonth();
            }
            renderView();
        });

        clearBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            hiddenInput.value = '';
            displayInput.value = '';
            displayInput.classList.remove('date-invalid');
            hiddenInput.classList.remove('date-invalid');
            dispatchChangeEvents(hiddenInput);
            closeActivePopup();
        });

        todayBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            selectDate(getTodayDateOnly());
        });

        popup.addEventListener('click', (e) => e.stopPropagation());

        renderView();
        document.body.appendChild(popup);
        positionPopup(popup, displayInput);

        activePopup = popup;
        activeWrapper = wrapper;
        wrapper.classList.add('open');
    }

    function enhanceDateInput(hiddenInput) {
        if (!hiddenInput || hiddenInput.dataset.vetcareEnhanced === 'true') return;
        hiddenInput.dataset.vetcareEnhanced = 'true';

        const todayIso = formatIsoDate(getTodayDateOnly());
        if (!hiddenInput.max) {
            hiddenInput.max = todayIso;
        }

        const wrapper = document.createElement('div');
        wrapper.className = 'vetcare-date-wrapper';

        hiddenInput.classList.add('vetcare-date-native-hidden');

        const displayInput = document.createElement('input');
        displayInput.type = 'text';
        displayInput.className = 'vetcare-date-input';
        displayInput.placeholder = 'dd/mm/aaaa';
        displayInput.readOnly = true;
        displayInput.autocomplete = 'off';
        if (hiddenInput.ariaLabel) {
            displayInput.setAttribute('aria-label', hiddenInput.ariaLabel);
        }
        if (hiddenInput.title) {
            displayInput.title = hiddenInput.title;
        }

        const iconBtn = document.createElement('button');
        iconBtn.type = 'button';
        iconBtn.className = 'vetcare-date-icon-btn';
        iconBtn.setAttribute('aria-label', 'Abrir calendario');
        iconBtn.title = 'Abrir calendario';

        const iconImg = document.createElement('img');
        iconImg.src = '/img/calendario.png';
        iconImg.alt = '';
        iconBtn.appendChild(iconImg);

        hiddenInput.parentNode.insertBefore(wrapper, hiddenInput);
        wrapper.appendChild(hiddenInput);
        wrapper.appendChild(displayInput);
        wrapper.appendChild(iconBtn);

        const syncFromHidden = () => {
            const rawVal = String(hiddenInput.value || '').trim();
            if (!rawVal) {
                displayInput.value = '';
                displayInput.classList.remove('date-invalid');
                hiddenInput.classList.remove('date-invalid');
                return;
            }
            const parsed = parseIsoDate(rawVal);
            const today = getTodayDateOnly();
            if (parsed && parsed.getTime() > today.getTime()) {
                hiddenInput.value = formatIsoDate(today);
                displayInput.value = formatDisplayDate(today);
                dispatchChangeEvents(hiddenInput);
                return;
            }
            displayInput.value = parsed ? formatDisplayDate(parsed) : '';
            displayInput.classList.toggle('date-invalid', hiddenInput.classList.contains('date-invalid'));
        };

        syncFromHidden();

        hiddenInput.addEventListener('change', syncFromHidden);
        hiddenInput.addEventListener('input', syncFromHidden);

        const observer = new MutationObserver(syncFromHidden);
        observer.observe(hiddenInput, { attributes: true, attributeFilter: ['class', 'disabled', 'value'] });

        displayInput.addEventListener('click', (e) => {
            e.stopPropagation();
            openPopupForWrapper(wrapper);
        });

        iconBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openPopupForWrapper(wrapper);
        });
    }

    function initAllDatePickers() {
        document.querySelectorAll('input[type="date"]').forEach(enhanceDateInput);
    }

    document.addEventListener('DOMContentLoaded', () => {
        initAllDatePickers();

        const domObserver = new MutationObserver(() => {
            initAllDatePickers();
        });
        domObserver.observe(document.body, { childList: true, subtree: true });
    });

    document.addEventListener('click', () => {
        closeActivePopup();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeActivePopup();
        }
    });

    window.addEventListener('resize', () => {
        if (activePopup && activeWrapper) {
            const displayInput = activeWrapper.querySelector('.vetcare-date-input');
            if (displayInput) positionPopup(activePopup, displayInput);
        }
    });
})();