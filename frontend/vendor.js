// SPDX-License-Identifier: GPL-3.0-or-later

import { copyFile, mkdir } from "node:fs/promises";

const packages = new URL("./node_modules/", import.meta.url);
const vendor = new URL("../app/static/vendor/", import.meta.url);
const assets = [
    ["echarts/dist/echarts.esm.min.mjs", "echarts/echarts.esm.min.js"],
    ["echarts/LICENSE", "echarts/LICENSE"],
    ["echarts/NOTICE", "echarts/NOTICE"],
    ["echarts/licenses/LICENSE-d3", "echarts/licenses/LICENSE-d3"],
    ["zrender/LICENSE", "echarts/licenses/zrender/LICENSE"],
    ["tslib/LICENSE.txt", "echarts/licenses/tslib/LICENSE.txt"],
    ["tslib/CopyrightNotice.txt", "echarts/licenses/tslib/CopyrightNotice.txt"],
    ["@fontsource-variable/roboto/files/roboto-latin-wght-normal.woff2", "roboto/roboto-latin-wght-normal.woff2"],
    ["@fontsource-variable/roboto/LICENSE", "roboto/LICENSE"],
];

for (const [source, path] of assets) {
    const destination = new URL(path, vendor);
    await mkdir(new URL(".", destination), { recursive: true });
    await copyFile(new URL(source, packages), destination);
}
