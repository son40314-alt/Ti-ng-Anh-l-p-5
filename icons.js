(function (global) {
  'use strict';

  const TQ = (global.TutorQuest = global.TutorQuest || {});

  const SVG_ICONS = {
    sun: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="14" fill="#F59E0B"/><g stroke="#F59E0B" stroke-width="5" stroke-linecap="round"><line x1="32" y1="6" x2="32" y2="12"/><line x1="32" y1="52" x2="32" y2="58"/><line x1="6" y1="32" x2="12" y2="32"/><line x1="52" y1="32" x2="58" y2="32"/><line x1="14" y1="14" x2="18" y2="18"/><line x1="46" y1="46" x2="50" y2="50"/><line x1="50" y1="14" x2="46" y2="18"/><line x1="18" y1="46" x2="14" y2="50"/></g></svg>',
    cloud: '<svg viewBox="0 0 64 64"><path d="M18 46h28a10 10 0 0 0 2-19.8A13 13 0 0 0 23 23a9 9 0 0 0-5 23z" fill="#93C5FD"/><path d="M22 44h23a8 8 0 0 0 1-15.8A11 11 0 0 0 26 25a7 7 0 0 0-4 19z" fill="#DBEAFE"/></svg>',
    rain: '<svg viewBox="0 0 64 64"><path d="M18 36h28a9 9 0 0 0 2-17.8A12 12 0 0 0 24 16a8 8 0 0 0-6 20z" fill="#60A5FA"/><g stroke="#2563EB" stroke-width="4" stroke-linecap="round"><line x1="22" y1="43" x2="19" y2="53"/><line x1="33" y1="43" x2="30" y2="53"/><line x1="44" y1="43" x2="41" y2="53"/></g></svg>',
    snow: '<svg viewBox="0 0 64 64"><path d="M18 34h28a9 9 0 0 0 2-17.8A12 12 0 0 0 24 14a8 8 0 0 0-6 20z" fill="#CBD5E1"/><g fill="#38BDF8"><circle cx="22" cy="46" r="4"/><circle cx="33" cy="52" r="4"/><circle cx="44" cy="45" r="4"/></g></svg>',
    wind: '<svg viewBox="0 0 64 64"><g fill="none" stroke="#0EA5E9" stroke-width="5" stroke-linecap="round"><path d="M8 26h32a6 6 0 1 0-6-6"/><path d="M12 36h38a6 6 0 1 1-6 6"/><path d="M18 46h18"/></g></svg>',
    fog: '<svg viewBox="0 0 64 64"><g fill="none" stroke="#64748B" stroke-width="5" stroke-linecap="round"><line x1="10" y1="22" x2="48" y2="22"/><line x1="16" y1="32" x2="54" y2="32"/><line x1="10" y1="42" x2="44" y2="42"/><line x1="20" y1="52" x2="50" y2="52"/></g></svg>',
    thermo: '<svg viewBox="0 0 64 64"><rect x="25" y="8" width="14" height="36" rx="7" fill="#E2E8F0" stroke="#64748B" stroke-width="3"/><circle cx="32" cy="46" r="10" fill="#EF4444"/><rect x="29" y="20" width="6" height="24" rx="3" fill="#EF4444"/></svg>',
    tent: '<svg viewBox="0 0 64 64"><polygon points="32,12 8,52 56,52" fill="#F97316"/><polygon points="32,26 22,52 42,52" fill="#7C2D12"/><line x1="32" y1="6" x2="32" y2="14" stroke="#78350F" stroke-width="4" stroke-linecap="round"/></svg>',
    flashlight: '<svg viewBox="0 0 64 64"><rect x="14" y="24" width="28" height="16" rx="4" fill="#334155"/><polygon points="42,20 52,18 52,46 42,44" fill="#64748B"/><polygon points="52,22 62,14 62,50 52,42" fill="#FDE047" opacity="0.8"/><rect x="22" y="20" width="8" height="5" rx="2" fill="#EF4444"/></svg>',
    sunscreen: '<svg viewBox="0 0 64 64"><rect x="20" y="14" width="24" height="38" rx="6" fill="#FBBF24"/><rect x="25" y="8" width="14" height="8" rx="2" fill="#EA580C"/><circle cx="32" cy="31" r="6" fill="#FFFBEB"/></svg>',
    sunglasses: '<svg viewBox="0 0 64 64"><path d="M8 26h48" stroke="#1E293B" stroke-width="5" stroke-linecap="round"/><rect x="10" y="24" width="18" height="14" rx="6" fill="#0F172A"/><rect x="36" y="24" width="18" height="14" rx="6" fill="#0F172A"/><rect x="14" y="27" width="6" height="3" rx="1.5" fill="#60A5FA"/><rect x="40" y="27" width="6" height="3" rx="1.5" fill="#60A5FA"/></svg>',
    towel: '<svg viewBox="0 0 64 64"><rect x="16" y="12" width="32" height="40" rx="6" fill="#14B8A6"/><rect x="16" y="22" width="32" height="7" fill="#FDE047"/><rect x="16" y="38" width="32" height="5" fill="#0F766E"/></svg>',
    swimsuit: '<svg viewBox="0 0 64 64"><path d="M18 14h8l2 12h8l2-12h8l-4 36H22l-4-36z" fill="#EC4899"/><circle cx="28" cy="36" r="3" fill="#FBCFE8"/><circle cx="36" cy="32" r="3" fill="#FBCFE8"/></svg>',
    sport: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#22C55E"/><path d="M14 20c8 6 8 18 0 24M50 20c-8 6-8 18 0 24" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>',
    helmet: '<svg viewBox="0 0 64 64"><path d="M12 36a20 20 0 1 1 40 0v6H12z" fill="#2563EB"/><rect x="10" y="38" width="44" height="6" rx="3" fill="#1E3A8A"/><path d="M22 44v8h20v-8" fill="none" stroke="#334155" stroke-width="3"/></svg>',
    rocket: '<svg viewBox="0 0 64 64"><path d="M32 8c10 8 14 20 12 34H20c-2-14 2-26 12-34z" fill="#E2E8F0" stroke="#475569" stroke-width="3"/><circle cx="32" cy="27" r="6" fill="#38BDF8"/><path d="M20 34l-8 12h10zM44 34l8 12H42z" fill="#EF4444"/><path d="M26 42l6 14 6-14z" fill="#F59E0B"/></svg>',
    mic: '<svg viewBox="0 0 64 64"><rect x="24" y="10" width="16" height="26" rx="8" fill="#7C3AED"/><path d="M16 30a16 16 0 0 0 32 0" fill="none" stroke="#334155" stroke-width="4" stroke-linecap="round"/><line x1="32" y1="46" x2="32" y2="56" stroke="#334155" stroke-width="4" stroke-linecap="round"/><line x1="22" y1="56" x2="42" y2="56" stroke="#334155" stroke-width="4" stroke-linecap="round"/></svg>',
    star: '<svg viewBox="0 0 64 64"><polygon points="32,6 39,22 57,24 44,36 47,54 32,45 17,54 20,36 7,24 25,22" fill="#F59E0B" stroke="#D97706" stroke-width="2" stroke-linejoin="round"/></svg>',
    music: '<svg viewBox="0 0 64 64"><path d="M24 44V16l26-6v28" fill="none" stroke="#EC4899" stroke-width="5" stroke-linejoin="round"/><circle cx="18" cy="44" r="7" fill="#EC4899"/><circle cx="44" cy="38" r="7" fill="#EC4899"/></svg>',
    camera: '<svg viewBox="0 0 64 64"><rect x="10" y="20" width="44" height="30" rx="6" fill="#334155"/><polygon points="22,20 26,12 38,12 42,20" fill="#475569"/><circle cx="32" cy="35" r="10" fill="#38BDF8" stroke="#fff" stroke-width="3"/><circle cx="46" cy="26" r="2.5" fill="#FDE047"/></svg>',
    flask: '<svg viewBox="0 0 64 64"><path d="M26 10h12v14l14 26H12l14-26z" fill="#E2E8F0" stroke="#475569" stroke-width="3" stroke-linejoin="round"/><path d="M18 40h28l6 10H12z" fill="#10B981"/><circle cx="28" cy="44" r="2.5" fill="#fff"/><circle cx="38" cy="46" r="2" fill="#fff"/></svg>',
    compass: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#FEF3C7" stroke="#D97706" stroke-width="4"/><polygon points="32,14 38,32 32,36 26,32" fill="#EF4444"/><polygon points="32,50 38,32 32,28 26,32" fill="#334155"/></svg>',
    calendar: '<svg viewBox="0 0 64 64"><rect x="10" y="14" width="44" height="40" rx="6" fill="#fff" stroke="#CBD5E1" stroke-width="3"/><rect x="10" y="14" width="44" height="14" rx="4" fill="#EF4444"/><line x1="22" y1="8" x2="22" y2="18" stroke="#475569" stroke-width="4" stroke-linecap="round"/><line x1="42" y1="8" x2="42" y2="18" stroke="#475569" stroke-width="4" stroke-linecap="round"/><text x="32" y="47" font-size="18" font-weight="800" text-anchor="middle" fill="#1E293B">15</text></svg>',
    cake: '<svg viewBox="0 0 64 64"><rect x="14" y="30" width="36" height="22" rx="4" fill="#F472B6"/><rect x="14" y="30" width="36" height="8" rx="3" fill="#FFF1F2"/><rect x="29" y="16" width="6" height="14" fill="#60A5FA"/><circle cx="32" cy="12" r="4.5" fill="#F59E0B"/></svg>',
    gift: '<svg viewBox="0 0 64 64"><rect x="12" y="24" width="40" height="28" rx="4" fill="#EF4444"/><rect x="10" y="18" width="44" height="10" rx="3" fill="#DC2626"/><rect x="28" y="18" width="8" height="34" fill="#FDE047"/><path d="M32 18c-8-10-16-4-10 0M32 18c8-10 16-4 10 0" fill="none" stroke="#FDE047" stroke-width="4" stroke-linecap="round"/></svg>',
    kite: '<svg viewBox="0 0 64 64"><polygon points="32,8 50,26 32,44 14,26" fill="#06B6D4"/><polygon points="32,8 50,26 32,26" fill="#F59E0B"/><path d="M32 44c-4 6 6 8 2 14" fill="none" stroke="#475569" stroke-width="3" stroke-linecap="round"/></svg>',
    trophy: '<svg viewBox="0 0 64 64"><path d="M18 12h28v16a14 14 0 0 1-28 0z" fill="#F59E0B"/><rect x="28" y="42" width="8" height="8" fill="#D97706"/><rect x="20" y="50" width="24" height="6" rx="2" fill="#B45309"/><path d="M18 16H10a6 6 0 0 0 8 10M46 16h8a6 6 0 0 1-8 10" fill="none" stroke="#F59E0B" stroke-width="4"/></svg>',
    book: '<svg viewBox="0 0 64 64"><path d="M12 16a4 4 0 0 1 4-4h14a4 4 0 0 1 4 4v36H16a4 4 0 0 1-4-4z" fill="#2563EB"/><path d="M52 16a4 4 0 0 0-4-4H34a4 4 0 0 0-4 4v36h18a4 4 0 0 0 4-4z" fill="#60A5FA"/><line x1="18" y1="22" x2="26" y2="22" stroke="#DBEAFE" stroke-width="3" stroke-linecap="round"/><line x1="38" y1="22" x2="46" y2="22" stroke="#EFF6FF" stroke-width="3" stroke-linecap="round"/></svg>',
    school: '<svg viewBox="0 0 64 64"><polygon points="32,10 8,24 56,24" fill="#DC2626"/><rect x="14" y="24" width="36" height="28" fill="#FEF3C7"/><rect x="27" y="36" width="10" height="16" fill="#92400E"/><rect x="18" y="30" width="7" height="7" fill="#60A5FA"/><rect x="39" y="30" width="7" height="7" fill="#60A5FA"/></svg>',
    globe: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#3B82F6"/><path d="M22 18c6 4 10 2 12 8s-4 8-2 14-8 6-12 2 0-18 2-24zM42 26c6 2 8 10 2 16l-6-4z" fill="#22C55E"/></svg>',
    scale: '<svg viewBox="0 0 64 64"><line x1="32" y1="12" x2="32" y2="52" stroke="#475569" stroke-width="4" stroke-linecap="round"/><line x1="12" y1="22" x2="52" y2="22" stroke="#0EA5E9" stroke-width="4" stroke-linecap="round"/><path d="M12 22l-6 14h12zM52 22l-6 14h12z" fill="#F59E0B"/><rect x="20" y="50" width="24" height="6" rx="3" fill="#334155"/></svg>',
    smile: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#FDE047" stroke="#EAB308" stroke-width="3"/><circle cx="24" cy="27" r="3" fill="#422006"/><circle cx="40" cy="27" r="3" fill="#422006"/><path d="M22 38c4 6 16 6 20 0" fill="none" stroke="#422006" stroke-width="3.5" stroke-linecap="round"/></svg>',
    arrow: '<svg viewBox="0 0 64 64"><path d="M10 42c10-20 34-20 44 0" fill="none" stroke="#10B981" stroke-width="5" stroke-linecap="round"/><polygon points="46,42 56,42 54,32" fill="#10B981"/></svg>',
    family: '<svg viewBox="0 0 64 64"><circle cx="22" cy="22" r="8" fill="#FDBA74"/><circle cx="42" cy="22" r="8" fill="#FCA5A5"/><circle cx="32" cy="34" r="6" fill="#FDE68A"/><path d="M10 52c0-10 24-10 24 0z" fill="#3B82F6"/><path d="M30 52c0-10 24-10 24 0z" fill="#EC4899"/></svg>',
    shirt: '<svg viewBox="0 0 64 64"><path d="M20 12l-10 10 8 8 4-4v26h20V26l4 4 8-8-10-10-6 5c-4 3-8 3-12 0z" fill="#6366F1"/></svg>',
    store: '<svg viewBox="0 0 64 64"><rect x="12" y="24" width="40" height="28" rx="3" fill="#FDE68A" stroke="#D97706" stroke-width="3"/><path d="M8 24l6-12h36l6 12z" fill="#EF4444"/><rect x="26" y="34" width="12" height="18" fill="#2563EB"/></svg>',
    bag: '<svg viewBox="0 0 64 64"><rect x="14" y="22" width="36" height="30" rx="6" fill="#EC4899"/><path d="M22 22v-4a10 10 0 0 1 20 0v4" fill="none" stroke="#BE185D" stroke-width="4"/></svg>',
    letter: '<svg viewBox="0 0 64 64"><rect x="10" y="18" width="44" height="30" rx="4" fill="#FFF" stroke="#3B82F6" stroke-width="3"/><path d="M10 20l22 16 22-16" fill="none" stroke="#3B82F6" stroke-width="3" stroke-linejoin="round"/></svg>',
    health: '<svg viewBox="0 0 64 64"><rect x="12" y="18" width="40" height="34" rx="6" fill="#FEE2E2" stroke="#EF4444" stroke-width="3"/><rect x="24" y="10" width="16" height="8" rx="2" fill="#EF4444"/><rect x="29" y="26" width="6" height="18" rx="2" fill="#EF4444"/><rect x="23" y="32" width="18" height="6" rx="2" fill="#EF4444"/></svg>',
    broom: '<svg viewBox="0 0 64 64"><line x1="18" y1="10" x2="36" y2="38" stroke="#92400E" stroke-width="5" stroke-linecap="round"/><polygon points="28,36 44,28 54,50 28,54" fill="#F59E0B"/></svg>',
    game: '<svg viewBox="0 0 64 64"><rect x="10" y="22" width="44" height="24" rx="12" fill="#7C3AED"/><line x1="20" y1="34" x2="28" y2="34" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><line x1="24" y1="30" x2="24" y2="38" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><circle cx="42" cy="31" r="2.8" fill="#FDE047"/><circle cx="46" cy="37" r="2.8" fill="#4ADE80"/></svg>',
    chest: '<svg viewBox="0 0 64 64"><rect x="10" y="24" width="44" height="26" rx="5" fill="#B45309"/><path d="M10 26c0-10 44-10 44 0z" fill="#D97706"/><rect x="10" y="28" width="44" height="5" fill="#FDE047"/><rect x="27" y="25" width="10" height="11" rx="2" fill="#F59E0B" stroke="#78350F" stroke-width="2"/></svg>',
    apple: '<svg viewBox="0 0 64 64"><circle cx="32" cy="36" r="18" fill="#EF4444"/><path d="M32 18c0-6 6-10 10-10-1 6-5 10-10 10z" fill="#16A34A"/><line x1="32" y1="18" x2="31" y2="10" stroke="#78350F" stroke-width="3" stroke-linecap="round"/></svg>',
    bus: '<svg viewBox="0 0 64 64"><rect x="10" y="16" width="44" height="30" rx="6" fill="#F59E0B"/><rect x="16" y="22" width="14" height="12" rx="2" fill="#BAE6FD"/><rect x="34" y="22" width="14" height="12" rx="2" fill="#BAE6FD"/><circle cx="20" cy="48" r="5" fill="#1E293B"/><circle cx="44" cy="48" r="5" fill="#1E293B"/></svg>',
    mountain: '<svg viewBox="0 0 64 64"><polygon points="6,52 26,16 46,52" fill="#64748B"/><polygon points="26,16 32,27 26,24 20,27" fill="#fff"/><polygon points="28,52 44,24 58,52" fill="#475569"/></svg>',
    boat: '<svg viewBox="0 0 64 64"><polygon points="32,10 32,38 50,38" fill="#fff" stroke="#CBD5E1" stroke-width="2"/><polygon points="10,40 54,40 46,52 18,52" fill="#B45309"/><path d="M6 56q8-4 16 0t16 0 16 0" fill="none" stroke="#0EA5E9" stroke-width="3"/></svg>',
    house: '<svg viewBox="0 0 64 64"><polygon points="32,10 10,30 54,30" fill="#EF4444"/><rect x="16" y="28" width="32" height="24" rx="2" fill="#FEF3C7"/><rect x="27" y="38" width="10" height="14" fill="#92400E"/></svg>',
    car: '<svg viewBox="0 0 64 64"><path d="M14 34l6-12h24l6 12v12H14z" fill="#2563EB"/><rect x="22" y="25" width="20" height="8" rx="2" fill="#BAE6FD"/><circle cx="22" cy="46" r="6" fill="#1E293B"/><circle cx="42" cy="46" r="6" fill="#1E293B"/></svg>',
    clock: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#fff" stroke="#2563EB" stroke-width="4"/><line x1="32" y1="32" x2="32" y2="18" stroke="#1E293B" stroke-width="4" stroke-linecap="round"/><line x1="32" y1="32" x2="43" y2="36" stroke="#EF4444" stroke-width="3.5" stroke-linecap="round"/></svg>',
    movie: '<svg viewBox="0 0 64 64"><rect x="10" y="24" width="44" height="26" rx="4" fill="#1E293B"/><path d="M10 24l4-10 38 4-2 6z" fill="#475569"/><polygon points="28,31 40,37 28,43" fill="#FDE047"/></svg>',
    math: '<svg viewBox="0 0 64 64"><rect x="10" y="10" width="44" height="44" rx="10" fill="#14B8A6"/><text x="32" y="31" font-size="18" font-weight="800" text-anchor="middle" fill="#fff">+ −</text><text x="32" y="48" font-size="18" font-weight="800" text-anchor="middle" fill="#CCFBF1">× ÷</text></svg>'
  };

  function getIcon(name, fallbackText) {
    const key = String(name || '').toLowerCase().trim();
    if (SVG_ICONS[key]) return SVG_ICONS[key];
    // Keyword heuristics for custom vocab
    const hint = (key + ' ' + String(fallbackText || '')).toLowerCase();
    if (/sun|hot|warm|summer/.test(hint)) return SVG_ICONS.sun;
    if (/rain|humid/.test(hint)) return SVG_ICONS.rain;
    if (/snow|cold|winter|ice/.test(hint)) return SVG_ICONS.snow;
    if (/fog/.test(hint)) return SVG_ICONS.fog;
    if (/wind/.test(hint)) return SVG_ICONS.wind;
    if (/cloud|cool|fall/.test(hint)) return SVG_ICONS.cloud;
    if (/tent|camp/.test(hint)) return SVG_ICONS.tent;
    if (/flash/.test(hint)) return SVG_ICONS.flashlight;
    if (/sunscreen|cream/.test(hint)) return SVG_ICONS.sunscreen;
    if (/sunglass|glass/.test(hint)) return SVG_ICONS.sunglasses;
    if (/towel|sleep/.test(hint)) return SVG_ICONS.towel;
    if (/swim/.test(hint)) return SVG_ICONS.swimsuit;
    if (/helmet/.test(hint)) return SVG_ICONS.helmet;
    if (/ball|bat|mitt|tennis|skate|soccer|badminton|sport|hockey|softball/.test(hint)) return SVG_ICONS.sport;
    if (/astro|space|rocket/.test(hint)) return SVG_ICONS.rocket;
    if (/sing|mic|report/.test(hint)) return SVG_ICONS.mic;
    if (/music|violin|guitar|band/.test(hint)) return SVG_ICONS.music;
    if (/photo|camera/.test(hint)) return SVG_ICONS.camera;
    if (/scien|lab|chem/.test(hint)) return SVG_ICONS.flask;
    if (/guide|travel|map|compass/.test(hint)) return SVG_ICONS.compass;
    if (/date|birth|month|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|sunday|monday|today/.test(hint)) return SVG_ICONS.calendar;
    if (/cake|party/.test(hint)) return SVG_ICONS.cake;
    if (/gift|present/.test(hint)) return SVG_ICONS.gift;
    if (/kite/.test(hint)) return SVG_ICONS.kite;
    if (/trophy|win|race|star/.test(hint)) return SVG_ICONS.trophy;
    if (/book|read|novel|lit|eng|hist|writer/.test(hint)) return SVG_ICONS.book;
    if (/school/.test(hint)) return SVG_ICONS.school;
    if (/world|geo|earth/.test(hint)) return SVG_ICONS.globe;
    if (/heav|light|big|small|tall|short|old|new|long/.test(hint)) return SVG_ICONS.scale;
    if (/excit|happ|bor|worr|surpr|embar|feel/.test(hint)) return SVG_ICONS.smile;
    if (/around|through|over|under|into|out|up|down/.test(hint)) return SVG_ICONS.arrow;
    if (/mom|dad|aunt|uncle|grand|sister|brother|cousin|family|people|beard|hair|pony|bang/.test(hint)) return SVG_ICONS.family;
    if (/vest|cap|blouse|tie|suit|sandal|sneaker|cloth|shirt|hat/.test(hint)) return SVG_ICONS.shirt;
    if (/store|shop|supermarket|salon|barber|drug/.test(hint)) return SVG_ICONS.store;
    if (/letter|mail/.test(hint)) return SVG_ICONS.letter;
    if (/cold|fever|head|sore|ear|stomach|tooth|cough|sick|health/.test(hint)) return SVG_ICONS.health;
    if (/sweep|vacuum|wash|dry|trash|clear|chore|dish/.test(hint)) return SVG_ICONS.broom;
    if (/game|surf|internet|message|card|dvd/.test(hint)) return SVG_ICONS.game;
    if (/movie|play|video|watch/.test(hint)) return SVG_ICONS.movie;
    if (/mountain|climb/.test(hint)) return SVG_ICONS.mountain;
    if (/boat|sail|fish/.test(hint)) return SVG_ICONS.boat;
    if (/house|build|arch/.test(hint)) return SVG_ICONS.house;
    if (/car|truck|drive|deliver/.test(hint)) return SVG_ICONS.car;
    if (/time|clock|late/.test(hint)) return SVG_ICONS.clock;
    if (/apple|food|eat|toast|syrup|choc|coconut/.test(hint)) return SVG_ICONS.apple;
    if (/bus|go/.test(hint)) return SVG_ICONS.bus;
    if (/math|meter|gram|liter|km|cm/.test(hint)) return SVG_ICONS.math;
    return SVG_ICONS.book;
  }

  // 6 recurring mascots from Let's Go series (original flat SVG portraits) + unlockable accessories
  const MASCOTS = [
    { id: 'kate', name: 'Kate', skin: '#FDE2C4', hair: '#5C3A21', shirt: '#EC4899', hairStyle: 'bob' },
    { id: 'jenny', name: 'Jenny', skin: '#F9D3B4', hair: '#1E293B', shirt: '#2563EB', hairStyle: 'pony' },
    { id: 'ginger', name: 'Ginger', skin: '#FDE2C4', hair: '#D97706', shirt: '#10B981', hairStyle: 'curly' },
    { id: 'andy', name: 'Andy', skin: '#F5CBA7', hair: '#451A03', shirt: '#F59E0B', hairStyle: 'short' },
    { id: 'scott', name: 'Scott', skin: '#FDE2C4', hair: '#334155', shirt: '#0D9488', hairStyle: 'spiky' },
    { id: 'sam', name: 'Sam', skin: '#E5B887', hair: '#111827', shirt: '#7C3AED', hairStyle: 'cap' }
  ];

  const ACCESSORIES = [
    { id: 'none', name: 'Mặc định', cost: 0 },
    { id: 'glasses', name: 'Kính sao', cost: 15 },
    { id: 'hat', name: 'Mũ thám hiểm', cost: 30 },
    { id: 'crown', name: 'Vương miện nhỏ', cost: 50 },
    { id: 'headphones', name: 'Tai nghe xanh', cost: 40 }
  ];

  function renderMascot(mascotId, accessoryId) {
    const m = MASCOTS.find(function (x) { return x.id === mascotId; }) || MASCOTS[0];
    let hair = '';
    if (m.hairStyle === 'bob') {
      hair = '<path d="M18 32c0-14 28-14 28 0v10h-5v-9H23v9h-5z" fill="' + m.hair + '"/>';
    } else if (m.hairStyle === 'pony') {
      hair = '<circle cx="48" cy="24" r="7" fill="' + m.hair + '"/><path d="M19 30c0-13 26-13 26 0H19z" fill="' + m.hair + '"/>';
    } else if (m.hairStyle === 'curly') {
      hair = '<circle cx="20" cy="24" r="7" fill="' + m.hair + '"/><circle cx="44" cy="24" r="7" fill="' + m.hair + '"/><circle cx="28" cy="18" r="8" fill="' + m.hair + '"/><circle cx="37" cy="18" r="8" fill="' + m.hair + '"/>';
    } else if (m.hairStyle === 'spiky') {
      hair = '<polygon points="19,28 24,13 30,22 34,11 40,22 45,15 45,28" fill="' + m.hair + '"/>';
    } else if (m.hairStyle === 'cap') {
      hair = '<path d="M19 26c0-11 26-11 26 0z" fill="#EF4444"/><rect x="19" y="23" width="32" height="5" rx="2.5" fill="#B91C1C"/>';
    } else {
      hair = '<path d="M19 29c0-13 26-13 26 0H19z" fill="' + m.hair + '"/>';
    }

    let acc = '';
    if (accessoryId === 'glasses') {
      acc = '<rect x="22" y="28" width="9" height="7" rx="3" fill="none" stroke="#F59E0B" stroke-width="2.4"/><rect x="33" y="28" width="9" height="7" rx="3" fill="none" stroke="#F59E0B" stroke-width="2.4"/><line x1="31" y1="31" x2="33" y2="31" stroke="#F59E0B" stroke-width="2.2"/>';
    } else if (accessoryId === 'hat') {
      acc = '<ellipse cx="32" cy="17" rx="18" ry="4" fill="#92400E"/><path d="M21 17c2-9 20-9 22 0z" fill="#D97706"/>';
    } else if (accessoryId === 'crown') {
      acc = '<polygon points="22,17 24,8 32,14 40,8 42,17" fill="#FACC15" stroke="#B45309" stroke-width="1.5"/>';
    } else if (accessoryId === 'headphones') {
      acc = '<path d="M16 32a16 16 0 0 1 32 0" fill="none" stroke="#0EA5E9" stroke-width="4"/><rect x="13" y="28" width="6" height="10" rx="3" fill="#0284C7"/><rect x="45" y="28" width="6" height="10" rx="3" fill="#0284C7"/>';
    }

    return '<svg viewBox="0 0 64 64" aria-hidden="true">' +
      '<circle cx="32" cy="32" r="30" fill="#EFF6FF"/>' +
      '<path d="M16 56c2-11 30-11 32 0z" fill="' + m.shirt + '"/>' +
      '<circle cx="32" cy="31" r="14" fill="' + m.skin + '"/>' +
      hair +
      '<circle cx="27" cy="31" r="2" fill="#1E293B"/>' +
      '<circle cx="37" cy="31" r="2" fill="#1E293B"/>' +
      '<path d="M27 37c3 3 7 3 10 0" fill="none" stroke="#9A3412" stroke-width="2.2" stroke-linecap="round"/>' +
      acc +
      '</svg>';
  }

  TQ.icons = {
    get: getIcon,
    MASCOTS: MASCOTS,
    ACCESSORIES: ACCESSORIES,
    renderMascot: renderMascot
  };
})(window);
