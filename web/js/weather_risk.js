/**
 * weather_risk.js
 * ---------------
 * Live local meteorological client (Open-Meteo API) and Rabi crop fungal
 * epidemiology risk engine. Evaluates temperature, relative humidity, dew-point
 * depression (leaf wetness proxy), rainfall, and 12-hour forecast windows to
 * display a real-time Fungal Spread Risk Alert on leaf scan results.
 */
(function (global) {
  "use strict";

  const CACHE_KEY = "rabi_crop_doctor_weather_v1";
  const CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes
  const pendingWeatherRequests = new Map();
  let weatherReqSeq = 0;

  // Disease-specific optimal fungal sporulation & germination temperature windows (°C)
  const DISEASE_PROFILES = {
    wheat_yellow_rust: {
      minTemp: 7,
      maxTemp: 19,
      rhThreshold: 75,
      en: "Wheat Yellow Rust",
      hi: "गेहूँ पीला रतुआ",
    },
    wheat_brown_rust: {
      minTemp: 15,
      maxTemp: 26,
      rhThreshold: 75,
      en: "Wheat Brown Rust",
      hi: "गेहूँ भूरा रतुआ",
    },
    potato_late_blight: {
      minTemp: 10,
      maxTemp: 22,
      rhThreshold: 80,
      en: "Potato Late Blight",
      hi: "आलू पछेती झुलसा",
    },
    potato_early_blight: {
      minTemp: 18,
      maxTemp: 30,
      rhThreshold: 72,
      en: "Potato Early Blight",
      hi: "आलू अगेती झुलसा",
    },
    mustard_alternaria_blight: {
      minTemp: 12,
      maxTemp: 26,
      rhThreshold: 75,
      en: "Mustard Alternaria Blight",
      hi: "सरसों अल्टरनेरिया झुलसा",
    },
    mustard_white_rust: {
      minTemp: 10,
      maxTemp: 22,
      rhThreshold: 78,
      en: "Mustard White Rust",
      hi: "सरसों सफेद रतुआ",
    },
    chickpea_ascochyta_blight: {
      minTemp: 13,
      maxTemp: 25,
      rhThreshold: 75,
      en: "Chickpea Ascochyta Blight",
      hi: "चना एस्कोकाइटा झुलसा",
    },
    chickpea_botrytis_gray_mold: {
      minTemp: 15,
      maxTemp: 25,
      rhThreshold: 80,
      en: "Chickpea Botrytis Gray Mold",
      hi: "चना बोट्राइटिस ग्रे मोल्ड",
    },
  };

  function decodeBase64Utf8(b64) {
    if (!b64) return "";
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    if (typeof TextDecoder !== "undefined") {
      return new TextDecoder("utf-8").decode(bytes);
    }
    return decodeURIComponent(escape(bin));
  }

  global.__onNativeWeatherResponse = function (requestId, status, b64Body, errorMsg) {
    const entry = pendingWeatherRequests.get(requestId);
    if (!entry) return;
    pendingWeatherRequests.delete(requestId);
    clearTimeout(entry.timer);
    if (errorMsg) {
      entry.reject(new Error(errorMsg));
      return;
    }
    try {
      const text = decodeBase64Utf8(b64Body || "");
      entry.resolve({ status: Number(status) || 0, text });
    } catch (err) {
      entry.reject(err);
    }
  };

  function weatherCodeToLabel(code, lang) {
    const c = Number(code);
    const hi = lang === "hi";
    if (c === 0) return hi ? "साफ़ मौसम" : "Clear Sky";
    if (c === 1 || c === 2) return hi ? "आंशिक बादल" : "Partly Cloudy";
    if (c === 3) return hi ? "घने बादल" : "Overcast";
    if (c === 45 || c === 48) return hi ? "कोहरा / धुंध" : "Fog / Mist";
    if (c >= 51 && c <= 57) return hi ? "बूंदाबांदी" : "Drizzle";
    if (c >= 61 && c <= 67) return hi ? "बारिश" : "Rain";
    if (c >= 71 && c <= 77) return hi ? "हिमपात" : "Snow";
    if (c >= 80 && c <= 82) return hi ? "तेज़ बौछार" : "Rain Showers";
    if (c >= 95) return hi ? "गरज-चमक व बारिश" : "Thunderstorm";
    return hi ? "स्थानीय मौसम" : "Local Weather";
  }

  function loadCachedWeather() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.fetchedAt !== "number") return null;
      if (Date.now() - parsed.fetchedAt > CACHE_TTL_MS) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function saveCachedWeather(weather) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(weather));
    } catch {}
  }

  function parseOpenMeteoPayload(lat, lon, data) {
    const cur = (data && data.current) || {};
    const hourly = (data && data.hourly) || {};

    const tempC = Number(cur.temperature_2m);
    const rhPct = Number(cur.relative_humidity_2m);
    const dewPointC = Number(cur.dew_point_2m);
    const precipitationMm = Number(cur.precipitation) || 0;
    const rainMm = Number(cur.rain) || 0;
    const cloudPct = Number(cur.cloud_cover) || 0;
    const windKmh = Number(cur.wind_speed_10m) || 0;
    const weatherCode = Number(cur.weather_code) || 0;

    // Inspect the next 12 forecast hours starting near the current local hour
    const times = Array.isArray(hourly.time) ? hourly.time : [];
    const hRh = Array.isArray(hourly.relative_humidity_2m) ? hourly.relative_humidity_2m : [];
    const hTemp = Array.isArray(hourly.temperature_2m) ? hourly.temperature_2m : [];
    const hDew = Array.isArray(hourly.dew_point_2m) ? hourly.dew_point_2m : [];
    const hRainProb = Array.isArray(hourly.precipitation_probability)
      ? hourly.precipitation_probability
      : [];

    let startIdx = 0;
    if (cur.time && times.length > 0) {
      const curPrefix = String(cur.time).slice(0, 13);
      const found = times.findIndex((t) => String(t).startsWith(curPrefix));
      if (found >= 0) startIdx = found;
    }
    const endIdx = Math.min(times.length, startIdx + 12);

    let peakRh12h = Number.isFinite(rhPct) ? rhPct : 0;
    let maxRainProb12h = 0;
    let leafWetHours12h = 0;

    for (let i = startIdx; i < endIdx; i++) {
      const r = Number(hRh[i]);
      const t = Number(hTemp[i]);
      const d = Number(hDew[i]);
      const p = Number(hRainProb[i]);
      if (Number.isFinite(r) && r > peakRh12h) peakRh12h = r;
      if (Number.isFinite(p) && p > maxRainProb12h) maxRainProb12h = p;
      const dewGap = Number.isFinite(t) && Number.isFinite(d) ? t - d : 99;
      if ((Number.isFinite(r) && r >= 80) || dewGap <= 2.2) {
        leafWetHours12h++;
      }
    }

    const dewPointGapC =
      Number.isFinite(tempC) && Number.isFinite(dewPointC)
        ? Number((tempC - dewPointC).toFixed(1))
        : null;

    return {
      latitude: Number(lat),
      longitude: Number(lon),
      timezone: (data && data.timezone) || "",
      fetchedAt: Date.now(),
      observedAt: cur.time || new Date().toISOString(),
      tempC: Number.isFinite(tempC) ? Number(tempC.toFixed(1)) : null,
      rhPct: Number.isFinite(rhPct) ? Math.round(rhPct) : null,
      dewPointC: Number.isFinite(dewPointC) ? Number(dewPointC.toFixed(1)) : null,
      dewPointGapC,
      precipitationMm: Number(precipitationMm.toFixed(1)),
      rainMm: Number(rainMm.toFixed(1)),
      cloudPct: Math.round(cloudPct),
      windKmh: Number(windKmh.toFixed(1)),
      weatherCode,
      peakRh12h: Math.round(peakRh12h),
      maxRainProb12h: Math.round(maxRainProb12h),
      leafWetHours12h,
    };
  }

  function fetchWeatherViaNative(lat, lon) {
    return new Promise((resolve, reject) => {
      const requestId = `wx_${Date.now()}_${++weatherReqSeq}`;
      const timer = setTimeout(() => {
        pendingWeatherRequests.delete(requestId);
        reject(new Error("Weather request timed out."));
      }, 22000);
      pendingWeatherRequests.set(requestId, { resolve, reject, timer });
      try {
        global.AndroidBridge.fetchLocalWeather(requestId, Number(lat), Number(lon));
      } catch (err) {
        clearTimeout(timer);
        pendingWeatherRequests.delete(requestId);
        reject(err);
      }
    });
  }

  async function fetchWeatherForCoords(lat, lon) {
    const nLat = Number(lat);
    const nLon = Number(lon);
    if (!Number.isFinite(nLat) || !Number.isFinite(nLon)) {
      throw new Error("Invalid location coordinates.");
    }

    let rawJson;
    if (global.AndroidBridge && typeof global.AndroidBridge.fetchLocalWeather === "function") {
      const res = await fetchWeatherViaNative(nLat, nLon);
      if (res.status < 200 || res.status >= 300) {
        throw new Error(`Weather API HTTP ${res.status}`);
      }
      rawJson = JSON.parse(res.text);
    } else {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${nLat.toFixed(5)}&longitude=${nLon.toFixed(5)}` +
        `&current=temperature_2m,relative_humidity_2m,dew_point_2m,precipitation,rain,cloud_cover,wind_speed_10m,weather_code` +
        `&hourly=temperature_2m,relative_humidity_2m,dew_point_2m,precipitation_probability` +
        `&forecast_days=1&timezone=auto`;
      const resp = await fetch(url, { headers: { Accept: "application/json" } });
      if (!resp.ok) {
        throw new Error(`Weather API HTTP ${resp.status}`);
      }
      rawJson = await resp.json();
    }

    const parsed = parseOpenMeteoPayload(nLat, nLon, rawJson);
    saveCachedWeather(parsed);
    return parsed;
  }

  function evaluateFungalRisk(weather, scanContext, lang) {
    if (!weather || weather.tempC == null || weather.rhPct == null) {
      return null;
    }
    const hi = lang === "hi";
    const ctx = scanContext || {};
    const classId = ctx.canonicalClassId || "";
    const profile = DISEASE_PROFILES[classId] || {
      minTemp: 10,
      maxTemp: 26,
      rhThreshold: 75,
      en: "Rabi fungal pathogens",
      hi: "रबी फफूंद रोग",
    };

    const temp = weather.tempC;
    const rh = weather.rhPct;
    const peakRh = weather.peakRh12h || rh;
    const dewGap = weather.dewPointGapC != null ? weather.dewPointGapC : 10;
    const wetHours = weather.leafWetHours12h || 0;
    const rainProb = weather.maxRainProb12h || 0;
    const activeWet =
      weather.precipitationMm > 0 ||
      weather.rainMm > 0 ||
      weather.weatherCode === 45 ||
      weather.weatherCode === 48 ||
      (weather.weatherCode >= 51 && weather.weatherCode <= 82);

    const tempInOptimal = temp >= profile.minTemp && temp <= profile.maxTemp;
    const tempNearOptimal = temp >= profile.minTemp - 3 && temp <= profile.maxTemp + 3;

    let score = 0;
    const reasonsEn = [];
    const reasonsHi = [];

    // 1. Relative Humidity & 12h Peak Humidity
    if (rh >= 85 || peakRh >= 88) {
      score += 36;
      reasonsEn.push(`High humidity (${rh}% now, ${peakRh}% 12h peak)`);
      reasonsHi.push(`उच्च नमी (अभी ${rh}%, 12 घंटे में ${peakRh}% तक)`);
    } else if (rh >= profile.rhThreshold || peakRh >= profile.rhThreshold + 5) {
      score += 24;
      reasonsEn.push(`Humid air (${rh}% RH, ${peakRh}% 12h peak)`);
      reasonsHi.push(`नम मौसम (${rh}% नमी, 12 घंटे में ${peakRh}% तक)`);
    } else if (rh >= 65) {
      score += 10;
    }

    // 2. Temperature Window for Pathogen Spore Germination
    if (tempInOptimal) {
      score += 24;
      reasonsEn.push(`Optimal fungal temp (${temp}°C)`);
      reasonsHi.push(`फफूंद के लिए अनुकूल तापमान (${temp}°C)`);
    } else if (tempNearOptimal) {
      score += 12;
    }

    // 3. Dew Point Depression & Prolonged Leaf Wetness
    if (dewGap <= 2.2 || wetHours >= 5) {
      score += 22;
      reasonsEn.push(
        dewGap <= 2.2
          ? `Heavy dew / leaf wetness risk (dew gap ${dewGap}°C)`
          : `${wetHours}h humid leaf-wetness window`
      );
      reasonsHi.push(
        dewGap <= 2.2
          ? `ओस व पत्ती गीलेपन का खतरा (ओस अंतर ${dewGap}°C)`
          : `अगले 12 घंटे में ${wetHours} घंटे पत्ती गीली रहने की संभावना`
      );
    } else if (dewGap <= 4.0 || wetHours >= 3) {
      score += 10;
    }

    // 4. Fog, Drizzle, Rain, or High Rain Probability
    if (activeWet) {
      score += 20;
      reasonsEn.push(`${weatherCodeToLabel(weather.weatherCode, "en")} promotes spore splash`);
      reasonsHi.push(`${weatherCodeToLabel(weather.weatherCode, "hi")} से बीजाणु तेजी से फैलते हैं`);
    } else if (rainProb >= 50) {
      score += 14;
      reasonsEn.push(`${rainProb}% rain probability in next 12h`);
      reasonsHi.push(`अगले 12 घंटे में ${rainProb}% बारिश की संभावना`);
    }

    // Amplify urgency slightly if the current leaf already shows active fungal infection
    const activeDiseaseDetected = Boolean(ctx.isPlantLeaf && !ctx.isHealthy);
    if (activeDiseaseDetected && score >= 35) {
      score += 8;
    }

    const clampedScore = Math.min(100, Math.max(0, Math.round(score)));
    const level = clampedScore >= 60 ? "high" : clampedScore >= 35 ? "moderate" : "low";
    const targetName = hi ? profile.hi : profile.en;

    let title;
    let badgeText;
    let advice;

    if (level === "high") {
      title = hi ? "फफूंद प्रसार जोखिम अलर्ट" : "Fungal Spread Risk Alert";
      badgeText = hi ? "उच्च जोखिम" : "HIGH RISK";
      advice = activeDiseaseDetected
        ? hi
          ? `वर्तमान मौसम ${targetName} के तेजी से फैलने के लिए अत्यधिक अनुकूल है। बारिश से पहले अनुशंसित फफूंदनाशी का छिड़काव करें और शाम की सिंचाई से बचें।`
          : `Local weather strongly favors rapid spread of ${targetName}. Apply recommended fungicide before rain/dew intensifies and avoid evening irrigation.`
        : hi
        ? `स्थानीय नमी और तापमान ${targetName} के बीजाणु पनपने के लिए अनुकूल हैं। खेत के किनारों की रोज़ाना जांच करें और पत्तियों को लंबे समय तक गीला न रहने दें।`
        : `Local humidity and temperature favor ${targetName} spore germination. Scout plot borders daily and avoid late-evening overhead irrigation.`;
    } else if (level === "moderate") {
      title = hi ? "फफूंद प्रसार जोखिम अलर्ट" : "Fungal Spread Risk Alert";
      badgeText = hi ? "मध्यम जोखिम" : "MODERATE RISK";
      advice = activeDiseaseDetected
        ? hi
          ? `${targetName} के फैलाव के लिए मध्यम अनुकूल मौसम है। 48 घंटे में आसपास के पौधों की जांच करें और यदि लक्षण बढ़ें तो उपचार करें।`
          : `Conditions moderately favor spread of ${targetName}. Re-scout surrounding plants within 48 hours and prepare preventive IPM spray.`
        : hi
        ? `नमी बढ़ने पर फफूंद रोग पनप सकते हैं। सुबह ओस सूखने के बाद खेत का निरीक्षण करें।`
        : `Developing humidity/dew could support fungal spores. Inspect lower canopy leaves after morning dew dries.`;
    } else {
      title = hi ? "स्थानीय मौसम स्थिति" : "Local Weather Conditions";
      badgeText = hi ? "कम जोखिम" : "LOW RISK";
      advice = hi
        ? `वर्तमान स्थानीय मौसम (${temp}°C, ${rh}% नमी) में फफूंद फैलने का खतरा कम है। नियमित साप्ताहिक निगरानी जारी रखें।`
        : `Current local weather (${temp}°C, ${rh}% RH) is less conducive to rapid fungal spread. Continue routine weekly scouting.`;
    }

    const reasons = hi ? reasonsHi : reasonsEn;

    return {
      level,
      isConducive: level !== "low",
      score: clampedScore,
      title,
      badgeText,
      advice,
      reasons,
      skyLabel: weatherCodeToLabel(weather.weatherCode, lang),
    };
  }

  global.RabiWeatherRisk = {
    loadCachedWeather,
    saveCachedWeather,
    fetchWeatherForCoords,
    evaluateFungalRisk,
    weatherCodeToLabel,
  };
})(typeof window !== "undefined" ? window : globalThis);
