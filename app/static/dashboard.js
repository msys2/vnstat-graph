// SPDX-License-Identifier: GPL-3.0-or-later

import { init as initChart } from "./vendor/echarts/echarts.esm.min.js";
import { normalizeTraffic, usesCalendarDate } from "./traffic.js";

const periods = [
    { key: "fiveminute", title: "5-minute", axisName: "Time", dateLength: 16 },
    { key: "hour", title: "Hourly", axisName: "Hour", dateLength: 16 },
    { key: "day", title: "Daily", axisName: "Day", dateLength: 10 },
    { key: "month", title: "Monthly", axisName: "Month", dateLength: 7 },
    { key: "year", title: "Yearly", axisName: "Year", dateLength: 4 },
];
const legendLabels = { "Traffic In": "In", "Traffic Out": "Out", "Total Traffic": "Total" };
const seriesNames = Object.keys(legendLabels);
const byteUnits = ["B", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"];
const darkTheme = matchMedia("(prefers-color-scheme: dark)");
const charts = new Map();
const observer = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
        if (contentRect.width && contentRect.height) {
            charts.get(target).resize();
        }
    }
});

function seriesColors(dark) {
    return dark ? ["#79a7ff", "#ff775f", "#ffb74d"] : ["#3461c1", "#dc4028", "#f79616"];
}

darkTheme.addEventListener("change", ({ matches }) => {
    for (const chart of charts.values()) {
        const { dataZoom, legend } = chart.getOption();
        chart.setTheme(matches ? "dark" : "default");
        chart.setOption({
            color: seriesColors(matches),
            dataZoom: dataZoom.map(({ id, start, end }) => ({ id, start, end })),
            legend: { selected: legend[0].selected },
        });
    }
});

function byteUnit(bytes) {
    let unit = 0;
    while (Math.abs(bytes) >= 1024 && unit < byteUnits.length - 1) {
        bytes /= 1024;
        unit++;
    }
    return unit;
}

function formatBytes(bytes) {
    const unit = byteUnit(bytes);
    return `${Number((bytes / 1024 ** unit).toFixed(2))} ${byteUnits[unit]}`;
}

function formatRate(value) {
    return String(Number(value.toPrecision(4)));
}

function trafficAxis(peak) {
    const targetStep = peak / 5 || 1;
    const magnitude = 10 ** Math.floor(Math.log10(targetStep));
    const step = [1, 2, 2.5, 5, 10].find((factor) => factor * magnitude >= targetStep);
    const interval = step * magnitude;

    return {
        type: "value",
        name: "Mbps",
        nameGap: 8,
        min: 0,
        max: Math.max(1, Math.ceil(peak / interval)) * interval,
        interval,
        axisLabel: { formatter: formatRate },
    };
}

async function showChart(panel, period, rows) {
    const element = panel.querySelector(".chart");
    if (!rows.length || charts.has(element)) {
        return;
    }

    // Canvas labels need the font to be available before ECharts measures them.
    await document.fonts.load("12px Roboto").catch(() => undefined);
    if (panel.hidden || charts.has(element)) {
        return;
    }

    const rates = rows.map(([date, rx, tx, total, seconds]) => {
        const megabitScale = 8 / (seconds * 1_000_000);
        return [date, rx * megabitScale, tx * megabitScale, total * megabitScale];
    });
    const peak = rates.reduce((max, row) => Math.max(max, row[3]), 0);
    const initialRange = {};
    if (period.key === "fiveminute") {
        const sixHours = 6 * 60 * 60 * 1000;
        const recentStart = rows.at(-1)[0] - sixHours;
        if (recentStart > rows[0][0]) {
            initialRange.startValue = recentStart;
        }
    }
    const utcDateTime = (value) => new Date(value).toISOString().slice(0, 16)
        .replace("T", " ");
    const axisLabel = (value) => utcDateTime(value).slice(0, period.dateLength);
    const timestampLabel = usesCalendarDate(period.key)
        ? axisLabel
        : (value) => `${utcDateTime(value)} UTC`;
    const tooltipLabel = (value) => `${period.axisName}: ${timestampLabel(value)}`;
    const compactLabel = (value) => axisLabel(value).replace(" ", "\n");
    const chart = initChart(element, darkTheme.matches ? "dark" : "default");
    chart.setOption({
        animation: false,
        useUTC: true,
        backgroundColor: "transparent",
        textStyle: { fontFamily: getComputedStyle(element).fontFamily },
        color: seriesColors(darkTheme.matches),
        legend: {
            data: seriesNames,
            formatter: (name) => legendLabels[name],
            itemWidth: 14,
            itemHeight: 10,
        },
        tooltip: {
            trigger: "axis",
            axisPointer: {
                type: "shadow",
                label: { formatter: ({ value }) => tooltipLabel(value) },
            },
        },
        xAxis: {
            type: "time",
            inverse: true,
            name: period.axisName,
            nameLocation: "middle",
            nameGap: 26,
            axisLabel: { hideOverlap: true, formatter: axisLabel },
        },
        yAxis: trafficAxis(peak),
        dataZoom: [
            { id: "pan", type: "inside", xAxisIndex: 0, filterMode: "none", ...initialRange },
            {
                id: "range", type: "slider", xAxisIndex: 0, filterMode: "none",
                height: 24, bottom: 8, labelFormatter: timestampLabel,
                ...initialRange,
            },
        ],
        series: seriesNames.map((name, index) => ({
            name,
            type: "bar",
            barMaxWidth: 36,
            encode: { x: 0, y: 1 },
            data: rates.map((row) => [row[0], row[index + 1]]),
            tooltip: {
                valueFormatter: (rate, dataIndex) =>
                    `${formatBytes(rows[dataIndex][index + 1])} (${formatRate(rate)} Mbps avg)`,
            },
        })),
        media: [
            {
                query: { maxWidth: 600 },
                option: {
                    grid: { left: 62, top: 45, right: 22, bottom: 66, outerBoundsMode: "none" },
                    legend: {
                        orient: "horizontal", left: "center", right: "auto", top: 0,
                    },
                    xAxis: {
                        name: "",
                        splitNumber: 3,
                        // On the reversed axis, the oldest label sits on the right edge.
                        axisLabel: {
                            formatter: compactLabel,
                            alignMinLabel: "right",
                            alignMaxLabel: "left",
                        },
                    },
                    tooltip: { confine: true },
                    dataZoom: [{ id: "range", showDetail: false }],
                },
            },
            {
                option: {
                    grid: { left: 85, top: 28, right: 68, bottom: 77, outerBoundsMode: "auto" },
                    legend: {
                        orient: "vertical", left: "auto", right: 4, top: 16,
                    },
                    xAxis: {
                        name: period.axisName,
                        splitNumber: 6,
                        axisLabel: {
                            formatter: axisLabel, alignMinLabel: "center", alignMaxLabel: "center",
                        },
                    },
                    tooltip: { confine: false },
                    dataZoom: [{ id: "range", showDetail: true }],
                },
            },
        ],
    });

    charts.set(element, chart);
    observer.observe(element);
    panel.querySelector(".reset-zoom").addEventListener("click", () => {
        chart.dispatchAction({ type: "dataZoom", dataZoomId: "range", start: 0, end: 100 });
    });
}

function renderSummary({ totals, created }) {
    const summary = document.querySelector(".summary");
    function add(label, value) {
        const item = document.createElement("div");
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.append(value);
        item.append(term, description);
        summary.append(item);
    }
    if (totals) {
        const [received, sent, total] = totals;
        add("All-time received", formatBytes(received));
        add("All-time sent", formatBytes(sent));
        add("All-time total", formatBytes(total));
    }
    if (created) {
        const time = document.createElement("time");
        time.dateTime = created;
        time.textContent = created;
        add("Tracking since", time);
    }
    summary.hidden = !summary.children.length;
}

function renderCharts(chartData) {
    const section = document.getElementById("traffic-charts");
    const tabList = section.querySelector('[role="tablist"]');
    const template = document.getElementById("chart-template");
    const tabs = periods.map((period) => {
        const tab = document.createElement("button");
        tab.type = "button";
        tab.id = `chart-tab-${period.key}`;
        tab.setAttribute("role", "tab");
        tab.textContent = `${period.title} Graph`;

        const panel = template.content.firstElementChild.cloneNode(true);
        panel.id = `chart-${period.key}`;
        panel.setAttribute("aria-labelledby", tab.id);
        tab.setAttribute("aria-controls", panel.id);
        panel.querySelector("h2").textContent = `${period.title} Network Traffic`;

        const rows = chartData[period.key];
        const chart = panel.querySelector(".chart");
        chart.setAttribute("aria-label", `${period.title} average network traffic in Mbps`);
        chart.hidden = !rows.length;
        panel.querySelector(".reset-zoom").hidden = !rows.length;
        const notice = panel.querySelector(".notice");
        notice.textContent = `No ${period.title.toLowerCase()} traffic data available.`;
        notice.hidden = Boolean(rows.length);

        tabList.append(tab);
        section.append(panel);
        return { tab, panel, period, rows };
    });

    function activate(index) {
        for (const [position, { tab, panel }] of tabs.entries()) {
            const selected = position === index;
            tab.setAttribute("aria-selected", String(selected));
            tab.tabIndex = selected ? 0 : -1;
            panel.hidden = !selected;
        }
        const { panel, period, rows } = tabs[index];
        showChart(panel, period, rows);
    }

    tabs.forEach(({ tab }, index) => {
        tab.addEventListener("click", () => activate(index));
        tab.addEventListener("keydown", (event) => {
            let next = index;
            switch (event.key) {
                case "ArrowLeft": next = (index + tabs.length - 1) % tabs.length; break;
                case "ArrowRight": next = (index + 1) % tabs.length; break;
                case "Home": next = 0; break;
                case "End": next = tabs.length - 1; break;
                default: return;
            }
            event.preventDefault();
            tabs[next].tab.focus();
            activate(next);
        });
    });
    section.hidden = false;
    activate(periods.findIndex(({ key }) => key === "hour"));
}

const status = document.getElementById("status");
status.textContent = "Loading traffic data…";
try {
    const response = await fetch("./traffic.json");
    const data = await response.json();
    if (!response.ok) {
        status.textContent = data.detail || "Could not load traffic data.";
    } else {
        const traffic = normalizeTraffic(data, periods.map(({ key }) => key));
        if (traffic.name) {
            document.title = `Network Traffic (${traffic.name})`;
            document.querySelector("h1").textContent = document.title;
        }
        renderSummary(traffic);
        renderCharts(traffic.charts);
        status.hidden = true;
    }
} catch (error) {
    console.error("Could not load traffic data", error);
    status.textContent = "Could not load traffic data.";
}
