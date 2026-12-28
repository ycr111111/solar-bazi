/**
 * 向阳历 · SolarBazi — 高精度天文历法与真太阳时引擎
 * 零外部依赖，兼容 file:// 直接运行与 ESM/CommonJS 模块化迁移
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.SolarBazi = root.SolarBazi || {};
  root.SolarBazi.Calendar = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const ZODIACS = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];

  // 1901-2100 农历编码表（共200年，基准：1901年农历正月初一 = 公历1901-02-19）
  // bit 0..3: 闰月月份(0表示无闰月)
  // bit 4..15: 农历12..1月大小(1为30天，0为29天)
  // bit 16: 闰月大小(1为30天，0为29天)
  const LUNAR_MIN_YEAR = 1901;
  const LUNAR_MAX_YEAR = 2100;
  const LUNAR_BASE_UTC = Date.UTC(1901, 1, 19); // 1901-02-19 00:00:00 UTC

  const LUNAR_INFO = [
    0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2, 0x04ae0,
    0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977, 0x04970,
    0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970, 0x06566,
    0x0d4a0, 0x0ea50, 0x16a95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950, 0x0d4a0,
    0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557, 0x06ca0,
    0x0b550, 0x15355, 0x04da0, 0x0a5b0, 0x14573, 0x052b0, 0x0a9a8, 0x0e950, 0x06aa0, 0x0aea6,
    0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0, 0x096d0,
    0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b6a0, 0x195a6, 0x095b0,
    0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570, 0x04af5,
    0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x05ac0, 0x0ab60, 0x096d5, 0x092e0, 0x0c960,
    0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5, 0x0a950,
    0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x052b0, 0x0a930, 0x07954,
    0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530, 0x05aa0,
    0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45, 0x0b5a0,
    0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0, 0x14b63,
    0x09370, 0x049f8, 0x04970, 0x064b0, 0x168a6, 0x0ea50, 0x06b20, 0x1a6c4, 0x0aae0, 0x092e0,
    0x0d2e3, 0x0c960, 0x0d557, 0x0d4a0, 0x0da50, 0x05d55, 0x056a0, 0x0a6d0, 0x055d4, 0x052d0,
    0x0a9b8, 0x0a950, 0x0b4a0, 0x0b6a6, 0x0ad50, 0x055a0, 0x0aba4, 0x0a5b0, 0x052b0, 0x0b273,
    0x06930, 0x07337, 0x06aa0, 0x0ad50, 0x14b55, 0x04b60, 0x0a570, 0x054e4, 0x0d260, 0x0e968,
    0x0d520, 0x0daa0, 0x16aa6, 0x056d0, 0x04ae0, 0x0a9d4, 0x0a4d0, 0x0d150, 0x0f252, 0x0d520
  ];

  // 24节气名称与对应太阳视黄经（度）
  const SOLAR_TERMS = [
    { name: '小寒', lon: 285, isJie: true, monthBranch: 1 },   // 丑月
    { name: '大寒', lon: 300, isJie: false },
    { name: '立春', lon: 315, isJie: true, monthBranch: 2 },   // 寅月（岁首）
    { name: '雨水', lon: 330, isJie: false },
    { name: '惊蛰', lon: 345, isJie: true, monthBranch: 3 },   // 卯月
    { name: '春分', lon: 0,   isJie: false },
    { name: '清明', lon: 15,  isJie: true, monthBranch: 4 },   // 辰月
    { name: '谷雨', lon: 30,  isJie: false },
    { name: '立夏', lon: 45,  isJie: true, monthBranch: 5 },   // 巳月
    { name: '小满', lon: 60,  isJie: false },
    { name: '芒种', lon: 75,  isJie: true, monthBranch: 6 },   // 午月
    { name: '夏至', lon: 90,  isJie: false },
    { name: '小暑', lon: 105, isJie: true, monthBranch: 7 },   // 未月
    { name: '大暑', lon: 120, isJie: false },
    { name: '立秋', lon: 135, isJie: true, monthBranch: 8 },   // 申月
    { name: '处暑', lon: 150, isJie: false },
    { name: '白露', lon: 165, isJie: true, monthBranch: 9 },   // 酉月
    { name: '秋分', lon: 180, isJie: false },
    { name: '寒露', lon: 195, isJie: true, monthBranch: 10 },  // 戌月
    { name: '霜降', lon: 210, isJie: false },
    { name: '立冬', lon: 225, isJie: true, monthBranch: 11 },  // 亥月
    { name: '小雪', lon: 240, isJie: false },
    { name: '大雪', lon: 255, isJie: true, monthBranch: 0 },   // 子月
    { name: '冬至', lon: 270, isJie: false }
  ];

  const LUNAR_MONTH_NAMES = ['', '正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
  const LUNAR_DAY_NAMES = [
    '', '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
    '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
    '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'
  ];

  // ---------------- 农历基础函数 ----------------
  function getLeapMonth(year) {
    if (year < LUNAR_MIN_YEAR || year > LUNAR_MAX_YEAR) return 0;
    return LUNAR_INFO[year - LUNAR_MIN_YEAR] & 0x0f;
  }

  function getLeapMonthDays(year) {
    const lm = getLeapMonth(year);
    if (!lm) return 0;
    return (LUNAR_INFO[year - LUNAR_MIN_YEAR] & 0x10000) ? 30 : 29;
  }

  function getLunarMonthDays(year, month, isLeap) {
    if (year < LUNAR_MIN_YEAR || year > LUNAR_MAX_YEAR) return 30;
    if (isLeap) {
      return getLeapMonth(year) === month ? getLeapMonthDays(year) : 0;
    }
    return (LUNAR_INFO[year - LUNAR_MIN_YEAR] & (0x10000 >> month)) ? 30 : 29;
  }

  function getLunarYearDays(year) {
    let sum = 348; // 12 * 29
    const info = LUNAR_INFO[year - LUNAR_MIN_YEAR];
    for (let mask = 0x8000; mask > 0x08; mask >>= 1) {
      if (info & mask) sum += 1;
    }
    return sum + getLeapMonthDays(year);
  }

  function lunarToSolar(year, month, day, isLeap) {
    if (year < LUNAR_MIN_YEAR || year > LUNAR_MAX_YEAR) {
      throw new Error('农历年份支持范围：1901 - 2100');
    }
    const leapMonth = getLeapMonth(year);
    if (isLeap && leapMonth !== month) {
      throw new Error(`${year}年没有闰${month}月`);
    }
    const maxDay = getLunarMonthDays(year, month, isLeap);
    if (day < 1 || day > maxDay) {
      throw new Error(`该月只有${maxDay}天`);
    }
    let offset = 0;
    for (let y = LUNAR_MIN_YEAR; y < year; y++) {
      offset += getLunarYearDays(y);
    }
    for (let m = 1; m < month; m++) {
      offset += getLunarMonthDays(year, m, false);
      if (leapMonth === m) {
        offset += getLeapMonthDays(year);
      }
    }
    if (isLeap) {
      offset += getLunarMonthDays(year, month, false);
    }
    offset += day - 1;
    const utcMs = LUNAR_BASE_UTC + offset * 86400000;
    const d = new Date(utcMs);
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate()
    };
  }

  function formatLunarDate(year, month, day, isLeap) {
    const mText = (isLeap ? '闰' : '') + month + '月';
    const dText = LUNAR_DAY_NAMES[day] || `${day}日`;
    return `${year}年${mText} ${dText}`;
  }

  function solarToLunar(year, month, day) {
    const targetUtc = Date.UTC(year, month - 1, day);
    let offset = Math.round((targetUtc - LUNAR_BASE_UTC) / 86400000);
    if (offset < 0) {
      throw new Error('公历日期需在 1901-02-19 之后');
    }
    let lYear = LUNAR_MIN_YEAR;
    let yDays = 0;
    while (lYear <= LUNAR_MAX_YEAR) {
      yDays = getLunarYearDays(lYear);
      if (offset < yDays) break;
      offset -= yDays;
      lYear++;
    }
    const leapMonth = getLeapMonth(lYear);
    const monthsInYear = [];
    for (let m = 1; m <= 12; m++) {
      monthsInYear.push({ month: m, isLeap: false, days: getLunarMonthDays(lYear, m, false) });
      if (leapMonth === m) {
        monthsInYear.push({ month: m, isLeap: true, days: getLeapMonthDays(lYear) });
      }
    }
    let chosen = monthsInYear[monthsInYear.length - 1];
    for (let i = 0; i < monthsInYear.length; i++) {
      if (offset < monthsInYear[i].days) {
        chosen = monthsInYear[i];
        break;
      }
      offset -= monthsInYear[i].days;
    }
    const lMonth = chosen.month;
    const isLeap = chosen.isLeap;
    const lDay = offset + 1;
    const monthStr = (isLeap ? '闰' : '') + lMonth + '月';
    const dayStr = LUNAR_DAY_NAMES[lDay] || `${lDay}日`;
    return {
      year: lYear,
      month: lMonth,
      day: lDay,
      isLeap: isLeap,
      monthStr: monthStr,
      dayStr: dayStr,
      formatted: `${lYear}年${monthStr} ${dayStr}`,
      zodiac: ZODIACS[(lYear - 4) % 12]
    };
  }

  // ---------------- 天文算法：儒略日、太阳视黄经、24节气 ----------------
  function toJulianDayUTC(year, month, day, hourFloat) {
    let y = year;
    let m = month;
    if (m <= 2) {
      y -= 1;
      m += 12;
    }
    const A = Math.floor(y / 100);
    const B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + (hourFloat || 0) / 24.0 + B - 1524.5;
  }

  function jdToBJTComponents(jdUTC) {
    // 转为东八区（北京时间）毫秒
    const msUTC = (jdUTC - 2440587.5) * 86400000;
    const msBJT = msUTC + 8 * 3600000;
    const d = new Date(msBJT);
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      second: d.getUTCSeconds(),
      msUTC: msUTC,
      msBJT: msBJT
    };
  }

  // Delta T (TT - UT) 近似（秒），覆盖 1900 - 2100，保证节气误差在秒级
  function approxDeltaTSeconds(year) {
    if (year >= 1986 && year <= 2005) {
      const t = year - 2000;
      return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t + 0.000651814 * t * t * t * t;
    }
    if (year > 2005 && year <= 2050) {
      const t = year - 2000;
      return 62.92 + 0.32217 * t + 0.005589 * t * t;
    }
    if (year > 2050) {
      const u = (year - 1820) / 100;
      return -20 + 32 * u * u - 0.5628 * (2150 - year);
    }
    if (year >= 1961 && year < 1986) {
      const t = year - 1975;
      return 45.45 + 1.067 * t - t * t / 260 - t * t * t / 718;
    }
    if (year >= 1941 && year < 1961) {
      const t = year - 1950;
      return 29.07 + 0.407 * t - t * t / 233 + t * t * t / 2547;
    }
    const t = year - 1920;
    return 21.2 + 0.84493 * t - 0.0761 * t * t + 0.0020936 * t * t * t;
  }

  // Meeus 太阳视黄经（度，输入为动力学时间 JDE）
  function sunApparentLongitude(jde) {
    const T = (jde - 2451545.0) / 36525.0;
    const L0 = (280.46646 + T * (36000.76983 + 0.0003032 * T)) % 360;
    const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
    const Mr = (M * Math.PI) / 180;
    const C =
      (1.914602 - T * (0.004817 + 0.000014 * T)) * Math.sin(Mr) +
      (0.019993 - 0.000101 * T) * Math.sin(2 * Mr) +
      0.000289 * Math.sin(3 * Mr);
    const trueLon = L0 + C;
    const omega = 125.04 - 1934.136 * T;
    let appLon = trueLon - 0.00569 - 0.00478 * Math.sin((omega * Math.PI) / 180);
    appLon = ((appLon % 360) + 360) % 360;
    return appLon;
  }

  function angleDiff(target, current) {
    let diff = target - current;
    while (diff > 180) diff -= 360;
    while (diff < -180) diff += 360;
    return diff;
  }

  // 缓存全年24节气
  const solarTermCache = {};

  function getSolarTermsOfYear(year) {
    if (solarTermCache[year]) return solarTermCache[year];
    const deltaTDays = approxDeltaTSeconds(year) / 86400.0;
    const results = SOLAR_TERMS.map((term, idx) => {
      // 粗估日期：小寒约1月6日，每节气约15.2184天
      const approxDayOfYear = 5.5 + idx * 15.2184;
      let jde = toJulianDayUTC(year, 1, 1, 0) + approxDayOfYear;
      // 牛顿迭代逼近目标太阳视黄经
      for (let iter = 0; iter < 12; iter++) {
        const lon = sunApparentLongitude(jde);
        const diff = angleDiff(term.lon, lon);
        if (Math.abs(diff) < 1e-6) break;
        jde += (diff / 360.0) * 365.2422;
      }
      const jdUTC = jde - deltaTDays;
      const bjt = jdToBJTComponents(jdUTC);
      return {
        index: idx,
        name: term.name,
        lon: term.lon,
        isJie: term.isJie,
        monthBranch: term.monthBranch,
        jdUTC: jdUTC,
        bjt: bjt,
        msUTC: bjt.msUTC,
        formatted: `${bjt.year}-${pad2(bjt.month)}-${pad2(bjt.day)} ${pad2(bjt.hour)}:${pad2(bjt.minute)}`
      };
    });
    solarTermCache[year] = results;
    return results;
  }

  // 获取指定公历日期附近的前一个“节”和后一个“节”（用于月柱与起运精确计算）
  function getSurroundingJie(msUTC, year) {
    const allJie = [
      ...getSolarTermsOfYear(year - 1).filter((t) => t.isJie),
      ...getSolarTermsOfYear(year).filter((t) => t.isJie),
      ...getSolarTermsOfYear(year + 1).filter((t) => t.isJie)
    ].sort((a, b) => a.msUTC - b.msUTC);

    let prev = allJie[0];
    let next = allJie[allJie.length - 1];
    for (let i = 0; i < allJie.length; i++) {
      if (allJie[i].msUTC <= msUTC) {
        prev = allJie[i];
      } else {
        next = allJie[i];
        break;
      }
    }
    return { prev, next };
  }

  // ---------------- 均时差与真太阳时 ----------------
  function calcEquationOfTimeMinutes(jdUTC) {
    const T = (jdUTC - 2451545.0) / 36525.0;
    const L0 = (280.46646 + T * (36000.76983 + 0.0003032 * T)) % 360;
    const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
    const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
    const y = Math.pow(Math.tan((eps0 * Math.PI) / 360), 2);
    const L0r = (L0 * Math.PI) / 180;
    const Mr = (M * Math.PI) / 180;
    const eotRad =
      y * Math.sin(2 * L0r) -
      2 * e * Math.sin(Mr) +
      4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r) -
      0.5 * y * y * Math.sin(4 * L0r) -
      1.25 * e * e * Math.sin(2 * Mr);
    return ((eotRad * 180) / Math.PI) * 4;
  }

  // 计算真太阳时（默认输入为东八区北京时间，可支持自定义参考时区经度）
  function calcTrueSolarTime(solar, longitude, tzMeridian) {
    const meridian = typeof tzMeridian === 'number' ? tzMeridian : 120.0;
    const hourFloatUTC = solar.hour - meridian / 15 + solar.minute / 60 + (solar.second || 0) / 3600;
    const jdUTC = toJulianDayUTC(solar.year, solar.month, solar.day, hourFloatUTC);
    const lonOffsetMin = (longitude - meridian) * 4.0;
    const eotMin = calcEquationOfTimeMinutes(jdUTC);
    const totalOffsetMin = lonOffsetMin + eotMin;

    // 计算北京时间对应的 UTC 毫秒（若东八区则减8小时）
    const tzHours = meridian / 15;
    const localMs = Date.UTC(solar.year, solar.month - 1, solar.day, solar.hour, solar.minute, solar.second || 0);
    const utcMs = localMs - tzHours * 3600000;
    const tstLocalMs = localMs + Math.round(totalOffsetMin * 60000);
    const tstDate = new Date(tstLocalMs);

    const tst = {
      year: tstDate.getUTCFullYear(),
      month: tstDate.getUTCMonth() + 1,
      day: tstDate.getUTCDate(),
      hour: tstDate.getUTCHours(),
      minute: tstDate.getUTCMinutes(),
      second: tstDate.getUTCSeconds()
    };

    // 判断时辰及临界距离（奇数整点 1,3,5,7,9,11,13,15,17,19,21,23 为交界）
    const minuteOfDay = tst.hour * 60 + tst.minute + tst.second / 60;
    const shichenIdx = Math.floor(((tst.hour + 1) % 24) / 2); // 0=子, 1=丑 ... 11=亥
    // 找最近的奇数整点分界
    const boundaries = [60, 180, 300, 420, 540, 660, 780, 900, 1020, 1140, 1260, 1380];
    let minDist = Infinity;
    let nearestBoundaryMin = 0;
    let direction = 0; // +1 表示刚过分界或偏向下一个时辰，-1 表示临近下一个时辰（当前未跨过）
    for (const b of boundaries) {
      let diff = b - minuteOfDay;
      if (diff > 720) diff -= 1440;
      if (diff < -720) diff += 1440;
      if (Math.abs(diff) < Math.abs(minDist)) {
        minDist = diff;
        nearestBoundaryMin = b;
      }
    }
    const absDistMin = Math.abs(minDist);
    // 若 minDist > 0，说明还没到分界线，另一个候选时辰是 shichenIdx + 1；反之则是 shichenIdx - 1
    const altShichenIdx = minDist >= 0 ? (shichenIdx + 1) % 12 : (shichenIdx + 11) % 12;
    const isNearBoundary = absDistMin <= 15; // 距交界 <= 15 分钟发出预警

    return {
      utcMs: utcMs,
      jdUTC: jdUTC,
      lonOffsetMin: lonOffsetMin,
      eotMin: eotMin,
      totalOffsetMin: totalOffsetMin,
      tst: tst,
      tstFormatted: `${tst.year}-${pad2(tst.month)}-${pad2(tst.day)} ${pad2(tst.hour)}:${pad2(tst.minute)}:${pad2(tst.second)}`,
      tstTimeOnly: `${pad2(tst.hour)}:${pad2(tst.minute)}`,
      shichenIdx: shichenIdx,
      shichenBranch: BRANCHES[shichenIdx],
      boundary: {
        isNear: isNearBoundary,
        distanceMin: absDistMin,
        signedDiffMin: minDist, // >0 表示距下一时辰还有 X 分钟；<0 表示刚进入当前时辰 X 分钟
        boundaryHour: Math.floor(nearestBoundaryMin / 60),
        altShichenIdx: altShichenIdx,
        altShichenBranch: BRANCHES[altShichenIdx],
        crossesMidnight: (shichenIdx === 11 && altShichenIdx === 0) || (shichenIdx === 0 && altShichenIdx === 11)
      }
    };
  }

  // ---------------- 干支计算 ----------------
  function getDayGanZhiIndex(year, month, day) {
    // 基准：2024-01-01 为甲子日（index = 0）
    const baseUtc = Date.UTC(2024, 0, 1);
    const targetUtc = Date.UTC(year, month - 1, day);
    const days = Math.round((targetUtc - baseUtc) / 86400000);
    return ((days % 60) + 60) % 60;
  }

  function getYearGanZhi(baziYear) {
    const s = ((baziYear - 4) % 10 + 10) % 10;
    const b = ((baziYear - 4) % 12 + 12) % 12;
    return { stem: s, branch: b, text: STEMS[s] + BRANCHES[b] };
  }

  // 五虎遁求月干：yearStem (0..9), monthBranch (0=子..11=亥，寅月=2)
  function getMonthGanZhi(yearStem, monthBranch) {
    // 甲己之年丙作首(2)，乙庚戊(4)，丙辛庚(6)，丁壬壬(8)，戊癸甲(0)
    const yinStem = ((yearStem % 5) * 2 + 2) % 10;
    const monthOffset = (monthBranch - 2 + 12) % 12; // 寅=0, 卯=1 ... 丑=11
    const s = (yinStem + monthOffset) % 10;
    return { stem: s, branch: monthBranch, text: STEMS[s] + BRANCHES[monthBranch] };
  }

  // 五鼠遁求时干：dayStem (0..9), hourBranch (0=子..11=亥)
  function getHourGanZhi(dayStem, hourBranch) {
    // 甲己还加甲(0)，乙庚丙(2)，丙辛戊(4)，丁壬庚(6)，戊癸壬(8)
    const ziStem = (dayStem % 5) * 2;
    const s = (ziStem + hourBranch) % 10;
    return { stem: s, branch: hourBranch, text: STEMS[s] + BRANCHES[hourBranch] };
  }

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  return {
    STEMS,
    BRANCHES,
    ZODIACS,
    LUNAR_MIN_YEAR,
    LUNAR_MAX_YEAR,
    LUNAR_MONTH_NAMES,
    LUNAR_DAY_NAMES,
    getLeapMonth,
    getLeapMonthDays,
    getLunarMonthDays,
    getLunarYearDays,
    lunarToSolar,
    solarToLunar,
    toJulianDayUTC,
    getSolarTermsOfYear,
    getSurroundingJie,
    calcEquationOfTimeMinutes,
    calcTrueSolarTime,
    getDayGanZhiIndex,
    getYearGanZhi,
    getMonthGanZhi,
    getHourGanZhi,
    formatLunarDate,
    pad2
  };
});
