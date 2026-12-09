(function (root) {
  'use strict';

  const PALETTE = {
    cream: '#FFF8EA',
    blueyBlue: '#5B9BD5',
    bingoOrange: '#F4A261',
    grassGreen: '#7BC96F',
    woodDeck: '#D9A066',
    warmInk: '#4A3728',
    berryPink: '#E86F8D',
    sunGold: '#F7C948',
  };

  const NUMBER_WORDS = [
    'zero',
    'one',
    'two',
    'three',
    'four',
    'five',
    'six',
    'seven',
    'eight',
    'nine',
    'ten',
  ];

  const CHARACTERS = {
    bluey: {
      id: 'bluey',
      name: 'Bluey',
      nameZh: '布鲁伊',
      voiceProfile: 'child',
      primaryColor: '#5B9BD5',
      secondaryColor: '#2E5B9A',
    },
    bingo: {
      id: 'bingo',
      name: 'Bingo',
      nameZh: '宾果',
      voiceProfile: 'child',
      primaryColor: '#F4A261',
      secondaryColor: '#D97236',
    },
    bandit: {
      id: 'bandit',
      name: 'Bandit',
      nameZh: '爸爸 Bandit',
      voiceProfile: 'dad',
      primaryColor: '#4E7BB5',
      secondaryColor: '#29466E',
    },
    chilli: {
      id: 'chilli',
      name: 'Chilli',
      nameZh: '妈妈 Chilli',
      voiceProfile: 'mum',
      primaryColor: '#E38B4F',
      secondaryColor: '#B85C28',
    },
  };

  const INGREDIENTS = {
    red_pepper: {
      id: 'red_pepper',
      name: 'red pepper',
      plural: 'red peppers',
      labelZh: '红甜椒',
      color: 'red',
      hex: '#E84A4A',
      voiceKey: 'ing_red_pepper',
      voicePluralKey: 'ing_red_peppers',
      category: 'veggie',
    },
    yellow_pepper: {
      id: 'yellow_pepper',
      name: 'yellow pepper',
      plural: 'yellow peppers',
      labelZh: '黄甜椒',
      color: 'yellow',
      hex: '#F6C63B',
      voiceKey: 'ing_yellow_pepper',
      voicePluralKey: 'ing_yellow_peppers',
      category: 'veggie',
    },
    green_pepper: {
      id: 'green_pepper',
      name: 'green pepper',
      plural: 'green peppers',
      labelZh: '绿甜椒',
      color: 'green',
      hex: '#57B85E',
      voiceKey: 'ing_green_pepper',
      voicePluralKey: 'ing_green_peppers',
      category: 'veggie',
    },
    tomato: {
      id: 'tomato',
      name: 'tomato',
      plural: 'tomatoes',
      labelZh: '番茄',
      color: 'red',
      hex: '#EB5757',
      voiceKey: 'ing_tomato',
      voicePluralKey: 'ing_tomatoes',
      category: 'veggie',
    },
    lettuce: {
      id: 'lettuce',
      name: 'lettuce',
      plural: 'lettuce leaves',
      labelZh: '生菜',
      color: 'green',
      hex: '#7BC96F',
      voiceKey: 'ing_lettuce',
      voicePluralKey: 'ing_lettuce_leaves',
      category: 'veggie',
    },
    strawberry: {
      id: 'strawberry',
      name: 'strawberry',
      plural: 'strawberries',
      labelZh: '草莓',
      color: 'red',
      hex: '#F05365',
      voiceKey: 'ing_strawberry',
      voicePluralKey: 'ing_strawberries',
      category: 'fruit',
    },
    banana: {
      id: 'banana',
      name: 'banana',
      plural: 'bananas',
      labelZh: '香蕉',
      color: 'yellow',
      hex: '#F9D45B',
      voiceKey: 'ing_banana',
      voicePluralKey: 'ing_bananas',
      category: 'fruit',
    },
    kiwi: {
      id: 'kiwi',
      name: 'kiwi',
      plural: 'kiwis',
      labelZh: '猕猴桃',
      color: 'green',
      hex: '#88C440',
      voiceKey: 'ing_kiwi',
      voicePluralKey: 'ing_kiwis',
      category: 'fruit',
    },
    blueberry: {
      id: 'blueberry',
      name: 'blueberry',
      plural: 'blueberries',
      labelZh: '蓝莓',
      color: 'blue',
      hex: '#4E7AD6',
      voiceKey: 'ing_blueberry',
      voicePluralKey: 'ing_blueberries',
      category: 'fruit',
    },
    cream: {
      id: 'cream',
      name: 'cream',
      plural: 'creams',
      labelZh: '奶油',
      color: 'white',
      hex: '#FFF2D6',
      voiceKey: 'ing_cream',
      voicePluralKey: 'ing_creams',
      category: 'topping',
    },
    edamame: {
      id: 'edamame',
      name: 'edamame bean',
      plural: 'edamame beans',
      labelZh: '毛豆',
      color: 'green',
      hex: '#7CC655',
      voiceKey: 'ing_edamame',
      voicePluralKey: 'ing_edamame_beans',
      category: 'veggie',
      easterEgg: true,
    },
    bread: {
      id: 'bread',
      name: 'bread',
      plural: 'bread slices',
      labelZh: '面包',
      color: 'brown',
      hex: '#E0A865',
      voiceKey: 'ing_bread',
      voicePluralKey: 'ing_bread_slices',
      category: 'special',
    },
    cheese: {
      id: 'cheese',
      name: 'cheese',
      plural: 'cheese slices',
      labelZh: '芝士',
      color: 'yellow',
      hex: '#F8C63D',
      voiceKey: 'ing_cheese',
      voicePluralKey: 'ing_cheese_slices',
      category: 'special',
    },
    bacon: {
      id: 'bacon',
      name: 'bacon',
      plural: 'bacon strips',
      labelZh: '培根',
      color: 'red',
      hex: '#D4625A',
      voiceKey: 'ing_bacon',
      voicePluralKey: 'ing_bacon_strips',
      category: 'special',
    },
    baked_beans: {
      id: 'baked_beans',
      name: 'baked beans',
      plural: 'baked beans',
      labelZh: '烤豆',
      color: 'orange',
      hex: '#D97236',
      voiceKey: 'ing_baked_beans',
      voicePluralKey: 'ing_baked_beans',
      category: 'special',
    },
  };

  const SCENES = {
    bbq: {
      id: 'bbq',
      orderIndex: 0,
      titleZh: '后院彩虹沙拉',
      titleEn: 'Backyard BBQ',
      episode: 'S01 BBQ',
      subtitleZh: '颜色 + 1–5 精准点数',
      chef: 'bingo',
      customers: ['bluey', 'bandit'],
      dishName: 'Rainbow Salad',
      vessel: 'bowl',
      accent: '#7BC96F',
      ingredients: ['red_pepper', 'yellow_pepper', 'green_pepper', 'tomato', 'lettuce'],
      rewardBase: 3,
      requiresPhoneRing: false,
      celebrationPhrase: 'Yummy! Wackadoo!',
      celebrationVoiceKeys: ['dad_yummy', 'child_wackadoo'],
    },
    pavlova: {
      id: 'pavlova',
      orderIndex: 1,
      titleZh: '巴甫洛娃咖啡馆',
      titleEn: 'Pavlova Café',
      episode: 'S03E17 Pavlova',
      subtitleZh: '水果组合 + 5以内加法',
      chef: 'bandit',
      customers: ['bingo', 'bluey'],
      dishName: 'Pavlova',
      vessel: 'cake_stand',
      accent: '#F4A261',
      ingredients: ['strawberry', 'banana', 'kiwi', 'blueberry', 'cream', 'edamame'],
      regularIngredients: ['strawberry', 'banana', 'kiwi', 'blueberry', 'cream'],
      easterEgg: {
        customer: 'bluey',
        ingredient: 'edamame',
        count: 3,
        text: 'Edamame beans, please! Three edamame beans!',
      },
      rewardBase: 4,
      requiresPhoneRing: false,
      celebrationPhrase: 'Bonjour! Yummy Pavlova!',
      celebrationVoiceKeys: ['dad_bonjour', 'child_yummy'],
    },
    fancy: {
      id: 'fancy',
      orderIndex: 2,
      titleZh: '家里的高级餐厅',
      titleEn: 'Fancy Restaurant',
      episode: 'S02E17 Fancy Restaurant',
      subtitleZh: '进阶多食材 + 礼貌点餐',
      chef: 'bingo',
      customers: ['bandit_chilli'],
      dishName: 'The Special',
      vessel: 'fancy_plate',
      accent: '#E86F8D',
      ingredients: ['bread', 'cheese', 'tomato', 'lettuce', 'bacon', 'strawberry', 'baked_beans'],
      rewardBase: 5,
      requiresPhoneRing: true,
      celebrationPhrase: 'Smoochy Kiss! Wackadoo!',
      celebrationVoiceKeys: ['dad_smoochy_kiss', 'mum_lovely', 'child_wackadoo'],
    },
  };

  const SCENE_LIST = [SCENES.bbq, SCENES.pavlova, SCENES.fancy];

  const MODES = {
    l1: {
      id: 'l1',
      labelZh: '启蒙 L1（4.5岁）',
      labelEn: 'Starter L1',
      descZh: '1–2 种食材，总数 1–5，慢速语音 + 完整圆点数字提示',
      minTypes: 1,
      maxTypes: 2,
      minTotal: 1,
      maxTotal: 5,
      speechRate: 0.85,
      showNumbers: true,
      showDots: true,
    },
    l2: {
      id: 'l2',
      labelZh: '进阶 L2（5岁）',
      labelEn: 'Explorer L2',
      descZh: '2–3 种食材组合，总数最高 8，减少数字提示鼓励听英文',
      minTypes: 2,
      maxTypes: 3,
      minTotal: 3,
      maxTotal: 8,
      speechRate: 0.98,
      showNumbers: false,
      showDots: false,
    },
    free: {
      id: 'free',
      labelZh: '自由过家家',
      labelEn: 'Free Play',
      descZh: '不限订单，随便混搭美食或黑暗料理，看爸爸 Bandit 爆笑试吃',
      minTypes: 0,
      maxTypes: 0,
      minTotal: 0,
      maxTotal: 0,
      speechRate: 0.92,
      showNumbers: false,
      showDots: false,
    },
  };

  const UNLOCKABLES = [
    {
      id: 'hat_classic',
      type: 'hat',
      nameZh: '小小主厨帽',
      nameEn: 'Mini Chef Hat',
      cost: 0,
      defaultUnlocked: true,
    },
    {
      id: 'hat_french',
      type: 'hat',
      nameZh: '法式高厨帽',
      nameEn: 'Bonjour Toque',
      cost: 6,
      defaultUnlocked: false,
    },
    {
      id: 'hat_crown',
      type: 'hat',
      nameZh: '金色星星皇冠',
      nameEn: 'Star Crown',
      cost: 12,
      defaultUnlocked: false,
    },
    {
      id: 'hat_rainbow',
      type: 'hat',
      nameZh: '彩虹派对帽',
      nameEn: 'Rainbow Hat',
      cost: 20,
      defaultUnlocked: false,
    },
    {
      id: 'sticker_balloon',
      type: 'sticker',
      nameZh: '红气球贴纸',
      nameEn: 'Keepy Uppy Balloon',
      cost: 5,
      defaultUnlocked: false,
    },
    {
      id: 'sticker_flamingo',
      type: 'sticker',
      nameZh: '火烈鸟摆件',
      nameEn: 'Flamingo Friend',
      cost: 10,
      defaultUnlocked: false,
    },
    {
      id: 'sticker_gnome',
      type: 'sticker',
      nameZh: '花园矮人杰瑞米',
      nameEn: 'Garden Gnome',
      cost: 15,
      defaultUnlocked: false,
    },
    {
      id: 'sticker_garland',
      type: 'sticker',
      nameZh: '爱心小彩旗',
      nameEn: 'Heart Garland',
      cost: 22,
      defaultUnlocked: false,
    },
  ];

  const FREE_PLAY_REACTIONS = [
    {
      mood: 'silly',
      text: 'Whoa! Biscuits! What a wacky special!',
      zh: '哇！太奇特的黑暗料理啦！',
      voiceKeys: ['dad_biscuits', 'dad_yummy'],
    },
    {
      mood: 'love',
      text: 'Bonjour! Ooh la la, magnifique!',
      zh: '法式大厨直呼绝妙！',
      voiceKeys: ['dad_bonjour', 'dad_ooh_la_la'],
    },
    {
      mood: 'happy',
      text: 'Wackadoo! Best surprise ever!',
      zh: '哇咔嘟！超棒的惊喜大餐！',
      voiceKeys: ['dad_wackadoo', 'child_hooray'],
    },
    {
      mood: 'silly',
      text: 'Hehe! Crunchy, squishy, yummy!',
      zh: '哈哈！又脆又糯又搞笑！',
      voiceKeys: ['dad_yummy', 'child_wackadoo'],
    },
  ];

  function getScene(sceneId) {
    return SCENES[sceneId] || SCENES.bbq;
  }

  function getIngredient(ingredientId) {
    return INGREDIENTS[ingredientId] || null;
  }

  function getSceneIngredients(sceneId) {
    const scene = getScene(sceneId);
    return scene.ingredients.map((id) => INGREDIENTS[id]).filter(Boolean);
  }

  function getMode(modeId) {
    return MODES[modeId] || MODES.l1;
  }

  function numberWord(n) {
    if (n >= 0 && n < NUMBER_WORDS.length) {
      return NUMBER_WORDS[n];
    }
    return String(n);
  }

  function formatIngredientPhrase(ingredientId, count) {
    const ing = getIngredient(ingredientId);
    if (!ing) return `${count} ${ingredientId}`;
    const word = numberWord(count);
    const label = count === 1 ? ing.name : ing.plural;
    return `${word} ${label}`;
  }

  const api = {
    PALETTE,
    NUMBER_WORDS,
    CHARACTERS,
    INGREDIENTS,
    SCENES,
    SCENE_LIST,
    MODES,
    UNLOCKABLES,
    FREE_PLAY_REACTIONS,
    getScene,
    getIngredient,
    getSceneIngredients,
    getMode,
    numberWord,
    formatIngredientPhrase,
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.BlueyCatalog = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
