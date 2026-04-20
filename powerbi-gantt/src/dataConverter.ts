import powerbi from "powerbi-visuals-api";
import DataView = powerbi.DataView;
import DataViewTable = powerbi.DataViewTable;

export interface GanttTask {
    id: string;
    name: string;
    start: Date;
    end: Date;
    category: string | null;
    progress: number | null;
    selectionIndex: number;
}

function roleIndex(table: DataViewTable, roleName: string): number {
    if (!table?.columns) return -1;
    return table.columns.findIndex((c) => c.roles && c.roles[roleName]);
}

function toDate(value: unknown): Date | null {
    if (value instanceof Date) return value;
    if (value === null || value === undefined || value === "") return null;
    const d = new Date(value as string);
    return isNaN(d.getTime()) ? null : d;
}

function normalizeProgress(raw: unknown): number | null {
    if (raw === null || raw === undefined || raw === "") return null;
    const n = Number(raw);
    if (!isFinite(n)) return null;
    if (n > 1.0001) return Math.max(0, Math.min(100, n)) / 100;
    return Math.max(0, Math.min(1, n));
}

export function convert(dataView: DataView): GanttTask[] {
    const table = dataView?.table;
    if (!table || !table.rows || !table.columns) return [];

    const taskIdx = roleIndex(table, "task");
    const startIdx = roleIndex(table, "startDate");
    const endIdx = roleIndex(table, "endDate");
    const catIdx = roleIndex(table, "category");
    const progIdx = roleIndex(table, "progress");

    if (taskIdx < 0 || startIdx < 0 || endIdx < 0) return [];

    const tasks: GanttTask[] = [];
    table.rows.forEach((row, i) => {
        const start = toDate(row[startIdx]);
        const end = toDate(row[endIdx]);
        const name = row[taskIdx]?.toString() ?? "";
        if (!start || !end || !name) return;
        const effectiveEnd = end.getTime() < start.getTime() ? start : end;
        tasks.push({
            id: `${name}__${i}`,
            name,
            start,
            end: effectiveEnd,
            category: catIdx >= 0 ? (row[catIdx]?.toString() ?? null) : null,
            progress: progIdx >= 0 ? normalizeProgress(row[progIdx]) : null,
            selectionIndex: i,
        });
    });
    return tasks;
}
