// SPDX-License-Identifier: GPL-3.0-or-later

const daySeconds = 86400;
const bucketSeconds = { fiveminute: 300, hour: 3600, day: daySeconds };

function utcDate(year, month, day = 1) {
    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);
    return date;
}

function wallClock(entry) {
    // Use UTC internally so the browser doesn't shift the exported calendar fields.
    const { year, month = 1, day = 1 } = entry.date;
    const { hour = 0, minute = 0 } = entry.time ?? {};
    const date = utcDate(year, month, day);
    date.setUTCHours(hour, minute);
    if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month ||
        date.getUTCDate() !== day || date.getUTCHours() !== hour || date.getUTCMinutes() !== minute) {
        throw new Error("Invalid vnStat date or time");
    }
    return date.getTime();
}

function timestamp(entry) {
    if (!("timestamp" in entry)) {
        return wallClock(entry);
    }
    const milliseconds = entry.timestamp * 1000;
    if (!Number.isInteger(entry.timestamp) || !Number.isFinite(new Date(milliseconds).getTime())) {
        throw new Error("Invalid vnStat timestamp");
    }
    return milliseconds;
}

export function usesCalendarDate(period) {
    return period === "day" || period === "month" || period === "year";
}

function duration(entry, period, start) {
    if (period in bucketSeconds) {
        return bucketSeconds[period];
    }

    // A local calendar bucket can start in the previous month or year in UTC.
    const date = new Date(start);
    const { year = date.getUTCFullYear(), month = date.getUTCMonth() + 1 } = entry.date ?? {};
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
    const traffic = device?.traffic ?? {};
    const created = device?.created;
    const charts = {};
    for (const period of periods) {
        const optional = period === "fiveminute" || period === "year";
        const entries = device && !optional ? traffic[period] : traffic[period] ?? [];
        charts[period] = entries.map(entry => {
            const start = usesCalendarDate(period) && entry.date ? wallClock(entry) : timestamp(entry);
            return [start, ...counters(entry), duration(entry, period, start)];
        }).sort(([first], [second]) => first - second);
    }
    return {
        name: device?.name,
        totals: traffic.total ? counters(traffic.total) : null,
        created: created ? new Date(created.date ? wallClock(created) : timestamp(created))
            .toISOString().slice(0, 10) : null,
        charts,
    };
}
