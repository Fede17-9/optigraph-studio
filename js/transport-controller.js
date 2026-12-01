/**
 * @file js/transport-controller.js
 * @module TransportController
 * @fileoverview Controlador de la vista del Problema de Transporte en OptiGraph Studio.
 */

class TransportController {
    constructor(container) {
        this.container = container;
        this.method = 'vogel';
        this.lastResult = null;
        this._initPresetData();
        this.render();
    }

    _initPresetData() {
        // Ejercicio de clase: Distribución óptima de despliegue de software (5x6 equilibrado = 500)
        this.rows = 5;
        this.cols = 6;
        this.rowLabels = [
            'O1 - Pereira',
            'O2 - Medellín',
            'O3 - Bogotá',
            'O4 - Cali',
            'O5 - Barranquilla'
        ];
        this.colLabels = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6'];
        this.costs = [
            [12, 14, 11, 13, 15, 16],
            [10, 13, 14, 16, 12, 15],
            [13, 11, 10, 12, 14, 11],
            [15, 16, 12, 11, 13, 14],
            [14, 12, 13, 15, 11, 10]
        ];
        this.supply = [80, 120, 100, 90, 110];
        this.demand = [70, 60, 80, 90, 100, 100];
    }

    show() {
        this.container.hidden = false;
        this.render();
    }

    hide() {
        this.container.hidden = true;
    }

    resizeMatrix(newRows, newCols) {
        this.rows = Math.max(2, Math.min(10, newRows));
        this.cols = Math.max(2, Math.min(10, newCols));
        this.rowLabels = Array.from({ length: this.rows }, (_, i) => this.rowLabels[i] ?? `O${i + 1}`);
        this.colLabels = Array.from({ length: this.cols }, (_, j) => this.colLabels[j] ?? `D${j + 1}`);
        this.costs = Array.from({ length: this.rows }, (_, i) =>
            Array.from({ length: this.cols }, (_, j) => this.costs[i]?.[j] ?? 1)
        );
        this.supply = Array.from({ length: this.rows }, (_, i) => this.supply[i] ?? 10);
        this.demand = Array.from({ length: this.cols }, (_, j) => this.demand[j] ?? 10);
        this.lastResult = null;
        this.render();
    }

    readInputsFromDom() {
        for (let i = 0; i < this.rows; i++) {
            const supInput = this.container.querySelector(`[data-supply="${i}"]`);
            this.supply[i] = Math.max(0, Number(supInput?.value || 0));
            for (let j = 0; j < this.cols; j++) {
                const costInput = this.container.querySelector(`[data-cost="${i}-${j}"]`);
                this.costs[i][j] = Math.max(0, Number(costInput?.value || 0));
            }
        }
        for (let j = 0; j < this.cols; j++) {
            const demInput = this.container.querySelector(`[data-demand="${j}"]`);
            this.demand[j] = Math.max(0, Number(demInput?.value || 0));
        }
    }

    solveCurrent() {
        this.readInputsFromDom();
        const solver = new TransportSolver(this.costs, this.supply, this.demand, this.rowLabels, this.colLabels);
        this.lastResult = solver.solve(this.method);
        this.render();
    }

    compareAllMethods() {
        this.readInputsFromDom();
        const solver = new TransportSolver(this.costs, this.supply, this.demand, this.rowLabels, this.colLabels);
        const nw = solver.solve('northwest');
        const mc = solver.solve('mincost');
        const vg = solver.solve('vogel');

        Swal.fire({
            title: 'Comparativa de Soluciones Iniciales',
            html: `
                <div class="text-left text-xs space-y-2 font-mono">
                    <div class="p-2.5 rounded bg-slate-800 border border-slate-700 flex justify-between">
                        <span>1. Esquina Noroeste:</span>
                        <strong class="text-sky-400">Z = ${nw.totalCost}</strong>
                    </div>
                    <div class="p-2.5 rounded bg-slate-800 border border-slate-700 flex justify-between">
                        <span>2. Costo Mínimo:</span>
                        <strong class="text-amber-400">Z = ${mc.totalCost}</strong>
                    </div>
                    <div class="p-2.5 rounded bg-slate-800 border border-emerald-700 flex justify-between">
                        <span>3. Aproximación de Vogel:</span>
                        <strong class="text-emerald-400">Z = ${vg.totalCost}</strong>
                    </div>
                </div>
            `,
            confirmButtonColor: '#10b981',
            customClass: { popup: 'og-modal', title: 'og-modal-title', htmlContainer: 'og-modal-text' }
        });
    }

    render() {
        const res = this.lastResult;
        const displayRows = res ? res.rowLabels.length : this.rows;
        const displayCols = res ? res.colLabels.length : this.cols;

        let tableRowsHtml = '';
        for (let i = 0; i < displayRows; i++) {
            const isDummyRow = res && i >= this.rows;
            const rLabel = res ? res.rowLabels[i] : `Origen ${i + 1}`;
            let cellsHtml = '';

            for (let j = 0; j < displayCols; j++) {
                const isDummyCol = res && j >= this.cols;
                const costVal = res ? res.costs[i][j] : this.costs[i][j];
                const allocVal = res ? res.allocation[i][j] : 0;

                cellsHtml += `
                    <td class="border border-slate-700 p-1.5 relative ${allocVal > 0 ? 'bg-emerald-950/50' : 'bg-slate-900'}">
                        <div class="flex items-center justify-between gap-1">
                            ${(isDummyRow || isDummyCol)
                        ? `<span class="text-xs font-mono text-slate-400 px-2">0</span>`
                        : `<input type="number" min="0" step="any" data-cost="${i}-${j}" value="${costVal}"
                                    class="w-14 bg-slate-800 border border-slate-600 rounded px-1.5 py-1 text-xs font-mono text-slate-100 text-center">`
                    }
                            ${allocVal > 0
                        ? `<span class="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold text-xs font-mono shadow">${allocVal}</span>`
                        : `<span class="text-[10px] text-slate-600 font-mono">—</span>`
                    }
                        </div>
                    </td>`;
            }

            const supVal = res ? res.supply[i] : this.supply[i];
            tableRowsHtml += `
                <tr>
                    <th class="border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-left font-semibold text-slate-300">${rLabel}</th>
                    ${cellsHtml}
                    <td class="border border-slate-700 bg-slate-800/80 p-1.5 text-center">
                        ${isDummyRow
                    ? `<span class="text-xs font-mono text-amber-300 font-bold">${supVal}</span>`
                    : `<input type="number" min="0" step="any" data-supply="${i}" value="${supVal}"
                                class="w-16 bg-slate-900 border border-sky-700 rounded px-1.5 py-1 text-xs font-mono text-sky-300 text-center font-bold">`
                }
                    </td>
                </tr>`;
        }

        let demandCellsHtml = '';
        for (let j = 0; j < displayCols; j++) {
            const isDummyCol = res && j >= this.cols;
            const demVal = res ? res.demand[j] : this.demand[j];
            demandCellsHtml += `
                <td class="border border-slate-700 bg-slate-800/80 p-1.5 text-center">
                    ${isDummyCol
                    ? `<span class="text-xs font-mono text-amber-300 font-bold">${demVal}</span>`
                    : `<input type="number" min="0" step="any" data-demand="${j}" value="${demVal}"
                            class="w-16 bg-slate-900 border border-amber-700 rounded px-1.5 py-1 text-xs font-mono text-amber-300 text-center font-bold">`
                }
                </td>`;
        }

        const stepsHtml = res
            ? res.stepHistory.map(s => `
                <div class="bg-slate-900 border border-slate-700 rounded-xl p-3 space-y-1 text-xs">
                    <div class="flex justify-between items-center border-b border-slate-800 pb-1">
                        <span class="font-bold text-emerald-400">Iteración ${s.iteration}</span>
                        <span class="font-mono text-slate-300 bg-slate-800 px-2 py-0.5 rounded">
                            +${s.assigned} × $${s.unitCost} = $${s.stepCost}
                        </span>
                    </div>
                    <p class="text-slate-300 text-[11px]">${s.note}</p>
                </div>`).join('')
            : `<div class="text-center py-12 text-slate-500 text-xs">Configure la matriz y presione "Resolver Transporte".</div>`;

        this.container.innerHTML = `
            <div class="flex flex-1 h-full overflow-hidden">
                <aside class="w-64 bg-slate-800 border-r border-slate-700 p-4 flex flex-col justify-between">
                    <div class="space-y-4">
                        <h2 class="text-xs font-bold uppercase tracking-wider text-slate-400">Configuración Transporte</h2>
                        <div class="grid grid-cols-2 gap-2">
                            <div>
                                <label class="text-[11px] text-slate-400">Orígenes (m)</label>
                                <input id="tr-rows" type="number" min="2" max="10" value="${this.rows}"
                                    class="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs font-mono">
                            </div>
                            <div>
                                <label class="text-[11px] text-slate-400">Destinos (n)</label>
                                <input id="tr-cols" type="number" min="2" max="10" value="${this.cols}"
                                    class="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs font-mono">
                            </div>
                        </div>
                        <button id="tr-btn-resize" type="button"
                            class="w-full py-2 px-3 bg-slate-700 hover:bg-slate-600 text-xs font-medium rounded-lg border border-slate-600">
                            Aplicar Dimensiones
                        </button>
                        <hr class="border-slate-700">
                        <div>
                            <label class="text-[11px] font-bold uppercase text-emerald-400">Método de Solución</label>
                            <select id="tr-method"
                                class="w-full mt-1 bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg p-2.5">
                                <option value="northwest" ${this.method === 'northwest' ? 'selected' : ''}>1. Esquina Noroeste</option>
                                <option value="mincost" ${this.method === 'mincost' ? 'selected' : ''}>2. Costo Mínimo</option>
                                <option value="vogel" ${this.method === 'vogel' ? 'selected' : ''}>3. Aproximación de Vogel (VAM)</option>
                            </select>
                        </div>
                        <button id="tr-btn-compare" type="button"
                            class="w-full py-2 px-3 bg-sky-950/70 hover:bg-sky-900 text-sky-300 border border-sky-700 text-xs font-semibold rounded-lg">
                            📊 Comparar los 3 Métodos
                        </button>
                    </div>
                    <button id="tr-btn-solve" type="button"
                        class="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm rounded-xl shadow-lg">
                        ⚡ Resolver Transporte
                    </button>
                </aside>

                <main class="flex-1 bg-slate-950 p-6 overflow-auto flex flex-col justify-between">
                    <div class="space-y-4">
                        <div class="flex items-center justify-between">
                            <div>
                                <h2 class="text-base font-bold text-slate-100">Tabla de Costos y Asignación</h2>
                                <p class="text-xs text-slate-400">Ingrese costos unitarios en cada celda; las asignaciones aparecen en verde.</p>
                            </div>
                            ${res ? `
                                <div class="bg-emerald-950/80 border border-emerald-600 px-4 py-2 rounded-xl text-right">
                                    <span class="text-[11px] text-emerald-300 block">Costo Total Z</span>
                                    <span class="text-lg font-extrabold font-mono text-emerald-400">$${res.totalCost}</span>
                                </div>` : ''}
                        </div>

                        ${res?.dummyAdded ? `
                            <div class="p-3 rounded-lg bg-amber-950/50 border border-amber-700 text-amber-200 text-xs">
                                ⚠️ Problema desbalanceado: se agregó automáticamente un <strong>${res.dummyAdded.label}</strong> con capacidad/demanda de <strong>${res.dummyAdded.amount}</strong> y costo 0.
                            </div>` : ''}

                        <div class="overflow-x-auto rounded-xl border border-slate-700 shadow-xl">
                            <table class="w-full border-collapse text-xs">
                                <thead>
                                    <tr>
                                        <th class="border border-slate-700 bg-slate-800 px-3 py-2 text-left text-slate-400">Origen \\ Destino</th>
                                        ${Array.from({ length: displayCols }, (_, j) =>
            `<th class="border border-slate-700 bg-slate-800 px-3 py-2 text-center text-slate-200">${res ? res.colLabels[j] : `Destino ${j + 1}`}</th>`
        ).join('')}
                                        <th class="border border-slate-700 bg-sky-950 px-3 py-2 text-center text-sky-300">Oferta</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${tableRowsHtml}
                                    <tr>
                                        <th class="border border-slate-700 bg-amber-950 px-3 py-2 text-left text-amber-300">Demanda</th>
                                        ${demandCellsHtml}
                                        <td class="border border-slate-700 bg-slate-900 px-3 py-2 text-center font-mono text-slate-400">
                                            ${res ? `${res.basicVariablesCount}/${res.expectedBasic} básicas` : '—'}
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </main>

                <aside class="w-96 bg-slate-800 border-l border-slate-700 flex flex-col">
                    <div class="p-4 border-b border-slate-700">
                        <h2 class="text-sm font-bold text-slate-200">Procedimiento Paso a Paso</h2>
                        <p class="text-xs text-slate-400">Asignaciones iterativas y penalizaciones</p>
                    </div>
                    <div class="flex-1 overflow-y-auto p-4 space-y-2.5">${stepsHtml}</div>
                </aside>
            </div>`;

        this._bindEvents();
    }

    _bindEvents() {
        this.container.querySelector('#tr-method')?.addEventListener('change', (e) => {
            this.method = e.target.value;
        });
        this.container.querySelector('#tr-btn-resize')?.addEventListener('click', () => {
            const r = Number(this.container.querySelector('#tr-rows').value);
            const c = Number(this.container.querySelector('#tr-cols').value);
            this.resizeMatrix(r, c);
        });
        this.container.querySelector('#tr-btn-solve')?.addEventListener('click', () => this.solveCurrent());
        this.container.querySelector('#tr-btn-compare')?.addEventListener('click', () => this.compareAllMethods());
    }
}