import powerbi from "powerbi-visuals-api";
import "./../style/visual.less";

import IVisual = powerbi.extensibility.visual.IVisual;
import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import EnumerateVisualObjectInstancesOptions = powerbi.EnumerateVisualObjectInstancesOptions;
import VisualObjectInstance = powerbi.VisualObjectInstance;
import VisualObjectInstanceEnumerationObject = powerbi.VisualObjectInstanceEnumerationObject;
import IVisualHost = powerbi.extensibility.visual.IVisualHost;

import * as d3 from "d3";
import { Selection } from "d3-selection";

import { convert, GanttTask } from "./dataConverter";
import { parseSettings, GanttSettings, DEFAULT_SETTINGS } from "./settings";

type SVG = Selection<SVGSVGElement, unknown, null, undefined>;
type G = Selection<SVGGElement, unknown, null, undefined>;

const MARGIN = { top: 30, right: 20, bottom: 20, left: 160 };
const ROW_PADDING = 6;
const CATEGORY_PALETTE = [
    "#4B8BBE", "#E27D60", "#85CDCA", "#E8A87C", "#C38D9E",
    "#41B3A3", "#F4B860", "#B565A7", "#6B5B95", "#88B04B",
];

export class GanttChart implements IVisual {
    private host: IVisualHost;
    private root: HTMLElement;
    private svg: SVG;
    private axisGroup: G;
    private rowsGroup: G;
    private barsGroup: G;
    private gridGroup: G;
    private tooltipDiv: HTMLDivElement;
    private settings: GanttSettings = DEFAULT_SETTINGS;

    constructor(options: VisualConstructorOptions) {
        this.host = options.host;
        this.root = options.element;
        this.root.style.overflow = "auto";

        const container = d3.select(this.root).append("div").attr("class", "gantt-root");

        this.svg = container.append("svg").attr("class", "gantt-svg") as SVG;
        this.gridGroup = this.svg.append("g").attr("class", "gantt-grid") as G;
        this.rowsGroup = this.svg.append("g").attr("class", "gantt-rows") as G;
        this.axisGroup = this.svg.append("g").attr("class", "gantt-axis") as G;
        this.barsGroup = this.svg.append("g").attr("class", "gantt-bars") as G;

        this.tooltipDiv = document.createElement("div");
        this.tooltipDiv.className = "gantt-tooltip";
        this.tooltipDiv.style.display = "none";
        this.root.appendChild(this.tooltipDiv);
    }

    public update(options: VisualUpdateOptions): void {
        if (!options?.dataViews?.length) {
            this.clear();
            return;
        }
        const dataView = options.dataViews[0];
        this.settings = parseSettings(dataView);

        const tasks = convert(dataView);
        if (tasks.length === 0) {
            this.clear("No data — bind Task, Start Date and End Date fields.");
            return;
        }

        const viewport = options.viewport;
        this.render(tasks, viewport.width, viewport.height);
    }

    private clear(message?: string): void {
        this.gridGroup.selectAll("*").remove();
        this.rowsGroup.selectAll("*").remove();
        this.axisGroup.selectAll("*").remove();
        this.barsGroup.selectAll("*").remove();
        if (message) {
            this.axisGroup
                .append("text")
                .attr("x", 12)
                .attr("y", 24)
                .attr("fill", this.settings.axis.fontColor)
                .attr("font-size", this.settings.axis.fontSize)
                .text(message);
        }
    }

    private render(tasks: GanttTask[], width: number, height: number): void {
        const s = this.settings;
        const rowHeight = s.taskConfig.barHeight + ROW_PADDING * 2;
        const innerHeight = Math.max(rowHeight * tasks.length, 40);
        const totalHeight = Math.max(height, innerHeight + MARGIN.top + MARGIN.bottom);
        const totalWidth = Math.max(width, MARGIN.left + MARGIN.right + 200);

        this.svg.attr("width", totalWidth).attr("height", totalHeight);

        const minDate = d3.min(tasks, (t) => t.start) as Date;
        const maxDate = d3.max(tasks, (t) => t.end) as Date;
        const xScale = d3
            .scaleTime()
            .domain([minDate, maxDate])
            .range([MARGIN.left, totalWidth - MARGIN.right])
            .nice();

        const yScale = d3
            .scaleBand<string>()
            .domain(tasks.map((t) => t.id))
            .range([MARGIN.top, MARGIN.top + innerHeight])
            .padding(0.15);

        this.drawGrid(xScale, yScale, tasks, totalHeight);
        this.drawAxes(xScale, yScale, tasks, totalWidth);
        this.drawBars(xScale, yScale, tasks);
    }

    private drawGrid(
        xScale: d3.ScaleTime<number, number>,
        yScale: d3.ScaleBand<string>,
        tasks: GanttTask[],
        totalHeight: number,
    ): void {
        const ticks = xScale.ticks(8);
        const gridLines = this.gridGroup
            .selectAll<SVGLineElement, Date>("line.vgrid")
            .data(ticks, (d: Date) => d.toISOString());

        gridLines
            .enter()
            .append("line")
            .attr("class", "vgrid")
            .merge(gridLines as never)
            .attr("x1", (d) => xScale(d))
            .attr("x2", (d) => xScale(d))
            .attr("y1", MARGIN.top)
            .attr("y2", totalHeight - MARGIN.bottom)
            .attr("stroke", this.settings.axis.gridColor)
            .attr("stroke-width", 1);

        gridLines.exit().remove();

        const rows = this.rowsGroup
            .selectAll<SVGRectElement, GanttTask>("rect.row")
            .data(tasks, (d) => d.id);

        rows.enter()
            .append("rect")
            .attr("class", "row")
            .merge(rows as never)
            .attr("x", 0)
            .attr("width", xScale.range()[1])
            .attr("y", (d) => yScale(d.id)!)
            .attr("height", yScale.bandwidth())
            .attr("fill", (_d, i) => (i % 2 === 0 ? "#FAFAFA" : "#FFFFFF"));

        rows.exit().remove();
    }

    private drawAxes(
        xScale: d3.ScaleTime<number, number>,
        yScale: d3.ScaleBand<string>,
        tasks: GanttTask[],
        totalWidth: number,
    ): void {
        this.axisGroup.selectAll("*").remove();
        const s = this.settings.axis;

        const xAxis = d3.axisTop(xScale).ticks(8);
        const xg = this.axisGroup
            .append("g")
            .attr("class", "x-axis")
            .attr("transform", `translate(0, ${MARGIN.top})`)
            .call(xAxis as never);

        xg.selectAll("text").attr("fill", s.fontColor).attr("font-size", s.fontSize);
        xg.selectAll("line,path").attr("stroke", s.gridColor);

        const labelMap = new Map<string, GanttTask>();
        tasks.forEach((t) => labelMap.set(t.id, t));

        const yAxis = d3
            .axisLeft(yScale)
            .tickFormat((id) => labelMap.get(id as string)?.name ?? "");
        const yg = this.axisGroup
            .append("g")
            .attr("class", "y-axis")
            .attr("transform", `translate(${MARGIN.left}, 0)`)
            .call(yAxis as never);

        yg.selectAll("text")
            .attr("fill", s.fontColor)
            .attr("font-size", s.fontSize)
            .each(function (this: SVGTextElement) {
                const text = d3.select(this);
                const raw = text.text();
                if (raw.length > 22) text.text(raw.slice(0, 20) + "…").append("title").text(raw);
            });
        yg.selectAll("line,path").attr("stroke", s.gridColor);
    }

    private categoryColor(category: string | null, fallback: string): string {
        if (!category) return fallback;
        let hash = 0;
        for (let i = 0; i < category.length; i++) hash = (hash * 31 + category.charCodeAt(i)) | 0;
        return CATEGORY_PALETTE[Math.abs(hash) % CATEGORY_PALETTE.length];
    }

    private drawBars(
        xScale: d3.ScaleTime<number, number>,
        yScale: d3.ScaleBand<string>,
        tasks: GanttTask[],
    ): void {
        const s = this.settings.taskConfig;
        const barHeight = Math.min(s.barHeight, yScale.bandwidth());
        const yOffset = (yScale.bandwidth() - barHeight) / 2;

        const groups = this.barsGroup
            .selectAll<SVGGElement, GanttTask>("g.task")
            .data(tasks, (d) => d.id);

        const enter = groups.enter().append("g").attr("class", "task");
        enter.append("rect").attr("class", "task-bar");
        enter.append("rect").attr("class", "task-progress");
        enter.append("text").attr("class", "task-label");

        const merged = enter.merge(groups as never);

        merged.each((d, i, nodes) => {
            const g = d3.select(nodes[i]);
            const x = xScale(d.start);
            const w = Math.max(2, xScale(d.end) - xScale(d.start));
            const y = yScale(d.id)! + yOffset;
            const fill = this.categoryColor(d.category, s.barColor);

            g.select<SVGRectElement>("rect.task-bar")
                .attr("x", x)
                .attr("y", y)
                .attr("width", w)
                .attr("height", barHeight)
                .attr("rx", 3)
                .attr("ry", 3)
                .attr("fill", fill)
                .attr("opacity", 0.85);

            const progress = d.progress ?? 0;
            g.select<SVGRectElement>("rect.task-progress")
                .attr("x", x)
                .attr("y", y)
                .attr("width", s.showProgress ? w * progress : 0)
                .attr("height", barHeight)
                .attr("rx", 3)
                .attr("ry", 3)
                .attr("fill", s.progressColor)
                .attr("opacity", 0.9);

            g.select<SVGTextElement>("text.task-label")
                .attr("x", x + 6)
                .attr("y", y + barHeight / 2)
                .attr("dy", "0.35em")
                .attr("font-size", Math.max(10, barHeight - 10))
                .attr("fill", "#FFFFFF")
                .text(w > 60 ? d.name : "");
        });

        groups.exit().remove();

        if (this.settings.tooltip.enabled) {
            merged
                .on("mousemove", (event: MouseEvent, d: GanttTask) => this.showTooltip(event, d))
                .on("mouseleave", () => this.hideTooltip());
        } else {
            merged.on("mousemove", null).on("mouseleave", null);
        }
    }

    private showTooltip(event: MouseEvent, task: GanttTask): void {
        const fmt = d3.timeFormat("%Y-%m-%d");
        const pct = task.progress !== null ? ` • ${Math.round(task.progress * 100)}%` : "";
        const cat = task.category ? `<div>${escapeHtml(task.category)}</div>` : "";
        this.tooltipDiv.innerHTML = `
            <div class="title">${escapeHtml(task.name)}</div>
            ${cat}
            <div>${fmt(task.start)} → ${fmt(task.end)}${pct}</div>
        `;
        this.tooltipDiv.style.display = "block";
        const rect = this.root.getBoundingClientRect();
        this.tooltipDiv.style.left = `${event.clientX - rect.left + 12}px`;
        this.tooltipDiv.style.top = `${event.clientY - rect.top + 12}px`;
    }

    private hideTooltip(): void {
        this.tooltipDiv.style.display = "none";
    }

    public enumerateObjectInstances(
        options: EnumerateVisualObjectInstancesOptions,
    ): VisualObjectInstance[] | VisualObjectInstanceEnumerationObject {
        const instances: VisualObjectInstance[] = [];
        const s = this.settings;
        switch (options.objectName) {
            case "taskConfig":
                instances.push({
                    objectName: "taskConfig",
                    selector: null,
                    properties: {
                        barColor: s.taskConfig.barColor,
                        progressColor: s.taskConfig.progressColor,
                        barHeight: s.taskConfig.barHeight,
                        showProgress: s.taskConfig.showProgress,
                    },
                });
                break;
            case "axis":
                instances.push({
                    objectName: "axis",
                    selector: null,
                    properties: {
                        fontSize: s.axis.fontSize,
                        fontColor: s.axis.fontColor,
                        gridColor: s.axis.gridColor,
                    },
                });
                break;
            case "tooltip":
                instances.push({
                    objectName: "tooltip",
                    selector: null,
                    properties: { enabled: s.tooltip.enabled },
                });
                break;
        }
        return instances;
    }
}

function escapeHtml(raw: string): string {
    return raw.replace(/[&<>"']/g, (ch) => {
        switch (ch) {
            case "&": return "&amp;";
            case "<": return "&lt;";
            case ">": return "&gt;";
            case "\"": return "&quot;";
            default: return "&#39;";
        }
    });
}
