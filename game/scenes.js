(function (root) {
  'use strict';

  let svgUidCounter = 0;

  function nextSvgUid(prefix) {
    svgUidCounter += 1;
    return `${prefix}_${svgUidCounter}`;
  }

  function getArtDataUri(key) {
    const map = root.ART_DATA;
    if (!map || typeof map !== 'object') return null;
    const uri = map[key];
    return typeof uri === 'string' && uri.length > 0 ? uri : null;
  }

  function renderHatSvg(hatId) {
    switch (hatId) {
      case 'hat_french':
        return `
          <g class="chef-hat" transform="translate(0, -14)">
            <path d="M-24,4 C-32,-12 -22,-34 -8,-30 C-4,-42 14,-42 18,-30 C32,-34 38,-12 24,4 Z" fill="#FFFFFF" stroke="#4A3728" stroke-width="2.6" stroke-linejoin="round"/>
            <rect x="-22" y="0" width="44" height="12" rx="4" fill="#FFF8EA" stroke="#4A3728" stroke-width="2.4"/>
            <line x1="-10" y1="-24" x2="-8" y2="-2" stroke="#E8DCC8" stroke-width="2" stroke-linecap="round"/>
            <line x1="10" y1="-24" x2="8" y2="-2" stroke="#E8DCC8" stroke-width="2" stroke-linecap="round"/>
          </g>`;
      case 'hat_crown':
        return `
          <g class="chef-hat" transform="translate(0, -8)">
            <path d="M-22,6 L-25,-16 L-10,-4 L0,-22 L10,-4 L25,-16 L22,6 Z" fill="#F7C948" stroke="#4A3728" stroke-width="2.5" stroke-linejoin="round"/>
            <circle cx="0" cy="-22" r="4" fill="#E86F8D" stroke="#4A3728" stroke-width="1.8"/>
            <circle cx="-11" cy="-2" r="2.8" fill="#5B9BD5"/>
            <circle cx="11" cy="-2" r="2.8" fill="#7BC96F"/>
          </g>`;
      case 'hat_straw':
        return `
          <g class="chef-hat" transform="translate(0, -6)">
            <ellipse cx="0" cy="4" rx="34" ry="8" fill="#F2C879" stroke="#4A3728" stroke-width="2.5"/>
            <path d="M-19,2 C-18,-18 18,-18 19,2 Z" fill="#F6D58E" stroke="#4A3728" stroke-width="2.5"/>
            <path d="M-19,-2 Q0,3 19,-2" fill="none" stroke="#E86F8D" stroke-width="4.5" stroke-linecap="round"/>
          </g>`;
      case 'hat_sailor':
        return `
          <g class="chef-hat" transform="translate(0, -8)">
            <path d="M-24,2 C-26,-16 26,-16 24,2 Z" fill="#FFFFFF" stroke="#4A3728" stroke-width="2.5"/>
            <rect x="-22" y="-1" width="44" height="9" rx="4" fill="#2E5B9A" stroke="#4A3728" stroke-width="2.2"/>
            <circle cx="0" cy="-7" r="4" fill="#F7C948" stroke="#4A3728" stroke-width="1.6"/>
          </g>`;
      case 'hat_dino':
        return `
          <g class="chef-hat" transform="translate(0, -8)">
            <path d="M-23,5 C-25,-18 25,-18 23,5 Z" fill="#7BC96F" stroke="#4A3728" stroke-width="2.6"/>
            <polygon points="-14,-11 -8,-23 -2,-13" fill="#F7C948" stroke="#4A3728" stroke-width="2" stroke-linejoin="round"/>
            <polygon points="-2,-13 4,-25 10,-12" fill="#F4A261" stroke="#4A3728" stroke-width="2" stroke-linejoin="round"/>
            <polygon points="8,-11 15,-21 19,-8" fill="#F7C948" stroke="#4A3728" stroke-width="2" stroke-linejoin="round"/>
            <circle cx="-8" cy="-3" r="2.6" fill="#2D2118"/>
            <circle cx="8" cy="-3" r="2.6" fill="#2D2118"/>
          </g>`;
      case 'hat_rainbow':
        return `
          <g class="chef-hat" transform="translate(0, -10)">
            <path d="M-22,6 L0,-28 L22,6 Z" fill="#5B9BD5" stroke="#4A3728" stroke-width="2.5" stroke-linejoin="round"/>
            <path d="M-15,-4 L15,-4 L18,2 L-18,2 Z" fill="#F7C948"/>
            <path d="M-9,-14 L9,-14 L12,-8 L-12,-8 Z" fill="#E86F8D"/>
            <circle cx="0" cy="-30" r="6" fill="#7BC96F" stroke="#4A3728" stroke-width="2.2"/>
          </g>`;
      case 'hat_classic':
      default:
        return `
          <g class="chef-hat" transform="translate(0, -6)">
            <path d="M-21,5 C-28,-8 -16,-22 -6,-18 C-2,-28 12,-28 15,-18 C26,-20 30,-6 21,5 Z" fill="#FFFFFF" stroke="#4A3728" stroke-width="2.5" stroke-linejoin="round"/>
            <rect x="-19" y="1" width="38" height="9" rx="3.5" fill="#FFF8EA" stroke="#4A3728" stroke-width="2.2"/>
          </g>`;
    }
  }

  function renderCharacterSvg(charId, options) {
    const opts = options || {};
    const mood = opts.mood || 'expectant'; // expectant | puzzled | happy | love | silly
    const withApron = Boolean(opts.withApron);
    const hatId = opts.hatId || '';
    const flip = Boolean(opts.flip);

    const bounceClass =
      mood === 'happy' || mood === 'love' || mood === 'cheering'
        ? 'char-celebrate'
        : mood === 'cooking'
          ? 'char-busy-wiggle'
          : mood === 'silly'
            ? 'char-wiggle'
            : 'char-idle';

    // Hybrid bitmap storybook art lookup (silly/cooking/cheering fall back cleanly to happy if not separately generated)
    const artUri =
      getArtDataUri(`char_${charId}_${mood}`) ||
      (mood === 'silly' || mood === 'cooking' || mood === 'cheering'
        ? getArtDataUri(`char_${charId}_happy`)
        : null) ||
      getArtDataUri(`char_${charId}_happy`);

    if (artUri) {
      const showSpecialHat = Boolean(hatId && hatId !== 'hat_classic');
      const hatBadge = showSpecialHat
        ? `<svg viewBox="-36 -44 72 56" class="bistro-hat-overlay" aria-hidden="true">${renderHatSvg(hatId)}</svg>`
        : '';
      const moodBadge =
        mood === 'love'
          ? `<span class="char-mood-fx" aria-hidden="true">💗</span>`
          : mood === 'puzzled'
            ? `<span class="char-mood-fx puzzled" aria-hidden="true">?</span>`
            : '';
      return `
        <div class="bistro-char-wrap mood-${mood} ${bounceClass} ${flip ? 'is-flipped' : ''}">
          ${hatBadge}
          <img class="bistro-art bluey-char-img" src="${artUri}" alt="${charId} ${mood}" draggable="false" />
          ${moodBadge}
        </div>`;
    }

    const configs = {
      bluey: {
        body: '#5B9BD5',
        patch: '#2E5B9A',
        belly: '#9EC8EB',
        muzzle: '#F6DFB8',
        earInner: '#F6DFB8',
        nose: '#1F3A5F',
        scaleY: 1,
        width: 82,
        height: 112,
        isAdult: false,
      },
      bingo: {
        body: '#F4A261',
        patch: '#D97236',
        belly: '#FBE0B8',
        muzzle: '#FFF0D6',
        earInner: '#FFF0D6',
        nose: '#4A2C1A',
        scaleY: 0.92,
        width: 78,
        height: 104,
        isAdult: false,
      },
      bandit: {
        body: '#4E7BB5',
        patch: '#264368',
        belly: '#95B9DE',
        muzzle: '#F0CFA0',
        earInner: '#E7C08E',
        nose: '#1A2D46',
        scaleY: 1.12,
        width: 92,
        height: 126,
        isAdult: true,
        stubble: true,
      },
      chilli: {
        body: '#E38B4F',
        patch: '#B55A2A',
        belly: '#F8D4AA',
        muzzle: '#FCE7C8',
        earInner: '#FCE7C8',
        nose: '#4A2C1A',
        scaleY: 1.07,
        width: 86,
        height: 120,
        isAdult: true,
        lashes: true,
      },
    };

    const c = configs[charId] || configs.bluey;
    const tiltDeg = mood === 'puzzled' ? -7 : mood === 'happy' ? 3 : 0;
    const wagClass = mood === 'happy' || mood === 'love' ? 'tail-wag-fast' : 'tail-wag-idle';

    // Eyes by mood
    let eyesSvg = '';
    if (mood === 'happy') {
      eyesSvg = `
        <path d="M46,56 Q53,47 60,56" fill="none" stroke="#2D2118" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M72,56 Q79,47 86,56" fill="none" stroke="#2D2118" stroke-width="3.6" stroke-linecap="round"/>`;
    } else if (mood === 'love') {
      eyesSvg = `
        <path d="M53,61 C47,55 44,50 48,47 C51,45 53,48 53,49 C53,48 55,45 58,47 C62,50 59,55 53,61 Z" fill="#E86F8D" stroke="#4A3728" stroke-width="1.6"/>
        <path d="M79,61 C73,55 70,50 74,47 C77,45 79,48 79,49 C79,48 81,45 84,47 C88,50 85,55 79,61 Z" fill="#E86F8D" stroke="#4A3728" stroke-width="1.6"/>`;
    } else if (mood === 'silly') {
      eyesSvg = `
        <ellipse cx="53" cy="54" rx="9" ry="11" fill="#FFFFFF" stroke="#4A3728" stroke-width="2.2"/>
        <circle cx="55" cy="51" r="4.5" fill="#2D2118"/>
        <circle cx="56" cy="49" r="1.6" fill="#FFFFFF"/>
        <ellipse cx="79" cy="54" rx="9" ry="11" fill="#FFFFFF" stroke="#4A3728" stroke-width="2.2"/>
        <circle cx="77" cy="57" r="4.5" fill="#2D2118"/>
        <circle cx="78" cy="55" r="1.6" fill="#FFFFFF"/>`;
    } else {
      eyesSvg = `
        <ellipse cx="53" cy="54" rx="8.5" ry="10.5" fill="#FFFFFF" stroke="#4A3728" stroke-width="2.2"/>
        <ellipse cx="79" cy="54" rx="8.5" ry="10.5" fill="#FFFFFF" stroke="#4A3728" stroke-width="2.2"/>
        <circle cx="55" cy="55" r="4.3" fill="#2D2118"/>
        <circle cx="77" cy="55" r="4.3" fill="#2D2118"/>
        <circle cx="56.5" cy="52.5" r="1.8" fill="#FFFFFF"/>
        <circle cx="78.5" cy="52.5" r="1.8" fill="#FFFFFF"/>`;
    }

    const browsSvg =
      mood === 'puzzled'
        ? `<path d="M44,41 Q53,36 60,40" fill="none" stroke="${c.muzzle}" stroke-width="4.5" stroke-linecap="round"/>
           <path d="M72,38 Q79,31 88,37" fill="none" stroke="${c.muzzle}" stroke-width="4.5" stroke-linecap="round"/>`
        : `<ellipse cx="53" cy="39" rx="7.5" ry="3.4" fill="${c.muzzle}" stroke="#4A3728" stroke-width="1.3"/>
           <ellipse cx="79" cy="39" rx="7.5" ry="3.4" fill="${c.muzzle}" stroke="#4A3728" stroke-width="1.3"/>`;

    let mouthSvg = '';
    if (mood === 'happy' || mood === 'love') {
      mouthSvg = `
        <path d="M56,77 Q66,91 76,77 Z" fill="#9E3B4A" stroke="#4A3728" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M61,83 Q66,89 71,83" fill="#F294A5"/>`;
    } else if (mood === 'puzzled') {
      mouthSvg = `<path d="M59,80 Q66,76 73,80" fill="none" stroke="#4A3728" stroke-width="2.6" stroke-linecap="round"/>`;
    } else if (mood === 'silly') {
      mouthSvg = `
        <path d="M55,78 Q66,85 77,78" fill="none" stroke="#4A3728" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M63,81 C62,92 73,93 73,81 Z" fill="#F2859B" stroke="#4A3728" stroke-width="2"/>`;
    } else {
      mouthSvg = `<path d="M57,78 Q66,86 75,78" fill="none" stroke="#4A3728" stroke-width="2.8" stroke-linecap="round"/>`;
    }

    const cheeksSvg =
      mood === 'love' || mood === 'happy'
        ? `<ellipse cx="43" cy="69" rx="6" ry="3.5" fill="#F493A5" opacity="0.65"/>
           <ellipse cx="89" cy="69" rx="6" ry="3.5" fill="#F493A5" opacity="0.65"/>`
        : '';

    const extrasSvg =
      mood === 'love'
        ? `<g class="floating-hearts">
             <path d="M22,36 C16,30 13,25 17,22 C20,20 22,23 22,24 C22,23 24,20 27,22 C31,25 28,30 22,36 Z" fill="#E86F8D"/>
             <path d="M112,28 C107,23 105,19 108,16 C110,14 112,17 112,18 C112,17 114,14 116,16 C119,19 117,23 112,28 Z" fill="#F48FB1"/>
           </g>`
        : mood === 'puzzled'
          ? `<text x="104" y="34" font-size="22" font-weight="900" fill="#F4A261" stroke="#4A3728" stroke-width="1">?</text>`
          : mood === 'silly'
            ? `<text x="102" y="32" font-size="18" font-weight="900" fill="#E86F8D">!</text>`
            : '';

    const apronSvg = withApron
      ? `<g class="chef-apron">
           <path d="M40,97 L92,97 L96,142 Q66,149 36,142 Z" fill="#FFFFFF" stroke="#4A3728" stroke-width="2.4" stroke-linejoin="round"/>
           <path d="M45,97 L45,86 M87,97 L87,86" stroke="#E86F8D" stroke-width="3" stroke-linecap="round"/>
           <rect x="54" y="112" width="24" height="16" rx="5" fill="#FFF2D6" stroke="#4A3728" stroke-width="2"/>
           <path d="M66,116 C64,114 61,115 62,118 C63,120 66,122 66,122 C66,122 69,120 70,118 C71,115 68,114 66,116 Z" fill="#E86F8D"/>
         </g>`
      : '';

    const flipTransform = flip ? 'translate(132,0) scale(-1,1)' : '';

    return `
      <svg viewBox="0 0 132 172" class="bluey-char ${bounceClass}" aria-label="${charId}">
        <g transform="${flipTransform}">
          <g class="${wagClass}" style="transform-origin: 96px 128px;">
            <path d="M96,126 C114,122 122,108 118,98 C113,92 104,102 95,116 Z" fill="${c.body}" stroke="#4A3728" stroke-width="2.6" stroke-linejoin="round"/>
            <path d="M111,105 C115,101 118,98 118,98 C120,104 117,111 112,115 Z" fill="${c.muzzle}"/>
          </g>
          <rect x="44" y="146" width="16" height="18" rx="7" fill="${c.muzzle}" stroke="#4A3728" stroke-width="2.6"/>
          <rect x="72" y="146" width="16" height="18" rx="7" fill="${c.muzzle}" stroke="#4A3728" stroke-width="2.6"/>
          <path d="M36,104 C22,110 20,126 30,130 C35,132 40,124 41,116" fill="${c.body}" stroke="#4A3728" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M96,104 C110,110 112,126 102,130 C97,132 92,124 91,116" fill="${c.body}" stroke="#4A3728" stroke-width="2.6" stroke-linecap="round"/>
          <g transform="rotate(${tiltDeg}, 66, 92)">
            <path d="M36,42 L30,10 Q32,4 39,9 L55,30 Z" fill="${c.patch}" stroke="#4A3728" stroke-width="2.6" stroke-linejoin="round"/>
            <path d="M37,35 L35,16 L48,30 Z" fill="${c.earInner}"/>
            <path d="M96,42 L102,10 Q100,4 93,9 L77,30 Z" fill="${c.patch}" stroke="#4A3728" stroke-width="2.6" stroke-linejoin="round"/>
            <path d="M95,35 L97,16 L84,30 Z" fill="${c.earInner}"/>
            <rect x="33" y="28" width="66" height="122" rx="28" fill="${c.body}" stroke="#4A3728" stroke-width="2.8"/>
            <path d="M35,44 C35,34 45,30 56,31 C61,32 63,40 62,56 C61,66 47,68 35,64 Z" fill="${c.patch}"/>
            <path d="M97,44 C97,34 87,30 76,31 C71,32 69,40 70,56 C71,66 85,68 97,64 Z" fill="${c.patch}"/>
            <rect x="61" y="29" width="10" height="22" rx="4" fill="${c.belly}" opacity="0.85"/>
            <ellipse cx="66" cy="122" rx="21" ry="23" fill="${c.belly}"/>
            <ellipse cx="66" cy="75" rx="26" ry="18" fill="${c.muzzle}" stroke="#4A3728" stroke-width="2"/>
            ${c.stubble ? `<ellipse cx="66" cy="83" rx="18" ry="8" fill="#E3BC8B" opacity="0.55"/>` : ''}
            ${browsSvg}
            ${eyesSvg}
            ${cheeksSvg}
            <ellipse cx="66" cy="68" rx="8.5" ry="6" fill="${c.nose}"/>
            <ellipse cx="64" cy="66.5" rx="2.8" ry="1.6" fill="#FFFFFF" opacity="0.45"/>
            ${mouthSvg}
            ${apronSvg}
            ${hatId ? `<g transform="translate(66, 26)">${renderHatSvg(hatId)}</g>` : ''}
          </g>
          ${extrasSvg}
        </g>
      </svg>`;
  }

  function renderIngredientSvg(id, sizeClass) {
    const artUri = getArtDataUri(`ing_${id}`);
    if (artUri) {
      const cls = sizeClass ? `bistro-art ing-svg ing-art-img ${sizeClass}` : 'bistro-art ing-svg ing-art-img';
      return `<img class="${cls}" src="${artUri}" alt="${id}" draggable="false" />`;
    }

    const cls = sizeClass ? `ing-svg ${sizeClass}` : 'ing-svg';
    const art = {
      red_pepper: `
        <path d="M32,16 C20,16 14,26 16,39 C17,50 24,56 32,54 C40,56 47,50 48,39 C50,26 44,16 32,16 Z" fill="#E84A4A" stroke="#4A3728" stroke-width="2.8"/>
        <path d="M26,20 C24,30 24,44 27,52 M38,20 C40,30 40,44 37,52" fill="none" stroke="#C53535" stroke-width="2" opacity="0.55"/>
        <path d="M32,16 C32,10 36,7 39,9" fill="none" stroke="#4F9A46" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="23" cy="29" rx="3.2" ry="6" fill="#FFFFFF" opacity="0.35" transform="rotate(-12 23 29)"/>`,
      yellow_pepper: `
        <path d="M32,16 C20,16 14,26 16,39 C17,50 24,56 32,54 C40,56 47,50 48,39 C50,26 44,16 32,16 Z" fill="#F6C63B" stroke="#4A3728" stroke-width="2.8"/>
        <path d="M26,20 C24,30 24,44 27,52 M38,20 C40,30 40,44 37,52" fill="none" stroke="#D99B1E" stroke-width="2" opacity="0.5"/>
        <path d="M32,16 C32,10 36,7 39,9" fill="none" stroke="#4F9A46" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="23" cy="29" rx="3.2" ry="6" fill="#FFFFFF" opacity="0.45" transform="rotate(-12 23 29)"/>`,
      green_pepper: `
        <path d="M32,16 C20,16 14,26 16,39 C17,50 24,56 32,54 C40,56 47,50 48,39 C50,26 44,16 32,16 Z" fill="#57B85E" stroke="#4A3728" stroke-width="2.8"/>
        <path d="M26,20 C24,30 24,44 27,52 M38,20 C40,30 40,44 37,52" fill="none" stroke="#3B8E42" stroke-width="2" opacity="0.5"/>
        <path d="M32,16 C32,10 36,7 39,9" fill="none" stroke="#2F6E35" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="23" cy="29" rx="3.2" ry="6" fill="#FFFFFF" opacity="0.35" transform="rotate(-12 23 29)"/>`,
      tomato: `
        <circle cx="32" cy="36" r="19" fill="#EB5757" stroke="#4A3728" stroke-width="2.8"/>
        <path d="M32,18 L26,12 L30,18 L21,18 L29,21 L32,13 L35,21 L43,18 L34,18 L38,12 Z" fill="#57B85E" stroke="#4A3728" stroke-width="1.6" stroke-linejoin="round"/>
        <ellipse cx="24" cy="30" rx="4" ry="6" fill="#FFFFFF" opacity="0.32" transform="rotate(-22 24 30)"/>`,
      lettuce: `
        <path d="M15,40 C10,28 19,15 32,15 C45,15 54,28 49,40 C51,49 41,55 32,52 C23,55 13,49 15,40 Z" fill="#7BC96F" stroke="#4A3728" stroke-width="2.6"/>
        <path d="M21,42 C18,32 24,23 32,23 C40,23 46,32 43,42 C39,47 25,47 21,42 Z" fill="#9CE08E"/>
        <path d="M32,50 L32,25 M32,38 L24,32 M32,35 L40,30" fill="none" stroke="#4F9A46" stroke-width="2.2" stroke-linecap="round"/>`,
      strawberry: `
        <path d="M32,55 C20,48 14,34 18,23 C21,16 43,16 46,23 C50,34 44,48 32,55 Z" fill="#F05365" stroke="#4A3728" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M21,21 L27,13 L32,19 L37,13 L43,21 L32,23 Z" fill="#68B959" stroke="#4A3728" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="26" cy="31" r="1.7" fill="#FFE699"/><circle cx="38" cy="31" r="1.7" fill="#FFE699"/>
        <circle cx="32" cy="38" r="1.7" fill="#FFE699"/><circle cx="27" cy="43" r="1.7" fill="#FFE699"/>
        <circle cx="37" cy="43" r="1.7" fill="#FFE699"/>`,
      banana: `
        <path d="M15,43 C24,52 44,48 51,26 C53,20 49,14 45,16 C42,30 30,38 17,37 C13,37 12,41 15,43 Z" fill="#F9D45B" stroke="#4A3728" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M46,16 L49,12" stroke="#6E4F2A" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M24,42 C33,43 43,36 47,25" fill="none" stroke="#FFF4B8" stroke-width="2.5" stroke-linecap="round"/>`,
      kiwi: `
        <circle cx="32" cy="33" r="19" fill="#8D6A43" stroke="#4A3728" stroke-width="2.6"/>
        <circle cx="32" cy="33" r="15.5" fill="#88C440"/>
        <ellipse cx="32" cy="33" rx="6" ry="7.5" fill="#E8F6B8"/>
        <g fill="#2D2118">
          <circle cx="32" cy="22" r="1.5"/><circle cx="40" cy="26" r="1.5"/><circle cx="42" cy="34" r="1.5"/>
          <circle cx="38" cy="42" r="1.5"/><circle cx="32" cy="44" r="1.5"/><circle cx="24" cy="41" r="1.5"/>
          <circle cx="22" cy="33" r="1.5"/><circle cx="25" cy="25" r="1.5"/>
        </g>`,
      blueberry: `
        <circle cx="26" cy="38" r="13" fill="#4E7AD6" stroke="#4A3728" stroke-width="2.5"/>
        <circle cx="40" cy="33" r="12" fill="#5D8AE6" stroke="#4A3728" stroke-width="2.5"/>
        <circle cx="32" cy="24" r="10.5" fill="#4671C9" stroke="#4A3728" stroke-width="2.4"/>
        <circle cx="22" cy="34" r="3" fill="#FFFFFF" opacity="0.32"/>
        <circle cx="38" cy="29" r="2.6" fill="#FFFFFF" opacity="0.32"/>
        <path d="M29,16 L32,19 L35,16" fill="none" stroke="#264368" stroke-width="2.2" stroke-linecap="round"/>`,
      cream: `
        <path d="M16,47 C14,40 20,36 22,35 C20,28 26,23 30,22 C31,15 36,12 37,17 C41,20 44,26 42,34 C48,36 50,43 47,47 C42,52 21,52 16,47 Z" fill="#FFFDF7" stroke="#4A3728" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M22,42 C28,45 38,45 43,41" fill="none" stroke="#EEDFC7" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M25,33 C30,35 36,34 40,31" fill="none" stroke="#EEDFC7" stroke-width="2.2" stroke-linecap="round"/>`,
      edamame: `
        <path d="M12,42 C14,28 28,16 48,18 C54,19 54,28 48,34 C38,44 24,52 14,48 C11,46 11,44 12,42 Z" fill="#7CC655" stroke="#4A3728" stroke-width="2.8" stroke-linejoin="round"/>
        <circle cx="24" cy="39" r="5.5" fill="#A9E37B" stroke="#4F9A46" stroke-width="1.6"/>
        <circle cx="35" cy="32" r="5.5" fill="#A9E37B" stroke="#4F9A46" stroke-width="1.6"/>
        <circle cx="44" cy="25" r="4.8" fill="#A9E37B" stroke="#4F9A46" stroke-width="1.6"/>`,
      bread: `
        <path d="M16,27 C12,18 22,12 32,13 C42,12 52,18 48,27 L48,49 C48,52 45,54 42,54 L22,54 C19,54 16,52 16,49 Z" fill="#D99B52" stroke="#4A3728" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M20,28 C18,22 25,17 32,18 C39,17 46,22 44,28 L44,48 C44,49 43,50 41,50 L23,50 C21,50 20,49 20,48 Z" fill="#FBE5BA"/>
        <circle cx="28" cy="32" r="1.8" fill="#E3C18D"/><circle cx="37" cy="39" r="2" fill="#E3C18D"/>`,
      cheese: `
        <path d="M12,44 L52,44 L48,20 L15,32 Z" fill="#F8C63D" stroke="#4A3728" stroke-width="2.8" stroke-linejoin="round"/>
        <circle cx="27" cy="37" r="3.8" fill="#DF9E1D"/>
        <circle cx="40" cy="32" r="4.5" fill="#DF9E1D"/>
        <circle cx="44" cy="40" r="2.4" fill="#DF9E1D"/>`,
      bacon: `
        <path d="M13,41 C18,32 28,46 35,34 C41,24 47,30 52,22 L56,30 C49,40 42,34 36,44 C28,55 19,43 14,50 Z" fill="#D4625A" stroke="#4A3728" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M16,44 C21,37 29,48 36,38 C42,29 47,34 52,27" fill="none" stroke="#FBE0C8" stroke-width="3.6" stroke-linecap="round"/>`,
      baked_beans: `
        <ellipse cx="32" cy="41" rx="20" ry="12" fill="#D97236" stroke="#4A3728" stroke-width="2.6"/>
        <ellipse cx="24" cy="36" rx="6" ry="4" fill="#F29E4C" stroke="#4A3728" stroke-width="2" transform="rotate(-18 24 36)"/>
        <ellipse cx="36" cy="33" rx="6" ry="4" fill="#E8843C" stroke="#4A3728" stroke-width="2" transform="rotate(14 36 33)"/>
        <ellipse cx="30" cy="43" rx="6" ry="4" fill="#F29E4C" stroke="#4A3728" stroke-width="2" transform="rotate(6 30 43)"/>
        <ellipse cx="42" cy="41" rx="5.5" ry="3.8" fill="#E8843C" stroke="#4A3728" stroke-width="2" transform="rotate(-12 42 41)"/>`,
      spring_roll: `
        <g transform="rotate(-22 32 34)">
          <rect x="12" y="23" width="40" height="20" rx="9" fill="#E5A24B" stroke="#4A3728" stroke-width="2.8"/>
          <path d="M18,27 Q32,24 44,29" fill="none" stroke="#F8D28A" stroke-width="2.6" stroke-linecap="round"/>
          <ellipse cx="47" cy="33" rx="5" ry="8" fill="#F4C77B" stroke="#4A3728" stroke-width="2.2"/>
          <circle cx="47" cy="31" r="2.2" fill="#7BC96F"/>
          <circle cx="46" cy="35" r="2" fill="#E86F51"/>
        </g>`,
      noodles: `
        <path d="M14,34 C14,48 50,48 50,34 Z" fill="#5B9BD5" stroke="#4A3728" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M17,34 C19,22 45,22 47,34 Z" fill="#F7D26B" stroke="#4A3728" stroke-width="2.4"/>
        <path d="M21,31 Q26,25 32,30 T43,29" fill="none" stroke="#D99B26" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M22,27 Q28,22 36,26" fill="none" stroke="#D99B26" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="36" y1="24" x2="54" y2="12" stroke="#8C5B32" stroke-width="3" stroke-linecap="round"/>
        <line x1="33" y1="22" x2="48" y2="9" stroke="#8C5B32" stroke-width="3" stroke-linecap="round"/>`,
      dumpling: `
        <path d="M12,42 C12,24 22,17 32,17 C42,17 52,24 52,42 C52,48 44,50 32,50 C20,50 12,48 12,42 Z" fill="#FFF2D6" stroke="#4A3728" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M18,25 Q23,21 26,26 M28,21 Q32,17 36,21 M38,26 Q42,21 46,25" fill="none" stroke="#D9B17A" stroke-width="2.4" stroke-linecap="round"/>
        <ellipse cx="32" cy="40" rx="14" ry="5" fill="#F5DFB5" opacity="0.7"/>`,
      rice: `
        <path d="M15,34 C15,49 49,49 49,34 Z" fill="#E05A5A" stroke="#4A3728" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M17,34 C18,19 46,19 47,34 Z" fill="#FFFDF8" stroke="#4A3728" stroke-width="2.6"/>
        <circle cx="26" cy="27" r="2" fill="#EFE4D2"/><circle cx="35" cy="25" r="2" fill="#EFE4D2"/>
        <circle cx="31" cy="30" r="2" fill="#EFE4D2"/><circle cx="39" cy="30" r="2" fill="#EFE4D2"/>
        <path d="M22,42 Q32,46 42,42" fill="none" stroke="#F7C948" stroke-width="2.6" stroke-linecap="round"/>`,
      fortune_cookie: `
        <path d="M13,38 C11,22 25,13 38,18 C48,22 54,32 49,43 C44,50 35,48 32,41 C28,48 15,48 13,38 Z" fill="#F0B65B" stroke="#4A3728" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M24,25 C28,29 30,35 32,41" fill="none" stroke="#BA7A2A" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M41,37 L55,39 L53,45 L39,42 Z" fill="#FFFDF7" stroke="#4A3728" stroke-width="2"/>`,
    };
    const inner = art[id] || `<circle cx="32" cy="32" r="18" fill="#F4A261" stroke="#4A3728" stroke-width="2.6"/>`;
    return `<svg viewBox="0 0 64 64" class="${cls}" aria-hidden="true">${inner}</svg>`;
  }

  function renderStickerSvg(stickerId) {
    switch (stickerId) {
      case 'sticker_balloon':
        return `
          <svg viewBox="0 0 64 84" class="sticker-svg sticker-balloon">
            <path d="M32,54 Q28,68 35,80" fill="none" stroke="#4A3728" stroke-width="2" stroke-linecap="round"/>
            <ellipse cx="32" cy="29" rx="19" ry="23" fill="#E85A6B" stroke="#4A3728" stroke-width="2.5"/>
            <polygon points="32,52 28,57 36,57" fill="#E85A6B" stroke="#4A3728" stroke-width="2"/>
            <ellipse cx="25" cy="21" rx="4" ry="7" fill="#FFFFFF" opacity="0.4" transform="rotate(-15 25 21)"/>
          </svg>`;
      case 'sticker_flamingo':
        return `
          <svg viewBox="0 0 72 80" class="sticker-svg sticker-flamingo">
            <line x1="36" y1="50" x2="36" y2="75" stroke="#4A3728" stroke-width="2.6" stroke-linecap="round"/>
            <line x1="36" y1="54" x2="46" y2="66" stroke="#4A3728" stroke-width="2.6" stroke-linecap="round"/>
            <ellipse cx="34" cy="42" rx="18" ry="12" fill="#F78FB3" stroke="#4A3728" stroke-width="2.4"/>
            <path d="M46,38 C56,30 52,12 42,14" fill="none" stroke="#F78FB3" stroke-width="7" stroke-linecap="round"/>
            <path d="M46,38 C56,30 52,12 42,14" fill="none" stroke="#4A3728" stroke-width="2.2" stroke-linecap="round"/>
            <circle cx="41" cy="14" r="6" fill="#F78FB3" stroke="#4A3728" stroke-width="2.2"/>
            <path d="M36,14 L30,17 L36,18 Z" fill="#2D2118"/>
            <circle cx="40" cy="13" r="1.5" fill="#2D2118"/>
          </svg>`;
      case 'sticker_gnome':
        return `
          <svg viewBox="0 0 64 78" class="sticker-svg sticker-gnome">
            <path d="M18,72 L20,44 L44,44 L46,72 Z" fill="#5B9BD5" stroke="#4A3728" stroke-width="2.4" stroke-linejoin="round"/>
            <circle cx="32" cy="39" r="12" fill="#FCE0C4" stroke="#4A3728" stroke-width="2.4"/>
            <path d="M20,42 Q32,58 44,42 Z" fill="#FFFFFF" stroke="#4A3728" stroke-width="2.2"/>
            <path d="M17,34 L32,6 L47,34 Z" fill="#E85A5A" stroke="#4A3728" stroke-width="2.4" stroke-linejoin="round"/>
            <circle cx="28" cy="37" r="1.7" fill="#2D2118"/><circle cx="36" cy="37" r="1.7" fill="#2D2118"/>
            <circle cx="32" cy="41" r="3" fill="#F4A261"/>
          </svg>`;
      case 'sticker_garland':
        return `
          <svg viewBox="0 0 180 42" class="sticker-svg sticker-garland">
            <path d="M4,8 Q90,28 176,8" fill="none" stroke="#4A3728" stroke-width="2.2"/>
            <polygon points="24,13 38,16 30,30" fill="#F4A261" stroke="#4A3728" stroke-width="1.8"/>
            <polygon points="56,19 72,21 63,35" fill="#E86F8D" stroke="#4A3728" stroke-width="1.8"/>
            <polygon points="90,21 106,21 98,36" fill="#5B9BD5" stroke="#4A3728" stroke-width="1.8"/>
            <polygon points="124,19 140,16 133,33" fill="#7BC96F" stroke="#4A3728" stroke-width="1.8"/>
            <polygon points="152,13 166,10 160,26" fill="#F7C948" stroke="#4A3728" stroke-width="1.8"/>
          </svg>`;
      case 'sticker_butterfly':
        return `
          <svg viewBox="0 0 72 64" class="sticker-svg sticker-butterfly">
            <ellipse cx="22" cy="24" rx="16" ry="13" fill="#5B9BD5" stroke="#4A3728" stroke-width="2.4"/>
            <ellipse cx="50" cy="24" rx="16" ry="13" fill="#5B9BD5" stroke="#4A3728" stroke-width="2.4"/>
            <ellipse cx="24" cy="42" rx="12" ry="10" fill="#8FD3F4" stroke="#4A3728" stroke-width="2.4"/>
            <ellipse cx="48" cy="42" rx="12" ry="10" fill="#8FD3F4" stroke="#4A3728" stroke-width="2.4"/>
            <rect x="33" y="18" width="6" height="32" rx="3" fill="#4A3728"/>
            <circle cx="21" cy="23" r="4" fill="#FFE07D"/><circle cx="51" cy="23" r="4" fill="#FFE07D"/>
          </svg>`;
      case 'sticker_unicorn':
        return `
          <svg viewBox="0 0 72 80" class="sticker-svg sticker-unicorn">
            <path d="M24,74 L26,42 C26,28 46,28 46,42 L48,74 Z" fill="#FFFFFF" stroke="#4A3728" stroke-width="2.5"/>
            <polygon points="36,4 30,24 42,24" fill="#F7C948" stroke="#4A3728" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M44,26 C54,28 56,40 46,48" fill="none" stroke="#E86F8D" stroke-width="6" stroke-linecap="round"/>
            <circle cx="32" cy="36" r="2.6" fill="#2D2118"/>
            <path d="M22,42 Q32,48 40,42" fill="none" stroke="#4A3728" stroke-width="2.2" stroke-linecap="round"/>
          </svg>`;
      case 'sticker_rainbow':
        return `
          <svg viewBox="0 0 96 64" class="sticker-svg sticker-rainbow">
            <path d="M12,50 A36,36 0 0,1 84,50" fill="none" stroke="#E85A6B" stroke-width="7" stroke-linecap="round"/>
            <path d="M19,50 A29,29 0 0,1 77,50" fill="none" stroke="#F7C948" stroke-width="7" stroke-linecap="round"/>
            <path d="M26,50 A22,22 0 0,1 70,50" fill="none" stroke="#7BC96F" stroke-width="7" stroke-linecap="round"/>
            <path d="M33,50 A15,15 0 0,1 63,50" fill="none" stroke="#5B9BD5" stroke-width="7" stroke-linecap="round"/>
            <circle cx="14" cy="51" r="8" fill="#FFFFFF" stroke="#4A3728" stroke-width="2"/>
            <circle cx="82" cy="51" r="8" fill="#FFFFFF" stroke="#4A3728" stroke-width="2"/>
          </svg>`;
      case 'sticker_trophy':
        return `
          <svg viewBox="0 0 72 80" class="sticker-svg sticker-trophy">
            <path d="M18,16 L54,16 L48,46 C46,54 26,54 24,46 Z" fill="#F7C948" stroke="#4A3728" stroke-width="2.6" stroke-linejoin="round"/>
            <path d="M18,22 C8,22 8,38 22,38 M54,22 C64,22 64,38 50,38" fill="none" stroke="#F7C948" stroke-width="5" stroke-linecap="round"/>
            <rect x="31" y="52" width="10" height="12" fill="#D99B1E" stroke="#4A3728" stroke-width="2.2"/>
            <rect x="20" y="64" width="32" height="10" rx="4" fill="#8C5B32" stroke="#4A3728" stroke-width="2.4"/>
            <text x="36" y="38" text-anchor="middle" font-size="18" font-weight="900" fill="#FFF8EA">★</text>
          </svg>`;
      default:
        return '';
    }
  }

  function renderFxPreviewSvg(fxId) {
    const iconMap = {
      fx_classic: '⭐',
      fx_bubbles: '🫧',
      fx_rainbow: '🌈',
      fx_dinosaurs: '🦖',
      fx_fireworks: '🎆',
    };
    const bgMap = {
      fx_classic: '#FFF3C4',
      fx_bubbles: '#E3F4FF',
      fx_rainbow: '#FFEAF2',
      fx_dinosaurs: '#E8F8E5',
      fx_fireworks: '#F2E8FF',
    };
    return `
      <svg viewBox="0 0 64 64" class="fx-preview-svg" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${bgMap[fxId] || '#FFF3C4'}" stroke="#4A3728" stroke-width="3"/>
        <text x="32" y="42" text-anchor="middle" font-size="28">${iconMap[fxId] || '✨'}</text>
      </svg>`;
  }

  function renderDollarbuckSvg() {
    const artUri = getArtDataUri('prop_dollarbuck');
    if (artUri) {
      return `<img class="bistro-art dollarbuck-svg prop-art-img" src="${artUri}" alt="Dollarbuck" draggable="false" />`;
    }
    return `
      <svg viewBox="0 0 40 40" class="dollarbuck-svg" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="#F7C948" stroke="#4A3728" stroke-width="2.6"/>
        <circle cx="20" cy="20" r="13" fill="#FFE07D" stroke="#D99B1E" stroke-width="1.6"/>
        <text x="20" y="25.5" text-anchor="middle" font-size="16" font-weight="900" fill="#8C5811">$</text>
      </svg>`;
  }

  function renderStickersOverlayGroup(activeStickers) {
    const stickers = Array.isArray(activeStickers) ? activeStickers : [];
    const garlandHtml = stickers.includes('sticker_garland')
      ? `<g class="interactive-sticker" data-sticker="sticker_garland" transform="translate(270, 6) scale(2.1)">
           <path d="M4,8 Q90,28 176,8" fill="none" stroke="#4A3728" stroke-width="2"/>
           <polygon points="24,13 38,16 30,30" fill="#F4A261" stroke="#4A3728" stroke-width="1.6"/>
           <polygon points="56,19 72,21 63,35" fill="#E86F8D" stroke="#4A3728" stroke-width="1.6"/>
           <polygon points="90,21 106,21 98,36" fill="#5B9BD5" stroke="#4A3728" stroke-width="1.6"/>
           <polygon points="124,19 140,16 133,33" fill="#7BC96F" stroke="#4A3728" stroke-width="1.6"/>
           <polygon points="152,13 166,10 160,26" fill="#F7C948" stroke="#4A3728" stroke-width="1.6"/>
         </g>`
      : '';
    const balloonHtml = stickers.includes('sticker_balloon')
      ? `<g class="interactive-sticker bg-balloon-float" data-sticker="sticker_balloon" transform="translate(825, 42)">
           <path d="M26,48 Q22,64 29,76" fill="none" stroke="#4A3728" stroke-width="2"/>
           <ellipse cx="26" cy="24" rx="18" ry="22" fill="#E85A6B" stroke="#4A3728" stroke-width="2.4"/>
           <ellipse cx="20" cy="17" rx="4" ry="7" fill="#FFFFFF" opacity="0.4"/>
         </g>`
      : '';
    const flamingoHtml = stickers.includes('sticker_flamingo')
      ? `<g class="interactive-sticker" data-sticker="sticker_flamingo" transform="translate(76, 178) scale(0.9)">
           <line x1="36" y1="50" x2="36" y2="75" stroke="#4A3728" stroke-width="2.8" stroke-linecap="round"/>
           <ellipse cx="34" cy="42" rx="18" ry="12" fill="#F78FB3" stroke="#4A3728" stroke-width="2.4"/>
           <path d="M46,38 C56,30 52,12 42,14" fill="none" stroke="#F78FB3" stroke-width="7" stroke-linecap="round"/>
           <circle cx="41" cy="14" r="6" fill="#F78FB3" stroke="#4A3728" stroke-width="2.2"/>
           <path d="M36,14 L30,17 L36,18 Z" fill="#2D2118"/>
         </g>`
      : '';
    const gnomeHtml = stickers.includes('sticker_gnome')
      ? `<g class="interactive-sticker" data-sticker="sticker_gnome" transform="translate(840, 198) scale(0.85)">
           <path d="M18,72 L20,44 L44,44 L46,72 Z" fill="#5B9BD5" stroke="#4A3728" stroke-width="2.4"/>
           <circle cx="32" cy="39" r="12" fill="#FCE0C4" stroke="#4A3728" stroke-width="2.4"/>
           <path d="M20,42 Q32,58 44,42 Z" fill="#FFFFFF" stroke="#4A3728" stroke-width="2.2"/>
           <path d="M17,34 L32,6 L47,34 Z" fill="#E85A5A" stroke="#4A3728" stroke-width="2.4"/>
         </g>`
      : '';
    const butterflyHtml = stickers.includes('sticker_butterfly')
      ? `<g class="interactive-sticker" data-sticker="sticker_butterfly" transform="translate(150, 52) scale(0.85)">
           <ellipse cx="22" cy="24" rx="16" ry="13" fill="#5B9BD5" stroke="#4A3728" stroke-width="2.4"/>
           <ellipse cx="50" cy="24" rx="16" ry="13" fill="#5B9BD5" stroke="#4A3728" stroke-width="2.4"/>
           <ellipse cx="24" cy="42" rx="12" ry="10" fill="#8FD3F4" stroke="#4A3728" stroke-width="2.4"/>
           <ellipse cx="48" cy="42" rx="12" ry="10" fill="#8FD3F4" stroke="#4A3728" stroke-width="2.4"/>
           <rect x="33" y="18" width="6" height="32" rx="3" fill="#4A3728"/>
         </g>`
      : '';
    const unicornHtml = stickers.includes('sticker_unicorn')
      ? `<g class="interactive-sticker" data-sticker="sticker_unicorn" transform="translate(198, 178) scale(0.85)">
           <path d="M24,74 L26,42 C26,28 46,28 46,42 L48,74 Z" fill="#FFFFFF" stroke="#4A3728" stroke-width="2.5"/>
           <polygon points="36,4 30,24 42,24" fill="#F7C948" stroke="#4A3728" stroke-width="2.2"/>
           <path d="M44,26 C54,28 56,40 46,48" fill="none" stroke="#E86F8D" stroke-width="6" stroke-linecap="round"/>
           <circle cx="32" cy="36" r="2.6" fill="#2D2118"/>
         </g>`
      : '';
    const rainbowHtml = stickers.includes('sticker_rainbow')
      ? `<g class="interactive-sticker" data-sticker="sticker_rainbow" transform="translate(425, 22) scale(1.15)">
           <path d="M12,50 A36,36 0 0,1 84,50" fill="none" stroke="#E85A6B" stroke-width="6" stroke-linecap="round"/>
           <path d="M19,50 A29,29 0 0,1 77,50" fill="none" stroke="#F7C948" stroke-width="6" stroke-linecap="round"/>
           <path d="M26,50 A22,22 0 0,1 70,50" fill="none" stroke="#7BC96F" stroke-width="6" stroke-linecap="round"/>
           <path d="M33,50 A15,15 0 0,1 63,50" fill="none" stroke="#5B9BD5" stroke-width="6" stroke-linecap="round"/>
         </g>`
      : '';
    const trophyHtml = stickers.includes('sticker_trophy')
      ? `<g class="interactive-sticker" data-sticker="sticker_trophy" transform="translate(712, 188) scale(0.88)">
           <path d="M18,16 L54,16 L48,46 C46,54 26,54 24,46 Z" fill="#F7C948" stroke="#4A3728" stroke-width="2.6"/>
           <rect x="31" y="52" width="10" height="12" fill="#D99B1E" stroke="#4A3728" stroke-width="2.2"/>
           <rect x="20" y="64" width="32" height="10" rx="4" fill="#8C5B32" stroke="#4A3728" stroke-width="2.4"/>
           <text x="36" y="38" text-anchor="middle" font-size="18" font-weight="900" fill="#FFF8EA">★</text>
         </g>`
      : '';
    return `${flamingoHtml}${gnomeHtml}${balloonHtml}${garlandHtml}${butterflyHtml}${unicornHtml}${rainbowHtml}${trophyHtml}`;
  }

  function renderSceneBackgroundSvg(sceneId, activeStickers) {
    const stickerInner = renderStickersOverlayGroup(activeStickers);
    const artUri = getArtDataUri(`bg_${sceneId}`);
    if (artUri) {
      const overlaySvg = stickerInner
        ? `<svg viewBox="0 0 960 440" preserveAspectRatio="xMidYMid slice" class="scene-stickers-overlay">${stickerInner}</svg>`
        : '';
      return `
        <div class="scene-bg-art-wrap">
          <img class="bistro-art scene-bg-img" src="${artUri}" alt="${sceneId} kitchen scene" draggable="false" />
          ${overlaySvg}
        </div>`;
    }

    if (sceneId === 'takeaway') {
      const wallId = nextSvgUid('takeWall');
      const winId = nextSvgUid('takeWin');
      return `
        <svg viewBox="0 0 960 440" preserveAspectRatio="xMidYMid slice" class="scene-bg-svg">
          <defs>
            <linearGradient id="${wallId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#FFF5E1"/>
              <stop offset="100%" stop-color="#F7DFC0"/>
            </linearGradient>
            <linearGradient id="${winId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#FFF9E6"/>
              <stop offset="100%" stop-color="#FFE3AA"/>
            </linearGradient>
          </defs>
          <!-- Warm neighbourhood shopfront wall -->
          <rect width="960" height="440" fill="url(#${wallId})"/>
          <!-- Striped red & cream shop awning -->
          <g stroke="#4A3728" stroke-width="2.6">
            <rect x="0" y="0" width="960" height="58" fill="#E05A5A"/>
            <rect x="80" y="0" width="80" height="58" fill="#FFF8EA"/>
            <rect x="240" y="0" width="80" height="58" fill="#FFF8EA"/>
            <rect x="400" y="0" width="80" height="58" fill="#FFF8EA"/>
            <rect x="560" y="0" width="80" height="58" fill="#FFF8EA"/>
            <rect x="720" y="0" width="80" height="58" fill="#FFF8EA"/>
            <rect x="880" y="0" width="80" height="58" fill="#FFF8EA"/>
          </g>
          <!-- Warm glowing red lanterns -->
          <g transform="translate(152, 58)">
            <line x1="26" y1="0" x2="26" y2="14" stroke="#4A3728" stroke-width="2.4"/>
            <ellipse cx="26" cy="36" rx="22" ry="20" fill="#E84A4A" stroke="#4A3728" stroke-width="2.6"/>
            <rect x="18" y="13" width="16" height="6" rx="2" fill="#F7C948" stroke="#4A3728" stroke-width="1.8"/>
            <rect x="18" y="53" width="16" height="6" rx="2" fill="#F7C948" stroke="#4A3728" stroke-width="1.8"/>
            <line x1="26" y1="59" x2="26" y2="74" stroke="#F7C948" stroke-width="3" stroke-linecap="round"/>
          </g>
          <g transform="translate(756, 58)">
            <line x1="26" y1="0" x2="26" y2="14" stroke="#4A3728" stroke-width="2.4"/>
            <ellipse cx="26" cy="36" rx="22" ry="20" fill="#E84A4A" stroke="#4A3728" stroke-width="2.6"/>
            <rect x="18" y="13" width="16" height="6" rx="2" fill="#F7C948" stroke="#4A3728" stroke-width="1.8"/>
            <rect x="18" y="53" width="16" height="6" rx="2" fill="#F7C948" stroke="#4A3728" stroke-width="1.8"/>
            <line x1="26" y1="59" x2="26" y2="74" stroke="#F7C948" stroke-width="3" stroke-linecap="round"/>
          </g>
          <!-- Wooden Takeaway service window -->
          <rect x="260" y="74" width="440" height="196" rx="14" fill="url(#${winId})" stroke="#8C5B32" stroke-width="10"/>
          <rect x="358" y="88" width="244" height="44" rx="10" fill="#E05A5A" stroke="#4A3728" stroke-width="2.6"/>
          <text x="480" y="116" text-anchor="middle" font-size="20" font-weight="900" fill="#FFF8EA">TAKEAWAY SHOP</text>
          <!-- Iconic little red plastic stools (S01E14) -->
          <g transform="translate(72, 204)">
            <rect x="8" y="0" width="58" height="14" rx="6" fill="#E85A5A" stroke="#4A3728" stroke-width="2.6"/>
            <line x1="16" y1="14" x2="10" y2="66" stroke="#E85A5A" stroke-width="6" stroke-linecap="round"/>
            <line x1="58" y1="14" x2="64" y2="66" stroke="#E85A5A" stroke-width="6" stroke-linecap="round"/>
          </g>
          <!-- Cute little wall water tap Easter egg (S01E14) -->
          <g transform="translate(822, 186)">
            <rect x="24" y="18" width="26" height="10" rx="4" fill="#9BB5CE" stroke="#4A3728" stroke-width="2.4"/>
            <path d="M24,23 Q14,23 14,35" fill="none" stroke="#9BB5CE" stroke-width="8" stroke-linecap="round"/>
            <path d="M24,23 Q14,23 14,35" fill="none" stroke="#4A3728" stroke-width="2.2" stroke-linecap="round"/>
            <circle cx="38" cy="12" r="7" fill="#5B9BD5" stroke="#4A3728" stroke-width="2.2"/>
            <path d="M14,43 C10,50 18,50 14,43 Z" fill="#8FD3F4" stroke="#4A3728" stroke-width="1.6"/>
          </g>
          <!-- Warm wooden takeaway counter foreground -->
          <rect x="0" y="274" width="960" height="166" fill="#D9A066" stroke="#4A3728" stroke-width="3"/>
          <rect x="0" y="274" width="960" height="20" fill="#F2C894"/>
          ${stickerInner}
        </svg>`;
    }

    if (sceneId === 'pavlova') {
      const wallId = nextSvgUid('pavWall');
      const skyId = nextSvgUid('pavSky');
      return `
        <svg viewBox="0 0 960 440" preserveAspectRatio="xMidYMid slice" class="scene-bg-svg">
          <defs>
            <linearGradient id="${wallId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#FFF9EE"/>
              <stop offset="100%" stop-color="#FDEFD6"/>
            </linearGradient>
            <linearGradient id="${skyId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#B9E3FA"/>
              <stop offset="100%" stop-color="#E7F7FF"/>
            </linearGradient>
          </defs>
          <rect width="960" height="440" fill="url(#${wallId})"/>
          <rect x="250" y="28" width="460" height="236" rx="14" fill="url(#${skyId})" stroke="#D9A066" stroke-width="10"/>
          <ellipse cx="360" cy="245" rx="110" ry="52" fill="#7BC96F"/>
          <ellipse cx="610" cy="248" rx="120" ry="58" fill="#8CD47E"/>
          <circle cx="645" cy="78" r="28" fill="#FFE07D"/>
          <line x1="480" y1="28" x2="480" y2="264" stroke="#FFF8EA" stroke-width="8"/>
          <line x1="250" y1="146" x2="710" y2="146" stroke="#FFF8EA" stroke-width="8"/>
          <path d="M238,24 L290,24 L274,268 L238,268 Z" fill="#9BC8EC" stroke="#4A3728" stroke-width="2.5"/>
          <path d="M670,24 L722,24 L722,268 L686,268 Z" fill="#9BC8EC" stroke="#4A3728" stroke-width="2.5"/>
          <g transform="translate(56, 76) rotate(-3)">
            <rect x="0" y="0" width="142" height="114" rx="12" fill="#E3B37A" stroke="#4A3728" stroke-width="3"/>
            <rect x="10" y="10" width="122" height="94" rx="8" fill="#FFF8EA"/>
            <text x="71" y="38" text-anchor="middle" font-size="18" font-weight="900" fill="#E86F8D">CAFÉ</text>
            <text x="71" y="64" text-anchor="middle" font-size="16" font-weight="800" fill="#4A3728">PAVLOVA</text>
            <text x="71" y="88" text-anchor="middle" font-size="13" font-weight="700" fill="#5B9BD5">Bonjour!</text>
          </g>
          <g transform="translate(762, 186)">
            <path d="M10,36 C12,56 64,56 66,36 Z" fill="#5B9BD5" stroke="#4A3728" stroke-width="2.6"/>
            <ellipse cx="38" cy="36" rx="28" ry="8" fill="#7BC96F" stroke="#4A3728" stroke-width="2"/>
            <circle cx="28" cy="34" r="5" fill="#9CE08E"/><circle cx="42" cy="33" r="5" fill="#9CE08E"/><circle cx="52" cy="36" r="4" fill="#9CE08E"/>
            <text x="38" y="69" text-anchor="middle" font-size="12" font-weight="800" fill="#4A3728">Edamame</text>
          </g>
          <rect x="0" y="276" width="960" height="164" fill="#F2C894" stroke="#4A3728" stroke-width="3"/>
          <rect x="0" y="276" width="960" height="22" fill="#FCE5C4"/>
          ${stickerInner}
        </svg>`;
    }

    if (sceneId === 'fancy') {
      const wallId = nextSvgUid('fancyWall');
      const clothId = nextSvgUid('checkerCloth');
      return `
        <svg viewBox="0 0 960 440" preserveAspectRatio="xMidYMid slice" class="scene-bg-svg">
          <defs>
            <linearGradient id="${wallId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#FCE4EC"/>
              <stop offset="100%" stop-color="#FFF3E0"/>
            </linearGradient>
            <pattern id="${clothId}" width="44" height="44" patternUnits="userSpaceOnUse">
              <rect width="44" height="44" fill="#FFFDF9"/>
              <rect width="22" height="22" fill="#F08A9B" opacity="0.52"/>
              <rect x="22" y="22" width="22" height="22" fill="#F08A9B" opacity="0.52"/>
            </pattern>
          </defs>
          <rect width="960" height="440" fill="url(#${wallId})"/>
          <path d="M0,44 Q240,94 480,48 T960,44" fill="none" stroke="#8C6A50" stroke-width="2.4"/>
          <g class="fairy-lights">
            <circle cx="110" cy="64" r="7" fill="#FFE07D"/><circle cx="230" cy="70" r="7" fill="#FFAB91"/>
            <circle cx="350" cy="60" r="7" fill="#FFE07D"/><circle cx="480" cy="48" r="7" fill="#F48FB1"/>
            <circle cx="610" cy="60" r="7" fill="#FFE07D"/><circle cx="730" cy="68" r="7" fill="#FFAB91"/>
            <circle cx="850" cy="56" r="7" fill="#FFE07D"/>
          </g>
          <g transform="translate(382, 24)">
            <rect x="0" y="0" width="196" height="62" rx="14" fill="#FFF8EA" stroke="#D9A066" stroke-width="4"/>
            <text x="98" y="28" text-anchor="middle" font-size="16" font-weight="900" fill="#E86F8D">FANCY RESTAURANT</text>
            <text x="98" y="48" text-anchor="middle" font-size="12" font-weight="800" fill="#4A3728">Tonight: The Special!</text>
          </g>
          <rect x="0" y="268" width="960" height="172" fill="url(#${clothId})" stroke="#4A3728" stroke-width="3"/>
          <path d="M0,268 L960,268" stroke="#E86F8D" stroke-width="5"/>
          <g transform="translate(76, 174)">
            <path d="M22,56 C14,68 18,96 24,102 L48,102 C54,96 58,68 50,56 Z" fill="#81C4E8" stroke="#4A3728" stroke-width="2.6"/>
            <line x1="36" y1="56" x2="26" y2="24" stroke="#57B85E" stroke-width="3.5" stroke-linecap="round"/>
            <line x1="36" y1="56" x2="46" y2="22" stroke="#57B85E" stroke-width="3.5" stroke-linecap="round"/>
            <circle cx="26" cy="22" r="10" fill="#F7C948" stroke="#4A3728" stroke-width="2"/>
            <circle cx="26" cy="22" r="4" fill="#E86F8D"/>
            <circle cx="46" cy="20" r="10" fill="#F48FB1" stroke="#4A3728" stroke-width="2"/>
            <circle cx="46" cy="20" r="4" fill="#FFE07D"/>
          </g>
          <g transform="translate(806, 206)" class="led-candle">
            <rect x="10" y="28" width="22" height="44" rx="5" fill="#FFF8EA" stroke="#4A3728" stroke-width="2.4"/>
            <ellipse cx="21" cy="18" rx="7" ry="11" fill="#F7C948" class="candle-flame"/>
            <ellipse cx="21" cy="20" rx="3.5" ry="6" fill="#FF7043"/>
            <rect x="46" y="40" width="20" height="32" rx="5" fill="#FFF8EA" stroke="#4A3728" stroke-width="2.4"/>
            <ellipse cx="56" cy="30" rx="6" ry="9.5" fill="#F7C948" class="candle-flame"/>
          </g>
          ${stickerInner}
        </svg>`;
    }

    const qldSkyId = nextSvgUid('qldSky');
    return `
      <svg viewBox="0 0 960 440" preserveAspectRatio="xMidYMid slice" class="scene-bg-svg">
        <defs>
          <linearGradient id="${qldSkyId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#8FD3F4"/>
            <stop offset="100%" stop-color="#E6F7FF"/>
          </linearGradient>
        </defs>
        <rect width="960" height="250" fill="url(#${qldSkyId})"/>
        <g fill="#FFFFFF" opacity="0.92">
          <ellipse cx="165" cy="64" rx="46" ry="20"/><ellipse cx="195" cy="54" rx="34" ry="20"/>
          <ellipse cx="760" cy="58" rx="54" ry="22"/><ellipse cx="798" cy="48" rx="36" ry="20"/>
        </g>
        <circle cx="885" cy="62" r="34" fill="#FFE07D"/>
        <ellipse cx="140" cy="210" rx="160" ry="72" fill="#6BBF5E"/>
        <ellipse cx="830" cy="205" rx="175" ry="76" fill="#6BBF5E"/>
        <rect x="0" y="210" width="960" height="90" fill="#7BC96F"/>
        <g stroke="#8C5B32" stroke-width="3">
          <rect x="0" y="182" width="960" height="16" fill="#D9A066"/>
          <rect x="0" y="242" width="960" height="14" fill="#C98D52"/>
          <rect x="60" y="182" width="16" height="74" fill="#D9A066"/>
          <rect x="210" y="182" width="16" height="74" fill="#D9A066"/>
          <rect x="360" y="182" width="16" height="74" fill="#D9A066"/>
          <rect x="585" y="182" width="16" height="74" fill="#D9A066"/>
          <rect x="735" y="182" width="16" height="74" fill="#D9A066"/>
          <rect x="885" y="182" width="16" height="74" fill="#D9A066"/>
        </g>
        <g transform="translate(762, 134)">
          <g class="bbq-smoke" fill="#FFFFFF" opacity="0.78">
            <circle cx="42" cy="-10" r="10"/>
            <circle cx="56" cy="-28" r="13"/>
            <circle cx="40" cy="-46" r="9"/>
          </g>
          <line x1="26" y1="68" x2="18" y2="112" stroke="#4A3728" stroke-width="4.5" stroke-linecap="round"/>
          <line x1="60" y1="68" x2="68" y2="112" stroke="#4A3728" stroke-width="4.5" stroke-linecap="round"/>
          <circle cx="18" cy="112" r="6" fill="#4A3728"/>
          <path d="M12,44 C12,78 74,78 74,44 Z" fill="#E85A5A" stroke="#4A3728" stroke-width="3"/>
          <path d="M10,44 C10,16 76,16 76,44 Z" fill="#F06868" stroke="#4A3728" stroke-width="3"/>
          <rect x="35" y="12" width="16" height="6" rx="3" fill="#4A3728"/>
        </g>
        <g transform="translate(56, 174)">
          <path d="M16,44 L22,82 L54,82 L60,44 Z" fill="#D97B48" stroke="#4A3728" stroke-width="2.6"/>
          <ellipse cx="38" cy="34" rx="22" ry="18" fill="#57B85E" stroke="#4A3728" stroke-width="2.4"/>
          <circle cx="28" cy="28" r="6" fill="#F7C948"/>
          <circle cx="48" cy="26" r="5" fill="#E86F8D"/>
        </g>
        <rect x="0" y="274" width="960" height="166" fill="#D9A066" stroke="#4A3728" stroke-width="3"/>
        <line x1="0" y1="316" x2="960" y2="316" stroke="#BA8148" stroke-width="2.5" opacity="0.65"/>
        <line x1="0" y1="364" x2="960" y2="364" stroke="#BA8148" stroke-width="2.5" opacity="0.65"/>
        ${stickerInner}
      </svg>`;
  }

  function renderVesselSvg(vesselType) {
    const vesselKeyMap = {
      bowl: 'prop_bowl',
      cake_stand: 'prop_pavlova',
      fancy_plate: 'prop_fancy_plate',
      takeaway_box: 'prop_takeaway_box',
    };
    const artUri = getArtDataUri(vesselKeyMap[vesselType] || 'prop_bowl');
    if (artUri) {
      return `<img class="bistro-art vessel-svg vessel-art-img" src="${artUri}" alt="${vesselType}" draggable="false" />`;
    }

    if (vesselType === 'takeaway_box') {
      return `
        <svg viewBox="0 0 260 156" class="vessel-svg" aria-hidden="true">
          <!-- Cute wire handle -->
          <path d="M58,64 C66,18 194,18 202,64" fill="none" stroke="#8C9AA8" stroke-width="4" stroke-linecap="round"/>
          <!-- Open folded flaps -->
          <polygon points="48,60 22,38 78,44" fill="#FFF8EA" stroke="#4A3728" stroke-width="2.8" stroke-linejoin="round"/>
          <polygon points="212,60 238,38 182,44" fill="#FFF8EA" stroke="#4A3728" stroke-width="2.8" stroke-linejoin="round"/>
          <!-- Inner box opening -->
          <ellipse cx="130" cy="60" rx="82" ry="20" fill="#EBD8BA" stroke="#4A3728" stroke-width="2.8"/>
          <!-- Carton front body -->
          <path d="M48,60 L66,144 L194,144 L212,60 Q130,78 48,60 Z" fill="#FFFDF7" stroke="#4A3728" stroke-width="3.2" stroke-linejoin="round"/>
          <!-- Cute red pagoda / star emblem -->
          <path d="M104,104 L130,86 L156,104 Z" fill="#E05A5A" stroke="#4A3728" stroke-width="2.4" stroke-linejoin="round"/>
          <rect x="112" y="104" width="36" height="24" rx="4" fill="#E05A5A" stroke="#4A3728" stroke-width="2.4"/>
          <circle cx="130" cy="116" r="6" fill="#F7C948"/>
        </svg>`;
    }

    if (vesselType === 'cake_stand') {
      return `
        <svg viewBox="0 0 260 156" class="vessel-svg" aria-hidden="true">
          <path d="M98,128 L162,128 L152,146 L108,146 Z" fill="#E8F2FC" stroke="#4A3728" stroke-width="3" stroke-linejoin="round"/>
          <ellipse cx="130" cy="146" rx="46" ry="9" fill="#D2E6FA" stroke="#4A3728" stroke-width="3"/>
          <ellipse cx="130" cy="116" rx="112" ry="26" fill="#FFFFFF" stroke="#4A3728" stroke-width="3.2"/>
          <path d="M44,108 C38,76 58,56 84,60 C96,46 120,44 134,54 C150,44 176,48 184,62 C208,60 222,78 216,108 C206,124 54,124 44,108 Z" fill="#FFFDF7" stroke="#4A3728" stroke-width="3" stroke-linejoin="round"/>
          <ellipse cx="130" cy="84" rx="76" ry="22" fill="#FFF5DF"/>
        </svg>`;
    }
    if (vesselType === 'fancy_plate') {
      return `
        <svg viewBox="0 0 280 156" class="vessel-svg" aria-hidden="true">
          <g stroke="#4A3728" stroke-width="2.4" fill="#E0E7EF">
            <rect x="16" y="64" width="8" height="62" rx="4"/>
            <path d="M12,38 L12,64 C12,70 28,70 28,64 L28,38 L24,38 L24,56 L21,56 L21,38 L18,38 L18,56 L15,56 L15,38 Z"/>
            <rect x="256" y="64" width="8" height="62" rx="4"/>
            <path d="M256,36 C266,36 268,54 264,70 L256,70 Z"/>
          </g>
          <ellipse cx="140" cy="96" rx="104" ry="44" fill="#FFFFFF" stroke="#4A3728" stroke-width="3.2"/>
          <ellipse cx="140" cy="96" rx="84" ry="33" fill="#FFFDF7" stroke="#F7C948" stroke-width="3.2" stroke-dasharray="6 4"/>
        </svg>`;
    }
    return `
      <svg viewBox="0 0 260 156" class="vessel-svg" aria-hidden="true">
        <ellipse cx="130" cy="64" rx="108" ry="32" fill="#E9C393" stroke="#4A3728" stroke-width="3.2"/>
        <ellipse cx="130" cy="66" rx="94" ry="24" fill="#C99259"/>
        <path d="M24,66 C28,128 74,146 130,146 C186,146 232,128 236,66 C204,88 56,88 24,66 Z" fill="#F4A261" stroke="#4A3728" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M40,94 Q130,114 220,94" fill="none" stroke="#FFF8EA" stroke-width="5" stroke-dasharray="12 8" stroke-linecap="round"/>
      </svg>`;
  }

  function renderToyPhoneSvg() {
    const artUri = getArtDataUri('prop_phone');
    if (artUri) {
      return `<img class="bistro-art toy-phone-svg prop-art-img" src="${artUri}" alt="Toy Telephone" draggable="false" />`;
    }
    return `
      <svg viewBox="0 0 96 86" class="toy-phone-svg" aria-hidden="true">
        <rect x="18" y="34" width="60" height="40" rx="14" fill="#E85A6B" stroke="#4A3728" stroke-width="3"/>
        <circle cx="48" cy="54" r="14" fill="#FFF8EA" stroke="#4A3728" stroke-width="2.4"/>
        <circle cx="48" cy="54" r="5" fill="#F7C948"/>
        <path d="M14,32 C14,14 82,14 82,32 C82,38 72,40 66,34 L62,28 C52,25 44,25 34,28 L30,34 C24,40 14,38 14,32 Z" fill="#F7C948" stroke="#4A3728" stroke-width="3" stroke-linejoin="round"/>
        <path d="M6,18 Q12,8 20,10 M90,18 Q84,8 76,10" fill="none" stroke="#E86F8D" stroke-width="3.2" stroke-linecap="round"/>
      </svg>`;
  }

  function renderServeBellSvg() {
    const artUri = getArtDataUri('prop_bell');
    if (artUri) {
      return `<img class="bistro-art serve-bell-svg prop-art-img" src="${artUri}" alt="Serve Bell" draggable="false" />`;
    }
    return `
      <svg viewBox="0 0 88 76" class="serve-bell-svg" aria-hidden="true">
        <rect x="10" y="54" width="68" height="14" rx="7" fill="#5B9BD5" stroke="#4A3728" stroke-width="3"/>
        <path d="M18,54 C18,22 70,22 70,54 Z" fill="#F7C948" stroke="#4A3728" stroke-width="3"/>
        <rect x="37" y="14" width="14" height="8" rx="4" fill="#E86F8D" stroke="#4A3728" stroke-width="2.6"/>
        <line x1="44" y1="22" x2="44" y2="28" stroke="#4A3728" stroke-width="3"/>
        <path d="M29,36 Q33,28 42,27" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" opacity="0.7"/>
      </svg>`;
  }

  function renderFortuneCookieSvg(cracked) {
    if (cracked) {
      return `
        <svg viewBox="0 0 180 120" class="fortune-cookie-svg is-cracked" aria-hidden="true">
          <path d="M18,76 C12,44 38,24 66,34 L76,78 C54,96 24,96 18,76 Z" fill="#F0B65B" stroke="#4A3728" stroke-width="3.4" stroke-linejoin="round"/>
          <path d="M162,76 C168,44 142,24 114,34 L104,78 C126,96 156,96 162,76 Z" fill="#F0B65B" stroke="#4A3728" stroke-width="3.4" stroke-linejoin="round"/>
          <rect x="52" y="16" width="76" height="36" rx="8" fill="#FFFDF7" stroke="#4A3728" stroke-width="2.8"/>
          <line x1="66" y1="30" x2="114" y2="30" stroke="#E05A5A" stroke-width="3" stroke-linecap="round"/>
          <line x1="74" y1="40" x2="106" y2="40" stroke="#5B9BD5" stroke-width="3" stroke-linecap="round"/>
        </svg>`;
    }
    return `
      <svg viewBox="0 0 160 120" class="fortune-cookie-svg" aria-hidden="true">
        <path d="M24,78 C18,38 54,14 92,26 C122,36 138,60 126,88 C114,106 90,100 80,82 C70,100 32,102 24,78 Z" fill="#F0B65B" stroke="#4A3728" stroke-width="3.6" stroke-linejoin="round"/>
        <path d="M56,42 C68,52 74,66 80,82" fill="none" stroke="#BA7A2A" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M108,74 L144,78 L140,92 L102,86 Z" fill="#FFFDF7" stroke="#4A3728" stroke-width="2.6"/>
      </svg>`;
  }

  function renderCookingPropSvg(propKey, stage) {
    const artUri = getArtDataUri(propKey);
    if (artUri) {
      return `<img class="bistro-art cook-prop-img ${propKey}" src="${artUri}" alt="${propKey}" draggable="false" />`;
    }
    switch (propKey) {
      case 'prop_spoon':
        return `
          <svg viewBox="0 0 110 110" class="cook-prop-svg prop_spoon" aria-hidden="true">
            <g transform="rotate(-28 55 55)">
              <rect x="48" y="44" width="14" height="58" rx="7" fill="#D9A066" stroke="#4A3728" stroke-width="3.2"/>
              <ellipse cx="55" cy="30" rx="22" ry="27" fill="#E6B47C" stroke="#4A3728" stroke-width="3.4"/>
              <ellipse cx="55" cy="29" rx="13" ry="18" fill="#C98D52" opacity="0.6"/>
              <path d="M47,20 Q51,14 57,16" fill="none" stroke="#FFF8EA" stroke-width="3" stroke-linecap="round" opacity="0.65"/>
            </g>
          </svg>`;
      case 'prop_piping_bag':
        if (stage >= 2) {
          // Stage 3 switches to cute Rainbow Sprinkles shaker!
          return `
            <svg viewBox="0 0 110 110" class="cook-prop-svg prop_sprinkles" aria-hidden="true">
              <g transform="rotate(-24 55 55)">
                <rect x="34" y="28" width="42" height="58" rx="14" fill="#FFFDF7" stroke="#4A3728" stroke-width="3.2"/>
                <rect x="38" y="16" width="34" height="15" rx="6" fill="#E86F8D" stroke="#4A3728" stroke-width="3"/>
                <rect x="44" y="42" width="10" height="5" rx="2.5" fill="#E85A6B" transform="rotate(20 49 44)"/>
                <rect x="57" y="48" width="10" height="5" rx="2.5" fill="#5B9BD5" transform="rotate(-18 62 50)"/>
                <rect x="44" y="60" width="10" height="5" rx="2.5" fill="#F7C948" transform="rotate(-15 49 62)"/>
                <rect x="56" y="67" width="10" height="5" rx="2.5" fill="#7BC96F" transform="rotate(25 61 69)"/>
              </g>
            </svg>`;
        }
        return `
          <svg viewBox="0 0 110 110" class="cook-prop-svg prop_piping_bag" aria-hidden="true">
            <g transform="rotate(30 55 55)">
              <path d="M55,94 L28,24 C38,14 72,14 82,24 Z" fill="#FFF8EA" stroke="#4A3728" stroke-width="3.4" stroke-linejoin="round"/>
              <path d="M35,34 L75,34" stroke="#E86F8D" stroke-width="5" stroke-linecap="round"/>
              <path d="M41,52 L69,52" stroke="#5B9BD5" stroke-width="4.5" stroke-linecap="round"/>
              <polygon points="48,80 62,80 55,98" fill="#C7D4E2" stroke="#4A3728" stroke-width="2.6" stroke-linejoin="round"/>
            </g>
          </svg>`;
      case 'prop_cloche':
        return `
          <svg viewBox="0 0 150 105" class="cook-prop-svg prop_cloche" aria-hidden="true">
            <circle cx="75" cy="22" r="10" fill="#F7C948" stroke="#4A3728" stroke-width="3"/>
            <path d="M18,82 C18,32 132,32 132,82 Z" fill="#DCE6F0" stroke="#4A3728" stroke-width="3.4"/>
            <path d="M34,68 C38,44 60,36 78,38" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
            <rect x="10" y="80" width="130" height="12" rx="6" fill="#B8C8D8" stroke="#4A3728" stroke-width="3.2"/>
          </svg>`;
      case 'prop_wok':
        return `
          <svg viewBox="0 0 140 110" class="cook-prop-svg prop_wok" aria-hidden="true">
            <!-- Playful cartoon flame underneath -->
            <path d="M36,92 C32,76 48,72 52,84 C58,64 78,66 80,82 C88,70 104,76 96,92 C86,102 46,102 36,92 Z" fill="#F4A261" stroke="#4A3728" stroke-width="2.4"/>
            <path d="M48,92 C48,80 62,76 66,86 C72,76 84,82 82,92 Z" fill="#F7C948"/>
            <!-- Wooden handle -->
            <rect x="98" y="42" width="34" height="12" rx="6" fill="#D9A066" stroke="#4A3728" stroke-width="3" transform="rotate(-14 115 48)"/>
            <!-- Deep wok body -->
            <path d="M16,46 C22,82 94,82 104,46 Z" fill="#525D6B" stroke="#4A3728" stroke-width="3.4" stroke-linejoin="round"/>
            <ellipse cx="60" cy="46" rx="44" ry="10" fill="#6D7A8A" stroke="#4A3728" stroke-width="3"/>
          </svg>`;
      default:
        return '';
    }
  }

  function renderWaterTapSvg() {
    return `
      <svg viewBox="0 0 72 72" class="water-tap-svg" aria-hidden="true">
        <rect x="30" y="24" width="32" height="12" rx="5" fill="#9BB5CE" stroke="#4A3728" stroke-width="2.8"/>
        <path d="M30,30 Q18,30 18,44" fill="none" stroke="#9BB5CE" stroke-width="10" stroke-linecap="round"/>
        <path d="M30,30 Q18,30 18,44" fill="none" stroke="#4A3728" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="46" cy="16" r="9" fill="#5B9BD5" stroke="#4A3728" stroke-width="2.6"/>
        <path d="M18,52 C12,62 24,62 18,52 Z" fill="#5CC4F5" stroke="#4A3728" stroke-width="2"/>
      </svg>`;
  }

  const api = {
    renderHatSvg,
    renderCharacterSvg,
    renderIngredientSvg,
    renderStickerSvg,
    renderFxPreviewSvg,
    renderDollarbuckSvg,
    renderSceneBackgroundSvg,
    renderVesselSvg,
    renderToyPhoneSvg,
    renderServeBellSvg,
    renderFortuneCookieSvg,
    renderCookingPropSvg,
    renderWaterTapSvg,
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.BlueyScenes = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
