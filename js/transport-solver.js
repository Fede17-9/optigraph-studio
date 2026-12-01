/**
 * @file js/transport-solver.js
 * @module TransportSolver
 * @fileoverview Resuelve el Problema de Transporte mediante Esquina Noroeste,
 * Costo Mínimo y Aproximación de Vogel, incluyendo balanceo automático y bitácora.
 */

class TransportSolver {
    /**
     * @param {number[][]} costs Matriz de costos m x n.
     * @param {number[]} supply Vector de ofertas (m).
     * @param {number[]} demand Vector de demandas (n).
     * @param {string[]} [rowLabels] Etiquetas de orígenes.
     * @param {string[]} [colLabels] Etiquetas de destinos.
     */
    constructor(costs, supply, demand, rowLabels = [], colLabels = []) {
        this.rawCosts = costs.map(row => [...row]);
        this.rawSupply = [...supply];
        this.rawDemand = [...demand];
        this.rowLabels = rowLabels.length ? [...rowLabels] : supply.map((_, i) => `O${i + 1}`);
        this.colLabels = colLabels.length ? [...colLabels] : demand.map((_, j) => `D${j + 1}`);
    }

    /**
     * Verifica si Oferta Total == Demanda Total. Si no, añade origen o destino ficticio.
     */
    balanceProblem() {
        const costs = this.rawCosts.map(r => [...r]);
        const supply = [...this.rawSupply];
        const demand = [...this.rawDemand];
        const rLabels = [...this.rowLabels];
        const cLabels = [...this.colLabels];

        const totalSupply = supply.reduce((a, b) => a + b, 0);
        const totalDemand = demand.reduce((a, b) => a + b, 0);
        let dummyAdded = null;

        if (totalSupply > totalDemand) {
            const diff = totalSupply - totalDemand;
            demand.push(diff);
            cLabels.push('Ficticio');
            costs.forEach(row => row.push(0));
            dummyAdded = { type: 'column', amount: diff, label: 'Destino Ficticio' };
        } else if (totalDemand > totalSupply) {
            const diff = totalDemand - totalSupply;
            supply.push(diff);
            rLabels.push('Ficticio');
            costs.push(new Array(demand.length).fill(0));
            dummyAdded = { type: 'row', amount: diff, label: 'Origen Ficticio' };
        }

        return { costs, supply, demand, rLabels, cLabels, dummyAdded, totalSupply, totalDemand };
    }

    /**
     * Punto de entrada principal.
     * @param {'northwest'|'mincost'|'vogel'} method Método seleccionado.
     */
    solve(method = 'northwest') {
        const balanced = this.balanceProblem();
        const { costs, rLabels, cLabels, dummyAdded } = balanced;
        const remSupply = [...balanced.supply];
        const remDemand = [...balanced.demand];
        const m = remSupply.length;
        const n = remDemand.length;

        const allocation = Array.from({ length: m }, () => Array(n).fill(0));
        const activeRows = new Array(m).fill(true);
        const activeCols = new Array(n).fill(true);
        const stepHistory = [];

        let iteration = 1;

        while (activeRows.some(Boolean) && activeCols.some(Boolean)) {
            let selected = null;
            let stepNote = '';
            let penaltiesInfo = null;

            if (method === 'northwest') {
                selected = this._pickNorthwest(activeRows, activeCols);
                stepNote = `Celda superior izquierda disponible: (${rLabels[selected.i]}, ${cLabels[selected.j]})`;
            } else if (method === 'mincost') {
                const res = this._pickMinCost(costs, activeRows, activeCols);
                selected = res.cell;
                stepNote = res.tieCount > 1
                    ? `Costo mínimo = ${res.minVal} (Empate entre ${res.tieCount} celdas; elegida (${rLabels[selected.i]}, ${cLabels[selected.j]}))`
                    : `Costo mínimo disponible = ${res.minVal} en (${rLabels[selected.i]}, ${cLabels[selected.j]})`;
            } else if (method === 'vogel') {
                const res = this._pickVogel(costs, activeRows, activeCols, rLabels, cLabels);
                selected = res.cell;
                penaltiesInfo = { rowPenalties: res.rowPenalties, colPenalties: res.colPenalties };
                stepNote = res.note;
            }

            if (!selected) break;

            const { i, j } = selected;
            const qty = Math.min(remSupply[i], remDemand[j]);
            allocation[i][j] = qty;
            remSupply[i] -= qty;
            remDemand[j] -= qty;

            let closedEntity = '';
            if (remSupply[i] === 0 && remDemand[j] === 0) {
                // Caso degenerado: cerrar solo una para mantener m + n - 1 variables básicas
                const remainingActiveRows = activeRows.filter(Boolean).length;
                const remainingActiveCols = activeCols.filter(Boolean).length;
                if (remainingActiveRows > 1) {
                    activeRows[i] = false;
                    closedEntity = `Se agota ${rLabels[i]} (degeneración: ${cLabels[j]} queda con 0)`;
                } else {
                    activeCols[j] = false;
                    closedEntity = `Se agotan ${rLabels[i]} y ${cLabels[j]}`;
                }
            } else if (remSupply[i] === 0) {
                activeRows[i] = false;
                closedEntity = `Se tacha fila ${rLabels[i]}`;
            } else {
                activeCols[j] = false;
                closedEntity = `Se tacha columna ${cLabels[j]}`;
            }

            stepHistory.push({
                iteration,
                method,
                i,
                j,
                originLabel: rLabels[i],
                destLabel: cLabels[j],
                unitCost: costs[i][j],
                assigned: qty,
                stepCost: qty * costs[i][j],
                remSupply: [...remSupply],
                remDemand: [...remDemand],
                allocationSnapshot: allocation.map(r => [...r]),
                penaltiesInfo,
                note: `${stepNote}. Asignadas ${qty} u → ${closedEntity}.`
            });

            iteration++;
        }

        let totalCost = 0;
        let basicVariablesCount = 0;
        for (let i = 0; i < m; i++) {
            for (let j = 0; j < n; j++) {
                if (allocation[i][j] > 0) {
                    totalCost += allocation[i][j] * costs[i][j];
                    basicVariablesCount++;
                }
            }
        }

        const expectedBasic = m + n - 1;
        const isDegenerate = basicVariablesCount < expectedBasic;

        return {
            method,
            costs,
            supply: balanced.supply,
            demand: balanced.demand,
            rowLabels: rLabels,
            colLabels: cLabels,
            dummyAdded,
            allocation,
            totalCost,
            basicVariablesCount,
            expectedBasic,
            isDegenerate,
            stepHistory
        };
    }

    _pickNorthwest(activeRows, activeCols) {
        const i = activeRows.findIndex(Boolean);
        const j = activeCols.findIndex(Boolean);
        return i !== -1 && j !== -1 ? { i, j } : null;
    }

    _pickMinCost(costs, activeRows, activeCols) {
        let minVal = Infinity;
        let candidates = [];
        for (let i = 0; i < activeRows.length; i++) {
            if (!activeRows[i]) continue;
            for (let j = 0; j < activeCols.length; j++) {
                if (!activeCols[j]) continue;
                const c = costs[i][j];
                if (c < minVal) {
                    minVal = c;
                    candidates = [{ i, j }];
                } else if (c === minVal) {
                    candidates.push({ i, j });
                }
            }
        }
        return { cell: candidates[0] || null, minVal, tieCount: candidates.length };
    }

    _pickVogel(costs, activeRows, activeCols, rLabels, cLabels) {
        const rowPenalties = activeRows.map((active, i) => {
            if (!active) return null;
            const vals = [];
            for (let j = 0; j < activeCols.length; j++) {
                if (activeCols[j]) vals.push(costs[i][j]);
            }
            vals.sort((a, b) => a - b);
            return vals.length >= 2 ? vals[1] - vals[0] : (vals[0] ?? 0);
        });

        const colPenalties = activeCols.map((active, j) => {
            if (!active) return null;
            const vals = [];
            for (let i = 0; i < activeRows.length; i++) {
                if (activeRows[i]) vals.push(costs[i][j]);
            }
            vals.sort((a, b) => a - b);
            return vals.length >= 2 ? vals[1] - vals[0] : (vals[0] ?? 0);
        });

        let maxPenalty = -1;
        let bestTarget = null;

        rowPenalties.forEach((p, idx) => {
            if (p !== null && p > maxPenalty) {
                maxPenalty = p;
                bestTarget = { type: 'row', index: idx };
            }
        });

        colPenalties.forEach((p, idx) => {
            if (p !== null && p > maxPenalty) {
                maxPenalty = p;
                bestTarget = { type: 'col', index: idx };
            }
        });

        let chosenCell = null;
        let minCellCost = Infinity;

        if (bestTarget.type === 'row') {
            const i = bestTarget.index;
            for (let j = 0; j < activeCols.length; j++) {
                if (activeCols[j] && costs[i][j] < minCellCost) {
                    minCellCost = costs[i][j];
                    chosenCell = { i, j };
                }
            }
        } else {
            const j = bestTarget.index;
            for (let i = 0; i < activeRows.length; i++) {
                if (activeRows[i] && costs[i][j] < minCellCost) {
                    minCellCost = costs[i][j];
                    chosenCell = { i, j };
                }
            }
        }

        const targetName = bestTarget.type === 'row'
            ? `Fila ${rLabels[bestTarget.index]}`
            : `Columna ${cLabels[bestTarget.index]}`;

        return {
            cell: chosenCell,
            rowPenalties,
            colPenalties,
            note: `Mayor penalización = ${maxPenalty} (${targetName}) → menor costo = ${minCellCost} en (${rLabels[chosenCell.i]}, ${cLabels[chosenCell.j]})`
        };
    }
}