import powerbi from "powerbi-visuals-api";
import DataView = powerbi.DataView;

export interface TaskBarSettings {
    barColor: string;
    progressColor: string;
    barHeight: number;
    showProgress: boolean;
}

export interface AxisSettings {
    fontSize: number;
    fontColor: string;
    gridColor: string;
}

export interface TooltipSettings {
    enabled: boolean;
}

export interface GanttSettings {
    taskConfig: TaskBarSettings;
    axis: AxisSettings;
    tooltip: TooltipSettings;
}

export const DEFAULT_SETTINGS: GanttSettings = {
    taskConfig: {
        barColor: "#4B8BBE",
        progressColor: "#2C5E87",
        barHeight: 22,
        showProgress: true,
    },
    axis: {
        fontSize: 11,
        fontColor: "#333333",
        gridColor: "#E5E5E5",
    },
    tooltip: {
        enabled: true,
    },
};

function getObjectValue<T>(dataView: DataView, objectName: string, propertyName: string, fallback: T): T {
    const objects = dataView?.metadata?.objects;
    if (!objects || !objects[objectName]) return fallback;
    const val = objects[objectName][propertyName];
    if (val === undefined || val === null) return fallback;
    if (typeof val === "object" && "solid" in (val as object)) {
        return ((val as powerbi.Fill).solid.color as unknown) as T;
    }
    return val as T;
}

export function parseSettings(dataView: DataView): GanttSettings {
    return {
        taskConfig: {
            barColor: getObjectValue(dataView, "taskConfig", "barColor", DEFAULT_SETTINGS.taskConfig.barColor),
            progressColor: getObjectValue(dataView, "taskConfig", "progressColor", DEFAULT_SETTINGS.taskConfig.progressColor),
            barHeight: getObjectValue(dataView, "taskConfig", "barHeight", DEFAULT_SETTINGS.taskConfig.barHeight),
            showProgress: getObjectValue(dataView, "taskConfig", "showProgress", DEFAULT_SETTINGS.taskConfig.showProgress),
        },
        axis: {
            fontSize: getObjectValue(dataView, "axis", "fontSize", DEFAULT_SETTINGS.axis.fontSize),
            fontColor: getObjectValue(dataView, "axis", "fontColor", DEFAULT_SETTINGS.axis.fontColor),
            gridColor: getObjectValue(dataView, "axis", "gridColor", DEFAULT_SETTINGS.axis.gridColor),
        },
        tooltip: {
            enabled: getObjectValue(dataView, "tooltip", "enabled", DEFAULT_SETTINGS.tooltip.enabled),
        },
    };
}
