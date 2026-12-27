/*
  Vyhledávání ve všech receptech a článcích.

  Hledá při psaní, bez ohledu na háčky, čárky a velká písmena.
  Najde jen články, ve kterých hledané slovo opravdu je, v jakémkoli tvaru
  (řepa, řepy, řepou), nebo slovo stejného významu (brambory, erteple).
  Překlepy opravuje, jen když napsané slovo na webu vůbec není.
  Příbuzná jídla (palačinky, omelety) nabídne zvlášť pod výsledky.

  Nad výsledky jsou rubriky, ve kterých se něco našlo, a u každé počet.
  Vybraná rubrika je v adrese stránky, například #rubrika-polevky,
  takže funguje i tlačítko Zpět.

  Seznam článků a jejich slov je v souboru hledani-data.json.
*/


// Slova, která znamenají totéž. Každý řádek je jedna skupina, stačí připsat další.
// Najdou se všechna najednou, proto sem nepatří slova, která jsou si jen podobná.
const STEJNY_VYZNAM = [
  'slinivka pankreas',
  'cukrovka diabetes',
  'játra jaterní',
  'brambory erteple zemáky',
  'rajče rajčata rajský paradajky',
  'mrkev mrkvový karotka',
  'lilek baklažán',
  'jáhly jahelný',
  'oves ovesný',
  'kukuřice kukuřičný',
  'jablko jablečný',
  'vejce vajec vajíčko vaječný',
  'oříšky ořechy',
  'chléb chlebík',
  'rohlík rohlíček',
  'polévka polívka',
  'mléko mlíko mléčný',
  'droždí kvasnice',
  'kvásek kváskový',
];

// Podobná jídla. Nehledají se, jen se nabídnou pod výsledky.
const PODOBNE = [
  'palačinky omelety placky lívance',
  'buchta koláč moučník bábovka dort zákusky řezy',
  'cukroví sušenky perníčky',
  'dezert puding',
  'chléb rohlíky housky',
  'kuře drůbež',
  'pomazánka paštika',
  'polévka vývar',
  'nápoj čaj koktejl limonáda',
  'zmrzlina nanuk',
  'těstoviny špagety nudle kolínka',
  'fazole fazolky',
  'jáhly proso',
  'jogurt kefír',
  'kaše müsli snídaně',
  'slinivka pankreatitida',
  'celiakie bezlepkový',
];

// Slova, která by se po odříznutí koncovky pletla s jinými (kůra a kuře, syrový a sýr).
// Celý řádek se bere jako jedno slovo.
const VYJIMKY = [
  'prosím',
  'želé',
  'ovšem',
  'musela muselo museli musely',
  'porce porci porcí porcím porcích',
  'žito žita žitu žitem',
  'táč táče táči táčem táčů',
  'miso misa misem',
  'cukroví cukrovím',
  'zelný zelná zelné zelného zelnou zelném zelným',
  'režim režimu režimy režimem režimů',
  'kůra kůry kůru kůrou',
  'kuře kuřete kuřeti kuřetem kuřata kuřat kuřecí kuřecího kuřecímu kuřecím kuřecích kuřecími',
  'syrový syrová syrové syrového syrovému syrovou syrovém syrovým syrových syrovými',
];

// Slova, která při hledání nic neříkají
const VYNECHAT = 'a i o u v ve z ze s se k ke na do od po pro při za bez jak co je to nebo i si mi recept recepty';

const POCET_NA_STRANKU = 30;


/* ---------- Úprava slov ---------- */

// "Řepy" -> "repi": bez háčků a čárek, y jako i, w jako v
function zjednodusit(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/y/g, 'i')
    .replace(/w/g, 'v')
    .replace(/mne/g, 'me');
}

function naSlova(text) {
  return zjednodusit(text).match(/[a-z]+/g) || [];
}

const KONCOVKY = [
  'ovimi', 'atech', 'etem',
  'emi', 'ami', 'imi', 'ima', 'ich', 'iho', 'eho', 'emu', 'imu', 'ovi', 'ove', 'ova', 'ovi', 'ach', 'ech', 'ata',
  'em', 'im', 'om', 'am', 'um', 'ou', 'es', 'ej',
  'a', 'e', 'i', 'o', 'u',
];

const vyjimky = new Map(VYJIMKY.flatMap(radek => naSlova(radek).map((slovo, _, [prvni]) => [slovo, prvni])));

// "repi", "repou", "repa" -> "rep"
function kmen(slovo) {
  if (vyjimky.has(slovo)) return vyjimky.get(slovo);
  for (const koncovka of KONCOVKY) {
    if (slovo.endsWith(koncovka) && slovo.length - koncovka.length >= 3) {
      slovo = slovo.slice(0, -koncovka.length);
      break;
    }
  }
  return slovo
    .replace(/c$/, 'k')                               // polévce -> polévk
    .replace(/([^aeiou])e([kcnlr])$/, '$1$2');        // polévek -> polévk
}


/* ---------- Překlepy ---------- */

// Písmena, která se často pletou, se počítají jen za půl chyby
const PODOBNA = new Set(['sz', 'zs', 'dt', 'td', 'bp', 'pb', 'vf', 'fv', 'gk', 'kg', 'hg', 'gh', 'ie', 'ei', 'uo', 'ou', 'ck', 'kc']);

// Kolik chyb dělí dvě slova (vynechané, přidané, zaměněné nebo prohozené písmeno)
function pocetChyb(a, b, nejvys) {
  if (Math.abs(a.length - b.length) > nejvys) return Infinity;
  let predminuly = [];
  let minuly = Array.from({ length: b.length + 1 }, (_, i) => i);

  for (let i = 1; i <= a.length; i++) {
    const radek = [i];
    for (let j = 1; j <= b.length; j++) {
      const zamena = a[i - 1] === b[j - 1] ? 0 : PODOBNA.has(a[i - 1] + b[j - 1]) ? 0.5 : 1;
      radek[j] = Math.min(minuly[j] + 1, radek[j - 1] + 1, minuly[j - 1] + zamena);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        radek[j] = Math.min(radek[j], predminuly[j - 2] + 1);
      }
    }
    if (Math.min(...radek) > nejvys) return Infinity;
    predminuly = minuly;
    minuly = radek;
  }
  return minuly[b.length];
}


/* ---------- Hledání ---------- */

const vynechat = new Set(naSlova(VYNECHAT));
const skupiny = STEJNY_VYZNAM.map(radek => new Set(naSlova(radek).map(kmen)));
const podobna = PODOBNE.map(radek => radek.split(' '));

// Podobná jídla k jednomu slovu: "palačinka" -> omelety, placky, lívance
function podobnaJidla(slovo) {
  const hledany = kmen(slovo);
  return podobna
    .filter(skupina => skupina.some(jidlo => kmen(naSlova(jidlo)[0]) === hledany))
    .flat()
    .filter(jidlo => kmen(naSlova(jidlo)[0]) !== hledany);
}

// Najde články s jedním slovem. Vrací mapu: číslo článku -> body.
function najitSlovo(slovo, slovaClanku) {
  const body = new Map();
  const hledany = kmen(slovo);
  const jeNaWebu = kmenSlova => Object.hasOwn(slovaClanku, kmenSlova);

  const pridat = (nalezene, zaklad) => {
    if (!jeNaWebu(nalezene)) return;
    for (const zapis of slovaClanku[nalezene]) {
      const cislo = Math.floor(zapis / 4);            // číslo článku
      const kde = zapis % 4;                          // 0 v textu, 1 v ingrediencích, 2 v názvu
      const celkem = zaklad * [1, 3, 8][kde];
      if (celkem > (body.get(cislo) || 0)) body.set(cislo, celkem);
    }
  };

  // Slovo v jakémkoli tvaru, jeho přídavné jméno (mák, makový) a slova stejného významu
  const pridatSlovo = (kmenSlova, zaklad) => {
    const stejna = skupiny.filter(skupina => skupina.has(kmenSlova)).flatMap(skupina => [...skupina]);
    for (const jine of new Set([kmenSlova, ...stejna])) {
      pridat(jine, jine === kmenSlova ? zaklad : zaklad * 0.8);
      pridat(jine + 'ov', zaklad * 0.5);
    }
  };

  // 1. celé slovo
  pridatSlovo(hledany, 10);

  // 2. začátek slova, aby se hledalo už při psaní. U krátkých slov jen s málo výsledky, jinak by sýr našel i sirup.
  const nedopsane = body.size === 0 || (slovo.length < 5 && body.size < 10);
  if (nedopsane && slovo.length >= 2) {
    for (const jine in slovaClanku) {
      if (jine.startsWith(slovo) || (hledany.length > 3 && jine.startsWith(hledany))) pridat(jine, 1);
    }
  }
  if (body.size > 0 || hledany.length < 3 || podobnaJidla(slovo).length > 0) return body;

  // 3. překlepy
  const nejvys = hledany.length < 4 ? 0.5 : hledany.length < 8 ? 1 : 2;
  const blizka = [];
  for (const jine of new Set([...Object.keys(slovaClanku), ...skupiny.flatMap(skupina => [...skupina])])) {
    const chyb = Math.min(pocetChyb(hledany, jine, nejvys), pocetChyb(slovo, jine, nejvys));
    if (chyb <= nejvys) blizka.push([chyb, jine]);
  }
  const nejmene = Math.min(...blizka.map(([chyb]) => chyb));
  for (const [chyb, jine] of blizka) if (chyb === nejmene) pridatSlovo(jine, 2 - chyb / 2);
  return body;
}

// Najde články, které obsahují všechna slova a mají všechny zapnuté štítky
function hledat(dotaz, stitky, data) {
  stitky = new Set(stitky);

  // "bez lepku" a "bez laktózy" napsané do políčka fungují jako štítek
  const text = zjednodusit(dotaz)
    .replace(/\bbez ?lepk[a-z]*/g, () => { stitky.add('bez-lepku'); return ' '; })
    .replace(/\bbez ?lakto[a-z]*/g, () => { stitky.add('bez-laktozy'); return ' '; });

  const slova = naSlova(text).filter(slovo => !vynechat.has(slovo));
  const nalezy = slova.map(slovo => najitSlovo(slovo, data.slova));

  return data.clanky
    .map((clanek, cislo) => ({ clanek, body: nalezy.map(nalez => nalez.get(cislo) || 0) }))
    .filter(({ clanek, body }) => body.every(b => b > 0) && [...stitky].every(s => clanek.stitky.includes(s)))
    .map(({ clanek, body }) => ({ clanek, celkem: body.reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.celkem - a.celkem)
    .map(({ clanek }) => clanek);
}


// Podobná hledání: v dotazu "buchta s mákem" vymění buchtu za koláč, bábovku a další.
// Vrací dvojice [jídlo, nový dotaz].
function podobnaHledani(dotaz) {
  return dotaz.split(/\s+/).flatMap((cast, misto, casti) => {
    const slovo = naSlova(cast)[0];
    return slovo ? podobnaJidla(slovo).map(jidlo => [jidlo, casti.map((puvodni, i) => i === misto ? jidlo : puvodni).join(' ')]) : [];
  });
}


/* ---------- Rubriky ---------- */

// "Dezerty a pudingy" -> "dezerty-a-pudingy", do adresy stránky
function doAdresy(rubrika) {
  return rubrika.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, '-');
}

// Rubriky nalezených článků s počty: nejdřív ta, kterou člověk právě píše, pak podle počtu, Ostatní na konec
function spocitatRubriky(clanky, dotaz) {
  const pocty = new Map();
  for (const { rubrika } of clanky) pocty.set(rubrika, (pocty.get(rubrika) || 0) + 1);

  const napsana = naSlova(dotaz).filter(slovo => slovo.length > 2);
  const psana = rubrika => naSlova(rubrika).some(jmeno => jmeno.length > 2 && napsana.some(slovo => jmeno.startsWith(slovo) || kmen(jmeno) === kmen(slovo)));

  return [...pocty].sort(([a, pocetA], [b, pocetB]) =>
    psana(b) - psana(a) || (a === 'Ostatní') - (b === 'Ostatní') || pocetB - pocetA);
}


/* ---------- Stránka ---------- */

function pripravitStranku() {
  const koren = new URL('.', document.currentScript.src);
  const formular = document.querySelector('.hledani');
  const policko = formular.querySelector('input[type="search"]');
  const prepinace = [...formular.querySelectorAll('input[type="checkbox"]')];
  const vysledky = document.querySelector('#vysledky');
  const obsah = document.querySelector('main');

  let data;
  let rubrikyWebu = [];
  let zobrazit = POCET_NA_STRANKU;

  const nacist = () => data ??= fetch(new URL('hledani-data.json', koren))
    .then(odpoved => odpoved.json())
    .then(nactena => {
      rubrikyWebu = [...new Set(nactena.clanky.map(clanek => clanek.rubrika))];
      return nactena;
    });

  const prvek = (nazev, text, trida) => {
    const novy = document.createElement(nazev);
    if (text) novy.textContent = text;
    if (trida) novy.className = trida;
    return novy;
  };

  const obrazek = (soubor, trida) => {
    const novy = prvek('img', '', trida);
    novy.src = new URL(soubor, koren);
    novy.alt = '';
    novy.loading = 'lazy';
    return novy;
  };

  // Rubrika vybraná v adrese stránky: "polevky", "vse" pro všechny recepty a články, nebo nic
  const vybranaRubrika = () => location.hash.match(/^#rubrika-([a-z-]+)$/)?.[1];

  const vybratRubriku = rubrika => {
    history.replaceState(history.state, '', rubrika ? '#rubrika-' + rubrika : location.pathname + location.search);
    znovu();
  };

  // Řada rubrik nad výsledky
  function radaRubrik(nalezene, dotaz, vybrana, hledaSe) {
    const rada = prvek('div', '', 'rubriky-vysledku');
    rada.setAttribute('role', 'group');
    rada.setAttribute('aria-label', 'Rubriky');

    const pridat = (nazev, pocet, adresa, zapnuta) => {
      const tlacitko = prvek('button', nazev + ' ');
      tlacitko.type = 'button';
      tlacitko.setAttribute('aria-pressed', zapnuta);
      tlacitko.append(prvek('span', String(pocet), 'udaj'));
      tlacitko.addEventListener('click', async () => {
        vybratRubriku(adresa);
        await vypsat();
        vysledky.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
      });
      rada.append(tlacitko);
    };

    const rubriky = spocitatRubriky(nalezene, dotaz);
    const vsude = !vybrana || vybrana === 'vse';
    pridat('Vše', nalezene.length, hledaSe ? '' : 'vse', vsude);

    // Vybraná rubrika zůstane vidět, i když v ní nic není
    if (!vsude && !rubriky.some(([nazev]) => doAdresy(nazev) === vybrana)) {
      const prazdna = rubrikyWebu.find(nazev => doAdresy(nazev) === vybrana);
      if (prazdna) rubriky.unshift([prazdna, 0]);
    }
    for (const [nazev, pocet] of rubriky) pridat(nazev, pocet, doAdresy(nazev), doAdresy(nazev) === vybrana);
    return rada;
  }

  // Odkazy na podobná jídla s počty, nebo nic
  function radaPodobnych(dotaz, stitky, zRubriky, nactena) {
    const nabidka = podobnaHledani(dotaz)
      .map(([jidlo, novyDotaz]) => [jidlo, novyDotaz, zRubriky(hledat(novyDotaz, stitky, nactena)).length])
      .filter(([, , pocet]) => pocet > 0);
    if (nabidka.length === 0) return [];

    const rada = prvek('p', 'Podobné:', 'podobne-hledani');
    for (const [jidlo, novyDotaz, pocet] of nabidka) {
      const tlacitko = prvek('button', jidlo + ' ');
      tlacitko.type = 'button';
      tlacitko.append(prvek('span', String(pocet), 'udaj'));
      tlacitko.addEventListener('click', () => {
        policko.value = novyDotaz;
        znovu();
        formular.scrollIntoView();
      });
      rada.append(tlacitko);
    }
    return [rada];
  }

  // Jeden výsledek: malá fotka, název a údaje (porce, čas, teplota trouby)
  function radek(clanek) {
    const polozka = prvek('li');
    const text = prvek('div');
    const odkaz = prvek('a', clanek.nazev);
    odkaz.href = clanek.adresa.startsWith('http') ? clanek.adresa : new URL(clanek.adresa, koren);
    text.append(odkaz);

    if (clanek.udaje) {
      const udaje = prvek('ul', '', 'udaje');
      for (const [ikona, popis] of clanek.udaje) {
        const udaj = prvek('li');
        udaj.append(obrazek(`obrazky/ikony/${ikona}.svg`), popis);
        udaje.append(udaj);
      }
      text.append(udaje);
    } else {
      text.append(prvek('p', clanek.rubrika, 'udaj'));
    }

    // Bez fotky se ukáže znak webu
    polozka.append(clanek.foto ? obrazek(clanek.foto) : obrazek('obrazky/znak.svg', 'bez-fotky'), text);
    return polozka;
  }

  async function vypsat() {
    const dotaz = policko.value.trim();
    const stitky = prepinace.filter(p => p.checked).map(p => p.value);
    const vybrana = vybranaRubrika();
    const hledaSe = dotaz.length > 1 || stitky.length > 0;
    const hledame = hledaSe || Boolean(vybrana);

    vysledky.hidden = !hledame;
    obsah.hidden = hledame;
    if (!hledame) return;

    let nactena, vsude;
    try {
      nactena = await nacist();
      vsude = hledat(dotaz.length > 1 ? dotaz : '', stitky, nactena);
    } catch {
      data = undefined;
      vysledky.replaceChildren(prvek('p', 'Vyhledávání se nepodařilo načíst. Zkuste to prosím znovu.'));
      return;
    }
    if (dotaz !== policko.value.trim() || vybrana !== vybranaRubrika()) return;       // mezitím se psalo dál

    const vRubrice = vybrana && vybrana !== 'vse';
    const zRubriky = clanky => vRubrice ? clanky.filter(clanek => doAdresy(clanek.rubrika) === vybrana) : clanky;
    const nalezene = zRubriky(vsude);
    if (vybrana && dotaz.length < 2) nalezene.sort((a, b) => a.nazev.localeCompare(b.nazev, 'cs'));

    const pocet = nalezene.length;
    const nadpis = pocet === 0 ? 'Nic jsme nenašli' : pocet === 1 ? 'Nalezen 1 výsledek' : pocet < 5 ? `Nalezeny ${pocet} výsledky` : `Nalezeno ${pocet} výsledků`;
    const seznam = prvek('ul', '', 'vypis');
    seznam.append(...nalezene.slice(0, zobrazit).map(radek));
    const posunuti = vysledky.querySelector('.rubriky-vysledku')?.scrollLeft || 0;
    const rada = radaRubrik(vsude, dotaz, vybrana, hledaSe);
    vysledky.replaceChildren(...(vsude.length || vRubrice ? [rada] : []), prvek('h2', nadpis), seznam);

    // Řada zůstane posunutá tam, kde byla, a vybraná rubrika je vždycky vidět
    const zapnuta = rada.querySelector('[aria-pressed="true"]');
    rada.scrollLeft = posunuti;
    if (zapnuta) {
      const okraje = rada.getBoundingClientRect();
      const { left, right } = zapnuta.getBoundingClientRect();
      if (left < okraje.left || right > okraje.right) rada.scrollLeft += left - okraje.left - 20;
    }

    const podobne = dotaz.length > 1 ? radaPodobnych(dotaz, stitky, zRubriky, nactena) : [];
    if (pocet === 0 && vRubrice && vsude.length > 0) {
      const vsechny = prvek('button', `Hledat ve všech rubrikách (${vsude.length})`);
      vsechny.type = 'button';
      vsechny.addEventListener('click', () => vybratRubriku(''));
      vysledky.append(prvek('p', 'V této rubrice nic takového není.'), vsechny);
    } else if (pocet === 0 && podobne.length === 0) {
      vysledky.append(prvek('p', 'Zkuste jiné slovo nebo vypněte některý štítek.'));
    }
    if (pocet > zobrazit) {
      const dalsi = prvek('button', 'Zobrazit další');
      dalsi.type = 'button';
      dalsi.addEventListener('click', () => { zobrazit += POCET_NA_STRANKU; vypsat(); });
      vysledky.append(dalsi);
    }
    vysledky.append(...podobne);
  }

  const znovu = () => { zobrazit = POCET_NA_STRANKU; vypsat(); };

  policko.addEventListener('focus', () => nacist().catch(() => { data = undefined; }));
  formular.addEventListener('input', znovu);
  formular.addEventListener('submit', udalost => { udalost.preventDefault(); policko.blur(); });

  // Zapamatuje si hledání, aby po návratu z receptu tlačítkem Zpět zůstalo stejné
  const zapamatovat = () => history.replaceState({ dotaz: policko.value, stitky: prepinace.filter(p => p.checked).map(p => p.value) }, '');
  vysledky.addEventListener('click', zapamatovat);

  // Odkaz se štítkem, například recepty/#bez-lepku, nebo návrat k zapamatovanému hledání
  const zapnoutPodleAdresy = () => {
    if (history.state) {
      policko.value = history.state.dotaz;
      prepinace.forEach(p => { p.checked = history.state.stitky.includes(p.value); });
    }
    const prepinac = prepinace.find(p => '#' + p.value === location.hash);
    if (prepinac) prepinac.checked = true;
    znovu();
  };
  window.addEventListener('hashchange', zapnoutPodleAdresy);
  window.addEventListener('pageshow', zapnoutPodleAdresy);

  // Rubriky ve stránce se otevřou rovnou v hledání. Bez JavaScriptu nebo v novém panelu vedou na svou stránku.
  document.querySelectorAll('.rubriky a[href*="category/recepty/"]').forEach(odkaz => odkaz.addEventListener('click', udalost => {
    if (udalost.metaKey || udalost.ctrlKey || udalost.shiftKey) return;
    udalost.preventDefault();
    zapamatovat();
    location.hash = 'rubrika-' + doAdresy(odkaz.textContent);
    formular.scrollIntoView();
  }));

  // Odkazy ve stránce, které rovnou hledají: data-stitek zapne štítek, data-hledat vyplní slovo
  document.querySelectorAll('[data-stitek], [data-hledat]').forEach(odkaz => odkaz.addEventListener('click', udalost => {
    udalost.preventDefault();
    const { stitek, hledat } = odkaz.dataset;
    if (stitek) prepinace.find(p => p.value === stitek).checked = true;
    if (hledat) policko.value = hledat;
    znovu();
    formular.scrollIntoView();
  }));
}

if (typeof document !== 'undefined') pripravitStranku();
