// SPDX-License-Identifier: GPL-3.0-or-later

const daySeconds = 86400;
const bucketSeconds = { fiveminute: 300, hour: 3600, day: daySeconds };

function utcDate(year, month, day = 1) {
    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);
    return date;
}

function calendarDate(entry) {
    // Encode vnStat's calendar fields on a fixed clock for the chart's time axis.
    const { year, month = 1, day = 1 } = entry.date;
    const { hour = 0, minute = 0 } = entry.time ?? {};
    const date = utcDate(year, month, day);
    date.setUTCHours(hour, minute);
    if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month ||
        date.getUTCDate() !== day || date.getUTCHours() !== hour || date.getUTCMinutes() !== minute) {
        throw new Error("Invalid vnStat date or time");
    }
    return date;
}

function duration(entry, period) {
    if (period in bucketSeconds) {
        return bucketSeconds[period];
    }

    const { year, month = 1 } = entry.date;
    if (period === "month") {
        return utcDate(year, month + 1, 0).getUTCDate() * daySeconds;
    }
    return (utcDate(year + 1, 1) - utcDate(year, 1)) / 1000;
}

function counters({ rx, tx }) {
    if (![rx, tx].every(value => Number.isInteger(value) && value >= 0)) {
        throw new Error("Invalid vnStat traffic counters");
    }
    return [rx, tx, rx + tx];
}

export function normalizeTraffic(data, periods) {
    const [device] = data.interfaces;
    const { name, created } = device ?? {};
    const traffic = device?.traffic ?? {};
    const charts = {};
    for (const period of periods) {
        const optional = period === "fiveminute" || period === "year";
        const entries = device && !optional ? traffic[period] : traffic[period] ?? [];
        charts[period] = entries
            .map(entry => [calendarDate(entry).getTime(), ...counters(entry), duration(entry, period)])
            .sort(([first], [second]) => first - second);
    }
    return {
        name,
        totals: traffic.total ? counters(traffic.total) : null,
        created: created ? calendarDate(created).toISOString().slice(0, 10) : null,
        charts,
    };
}
