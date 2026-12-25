/**
 * 向阳历 · SolarBazi — 紫微斗数 12 宫排盘与白话生活化解读引擎
 * 严格遵循正宗安星诀：命身宫、五虎遁宫干、纳音五行局、紫微天府十四主星、六吉禄存、生年四化与十年大限
 */
(function (root, factory) {
  const Cal = (typeof module === 'object' && module.exports)
    ? require('./calendar.js')
    : (root.SolarBazi && root.SolarBazi.Calendar);
  const Bazi = (typeof module === 'object' && module.exports)
    ? require('./bazi.js')
    : (root.SolarBazi && root.SolarBazi.Bazi);
  const api = factory(Cal, Bazi);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.SolarBazi = root.SolarBazi || {};
  root.SolarBazi.ZiWei = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (Cal, Bazi) {
  'use strict';

  const STEMS = Cal.STEMS;
  const BRANCHES = Cal.BRANCHES;

  const PALACE_NAMES = [
    '命宫', '兄弟宫', '夫妻宫', '子女宫', '财帛宫', '疾厄宫',
    '迁移宫', '交友宫', '官禄宫', '田宅宫', '福德宫', '父母宫'
  ];

  // 生年四化 [化禄, 化权, 化科, 化忌]（按年干 0甲..9癸）
  const SIHUA_TABLE = [
    ['廉贞', '破军', '武曲', '太阳'], // 甲
    ['天机', '天梁', '紫微', '太阴'], // 乙
    ['天同', '天机', '文昌', '廉贞'], // 丙
    ['太阴', '天同', '天机', '巨门'], // 丁
    ['贪狼', '太阴', '右弼', '天机'], // 戊
    ['武曲', '贪狼', '天梁', '文曲'], // 己
    ['太阳', '武曲', '太阴', '天同'], // 庚
    ['巨门', '太阳', '文曲', '文昌'], // 辛
    ['天梁', '紫微', '左辅', '武曲'], // 壬
    ['破军', '巨门', '太阴', '贪狼']  // 癸
  ];

  const LUCUN_BY_STEM = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0];
  const TIANKUI_BY_STEM = [1, 0, 11, 11, 1, 0, 1, 6, 3, 3];
  const TIANYUE_BY_STEM = [7, 8, 9, 9, 7, 8, 7, 2, 5, 5];

  // 十四主星大白话画像 + 鲜明生活例子
  const STAR_PROFILES = {
    紫微: {
      archetype: '统筹掌舵者',
      plain: '天生有大局观和体面感，骨子里不太甘心一直做螺丝钉，遇事喜欢掌握主动权。',
      example: '好比聚餐点菜或项目推进，别人还在纠结时，你往往能迅速定下主调并把局面稳住。',
      love: '感情里看重体面、尊重与三观高度，最怕对方小家子气或敷衍应付。',
      career: '适合管理、统筹、品牌策划、核心决策或打造个人专业招牌。',
      wealth: '财从贵来，靠专业声望、高端客群或稳定平台背书越赚越稳。'
    },
    天机: {
      archetype: '灵感军师',
      plain: '脑子转得飞快、点子多、极善观察细节，但容易想太多导致睡前脑内循环。',
      example: '同一件事别人只想到方案 A，你五分钟就能推演出 B、C、D 三条备用路线。',
      love: '需要聊得来、有精神共鸣的伴侣，最怕冷暴力或沟通不在一个频道。',
      career: '极适合咨询、策划、互联网产品、研发、分析研究或内容创意。',
      wealth: '靠脑力变现、灵活抓信息差，切忌因为犹犹豫豫错过好卖点。'
    },
    太阳: {
      archetype: '暖阳照人型',
      plain: '心肠热、坦荡大方、喜欢照顾身边人，但有时为了体面硬扛委屈、累了自己。',
      example: '朋友或同事找你帮忙，你嘴上说着顺手，转头熬夜也要替人家把事办得漂漂亮亮。',
      love: '付出感强、喜欢明朗坦诚的感情，记得多留三分温柔给自己，别一味当太阳燃烧。',
      career: '适合公开表达、教学培训、公关、管理、自媒体或面向大众的阳光行业。',
      wealth: '先有名声口碑再有真金白银，越敢公开展示专业价值，进账越顺。'
    },
    武曲: {
      archetype: '务实行动派',
      plain: '极重结果、说到做到、对金钱和效率非常敏感，表达偏直给、不太会拐弯抹角哄人。',
      example: '遇到难题你不爱空谈情绪，而是立刻掏出计算器和日程表，先看怎么把事落地解决。',
      love: '爱一个人多体现在真金白银和实际行动上，偶尔加一句嘴甜夸奖能让感情甜度翻倍。',
      career: '极适合金融财务、商业运营、技术硬核岗位、实体经营或强交付类业务。',
      wealth: '正宗财星！靠硬技能、长期复利和严谨风控攒出实打实的资产。'
    },
    天同: {
      archetype: '松弛治愈家',
      plain: '性格温润、共情力强、追求生活质感与情绪舒服，属于“先有好心情才有大干劲”的类型。',
      example: '同样的工作，在压抑内卷的环境里你会蔫掉，但在氛围友善的团队里能轻松出彩。',
      love: '重陪伴、重生活小确幸，适合细水长流、一起吃顿好饭就很开心的温柔伴侣。',
      career: '适合文化美学、心理服务、餐饮生活、设计、客服运营或轻松协作型行业。',
      wealth: '偏福荫与顺势生财，把审美与让人舒服的能力产品化最容易变现。'
    },
    廉贞: {
      archetype: '审美锋芒派',
      plain: '有极强的自我边界、审美眼光和情感浓度，爱憎分明、做事有股不服输的劲儿。',
      example: '你对人和物都有清晰标准：看不上的绝不将就，认准的就会投入百分百热情。',
      love: '感情浓烈讲究感觉和精神忠贞，遇分歧时管住一时嘴硬，关系反而极有黏性。',
      career: '适合精密管理、法务风控、时尚设计、艺术创作、高端销售或公关谈判。',
      wealth: '靠精准眼光、人脉资源与高溢价服务生财，守好合规边界就越走越宽。'
    },
    天府: {
      archetype: '稳健守成官',
      plain: '气质从容大气、重安全感、擅长盘点资源和稳住大后方，很少头脑一热做蠢事。',
      example: '就像家里自带“压舱石”，哪怕外界风浪再大，你总能留好备用金和退路。',
      love: '倾向找情绪稳定、现实靠谱、能一起把小日子过安稳的伴侣。',
      career: '适合综合管理、财务审计、资产配置、大平台核心中枢或连锁经营。',
      wealth: '天生财库星！最擅长聚财守财，长期稳健资产配置往往比短线折腾赚得多。'
    },
    太阴: {
      archetype: '月光细腻派',
      plain: '心思温柔敏锐、审美极佳、做事细水长流，外表安静内心其实很有主意和韧性。',
      example: '别人容易忽略的情绪细节或生活质感，你一眼就能察觉并悄悄安排妥当。',
      love: '温柔深情、渴望稳定归属感，相处中记得把委屈说出口，别自己默默消化。',
      career: '适合美学设计、文案策划、财务规划、房产家居、教育医疗或幕后精细运营。',
      wealth: '细水长流型积蓄大户，特别适合长期储蓄、优质不动产与稳健理财。'
    },
    贪狼: {
      archetype: '多才魅力星',
      plain: '好奇心强、审美活络、社交感染力极佳，学东西快、兴趣广，就怕三分钟热度。',
      example: '进了新圈子你往往最容易打破冷场，总能顺手攒下别人羡慕的人脉和跨界机会。',
      love: '自带桃花与浪漫氛围，年轻时重火花，成熟后更懂得把魅力留给对的人。',
      career: '适合市场营销、创意娱乐、跨界商务、自媒体、美业或需要强人际破冰的赛道。',
      wealth: '偏财与人脉财活跃，聚焦 1–2 个主战场深耕，变现天花板非常高。'
    },
    巨门: {
      archetype: '洞察辨析家',
      plain: '眼光犀利、擅长刨根问底、表达有说服力，但也容易因为太敏锐而心里先起疑虑。',
      example: '听别人画大饼时，你一眼就能看出条款里的漏洞，极少被表面热闹忽悠。',
      love: '极其看重“有话直说、别敷衍”，减少试探猜疑、多用肯定句能让感情顺十倍。',
      career: '天生靠口才与专业辨析吃饭：律师、讲师、调研、审核、营销传播、咨询顾问。',
      wealth: '以口生财、靠专业壁垒收费，减少无谓口舌消耗就是最好的聚财。'
    },
    天相: {
      archetype: '体面协调者',
      plain: '注重公平礼仪、靠谱热心、极擅穿针引线做平衡，常常是朋友圈里的“定心丸”。',
      example: '两人起争执或团队卡壳时，你总能站在公道立场把话说圆，让两边都服气。',
      love: '看重仪表整洁、三观体面和互相扶持，是非常值得托付过日子的稳定伴侣。',
      career: '适合行政总管、项目经理、商务合作、品牌公关、辅佐核心一把手。',
      wealth: '稳健薪资与口碑分润为主，跟对靠谱大平台或强拍档，收入水涨船高。'
    },
    天梁: {
      archetype: '清风守护者',
      plain: '自带成熟稳重气质、有原则讲道义、喜帮人解难，逢凶化吉的底气很强。',
      example: '哪怕年纪不大，身边人遇到难事也总习惯先问问你的意见，因为你看得清大局。',
      love: '偏向找心智成熟、能互相照应的精神伴侣，注意别不小心把伴侣当小孩操心过度。',
      career: '适合教育医疗、合规监督、顾问咨询、公益文化、传统研究或资深专家路线。',
      wealth: '重名声与长远福报，先帮别人解决真痛点，财富自然跟着口碑来。'
    },
    七杀: {
      archetype: '破局先锋官',
      plain: '独立果敢、抗压极强、执行力拉满，讨厌磨叽拖沓，认准目标说干就干。',
      example: '别人还在观望怕失败时，你已经直接下场干出第一版成果并迅速复盘迭代。',
      love: '感情干脆利落、爱恨分明，喜欢势均力敌、有担当的伴侣，最忌优柔寡断。',
      career: '适合开拓新业务、销售攻坚、独立创业、技术攻关、项目管理等硬核赛道。',
      wealth: '动中求财、靠闯劲与高难度交付拿高回报，记得留一部分稳健资产做压舱。'
    },
    破军: {
      archetype: '革新创造者',
      plain: '天生自带“先破后立”的革新基因，讨厌一成不变，越在变化和重塑中越有创造力。',
      example: '就像把旧房子推倒重新精装，别人怕折腾，你却能折腾出更惊艳的新格局。',
      love: '感情讲究新鲜感与真实成长，伴侣能和你一起探索新生活就会越处越有劲。',
      career: '适合产品从 0 到 1、业务转型、创意设计、前沿科技或独立品牌开创。',
      wealth: '大开大合型，把“折腾”变成有复利的新项目，同时做好储蓄隔离最稳妥。'
    }
  };

  function getJuFromNaYin(naYin) {
    if (naYin.includes('水')) return { num: 2, name: '水二局' };
    if (naYin.includes('木')) return { num: 3, name: '木三局' };
    if (naYin.includes('金')) return { num: 4, name: '金四局' };
    if (naYin.includes('土')) return { num: 5, name: '土五局' };
    return { num: 6, name: '火六局' };
  }

  function calcZiWeiBranch(lunarDay, juNum) {
    const d = Math.max(1, Math.min(30, Number(lunarDay) || 1));
    const rem = d % juNum;
    const add = rem === 0 ? 0 : (juNum - rem);
    const q = (d + add) / juNum;
    const basePos = (2 + q - 1) % 12; // q=1 -> 寅(2)
    if (add === 0) return basePos;
    if (add % 2 === 1) return (basePos - add + 24) % 12;
    return (basePos + add) % 12;
  }

  function calculateZiWei(chart) {
    if (!chart) return null;
    const lunar = chart.lunar;
    const yearStem = chart.pillars.year.stem;
    const yearBranch = chart.pillars.year.branch;
    const hourBranch = chart.pillars.hour.branch;
    const gender = chart.gender || 'female';

    // 传统紫微闰月处理：上半月作本月，下半月（16日起）作下月
    let effMonth = lunar.month;
    if (lunar.isLeap && lunar.day > 15) {
      effMonth = (effMonth % 12) + 1;
    }

    // 1. 命宫 & 身宫
    const mingIdx = (2 + (effMonth - 1) - hourBranch + 24) % 12;
    const shenIdx = (2 + (effMonth - 1) + hourBranch) % 12;

    // 2. 五虎遁十二宫干
    const yinStem = ((yearStem % 5) * 2 + 2) % 10;
    const palaceStems = [];
    for (let b = 0; b < 12; b++) {
      palaceStems[b] = (yinStem + ((b - 2 + 12) % 12)) % 10;
    }

    // 3. 命宫纳音五行局
    const mingNaYin = Bazi.getNaYin(palaceStems[mingIdx], mingIdx);
    const ju = getJuFromNaYin(mingNaYin);

    // 4. 初始化 12 地支宫位容器（key = 地支 0..11）
    const palaces = [];
    for (let b = 0; b < 12; b++) {
      const offsetFromMing = (mingIdx - b + 12) % 12;
      palaces[b] = {
        branch: b,
        branchText: BRANCHES[b],
        stem: palaceStems[b],
        stemText: STEMS[palaceStems[b]],
        gzText: STEMS[palaceStems[b]] + BRANCHES[b],
        name: PALACE_NAMES[offsetFromMing],
        isMing: b === mingIdx,
        isShen: b === shenIdx,
        majorStars: [],
        auxStars: [],
        daxianRange: ''
      };
    }

    // 5. 安大限（阳男阴女顺行，阴男阳女逆行）
    const isYangYear = yearStem % 2 === 0;
    const forward = (isYangYear && gender === 'male') || (!isYangYear && gender === 'female');
    for (let k = 0; k < 12; k++) {
      const b = (mingIdx + (forward ? k : -k) + 12) % 12;
      const a1 = ju.num + k * 10;
      palaces[b].daxianRange = `${a1}-${a1 + 9}岁`;
    }

    // 6. 生年四化映射
    const sihuaArr = SIHUA_TABLE[yearStem] || SIHUA_TABLE[0];
    const sihuaLabels = ['禄', '权', '科', '忌'];
    const sihuaMap = {};
    sihuaArr.forEach((starName, idx) => {
      sihuaMap[starName] = sihuaLabels[idx];
    });

    const addMajor = (branchIdx, name) => {
      palaces[(branchIdx + 12) % 12].majorStars.push({
        name,
        sihua: sihuaMap[name] || ''
      });
    };
    const addAux = (branchIdx, name) => {
      palaces[(branchIdx + 12) % 12].auxStars.push({
        name,
        sihua: sihuaMap[name] || ''
      });
    };

    // 7. 紫微星系 6 星
    const zwIdx = calcZiWeiBranch(lunar.day, ju.num);
    addMajor(zwIdx, '紫微');
    addMajor(zwIdx - 1, '天机');
    addMajor(zwIdx - 3, '太阳');
    addMajor(zwIdx - 4, '武曲');
    addMajor(zwIdx - 5, '天同');
    addMajor(zwIdx - 8, '廉贞');

    // 8. 天府星系 8 星
    const tfIdx = (4 - zwIdx + 12) % 12;
    addMajor(tfIdx, '天府');
    addMajor(tfIdx + 1, '太阴');
    addMajor(tfIdx + 2, '贪狼');
    addMajor(tfIdx + 3, '巨门');
    addMajor(tfIdx + 4, '天相');
    addMajor(tfIdx + 5, '天梁');
    addMajor(tfIdx + 6, '七杀');
    addMajor(tfIdx + 10, '破军');

    // 9. 六吉星与禄存
    addAux((4 + effMonth - 1) % 12, '左辅');
    addAux((10 - (effMonth - 1) + 24) % 12, '右弼');
    addAux((10 - hourBranch + 12) % 12, '文昌');
    addAux((4 + hourBranch) % 12, '文曲');
    addAux(LUCUN_BY_STEM[yearStem], '禄存');
    addAux(TIANKUI_BY_STEM[yearStem], '天魁');
    addAux(TIANYUE_BY_STEM[yearStem], '天钺');

    // 工具：获取某宫主星（若空宫自动借对宫）
    const getPalaceByName = (name) => palaces.find((p) => p.name === name);
    const readEffectiveStars = (palace) => {
      if (palace.majorStars.length > 0) {
        return { stars: palace.majorStars, borrowed: false, fromName: palace.name };
      }
      const opp = palaces[(palace.branch + 6) % 12];
      return { stars: opp.majorStars, borrowed: true, fromName: opp.name };
    };

    const mingPalace = getPalaceByName('命宫');
    const shenPalace = palaces[shenIdx];
    const lovePalace = getPalaceByName('夫妻宫');
    const careerPalace = getPalaceByName('官禄宫');
    const wealthPalace = getPalaceByName('财帛宫');

    const mingEff = readEffectiveStars(mingPalace);
    const loveEff = readEffectiveStars(lovePalace);
    const careerEff = readEffectiveStars(careerPalace);
    const wealthEff = readEffectiveStars(wealthPalace);

    const formatStarsLabel = (eff) => {
      const names = eff.stars.map((s) => s.name + (s.sihua ? `(化${s.sihua})` : '')).join(' · ') || '平缓空宫';
      return eff.borrowed ? `空宫借对宫【${names}】` : names;
    };

    const firstProfile = (eff) => {
      const s0 = eff.stars[0];
      return (s0 && STAR_PROFILES[s0.name]) || STAR_PROFILES['天府'];
    };

    const mingProf = firstProfile(mingEff);
    const loveProf = firstProfile(loveEff);
    const careerProf = firstProfile(careerEff);
    const wealthProf = firstProfile(wealthEff);

    // 生年四化落宫定位（极有参考价值）
    const sihuaLocations = sihuaArr.map((starName, idx) => {
      const found = palaces.find((p) =>
        p.majorStars.some((s) => s.name === starName) || p.auxStars.some((s) => s.name === starName)
      );
      const meaning = [
        '顺遂福气与来财入口',
        '掌控力、推进力与执念所在',
        '贵人名声、体面与化解之力',
        '最在乎、容易纠结操心的课题'
      ][idx];
      return {
        type: `化${sihuaLabels[idx]}`,
        star: starName,
        palaceName: found ? found.name : '',
        meaning
      };
    });

    const cards = [
      {
        title: `命宫底色 · ${formatStarsLabel(mingEff)}`,
        tag: mingProf.archetype,
        body: `${mingProf.plain} **举个例子**：${mingProf.example}${mingEff.borrowed ? '（你命宫为空宫，天然带极强的环境适应力，跟对圈子和平台会迅速借势放大。）' : ''}`
      },
      {
        title: `夫妻宫感情 · ${formatStarsLabel(loveEff)}`,
        tag: `落${lovePalace.gzText}`,
        body: `${loveProf.love}`
      },
      {
        title: `官禄宫事业 · ${formatStarsLabel(careerEff)}`,
        tag: `落${careerPalace.gzText}`,
        body: `${careerProf.career}`
      },
      {
        title: `财帛宫财运 · ${formatStarsLabel(wealthEff)}`,
        tag: `落${wealthPalace.gzText}`,
        body: `${wealthProf.wealth}`
      }
    ];

    const summaryLine = `紫微${ju.name} ｜ 命宫【${mingPalace.gzText}·${formatStarsLabel(mingEff)}】 ｜ 身宫落【${shenPalace.name}】 ｜ 夫妻宫【${formatStarsLabel(loveEff)}】 ｜ 四化：${sihuaLocations.map((x) => `${x.star}${x.type}入${x.palaceName}`).join('、')}`;

    return {
      ju,
      mingIdx,
      shenIdx,
      mingPalace,
      shenPalace,
      mingStarsLabel: formatStarsLabel(mingEff),
      loveStarsLabel: formatStarsLabel(loveEff),
      careerStarsLabel: formatStarsLabel(careerEff),
      wealthStarsLabel: formatStarsLabel(wealthEff),
      mingArchetype: mingProf.archetype,
      forward,
      sihuaLocations,
      palaces,
      cards,
      summaryLine,
      getPalaceDetail: (branchIdx) => {
        const pal = palaces[branchIdx];
        if (!pal) return null;
        const eff = readEffectiveStars(pal);
        const prof = firstProfile(eff);
        const sanFang = [
          branchIdx,
          (branchIdx + 6) % 12,
          (branchIdx + 4) % 12,
          (branchIdx + 8) % 12
        ];
        return {
          palace: pal,
          starsLabel: formatStarsLabel(eff),
          archetype: prof.archetype,
          plain: pal.name === '夫妻宫' ? prof.love : pal.name === '官禄宫' ? prof.career : pal.name === '财帛宫' ? prof.wealth : prof.plain,
          example: prof.example,
          sanFang
        };
      }
    };
  }

  return {
    PALACE_NAMES,
    STAR_PROFILES,
    calculateZiWei
  };
});
