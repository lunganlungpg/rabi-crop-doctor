/**
 * pdi_chart.js
 * ------------
 * Interactive D3.js v7 line chart rendering the historical progression of
 * Wheeler Percent Disease Index (PDI %) and Disease Incidence (%) over time
 * inside the Field Incidence Survey tab.
 */
(function (global) {
  "use strict";

  let lastRenderArgs = null;
  let resizeTimer = null;

  function formatAxisLabel(point, spansMultipleDays, lang) {
    if (point.shortLabel) return point.shortLabel;
    const dt = new Date(point.timestamp || Date.now());
    if (Number.isNaN(dt.getTime())) return `#${point.index}`;
    try {
      if (spansMultipleDays) {
        return dt.toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", {
          month: "short",
          day: "numeric",
        });
      }
      return `#${point.index}`;
    } catch {
      return `#${point.index}`;
    }
  }

  function formatFullTimestamp(iso, lang) {
    const dt = new Date(iso || Date.now());
    if (Number.isNaN(dt.getTime())) return "";
    try {
      return dt.toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
    } catch {
      return dt.toLocaleString();
    }
  }

  function getPointColor(pdi) {
    if (pdi >= 25) return "#dc2626";
    if (pdi >= 10) return "#d97706";
    return "#16a34a";
  }

  function updateInspector(detailEl, point, lang) {
    if (!detailEl || !point) return;
    const timeStr = formatFullTimestamp(point.timestamp, lang);
    const pdiLbl = lang === "hi" ? "PDI" : "Wheeler PDI";
    const incLbl = lang === "hi" ? "रोग प्रकोप" : "Incidence";
    const leafLbl = point.label || (lang === "hi" ? `जांच #${point.index}` : `Scan #${point.index}`);
    const gradePart =
      typeof point.grade === "number"
        ? ` · ${lang === "hi" ? "ग्रेड" : "Grade"} ${point.grade}/5`
        : typeof point.leavesCount === "number"
        ? ` · ${point.leavesCount} ${lang === "hi" ? "पत्तियां" : "leaves"}`
        : "";

    detailEl.innerHTML = "";
    const left = document.createElement("div");
    left.className = "pdi-inspector-main";
    const strong = document.createElement("strong");
    strong.textContent = leafLbl;
    const sub = document.createElement("span");
    sub.className = "pdi-inspector-sub";
    sub.textContent = `${timeStr}${gradePart}`;
    left.appendChild(strong);
    left.appendChild(sub);

    const right = document.createElement("div");
    right.className = "pdi-inspector-metrics";
    const pdiBadge = document.createElement("span");
    pdiBadge.className = "pdi-metric-chip pdi-metric-primary";
    pdiBadge.textContent = `${pdiLbl}: ${point.pdi.toFixed(1)}%`;
    const incBadge = document.createElement("span");
    incBadge.className = "pdi-metric-chip pdi-metric-amber";
    incBadge.textContent = `${incLbl}: ${point.incidence.toFixed(1)}%`;
    right.appendChild(pdiBadge);
    right.appendChild(incBadge);

    detailEl.appendChild(left);
    detailEl.appendChild(right);
  }

  function computeTrendSummary(points, lang) {
    if (!points || points.length < 2) {
      const pdi = points && points.length === 1 ? points[0].pdi : 0;
      return {
        cls: pdi >= 25 ? "pill-critical" : pdi >= 10 ? "pill-watch" : "pill-safe",
        text: lang === "hi" ? `वर्तमान PDI ${pdi.toFixed(1)}%` : `Current PDI ${pdi.toFixed(1)}%`,
      };
    }
    const first = points[0].pdi;
    const last = points[points.length - 1].pdi;
    const delta = last - first;
    const absStr = Math.abs(delta).toFixed(1);
    if (delta > 1.0) {
      return {
        cls: last >= 25 ? "pill-critical" : "pill-watch",
        text: lang === "hi" ? `↗ +${absStr}% बढ़त` : `↗ +${absStr}% Rising`,
      };
    }
    if (delta < -1.0) {
      return {
        cls: "pill-safe",
        text: lang === "hi" ? `↘ -${absStr}% सुधार` : `↘ -${absStr}% Improving`,
      };
    }
    return {
      cls: last >= 25 ? "pill-critical" : last >= 10 ? "pill-watch" : "pill-safe",
      text: lang === "hi" ? `→ स्थिर (${last.toFixed(1)}%)` : `→ Stable (${last.toFixed(1)}%)`,
    };
  }

  function renderPdiChart(options) {
    const opts = options || {};
    const container = opts.container;
    const detailEl = opts.detailEl;
    const trendEl = opts.trendEl;
    const points = Array.isArray(opts.points) ? opts.points : [];
    const lang = opts.lang || "en";
    const reducedMotion = Boolean(opts.reducedMotion);

    if (!opts.isPrint) {
      lastRenderArgs = opts;
    }

    if (!container || typeof global.d3 === "undefined") return;
    const d3 = global.d3;

    const trend = computeTrendSummary(points, lang);
    if (trendEl) {
      trendEl.className = `pill-tag ${trend.cls}`;
      trendEl.textContent = trend.text;
    }

    d3.select(container).selectAll("*").remove();

    if (points.length === 0) {
      if (detailEl) detailEl.textContent = "";
      return;
    }

    const rect = container.getBoundingClientRect();
    const width = Math.max(280, Math.round(opts.width || rect.width || 340));
    const height = Math.max(160, Math.round(opts.height || 216));
    const margin = { top: 16, right: 16, bottom: 32, left: 38 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    // Determine if timestamps span multiple calendar days
    const times = points.map((p) => Date.parse(p.timestamp || "") || 0).filter((t) => t > 0);
    const spansMultipleDays =
      times.length >= 2 && Math.max(...times) - Math.min(...times) >= 20 * 3600 * 1000;

    const maxDataVal = d3.max(points, (d) => Math.max(d.pdi, d.incidence)) || 0;
    const yMax = Math.min(100, Math.max(35, Math.ceil((maxDataVal + 10) / 10) * 10));

    const xDomainMax = Math.max(1, points.length - 1);
    const xScale = d3
      .scaleLinear()
      .domain([0, xDomainMax])
      .range(points.length === 1 ? [innerW / 2, innerW / 2] : [0, innerW]);

    const yScale = d3.scaleLinear().domain([0, yMax]).range([innerH, 0]).nice();

    const svg = d3
      .select(container)
      .append("svg")
      .attr("class", "pdi-svg")
      .attr("viewBox", `0 0 ${width} ${height}`)
      .attr("preserveAspectRatio", "xMidYMid meet")
      .attr("role", "img")
      .attr(
        "aria-label",
        lang === "hi"
          ? "खेत सर्वेक्षण PDI प्रगति लाइन चार्ट"
          : "Historical Wheeler PDI progression line chart"
      );

    const defs = svg.append("defs");

    // Area gradient under the Wheeler PDI line
    const gradId = opts.gradientId || "pdi-area-gradient";
    const areaGrad = defs
      .append("linearGradient")
      .attr("id", gradId)
      .attr("x1", "0%")
      .attr("y1", "0%")
      .attr("x2", "0%")
      .attr("y2", "100%");
    areaGrad.append("stop").attr("offset", "0%").attr("stop-color", "#167a3f").attr("stop-opacity", 0.30);
    areaGrad.append("stop").attr("offset", "75%").attr("stop-color", "#1ea355").attr("stop-opacity", 0.06);
    areaGrad.append("stop").attr("offset", "100%").attr("stop-color", "#1ea355").attr("stop-opacity", 0.0);

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    // Subtle agronomy severity threshold zones
    const yTopVal = yScale.domain()[1];
    if (yTopVal > 25) {
      g.append("rect")
        .attr("x", 0)
        .attr("y", yScale(yTopVal))
        .attr("width", innerW)
        .attr("height", Math.max(0, yScale(25) - yScale(yTopVal)))
        .attr("fill", "rgba(220, 38, 38, 0.045)");
    }
    if (yTopVal > 10) {
      const watchTop = Math.min(25, yTopVal);
      g.append("rect")
        .attr("x", 0)
        .attr("y", yScale(watchTop))
        .attr("width", innerW)
        .attr("height", Math.max(0, yScale(10) - yScale(watchTop)))
        .attr("fill", "rgba(217, 119, 6, 0.045)");
    }

    // Horizontal gridlines
    const yTicks = yScale.ticks(4);
    g.append("g")
      .attr("class", "pdi-grid")
      .selectAll("line")
      .data(yTicks)
      .join("line")
      .attr("x1", 0)
      .attr("x2", innerW)
      .attr("y1", (d) => yScale(d))
      .attr("y2", (d) => yScale(d));

    // ETL 25% reference threshold line
    if (yTopVal >= 25) {
      const etlY = yScale(25);
      g.append("line")
        .attr("class", "pdi-etl-line")
        .attr("x1", 0)
        .attr("x2", innerW)
        .attr("y1", etlY)
        .attr("y2", etlY);
      g.append("text")
        .attr("class", "pdi-etl-label")
        .attr("x", innerW - 2)
        .attr("y", etlY - 4)
        .attr("text-anchor", "end")
        .text("ETL 25%");
    }

    // Y Axis
    const yAxis = d3
      .axisLeft(yScale)
      .ticks(4)
      .tickSize(0)
      .tickPadding(7)
      .tickFormat((d) => `${d}%`);
    g.append("g").attr("class", "pdi-axis pdi-axis-y").call(yAxis).select(".domain").remove();

    // X Axis
    const maxTickCount = Math.min(points.length, width < 380 ? 5 : 7);
    const tickIndices = [];
    if (points.length <= maxTickCount) {
      for (let i = 0; i < points.length; i++) tickIndices.push(i);
    } else {
      for (let t = 0; t < maxTickCount; t++) {
        tickIndices.push(Math.round((t * (points.length - 1)) / (maxTickCount - 1)));
      }
    }
    const uniqueTicks = Array.from(new Set(tickIndices));
    const xAxis = d3
      .axisBottom(xScale)
      .tickValues(uniqueTicks)
      .tickSize(0)
      .tickPadding(9)
      .tickFormat((i) => formatAxisLabel(points[i], spansMultipleDays, lang));
    g.append("g")
      .attr("class", "pdi-axis pdi-axis-x")
      .attr("transform", `translate(0,${innerH})`)
      .call(xAxis)
      .select(".domain")
      .attr("stroke", "rgba(15, 69, 41, 0.14)");

    // Vertical guide crosshair for selected point
    const guideLine = g
      .append("line")
      .attr("class", "pdi-guide-line")
      .attr("y1", 0)
      .attr("y2", innerH)
      .attr("opacity", 0);

    // Secondary Disease Incidence (%) line
    if (points.length >= 2) {
      const incLine = d3
        .line()
        .x((d, i) => xScale(i))
        .y((d) => yScale(d.incidence))
        .curve(d3.curveMonotoneX);

      g.append("path")
        .datum(points)
        .attr("class", "pdi-line-incidence")
        .attr("d", incLine);

      // Area under Wheeler PDI line
      const pdiArea = d3
        .area()
        .x((d, i) => xScale(i))
        .y0(innerH)
        .y1((d) => yScale(d.pdi))
        .curve(d3.curveMonotoneX);

      g.append("path")
        .datum(points)
        .attr("fill", `url(#${gradId})`)
        .attr("d", pdiArea);

      // Primary Wheeler PDI (%) line
      const pdiLine = d3
        .line()
        .x((d, i) => xScale(i))
        .y((d) => yScale(d.pdi))
        .curve(d3.curveMonotoneX);

      const pdiPath = g
        .append("path")
        .datum(points)
        .attr("class", "pdi-line-main")
        .attr("d", pdiLine);

      if (!reducedMotion && pdiPath.node() && pdiPath.node().getTotalLength) {
        const totalLen = pdiPath.node().getTotalLength();
        pdiPath
          .attr("stroke-dasharray", `${totalLen} ${totalLen}`)
          .attr("stroke-dashoffset", totalLen)
          .transition()
          .duration(620)
          .ease(d3.easeCubicOut)
          .attr("stroke-dashoffset", 0)
          .on("end", function () {
            d3.select(this).attr("stroke-dasharray", null);
          });
      }
    }

    // Active focus halo ring
    const halo = g
      .append("circle")
      .attr("class", "pdi-point-halo")
      .attr("r", 10)
      .attr("opacity", 0);

    // Visible data nodes
    const dots = g
      .selectAll("circle.pdi-dot")
      .data(points)
      .join("circle")
      .attr("class", "pdi-dot")
      .attr("cx", (d, i) => xScale(i))
      .attr("cy", (d) => yScale(d.pdi))
      .attr("r", 4.6)
      .attr("fill", (d) => getPointColor(d.pdi))
      .attr("stroke", "#ffffff")
      .attr("stroke-width", 2);

    function selectIndex(idx) {
      const safeIdx = Math.max(0, Math.min(points.length - 1, idx));
      const pt = points[safeIdx];
      const cx = xScale(safeIdx);
      const cy = yScale(pt.pdi);
      const col = getPointColor(pt.pdi);

      guideLine.attr("x1", cx).attr("x2", cx).attr("opacity", 1);
      halo.attr("cx", cx).attr("cy", cy).attr("fill", col).attr("opacity", 0.2);
      dots.attr("r", (d, i) => (i === safeIdx ? 6.2 : 4.4));
      updateInspector(detailEl, pt, lang);
    }

    // Generous touch/click hit targets
    g.selectAll("circle.pdi-hit")
      .data(points)
      .join("circle")
      .attr("class", "pdi-hit")
      .attr("cx", (d, i) => xScale(i))
      .attr("cy", (d) => yScale(d.pdi))
      .attr("r", 16)
      .attr("fill", "transparent")
      .style("cursor", "pointer")
      .on("pointerenter", function (event, d) {
        const idx = points.indexOf(d);
        if (idx >= 0) selectIndex(idx);
      })
      .on("click", function (event, d) {
        const idx = points.indexOf(d);
        if (idx >= 0) selectIndex(idx);
      });

    // Default focus on latest data point
    selectIndex(points.length - 1);
  }

  if (typeof global.addEventListener === "function") {
    global.addEventListener("resize", () => {
      if (!lastRenderArgs) return;
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (lastRenderArgs && lastRenderArgs.container && lastRenderArgs.container.offsetParent !== null) {
          renderPdiChart(lastRenderArgs);
        }
      }, 160);
    });
  }

  global.RabiPdiChart = {
    renderPdiChart,
  };
})(typeof window !== "undefined" ? window : globalThis);
