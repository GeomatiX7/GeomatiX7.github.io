/* GeomatiX · ejemplos.html · laboratorio interactivo.
   Sin librerías. Mejora progresiva: sin este archivo el texto, las imágenes y las muestras se ven igual.
   Partes: 0 ayudas · 1 mapa · 2 sismos · 3 costa · 4 medidor (geodesia) · 5 pedido · 6 carrusel de webs */
(function () {
  'use strict';

  /* ====================================================================
     0. Ayudas
     ==================================================================== */
  var reducido = window.matchMedia('(prefers-reduced-motion: reduce)');
  var NS = 'http://www.w3.org/2000/svg';
  var VERSION_DATOS = '20261223';

  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function $$(sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); }
  function svg(etiqueta, atributos, padre) {
    var e = document.createElementNS(NS, etiqueta);
    for (var k in atributos) { if (atributos.hasOwnProperty(k)) { e.setAttribute(k, atributos[k]); } }
    if (padre) { padre.appendChild(e); }
    return e;
  }
  function el(etiqueta, clase, texto) {
    var e = document.createElement(etiqueta);
    if (clase) { e.className = clase; }
    if (texto !== undefined && texto !== null) { e.textContent = texto; }
    return e;
  }
  function num(v, decimales) {
    return new Intl.NumberFormat('es-CO', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(v);
  }
  function json(url) {
    return fetch(url).then(function (r) { if (!r.ok) { throw new Error(r.status); } return r.json(); });
  }
  /* avisa cuando un bloque entra o sale de la pantalla */
  function alVerse(nodo, fn, umbral) {
    if (!window.IntersectionObserver) { fn(true); return; }
    new IntersectionObserver(function (es) { es.forEach(function (e) { fn(e.isIntersecting, e.intersectionRatio); }); },
      { threshold: umbral || 0 }).observe(nodo);
  }
  function alCambiarAncho(nodo, fn) {
    var ultimo = -1;
    function medir() { var a = nodo.clientWidth; if (a && a !== ultimo) { ultimo = a; fn(a); } }
    if (window.ResizeObserver) { new ResizeObserver(medir).observe(nodo); } else { window.addEventListener('resize', medir); }
    medir();
  }
  /* arrastre con ratón para filas que se deslizan (el táctil ya es nativo); si se arrastró, no hay clic */
  function arrastrable(pista) {
    var x0 = 0, s0 = 0, activo = false, movido = false;
    pista.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) { return; }
      activo = true; movido = false; x0 = e.clientX; s0 = pista.scrollLeft;
    });
    window.addEventListener('pointermove', function (e) {
      if (!activo) { return; }
      var d = e.clientX - x0;
      if (!movido && Math.abs(d) > 6) { movido = true; pista.classList.add('es-arrastrando'); }
      if (movido) { pista.scrollLeft = s0 - d; }
    });
    window.addEventListener('pointerup', function () {
      if (!activo) { return; }
      activo = false;
      if (movido) { pista.classList.remove('es-arrastrando'); window.setTimeout(function () { movido = false; }, 0); }
    });
    pista.addEventListener('click', function (e) { if (movido) { e.preventDefault(); e.stopPropagation(); } }, true);
    pista.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }

  /* ====================================================================
     1. Mapa base en SVG (proyección equirectangular)
     ==================================================================== */
  var regionPromesa = null;
  function region() {
    if (!regionPromesa) { regionPromesa = json('datos/region.json?v=' + VERSION_DATOS); }
    return regionPromesa;
  }

  function proyeccion(lonMin, lonMax, latMin, latMax, ky) {
    var kx = ky * Math.cos((latMin + latMax) / 2 * Math.PI / 180);
    return {
      lonMin: lonMin, lonMax: lonMax, latMin: latMin, latMax: latMax, ky: ky,
      W: Math.round((lonMax - lonMin) * kx), H: Math.round((latMax - latMin) * ky),
      xy: function (lon, lat) { return [(lon - lonMin) * kx, (latMax - lat) * ky]; },
      ll: function (x, y) { return [lonMin + x / kx, latMax - y / ky]; }
    };
  }
  function trazo(P, anillos, cerrar) {
    return anillos.map(function (a) {
      return 'M' + a.map(function (c) { var p = P.xy(c[0], c[1]); return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L') + (cerrar === false ? '' : 'Z');
    }).join('');
  }

  function mapaBase(datos, P, opc) {
    var raiz = svg('svg', { viewBox: '0 0 ' + P.W + ' ' + P.H });
    svg('rect', { x: 0, y: 0, width: P.W, height: P.H, 'class': 'm-mar' }, raiz);
    var ret = svg('g', {}, raiz), grados = [], lon, lat, d = '';
    for (lon = Math.ceil(P.lonMin / 5) * 5; lon < P.lonMax; lon += 5) {
      d += 'M' + P.xy(lon, P.latMax)[0].toFixed(1) + ' 0V' + P.H;
      grados.push({ x: P.xy(lon, P.latMin)[0] + 4, y: P.H - 6, t: Math.abs(lon) + '° O' });
    }
    for (lat = Math.ceil(P.latMin / 5) * 5; lat < P.latMax; lat += 5) {
      d += 'M0 ' + P.xy(P.lonMin, lat)[1].toFixed(1) + 'H' + P.W;
      grados.push({ x: 4, y: P.xy(P.lonMin, lat)[1] - 4, t: Math.abs(lat) + '°' + (lat === 0 ? '' : (lat > 0 ? ' N' : ' S')) });
    }
    var paises = datos.paises.slice().sort(function (a) { return a.iso === 'COL' ? 1 : -1; });
    paises.forEach(function (pais) {
      svg('path', { d: trazo(P, pais.anillos), 'class': 'm-pais' + (pais.iso === 'COL' ? ' m-pais--col' : '') }, raiz);
    });
    if (opc.deptos) {
      svg('path', { d: datos.departamentos.map(function (x) { return trazo(P, x.anillos); }).join(''), 'class': 'm-depto' }, raiz);
    }
    ret = svg('path', { d: d, 'class': 'm-reticula' }, raiz);
    grados.forEach(function (g) { var t = svg('text', { x: g.x, y: g.y, 'class': 'm-grado', 'font-size': '0.85em' }, raiz); t.textContent = g.t; });
    (opc.nombres || []).forEach(function (n) {
      var p = P.xy(n.lon, n.lat);
      var t = svg('text', { x: p[0], y: p[1], 'class': n.mar ? 'm-mar-nombre' : 'm-nombre-pais', 'text-anchor': 'middle', 'font-size': n.mar ? '1em' : '0.85em' }, raiz);
      t.textContent = n.t;
    });
    var puntos = [], rotulos = svg('g', {}, raiz);
    datos.ciudades.forEach(function (c) {
      var cfg = opc.ciudades[c.n];
      if (cfg === undefined) { return; }
      var p = P.xy(c.lon, c.lat);
      var g = svg('g', { 'data-mini': cfg.mini ? '1' : '0' }, rotulos);
      puntos.push(svg('circle', { cx: p[0], cy: p[1], r: 3, 'class': 'm-ciudad' }, g));
      var t = svg('text', { 'class': 'm-ciudad-txt', 'font-size': '1em', 'stroke-width': '0.22em', 'text-anchor': cfg.izq ? 'end' : 'start', x: p[0], y: p[1], dx: cfg.dx || (cfg.izq ? '-0.5em' : '0.5em'), dy: cfg.dy || '0.35em' }, g);
      t.textContent = c.n;
    });
    /* los tamaños se piensan en píxeles de pantalla: u = unidades del dibujo por píxel */
    raiz.ajustar = function (ancho) {
      var u = P.W / ancho;
      raiz.style.fontSize = (ancho < 460 ? 11 : 12.5) * u + 'px';
      puntos.forEach(function (c) { c.setAttribute('r', 2.6 * u); });
      $$('[data-mini="0"]', raiz).forEach(function (g) { g.style.display = ancho < 460 ? 'none' : ''; });
      return u;
    };
    return raiz;
  }
  /* coordenadas del puntero en unidades del dibujo */
  function enDibujo(raiz, e) {
    var r = raiz.getBoundingClientRect(), v = raiz.viewBox.baseVal;
    return [(e.clientX - r.left) * v.width / r.width, (e.clientY - r.top) * v.height / r.height];
  }

  /* ====================================================================
     2. Sismos (USGS en vivo, con copia guardada de respaldo)
     ==================================================================== */
  function sismos() {
    var raiz = $('#ej-sismos');
    if (!raiz || !window.fetch) { return; }
    var caja = $('[data-mapa]', raiz), estadoCaja = $('[data-estado]', raiz), estadoTexto = $('[data-estado-texto]', raiz),
      reintentar = $('[data-reintentar]', raiz), globo = $('[data-globo]', raiz), ficha = $('[data-ficha]', raiz),
      fuertes = $('[data-fuertes]', raiz), barras = $('[data-barras]', raiz), cursor = $('[data-cursor]', raiz),
      rango = $('[data-tiempo]', raiz), bPlay = $('[data-play]', raiz), mag = $('[data-mag]', raiz),
      tabla = $('[data-tabla]', raiz), tablaCaja = $('[data-tabla-caja]', raiz), tiempo = $('.ej-tiempo', raiz);
    var P = proyeccion(-84, -64, -5.5, 14, 40);
    var DIA = 864e5, COT = 5 * 3600e3, DURA = 16000;
    var mapa, capaOndas, capaEventos, capaCaja, anillo, u = 1, escalaR = 1;
    /* lupa: recuadro ampliado de la zona donde se amontonan los sismos */
    var lupa = $('[data-lupa]', raiz), lupaSvg = null, lupaAnillo = null, lupaP = null, lupaU = 1, lupaGrupo = [], regionDatos = null;
    var lista = [], desde = 0, hasta = 0, elegido = null, andando = false, visible = false, aLaVista = 0, rafId = 0, previo = 0, yaArranco = false;

    var fFecha = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short', year: 'numeric' });
    var fCorta = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short' });
    var fHora = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit' });

    var PAIS = { Panama: 'Panamá', Peru: 'Perú', Brazil: 'Brasil', Colombia: 'Colombia', Ecuador: 'Ecuador', Venezuela: 'Venezuela', 'Costa Rica': 'Costa Rica' };
    var RUMBO = { W: 'O', NW: 'NO', SW: 'SO', WNW: 'ONO', WSW: 'OSO', NNW: 'NNO', SSW: 'SSO' };
    function lugar(texto) {
      var m = /^(\d+) ?km ([NSEW]{1,3}) of (.+), ([^,]+)$/.exec(texto || '');
      if (m) { return { donde: m[1] + ' km al ' + (RUMBO[m[2]] || m[2]) + ' de ' + m[3], pais: PAIS[m[4]] || m[4] }; }
      m = /^south of (.+)$/i.exec(texto || '');
      if (m) { return { donde: 'Al sur de ' + (PAIS[m[1]] || m[1]), pais: PAIS[m[1]] || m[1] }; }
      var partes = String(texto || 'Lugar sin nombre').split(', ');
      var p = partes[partes.length - 1];
      return { donde: texto || 'Lugar sin nombre', pais: PAIS[p] || p };
    }

    function preparar(geo) {
      return geo.features.filter(function (f) { return f && f.properties && typeof f.properties.mag === 'number' && f.geometry; }).map(function (f) {
        var p = f.properties, c = f.geometry.coordinates, l = lugar(p.place);
        return { id: f.id, t: p.time, mag: Math.round(p.mag * 10) / 10, tipo: p.magType || '', donde: l.donde, pais: l.pais, lon: c[0], lat: c[1], prof: c[2], url: p.url };
      }).sort(function (a, b) { return b.mag - a.mag; });
    }

    function radio(m) { return (2.6 + Math.pow(Math.max(0, m - 3.6), 2) * 2.55) * escalaR; }
    function clase(e) { return e.prof >= 70 ? 'prof' : 'sup'; }
    function magMin() { return Number(mag.value); }
    /* el filtro empieza donde empiezan los datos: pasos por debajo no harían nada */
    function ajustarFiltro() {
      var menor = lista.reduce(function (m, e) { return Math.min(m, e.mag); }, 7);
      var piso = Math.max(2.5, Math.min(6.5, Math.floor(menor * 2) / 2));
      mag.min = piso;
      mag.value = piso;
    }
    function corte() { return Number(rango.value) >= 1000 ? hasta + 1 : desde + (hasta - desde) * Number(rango.value) / 1000; }
    function seVe(e) { return e.mag >= magMin() && e.t <= corte(); }
    function diaDe(t) { return Math.floor((t - COT) / DIA); }

    /* ---------- estado ---------- */
    function estado(tipo, texto) {
      estadoCaja.setAttribute('data-tipo', tipo);
      estadoTexto.textContent = texto;
      reintentar.hidden = !(tipo === 'copia' || tipo === 'error');
    }

    function pedir() {
      var fin = Date.now(), ini = fin - 90 * DIA;
      var url = 'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=' + new Date(ini).toISOString().slice(0, 10) +
        '&minlatitude=' + P.latMin + '&maxlatitude=' + P.latMax + '&minlongitude=' + P.lonMin + '&maxlongitude=' + P.lonMax +
        '&minmagnitude=2.5&orderby=time';
      var ctl = window.AbortController ? new AbortController() : null;
      var reloj = window.setTimeout(function () { if (ctl) { ctl.abort(); } }, 9000);
      return fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
        if (!r.ok) { throw new Error(r.status); }
        return r.json();
      }).then(function (geo) {
        window.clearTimeout(reloj);
        if (!geo || !geo.features || !geo.features.length) { throw new Error('vacio'); }
        return { geo: geo, desde: Date.parse(new Date(ini).toISOString().slice(0, 10)), hasta: fin, vivo: true };
      }).catch(function () {
        window.clearTimeout(reloj);
        return json('datos/sismos-respaldo.json?v=' + VERSION_DATOS).then(function (geo) {
          var h = Date.parse(geo.descargado);
          return { geo: geo, desde: h - 90 * DIA, hasta: h, vivo: false };
        });
      });
    }

    function cargar() {
      parar();
      estado('cargando', 'Cargando los sismos del USGS…');
      reintentar.hidden = true;
      Promise.all([region(), pedir()]).then(function (r) {
        var datos = r[0], pack = r[1];
        lista = preparar(pack.geo);
        desde = pack.desde; hasta = pack.hasta;
        if (!mapa) { montar(datos); }
        pintarEventos();
        var carga = $('[data-carga]', raiz);
        if (carga) { carga.remove(); }
        if (pack.vivo) {
          estado('vivo', 'En vivo: ' + lista.length + ' sismos pedidos al USGS a las ' + fHora.format(new Date(hasta)) + ' (hora de Colombia).');
        } else {
          estado('copia', 'No hubo conexión con el USGS. Esta es una copia guardada el ' + fFecha.format(new Date(hasta)) + '.');
        }
      }).catch(function () {
        var carga = $('[data-carga]', raiz);
        if (carga) { carga.remove(); }
        estado('error', 'No se pudieron cargar los sismos ni la copia guardada. Revisa tu conexión y toca Reintentar.');
      });
    }

    /* ---------- montaje ---------- */
    function montar(datos) {
      regionDatos = datos;
      mapa = mapaBase(datos, P, {
        deptos: true,
        nombres: [
          { t: 'Panamá', lon: -80.3, lat: 9.35 }, { t: 'Venezuela', lon: -66.3, lat: 7.6 }, { t: 'Ecuador', lon: -78.9, lat: -2.1 },
          { t: 'Perú', lon: -75.2, lat: -4.4 }, { t: 'Brasil', lon: -66.4, lat: -2.6 },
          { t: 'Mar Caribe', lon: -77.2, lat: 12.4, mar: true }, { t: 'Océano Pacífico', lon: -81.2, lat: 2.4, mar: true }
        ],
        ciudades: {
          'Bogotá': { mini: true }, 'Medellín': { mini: true, izq: true }, 'Cali': { mini: true }, 'Barranquilla': { izq: true },
          'Bucaramanga': {}, 'Pasto': {}, 'Leticia': {}, 'Quito': { mini: true }, 'Caracas': { mini: true, izq: true }
        }
      });
      capaEventos = svg('g', {}, mapa);
      capaEventos.addEventListener('animationend', function (ev) { ev.target.classList.remove('es-nuevo'); });
      capaOndas = svg('g', {}, mapa);
      capaCaja = svg('g', {}, mapa);
      anillo = svg('circle', { r: 0, 'class': 's-elegido' }, mapa);
      mapa.setAttribute('tabindex', '0');
      mapa.setAttribute('role', 'application');
      mapa.setAttribute('aria-label', 'Mapa de sismos. Con las flechas izquierda y derecha pasas de un sismo a otro.');
      caja.insertBefore(mapa, globo);
      alCambiarAncho(caja, function (ancho) {
        u = mapa.ajustar(ancho);
        escalaR = Math.max(0.62, Math.min(1, ancho / 700));
        lista.forEach(function (e) { if (e.nodo) { e.nodo.setAttribute('r', radio(e.mag) * u); } });
        marcar();
        pintarEscala();
        ajustarLupa();
      });

      mapa.addEventListener('pointermove', function (ev) {
        if (ev.pointerType !== 'mouse') { return; }
        var e = cercano(ev);
        if (!e) { globo.hidden = true; return; }
        globo.textContent = '';
        globo.appendChild(el('strong', null, 'M ' + num(e.mag, 1) + ' · ' + e.pais));
        globo.appendChild(el('span', null, fFecha.format(new Date(e.t)) + ' · ' + num(e.prof, 0) + ' km de profundidad'));
        globo.hidden = false;
        var r = caja.getBoundingClientRect();
        var x = ev.clientX - r.left + 14, y = ev.clientY - r.top + 14;
        x = Math.min(x, r.width - globo.offsetWidth - 6);
        if (y + globo.offsetHeight > r.height - 6) { y = ev.clientY - r.top - globo.offsetHeight - 10; }
        globo.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      });
      mapa.addEventListener('pointerleave', function () { globo.hidden = true; });
      mapa.addEventListener('click', function (ev) { var e = cercano(ev); if (e) { elegir(e); } });
      mapa.addEventListener('keydown', function (ev) {
        if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') { return; }
        ev.preventDefault();
        var v = lista.filter(seVe).sort(function (a, b) { return a.t - b.t; });
        if (!v.length) { return; }
        var i = v.indexOf(elegido);
        i = i < 0 ? v.length - 1 : (i + (ev.key === 'ArrowRight' ? 1 : -1) + v.length) % v.length;
        elegir(v[i]);
      });
    }

    /* el sismo visible más cercano al puntero; el blanco es de al menos 22 px */
    function cercano(ev) {
      var p = enDibujo(mapa, ev), mejor = null, nota = Infinity;
      lista.forEach(function (e) {
        if (!seVe(e)) { return; }
        var d = Math.hypot(p[0] - e.x, p[1] - e.y), alcance = Math.max(radio(e.mag), ev.pointerType === 'mouse' ? 9 : 22) * u;
        /* entre varios encima, gana aquel cuyo centro está más cerca en proporción a su tamaño */
        var n = d / alcance;
        if (d <= alcance && n < nota) { nota = n; mejor = e; }
      });
      return mejor;
    }

    function pintarEventos() {
      capaEventos.textContent = '';
      lista.forEach(function (e) {
        var p = P.xy(e.lon, e.lat);
        e.x = p[0]; e.y = p[1];
        e.nodo = svg('circle', { cx: p[0], cy: p[1], r: radio(e.mag) * u, 'class': 's-evento s-evento--' + clase(e) }, capaEventos);
      });
      rango.value = 1000;
      ajustarFiltro();
      armarLupa();
      pintarBarras();
      actualizar();
      var fuerte = lista.filter(seVe)[0];
      if (fuerte) { elegir(fuerte); }
      if (aLaVista >= 0.3) { arrancarUnaVez(); }
    }

    /* ---------- la lupa ---------- */
    function cercaDe(c, e) { return Math.abs(e.lon - c.lon) <= 1 && Math.abs(e.lat - c.lat) <= 0.7; }
    function armarLupa() {
      var centro = null, maximo = 0;
      lista.forEach(function (a) {
        var c = 0;
        lista.forEach(function (b) { if (cercaDe(a, b)) { c++; } });
        if (c > maximo) { maximo = c; centro = a; }
      });
      if (lupaSvg) { lupaSvg.remove(); lupaSvg = null; }
      capaCaja.textContent = '';
      lupaGrupo = [];
      lista.forEach(function (e) { e.nodo2 = null; });
      /* solo si de verdad hay un montón: muchos y buena parte del total */
      if (!centro || maximo < 30 || maximo < lista.length * 0.25) { lupa.hidden = true; return; }
      var zona = lista.filter(function (e) { return cercaDe(centro, e); });
      var lon0 = 180, lon1 = -180, lat0 = 90, lat1 = -90, paises = {};
      zona.forEach(function (e) {
        lon0 = Math.min(lon0, e.lon); lon1 = Math.max(lon1, e.lon); lat0 = Math.min(lat0, e.lat); lat1 = Math.max(lat1, e.lat);
        paises[e.pais] = (paises[e.pais] || 0) + 1;
      });
      lon0 -= 0.08; lon1 += 0.08; lat0 -= 0.08; lat1 += 0.08;
      /* proporción 4:3 (en kilómetros, no en grados) sin recortar nada */
      var k = Math.cos((lat0 + lat1) / 2 * Math.PI / 180), ancho = (lon1 - lon0) * k, alto = lat1 - lat0, extra;
      if (ancho / alto < 4 / 3) { extra = (alto * 4 / 3 - ancho) / k / 2; lon0 -= extra; lon1 += extra; }
      else { extra = (ancho * 3 / 4 - alto) / 2; lat0 -= extra; lat1 += extra; }
      lupaGrupo = lista.filter(function (e) { return e.lon >= lon0 && e.lon <= lon1 && e.lat >= lat0 && e.lat <= lat1; });
      lupaP = proyeccion(lon0, lon1, lat0, lat1, 300 / (lat1 - lat0));

      var a = P.xy(lon0, lat1), b = P.xy(lon1, lat0);
      svg('rect', { x: a[0], y: a[1], width: b[0] - a[0], height: b[1] - a[1], 'class': 's-zona' }, capaCaja);

      lupaSvg = svg('svg', { viewBox: '0 0 ' + lupaP.W + ' ' + lupaP.H, 'aria-hidden': 'true', focusable: 'false' });
      svg('rect', { x: 0, y: 0, width: lupaP.W, height: lupaP.H, 'class': 'm-mar' }, lupaSvg);
      regionDatos.paises.forEach(function (pais) {
        svg('path', { d: trazo(lupaP, pais.anillos), 'class': 'm-pais' + (pais.iso === 'COL' ? ' m-pais--col' : '') }, lupaSvg);
      });
      var capa = svg('g', {}, lupaSvg);
      lupaGrupo.forEach(function (e) {
        var p = lupaP.xy(e.lon, e.lat);
        e.x2 = p[0]; e.y2 = p[1];
        e.nodo2 = svg('circle', { cx: p[0], cy: p[1], r: 1, 'class': 's-evento s-evento--' + clase(e) }, capa);
      });
      lupaAnillo = svg('circle', { r: 0, 'class': 's-elegido' }, lupaSvg);
      lupaSvg.addEventListener('click', function (ev) {
        var p = enDibujo(lupaSvg, ev), mejor = null, nota = 22 * lupaU;
        lupaGrupo.forEach(function (e) {
          if (!seVe(e)) { return; }
          var d = Math.hypot(p[0] - e.x2, p[1] - e.y2);
          if (d < nota) { nota = d; mejor = e; }
        });
        if (mejor) { elegir(mejor); }
      });
      lupa.appendChild(lupaSvg);
      var pais = Object.keys(paises).sort(function (x, y) { return paises[y] - paises[x]; })[0];
      $('[data-lupa-titulo]', raiz).textContent = 'Lupa en ' + pais;
      lupa.hidden = false;
      ajustarLupa();
      contarLupa();
    }
    function ajustarLupa() {
      if (!lupaSvg || lupa.hidden) { return; }
      var ancho = lupaSvg.getBoundingClientRect().width;
      if (!ancho) { return; }
      lupaU = lupaP.W / ancho;
      lupaGrupo.forEach(function (e) { e.nodo2.setAttribute('r', Math.max(2.4, radio(e.mag) * 0.8) * lupaU); });
      marcar();
    }
    function contarLupa() {
      if (lupa.hidden) { return; }
      var n = 0;
      lupaGrupo.forEach(function (e) { var si = seVe(e); e.nodo2.classList.toggle('es-fuera', !si); if (si) { n++; } });
      $('[data-lupa-cuantos]', raiz).textContent = n + (n === 1 ? ' sismo' : ' sismos') + ' en el recuadro';
    }

    function pintarEscala() {
      var cont = $('[data-escala]', raiz);
      cont.textContent = '';
      [4, 5, 6, 7].forEach(function (m) {
        var s = el('span'), c = el('i'), d = radio(m) * 2;
        c.style.width = c.style.height = d + 'px';
        s.appendChild(c); s.appendChild(document.createTextNode('M ' + m));
        cont.appendChild(s);
      });
    }

    function pintarBarras() {
      var d0 = diaDe(desde), n = diaDe(hasta) - d0 + 1, cuenta = [], i;
      for (i = 0; i < n; i++) { cuenta.push(0); }
      lista.forEach(function (e) { var k = diaDe(e.t) - d0; if (e.mag >= magMin() && k >= 0 && k < n) { cuenta[k]++; } });
      var tope = Math.max.apply(null, cuenta.concat(1));
      barras.textContent = '';
      cuenta.forEach(function (c, k) {
        var b = el('i');
        /* escala de raíz: un día de réplicas no aplasta a los demás */
        b.style.height = c ? Math.max(8, Math.sqrt(c / tope) * 100) + '%' : '0';
        b.title = fCorta.format(new Date((d0 + k) * DIA + COT + DIA / 2)) + ': ' + c + (c === 1 ? ' sismo' : ' sismos');
        barras.appendChild(b);
      });
    }

    function actualizar() {
      var t = corte(), n = 0, v = [];
      lista.forEach(function (e) {
        var si = seVe(e);
        if (e.nodo) { e.nodo.classList.toggle('es-fuera', !si); }
        if (si) { n++; v.push(e); }
      });
      $('[data-cuantos]', raiz).textContent = n;
      $('[data-cuantos-texto]', raiz).textContent = (n === 1 ? 'sismo' : 'sismos') + ' a la vista';
      $('[data-mag-salida]', raiz).textContent = magMin() <= Number(mag.min) ? 'todas (desde ' + num(magMin(), 1) + ')' : num(magMin(), 1);
      var x = Number(rango.value) / 10;
      cursor.style.transform = 'translateX(' + x + '%)';
      var d0 = diaDe(desde), total = diaDe(hasta) - d0 + 1, actual = diaDe(Math.min(t, hasta)) - d0;
      $$('i', barras).forEach(function (b, k) { b.classList.toggle('es-futuro', k > actual && total > 1); });
      $('[data-desde]', raiz).textContent = fCorta.format(new Date(desde + COT));
      $('[data-hasta]', raiz).textContent = 'Hasta el ' + fFecha.format(new Date(Math.min(t, hasta)));
      rango.setAttribute('aria-valuetext', 'Hasta el ' + fFecha.format(new Date(Math.min(t, hasta))) + ': ' + n + ' sismos');
      contarLupa();
      if (elegido && !seVe(elegido)) { anillo.style.display = 'none'; } else if (anillo) { anillo.style.display = ''; }
      if (lupaAnillo) { lupaAnillo.style.display = anillo.style.display; }
      if (!andando) { listaFuertes(v); if (tabla.open) { pintarTabla(v); } }
    }

    function listaFuertes(v) {
      fuertes.textContent = '';
      v.slice(0, 5).forEach(function (e) {
        var li = el('li'), b = el('button');
        b.type = 'button';
        b.appendChild(el('b', null, 'M ' + num(e.mag, 1)));
        b.appendChild(el('span', null, e.donde + ', ' + e.pais));
        b.appendChild(el('small', null, fCorta.format(new Date(e.t))));
        b.addEventListener('click', function () { elegir(e); });
        li.appendChild(b); fuertes.appendChild(li);
      });
      if (!v.length) { fuertes.appendChild(el('li', 'ej-nota', 'No hay sismos con ese filtro. Baja la magnitud o avanza la línea de tiempo.')); }
    }

    function pintarTabla(v) {
      var t = el('table'), cab = el('thead'), fila = el('tr'), cuerpo = el('tbody');
      ['Fecha', 'Magnitud', 'Lugar', 'Profundidad'].forEach(function (x) { var th = el('th', null, x); th.scope = 'col'; fila.appendChild(th); });
      cab.appendChild(fila); t.appendChild(cab); t.appendChild(cuerpo);
      v.slice().sort(function (a, b) { return b.t - a.t; }).forEach(function (e) {
        var tr = el('tr');
        tr.appendChild(el('td', null, fCorta.format(new Date(e.t)) + ', ' + fHora.format(new Date(e.t))));
        tr.appendChild(el('td', null, num(e.mag, 1)));
        tr.appendChild(el('td', null, e.donde + ', ' + e.pais));
        tr.appendChild(el('td', null, num(e.prof, 0) + ' km'));
        cuerpo.appendChild(tr);
      });
      tablaCaja.textContent = '';
      tablaCaja.appendChild(t);
    }

    /* mientras corre la línea de tiempo la tabla no puede ir al día: se avisa en vez de mostrar filas viejas */
    function notaTabla() {
      tablaCaja.textContent = '';
      var p = el('p', 'ej-tabla__nota', 'Reproduciendo: la tabla vuelve al pausar. ');
      var b = el('button', 'ej-btn', 'Pausar y ver la tabla');
      b.type = 'button';
      b.addEventListener('click', parar);
      p.appendChild(b);
      tablaCaja.appendChild(p);
    }

    function marcar() {
      if (!anillo) { return; }
      if (lupaAnillo) {
        if (elegido && elegido.nodo2) {
          lupaAnillo.setAttribute('cx', elegido.x2); lupaAnillo.setAttribute('cy', elegido.y2);
          lupaAnillo.setAttribute('r', (Math.max(2.4, radio(elegido.mag) * 0.8) + 4) * lupaU);
        } else { lupaAnillo.setAttribute('r', 0); }
      }
      if (!elegido) { anillo.setAttribute('r', 0); return; }
      anillo.setAttribute('cx', elegido.x); anillo.setAttribute('cy', elegido.y);
      anillo.setAttribute('r', (radio(elegido.mag) + 5) * u);
    }

    function elegir(e) {
      elegido = e;
      marcar();
      anillo.style.display = seVe(e) ? '' : 'none';
      if (lupaAnillo) { lupaAnillo.style.display = anillo.style.display; }
      ficha.textContent = '';
      ficha.appendChild(el('p', 'ej-rotulo', 'Ficha del sismo'));
      ficha.appendChild(el('h3', null, 'M ' + num(e.mag, 1) + (e.tipo ? ' (' + e.tipo + ')' : '') + ' · ' + e.pais));
      ficha.appendChild(el('p', null, e.donde));
      ficha.appendChild(el('p', null, fFecha.format(new Date(e.t)) + ', ' + fHora.format(new Date(e.t)) + ' (hora de Colombia)'));
      ficha.appendChild(el('p', null, num(e.prof, 0) + ' km de profundidad · ' + num(Math.abs(e.lat), 2) + '° ' + (e.lat >= 0 ? 'N' : 'S') + ', ' + num(Math.abs(e.lon), 2) + '° O'));
      if (/^https:\/\/earthquake\.usgs\.gov\//.test(e.url || '')) {
        var a = el('a', null, 'Ver la ficha en el USGS');
        a.href = e.url; a.target = '_blank'; a.rel = 'noopener';
        ficha.appendChild(a);
      }
    }

    /* ---------- línea de tiempo ---------- */
    function onda(e) {
      if (capaOndas.childNodes.length > 24) { return; }
      var c = svg('circle', { cx: e.x, cy: e.y, r: Math.max(radio(e.mag), 6) * u, 'class': 's-onda s-onda--' + clase(e) }, capaOndas);
      c.addEventListener('animationend', function () { c.remove(); });
    }
    function paso(ahora) {
      if (!andando) { return; }
      var dt = Math.min(64, ahora - previo || 16);
      previo = ahora;
      var antes = corte();
      var valor = Math.min(1000, Number(rango.dataset.fino || rango.value) + dt * 1000 / DURA);
      rango.dataset.fino = valor;
      rango.value = Math.floor(valor);
      var ahoraT = corte(), nuevos = [];
      lista.forEach(function (e) { if (e.t > antes && e.t <= ahoraT && e.mag >= magMin()) { nuevos.push(e); } });
      nuevos.forEach(function (e) { e.nodo.classList.add('es-nuevo'); onda(e); });
      actualizar();
      /* el más fuerte que va saliendo se muestra en la ficha */
      nuevos.forEach(function (e) { if (e.mag >= 5 && (!elegido || !seVe(elegido) || e.mag >= elegido.mag)) { elegir(e); } });
      if (valor >= 1000) { parar(); return; }
      rafId = window.requestAnimationFrame(paso);
    }
    function marcha() {
      window.cancelAnimationFrame(rafId);
      if (andando && visible && !document.hidden) { previo = 0; rafId = window.requestAnimationFrame(paso); }
    }
    function arrancar() {
      if (!lista.length) { return; }
      if (Number(rango.value) >= 1000) {
        rango.value = 0; rango.dataset.fino = 0; elegido = null; marcar();
        lista.forEach(function (e) { e.nodo.classList.remove('es-nuevo'); });
        actualizar();
      } else { rango.dataset.fino = rango.value; }
      andando = true;
      tiempo.classList.add('es-andando');
      bPlay.setAttribute('aria-label', 'Pausar la línea de tiempo');
      fuertes.textContent = '';
      fuertes.appendChild(el('li', 'ej-nota', 'Reproduciendo: la lista vuelve al pausar.'));
      if (tabla.open) { notaTabla(); }
      marcha();
    }
    function parar() {
      if (!andando) { return; }
      andando = false;
      window.cancelAnimationFrame(rafId);
      tiempo.classList.remove('es-andando');
      bPlay.setAttribute('aria-label', 'Reproducir la línea de tiempo');
      actualizar();
    }
    function arrancarUnaVez() {
      if (yaArranco || reducido.matches || !lista.length) { return; }
      yaArranco = true;
      arrancar();
    }

    bPlay.addEventListener('click', function () { yaArranco = true; if (andando) { parar(); } else { arrancar(); } });
    rango.addEventListener('input', function () { yaArranco = true; parar(); delete rango.dataset.fino; actualizar(); });
    mag.addEventListener('input', function () { yaArranco = true; pintarBarras(); actualizar(); });
    tabla.addEventListener('toggle', function () { if (!tabla.open) { return; } if (andando) { notaTabla(); } else { pintarTabla(lista.filter(seVe)); } });
    reintentar.addEventListener('click', cargar);
    document.addEventListener('visibilitychange', marcha);
    alVerse(caja, function (si, razon) {
      visible = si;
      aLaVista = si ? razon : 0;
      if (si && razon >= 0.3) { arrancarUnaVez(); }
      marcha();
    }, [0, 0.3]);

    cargar();
  }

  /* ====================================================================
     3. Costa: cortina y película de los 14 años
     ==================================================================== */
  function costa() {
    var raiz = $('#ej-costa');
    if (!raiz) { return; }
    var ANIOS = [1985, 1988, 1991, 1997, 2000, 2003, 2009, 2011, 2014, 2017, 2020, 2023, 2025, 2026];
    var cortina = $('[data-cortina]', raiz), a = $('[data-img-a]', raiz), b = $('[data-img-b]', raiz),
      ra = $('[data-anio-a]', raiz), rb = $('[data-anio-b]', raiz), selA = $('[data-sel-a]', raiz), selB = $('[data-sel-b]', raiz),
      tira = $('[data-tira]', raiz), bPeli = $('[data-pelicula]', raiz), bPeliTexto = $('[data-pelicula-texto]', raiz);
    var anioA = 1985, anioB = 2026, pos = 50, intro = 0, tocado = false;
    /* orilla de 1985 en los píxeles de la imagen (976 x 844): trazada sobre la rompiente de esa misma toma */
    var ORILLA_1985 = 'M14 11.5L22 11.9L30 12.5L38 12.5L46 10.4L54 9.5L62 9.5L70 10.1L78 12.3L86 14.9L94 20.1L102 22.7L110 23.6L118 24.5L126 27.3L134 33.2L142 37.5L150 41.2L158 41.5L166 41.8L174 42.5L182 46.7L190 51.7L198 53.9L206 56.4L214 59.4L222 67.2L230 69.9L238 71.7L246 74.3L254 77.1L262 82.5L270 86.9L278 90.1L286 94.6L294 97.5L302 100.8L310 105.5L318 112.1L326 115.4L334 116.3L342 116.1L350 116.8L358 118.9L366 123.3L374 127.7L382 130.1L390 132.6L398 139.6L406 144.3L414 148.1L422 149.5L430 151.5L438 152.5L446 154.9L454 162.5L462 165.1L470 168.2L478 172.4L486 173.9L494 180.9L502 186.8L510 189.3L518 192.5L526 194.2L534 196.5L542 202.7L550 206.8L558 210.7L566 214.7L574 217.6L582 218.9L590 221.1L598 223.5L606 225.6L614 228.4L622 232.1L630 233.9L638 238.7L646 244.1L654 247.7L662 252.3L670 254.5L678 255.2L686 256.4L694 257.9L702 261.7L710 263.9L718 268.5L726 272.4L734 277.6L742 280.3L750 284.7L758 287.3L766 291.1L774 294.6L782 297.2L790 299.7L798 302.2L806 303.6L814 305.6L822 308.9L830 312.3L838 315.4L846 318.6L854 322.1L862 325.4L870 326.7L878 328.2L886 330.5L894 332.7L902 335.4L910 337.4L918 340.1L926 342.2L934 347.5L942 350.3L950 351.2L958 353.2L966 356.7L974 358.7L975 358.8';

    function url(y) { return 'assets/ejemplos/costa/' + y + '.webp'; }

    cortina.classList.add('es-cortina');
    var encima = el('img', 'ej-cortina__pelicula');
    encima.alt = ''; encima.width = 976; encima.height = 844; encima.src = url(2026);
    cortina.appendChild(encima);
    var raya = el('span', 'ej-cortina__raya');
    var pomo = el('button', 'ej-cortina__pomo');
    pomo.type = 'button';
    pomo.setAttribute('role', 'slider');
    pomo.setAttribute('aria-label', 'Cortina entre las dos imágenes');
    pomo.setAttribute('aria-valuemin', '0');
    pomo.setAttribute('aria-valuemax', '100');
    pomo.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6"/></svg>';
    raya.appendChild(pomo);
    cortina.appendChild(raya);

    var capaLinea = svg('svg', { viewBox: '0 0 976 844', preserveAspectRatio: 'none', 'class': 'ej-orilla', 'aria-hidden': 'true', focusable: 'false' }, cortina);
    svg('path', { d: ORILLA_1985, 'class': 'ej-orilla__borde' }, capaLinea);
    svg('path', { d: ORILLA_1985, 'class': 'ej-orilla__linea' }, capaLinea);
    var rotuloLinea = el('span', 'ej-orilla__rotulo', 'Orilla en 1985');
    cortina.appendChild(rotuloLinea);
    var bLinea = $('[data-linea]', raiz), notaLinea = $('[data-linea-nota]', raiz);
    bLinea.addEventListener('click', function () {
      var ver = bLinea.getAttribute('aria-pressed') !== 'true';
      bLinea.setAttribute('aria-pressed', String(ver));
      cortina.classList.toggle('es-con-linea', ver);
      notaLinea.hidden = !ver;
      /* la línea se entiende mejor sobre la imagen nueva: si la cortina la tapa casi toda, se abre */
      if (ver && !pelicula.activa && pos > 25) { usar(); poner(12); }
    });

    function poner(p) {
      pos = Math.max(0, Math.min(100, p));
      cortina.style.setProperty('--corte', pos + '%');
      pomo.setAttribute('aria-valuenow', Math.round(pos));
      pomo.setAttribute('aria-valuetext', anioA + ' a la izquierda del ' + Math.round(pos) + ' %, ' + anioB + ' a la derecha');
      if (!pelicula.activa) {
        ra.style.visibility = pos < 18 ? 'hidden' : '';
        rb.style.visibility = pos > 82 ? 'hidden' : '';
      }
    }
    function usar() { tocado = true; window.cancelAnimationFrame(intro); if (pelicula.activa) { pelicula.salir(); } }

    /* ---------- elegir años ---------- */
    ANIOS.forEach(function (y) {
      [selA, selB].forEach(function (sel) { var o = el('option', null, y); o.value = y; sel.appendChild(o); });
      var li = el('li'), bt = el('button'), img = el('img');
      bt.type = 'button';
      bt.setAttribute('data-anio', y);
      img.src = url(y); img.alt = ''; img.width = 976; img.height = 844; img.loading = 'lazy'; img.decoding = 'async';
      bt.appendChild(img); bt.appendChild(el('span', null, y));
      bt.addEventListener('click', function () { usar(); anioB = y; refrescar(); });
      li.appendChild(bt); tira.appendChild(li);
    });
    arrastrable(tira);

    function refrescar() {
      a.src = url(anioA); b.src = url(anioB);
      a.alt = 'Imagen Landsat de ' + anioA + ' de la costa de Isla Salamanca.';
      b.alt = 'Imagen Landsat de ' + anioB + ' de la costa de Isla Salamanca.';
      ra.textContent = anioA; rb.textContent = anioB;
      selA.value = anioA; selB.value = anioB;
      $$('button', tira).forEach(function (bt) { bt.setAttribute('aria-pressed', String(Number(bt.getAttribute('data-anio')) === anioB)); });
      poner(pos);
    }
    selA.addEventListener('change', function () { usar(); anioA = Number(selA.value); refrescar(); });
    selB.addEventListener('change', function () { usar(); anioB = Number(selB.value); refrescar(); });

    /* ---------- arrastre ---------- */
    var arrastre = null;
    function desde(e) { var r = cortina.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; }
    cortina.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) { return; }
      usar();
      arrastre = { id: e.pointerId, x: e.clientX, y: e.clientY, va: e.pointerType === 'mouse' || e.target === pomo || pomo.contains(e.target) };
      if (arrastre.va) { cortina.setPointerCapture(e.pointerId); poner(desde(e)); e.preventDefault(); }
    });
    cortina.addEventListener('pointermove', function (e) {
      if (!arrastre || arrastre.id !== e.pointerId) { return; }
      if (!arrastre.va) {
        var dx = Math.abs(e.clientX - arrastre.x), dy = Math.abs(e.clientY - arrastre.y);
        if (dx > 8 && dx > dy) { arrastre.va = true; cortina.setPointerCapture(e.pointerId); } else { return; }
      }
      poner(desde(e));
    });
    cortina.addEventListener('pointerup', function (e) {
      if (arrastre && !arrastre.va && Math.abs(e.clientY - arrastre.y) < 8) { poner(desde(e)); }
      arrastre = null;
    });
    cortina.addEventListener('pointercancel', function () { arrastre = null; });
    pomo.addEventListener('keydown', function (e) {
      var salto = e.shiftKey ? 10 : 2, p = null;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { p = pos - salto; }
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { p = pos + salto; }
      if (e.key === 'Home') { p = 0; }
      if (e.key === 'End') { p = 100; }
      if (p !== null) { e.preventDefault(); usar(); poner(p); }
    });

    /* ---------- película ---------- */
    var pelicula = {
      activa: false, corre: false, i: 0, reloj: 0, fundido: 0, guardado: null, visible: true,
      entrar: function () {
        usar();
        this.activa = true;
        this.guardado = { b: anioB, pos: pos };
        this.i = 0;
        cortina.classList.add('es-pelicula');
        poner(0);
        rb.style.visibility = '';
        ANIOS.forEach(function (y) { var img = new Image(); img.src = url(y); });
        this.mostrar(ANIOS[0], false);
        this.seguir();
      },
      mostrar: function (y, suave) {
        var yo = this;
        rb.textContent = y;
        $$('button', tira).forEach(function (bt) { bt.setAttribute('aria-pressed', String(Number(bt.getAttribute('data-anio')) === y)); });
        window.clearTimeout(yo.fundido);
        if (!suave || reducido.matches) { b.src = url(y); encima.style.opacity = 0; return; }
        encima.src = url(y);
        encima.style.opacity = 1;
        yo.fundido = window.setTimeout(function () { b.src = url(y); encima.style.opacity = 0; }, 300);
      },
      seguir: function () {
        var yo = this;
        yo.corre = true;
        bPeli.setAttribute('aria-pressed', 'true');
        bPeliTexto.textContent = 'Pausar';
        window.clearInterval(yo.reloj);
        yo.reloj = window.setInterval(function () {
          if (!yo.visible || document.hidden) { return; }
          yo.i++;
          if (yo.i >= ANIOS.length) { yo.salir(); return; }
          yo.mostrar(ANIOS[yo.i], true);
        }, 850);
      },
      pausar: function () {
        this.corre = false;
        window.clearInterval(this.reloj);
        bPeli.setAttribute('aria-pressed', 'false');
        bPeliTexto.textContent = 'Seguir desde ' + ANIOS[Math.min(this.i, ANIOS.length - 1)];
      },
      salir: function () {
        if (!this.activa) { return; }
        this.activa = false; this.corre = false;
        window.clearInterval(this.reloj); window.clearTimeout(this.fundido);
        encima.style.opacity = 0;
        cortina.classList.remove('es-pelicula');
        bPeli.setAttribute('aria-pressed', 'false');
        bPeliTexto.textContent = 'Pasar los 14 años';
        anioB = this.guardado.b;
        pos = this.guardado.pos;
        refrescar();
      }
    };
    bPeli.addEventListener('click', function () {
      if (!pelicula.activa) { pelicula.entrar(); } else if (pelicula.corre) { pelicula.pausar(); } else { pelicula.seguir(); }
    });

    refrescar();
    /* una sola pasada de entrada (menos de 2 s): muestra que la cortina se mueve */
    var vista = false;
    alVerse(cortina, function (si, razon) {
      pelicula.visible = si;
      if (!si || razon < 0.6 || vista || tocado || reducido.matches) { return; }
      vista = true;
      var t0 = null;
      (function mueve(t) {
        if (tocado) { return; }
        if (t !== undefined) {
          if (t0 === null) { t0 = t; }
          var k = Math.min(1, (t - t0) / 1600);
          var s = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
          poner(86 - 36 * s);
          if (k >= 1) { return; }
        } else { poner(86); }
        intro = window.requestAnimationFrame(mueve);
      })();
    }, [0, 0.6]);
  }

  /* ====================================================================
     4. Medidor: geodesia sobre el elipsoide WGS84
     ==================================================================== */
  var SEMI = 6378137, APL = 1 / 298.257223563, MENOR = SEMI * (1 - APL), E2 = APL * (2 - APL), EXC = Math.sqrt(E2);
  function rad(g) { return g * Math.PI / 180; }
  function gra(r) { return r * 180 / Math.PI; }

  /* Vincenty inverso: distancia (m) y azimut inicial entre [lat, lon] */
  function inversa(p1, p2) {
    var L = rad(p2[1] - p1[1]);
    var U1 = Math.atan((1 - APL) * Math.tan(rad(p1[0]))), U2 = Math.atan((1 - APL) * Math.tan(rad(p2[0])));
    var s1 = Math.sin(U1), c1 = Math.cos(U1), s2 = Math.sin(U2), c2 = Math.cos(U2);
    var lam = L, antes, vueltas = 0, sl, cl, ss, cs, sig, sa, ca2, c2m, C;
    do {
      sl = Math.sin(lam); cl = Math.cos(lam);
      ss = Math.sqrt(Math.pow(c2 * sl, 2) + Math.pow(c1 * s2 - s1 * c2 * cl, 2));
      if (ss === 0) { return { s: 0, az: 0 }; }
      cs = s1 * s2 + c1 * c2 * cl;
      sig = Math.atan2(ss, cs);
      sa = c1 * c2 * sl / ss;
      ca2 = 1 - sa * sa;
      c2m = ca2 ? cs - 2 * s1 * s2 / ca2 : 0;
      C = APL / 16 * ca2 * (4 + APL * (4 - 3 * ca2));
      antes = lam;
      lam = L + (1 - C) * APL * sa * (sig + C * ss * (c2m + C * cs * (-1 + 2 * c2m * c2m)));
    } while (Math.abs(lam - antes) > 1e-12 && ++vueltas < 200);
    var uu = ca2 * (SEMI * SEMI - MENOR * MENOR) / (MENOR * MENOR);
    var A = 1 + uu / 16384 * (4096 + uu * (-768 + uu * (320 - 175 * uu)));
    var B = uu / 1024 * (256 + uu * (-128 + uu * (74 - 47 * uu)));
    var ds = B * ss * (c2m + B / 4 * (cs * (-1 + 2 * c2m * c2m) - B / 6 * c2m * (-3 + 4 * ss * ss) * (-3 + 4 * c2m * c2m)));
    return { s: MENOR * A * (sig - ds), az: Math.atan2(c2 * sl, c1 * s2 - s1 * c2 * cl) };
  }

  /* Vincenty directo: punto a s metros de p1 con azimut az */
  function directa(p1, az, s) {
    var tU1 = (1 - APL) * Math.tan(rad(p1[0])), c1 = 1 / Math.sqrt(1 + tU1 * tU1), s1 = tU1 * c1;
    var sal = Math.sin(az), cal = Math.cos(az), sig1 = Math.atan2(tU1, cal), sa = c1 * sal, ca2 = 1 - sa * sa;
    var uu = ca2 * (SEMI * SEMI - MENOR * MENOR) / (MENOR * MENOR);
    var A = 1 + uu / 16384 * (4096 + uu * (-768 + uu * (320 - 175 * uu)));
    var B = uu / 1024 * (256 + uu * (-128 + uu * (74 - 47 * uu)));
    var sig = s / (MENOR * A), antes, vueltas = 0, c2m, ss, cs, ds;
    do {
      c2m = Math.cos(2 * sig1 + sig); ss = Math.sin(sig); cs = Math.cos(sig);
      ds = B * ss * (c2m + B / 4 * (cs * (-1 + 2 * c2m * c2m) - B / 6 * c2m * (-3 + 4 * ss * ss) * (-3 + 4 * c2m * c2m)));
      antes = sig;
      sig = s / (MENOR * A) + ds;
    } while (Math.abs(sig - antes) > 1e-12 && ++vueltas < 100);
    ss = Math.sin(sig); cs = Math.cos(sig); c2m = Math.cos(2 * sig1 + sig);
    var x = s1 * ss - c1 * cs * cal;
    var lat = Math.atan2(s1 * cs + c1 * ss * cal, (1 - APL) * Math.sqrt(sa * sa + x * x));
    var lam = Math.atan2(ss * sal, c1 * cs - s1 * ss * cal);
    var C = APL / 16 * ca2 * (4 + APL * (4 - 3 * ca2));
    var L = lam - (1 - C) * APL * sa * (sig + C * ss * (c2m + C * cs * (-1 + 2 * c2m * c2m)));
    return [gra(lat), p1[1] + gra(L)];
  }

  /* lado geodésico partido en trozos (incluye el primer punto, no el último) */
  function lado(p1, p2) {
    var i = inversa(p1, p2), n = Math.max(1, Math.min(600, Math.ceil(i.s / 5000))), salida = [p1];
    for (var k = 1; k < n; k++) { salida.push(directa(p1, i.az, i.s * k / n)); }
    return salida;
  }

  /* Área con proyección acimutal de Lambert (conserva áreas) centrada en la figura, y fórmula de Gauss */
  function area(vertices) {
    if (vertices.length < 3) { return 0; }
    function q(lat) {
      var s = Math.sin(lat);
      return (1 - E2) * (s / (1 - E2 * s * s) - Math.log((1 - EXC * s) / (1 + EXC * s)) / (2 * EXC));
    }
    var qp = q(Math.PI / 2), Rq = SEMI * Math.sqrt(qp / 2);
    var lat0 = 0, lon0 = 0;
    vertices.forEach(function (v) { lat0 += v[0]; lon0 += v[1]; });
    lat0 = rad(lat0 / vertices.length); lon0 = rad(lon0 / vertices.length);
    var b1 = Math.asin(q(lat0) / qp), m1 = Math.cos(lat0) / Math.sqrt(1 - E2 * Math.pow(Math.sin(lat0), 2));
    var D = SEMI * m1 / (Rq * Math.cos(b1));
    function xy(v) {
      var beta = Math.asin(Math.max(-1, Math.min(1, q(rad(v[0])) / qp))), dl = rad(v[1]) - lon0;
      var k = Rq * Math.sqrt(2 / (1 + Math.sin(b1) * Math.sin(beta) + Math.cos(b1) * Math.cos(beta) * Math.cos(dl)));
      return [k * D * Math.cos(beta) * Math.sin(dl), k / D * (Math.cos(b1) * Math.sin(beta) - Math.sin(b1) * Math.cos(beta) * Math.cos(dl))];
    }
    var borde = [];
    vertices.forEach(function (v, i) { borde = borde.concat(lado(v, vertices[(i + 1) % vertices.length]).map(xy)); });
    var suma = 0;
    for (var i = 0; i < borde.length; i++) {
      var p = borde[i], n = borde[(i + 1) % borde.length];
      suma += p[0] * n[1] - n[0] * p[1];
    }
    return Math.abs(suma) / 2;
  }

  /* ¿Se cruzan los lados? Con lados cruzados la fórmula de Gauss resta una parte de la otra y el área sale mal.
     Cada lado es un arco sobre la esfera: dos arcos AB y CD se cortan si C y D quedan a lados distintos de AB,
     A y B a lados distintos de CD y ambos cruces ocurren del mismo lado de la Tierra. Devuelve dónde se cortan. */
  function unitario(p) {
    var a = rad(p[0]), o = rad(p[1]);
    return [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)];
  }
  function cruz(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function punto3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function igual(a, b) { return Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9; }
  function cruces(vertices) {
    var n = vertices.length, salida = [], i, j;
    if (n < 3) { return salida; }
    var v = vertices.map(unitario);
    for (i = 0; i < n; i++) {
      for (j = i + 2; j < n; j++) {
        /* un punto repetido entre lados que no son vecinos: el contorno se toca consigo mismo */
        if (n > 3 && !(i === 0 && j === n - 1) && igual(vertices[i], vertices[j])) { salida.push(vertices[i]); continue; }
        if (i === 0 && j === n - 1) { continue; }
        var a = v[i], b = v[i + 1], c = v[j], d = v[(j + 1) % n];
        var ab = cruz(a, b), cd = cruz(c, d);
        var s1 = punto3(ab, c), s2 = punto3(ab, d), s3 = punto3(cd, a), s4 = punto3(cd, b);
        if (s1 * s2 < 0 && s3 * s4 < 0) {
          var x = cruz(ab, cd), m = Math.sqrt(punto3(x, x));
          if (!m) { continue; }
          x = [x[0] / m, x[1] / m, x[2] / m];
          if (punto3(x, [a[0] + b[0], a[1] + b[1], a[2] + b[2]]) < 0) { x = [-x[0], -x[1], -x[2]]; }
          if (punto3(x, [c[0] + d[0], c[1] + d[1], c[2] + d[2]]) < 0) { continue; }
          salida.push([gra(Math.asin(x[2])), gra(Math.atan2(x[1], x[0]))]);
        }
      }
    }
    return salida;
  }

  var C = {
    bogota: [4.5964, -74.0833], medellin: [6.2518, -75.5636], cali: [3.4, -76.5], barranquilla: [10.96, -74.8],
    pasto: [1.2136, -77.2811], riohacha: [11.5443, -72.9069], carreno: [6.1889, -67.4859], leticia: [-4.2153, -69.9406]
  };

  /* la tabla de comprobación: referencias calculadas con GeographicLib 2.1, aparte de esta página */
  function comprobar() {
    var casos = {
      'bog-med': { ref: 245810.824248, calc: function () { return inversa(C.bogota, C.medellin).s; } },
      'bog-cali': { ref: 299207.840408, calc: function () { return inversa(C.bogota, C.cali).s; } },
      'baq-let': { ref: 1762413.671676, calc: function () { return inversa(C.barranquilla, C.leticia).s; } },
      'tri': { ref: 35418422113.8, area: true, calc: function () { return area([C.bogota, C.medellin, C.cali]); } },
      'cuad': { ref: 1040776273978.6, area: true, calc: function () { return area([C.pasto, C.riohacha, C.carreno, C.leticia]); } }
    };
    $$('[data-comprobar] tr').forEach(function (tr) {
      var c = casos[tr.getAttribute('data-caso')];
      if (!c) { return; }
      var v = c.calc(), d = Math.abs(v - c.ref), celdas = tr.querySelectorAll('td');
      celdas[1].textContent = c.area ? num(v / 1e6, 2) + ' km²' : num(v / 1000, 3) + ' km';
      var texto;
      if (c.area) { texto = d < 1e4 ? num(d, 0) + ' m²' : num(d / 1e6, 2) + ' km²'; texto += ' (' + num(d / c.ref * 100, 5) + ' %)'; }
      else { texto = d < 0.001 ? 'menos de 1 mm' : num(d * 1000, 0) + ' mm'; }
      celdas[2].textContent = texto;
    });
  }

  function medidor() {
    var raiz = $('#ej-medidor');
    if (!raiz) { return; }
    comprobar();
    var caja = $('[data-mapa]', raiz), largo = $('[data-largo]', raiz), largoRotulo = $('[data-largo-rotulo]', raiz), supCaja = $('[data-area]', raiz),
      pista = $('[data-pista]', raiz), tablaCaja = $('[data-vertices]', raiz), cerrar = $('[data-cerrar]', raiz);
    var P = proyeccion(-79.6, -66.6, -4.6, 12.8, 50);
    var puntos = [], esEjemplo = false, mapa, capaArea, capaLineas, capaVertices, goma, gomaTexto, mira, u = 1, pendiente = false, arrastrando = -1, enPunto = false, nuevo = -1, cursorT = [P.W / 2, P.H / 2];

    function xy(p) { return P.xy(p[1], p[0]); }
    function camino(lista) { return lista.map(function (p) { var q = xy(p); return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L'); }
    function limitar(x, y) {
      var ll = P.ll(Math.max(0, Math.min(P.W, x)), Math.max(0, Math.min(P.H, y)));
      return [Math.round(ll[1] * 1e4) / 1e4, Math.round(ll[0] * 1e4) / 1e4];
    }
    function km(m) { return num(m / 1000, m < 1e5 ? 2 : 1) + ' km'; }

    function pintar() {
      pendiente = false;
      var n = puntos.length, cierra = cerrar.checked && n >= 3, total = 0, tramos = [], i;
      /* al cambiar la figura ya no hay entrada que mostrar: todo aparece de una */
      if (!esEjemplo) { mapa.classList.remove('es-entrando'); }
      capaArea.textContent = ''; capaLineas.textContent = '';
      var borde = [];
      for (i = 0; i < n; i++) {
        if (i === n - 1 && !cierra) { break; }
        var p1 = puntos[i], p2 = puntos[(i + 1) % n], inv = inversa(p1, p2);
        var trozo = lado(p1, p2).concat([p2]);
        tramos[i] = inv.s; total += inv.s;
        borde = borde.concat(trozo);
        svg('path', { d: 'M' + camino(trozo), 'class': 'g-linea' + (cierra && i === n - 1 ? ' g-cierre' : '') }, capaLineas);
      }
      var choques = cierra ? cruces(puntos) : [];
      if (cierra && !choques.length) { svg('path', { d: 'M' + camino(borde) + 'Z', 'class': 'g-area' }, capaArea); }
      choques.forEach(function (p) {
        var q = xy(p), r = 7 * u;
        svg('path', { d: 'M' + (q[0] - r) + ' ' + (q[1] - r) + 'l' + (2 * r) + ' ' + (2 * r) + 'M' + (q[0] + r) + ' ' + (q[1] - r) + 'l' + (-2 * r) + ' ' + (2 * r), 'class': 'g-cruce' }, capaLineas);
      });
      /* mientras se arrastra se mueven los mismos nodos: si se borraran, el dedo perdería su punto */
      var hechos = capaVertices.childNodes, mismos = arrastrando >= 0 && hechos.length === n;
      if (!mismos) { capaVertices.textContent = ''; }
      puntos.forEach(function (p, k) {
        var q = xy(p), g, c1, c2, t;
        if (mismos) { g = hechos[k]; c1 = g.childNodes[0]; c2 = g.childNodes[1]; t = g.childNodes[2]; }
        else {
          g = svg('g', { 'class': 'g-vertice' + (k === nuevo ? ' es-nuevo' : ''), 'data-i': k }, capaVertices);
          c1 = svg('circle', { 'class': 'g-toque' }, g);
          c2 = svg('circle', {}, g);
          t = svg('text', { dy: '-0.9em', 'font-size': '1.05em', 'class': 'm-ciudad-txt', 'stroke-width': '0.22em' }, g);
          t.textContent = k + 1;
        }
        c1.setAttribute('cx', q[0]); c1.setAttribute('cy', q[1]); c1.setAttribute('r', 22 * u);
        c2.setAttribute('cx', q[0]); c2.setAttribute('cy', q[1]); c2.setAttribute('r', 6.5 * u);
        t.setAttribute('x', q[0]); t.setAttribute('y', q[1]);
      });
      largoRotulo.textContent = cierra ? 'Perímetro' : 'Distancia';
      largo.textContent = n < 2 ? '0 km' : km(total);
      if (cierra && !choques.length) { var a = area(puntos); supCaja.textContent = num(a / 1e6, a < 1e8 ? 2 : 0) + ' km²'; } else { supCaja.textContent = '–'; }
      pista.classList.toggle('ej-aviso', choques.length > 0);
      pista.textContent = n === 0 ? 'Toca el mapa para poner el primer punto.' :
        n === 1 ? 'Pon un segundo punto para medir la distancia.' :
          n === 2 ? 'Con un tercer punto aparece el área.' :
            choques.length ? 'Los lados se cruzan: cambia el orden de los puntos o arrastra uno. Por eso no hay área.' :
              (esEjemplo ? 'Es el ejemplo Bogotá, Medellín y Cali: arrastra un punto o borra todo para empezar.' : 'Arrastra los puntos: todo se recalcula.');
      pintarTabla(tramos, cierra);
      nuevo = -1;
    }
    function luego() { if (!pendiente) { pendiente = true; window.requestAnimationFrame(pintar); } }

    function pintarTabla(tramos, cierra) {
      tablaCaja.textContent = '';
      if (!puntos.length) { return; }
      var t = el('table'), cab = el('thead'), fila = el('tr'), cuerpo = el('tbody');
      ['Punto', 'Latitud', 'Longitud', 'Al siguiente'].forEach(function (x) { var th = el('th', null, x); th.scope = 'col'; fila.appendChild(th); });
      cab.appendChild(fila); t.appendChild(cab); t.appendChild(cuerpo);
      puntos.forEach(function (p, i) {
        var tr = el('tr');
        tr.appendChild(el('td', null, i + 1));
        tr.appendChild(el('td', null, num(p[0], 4)));
        tr.appendChild(el('td', null, num(p[1], 4)));
        tr.appendChild(el('td', null, tramos[i] === undefined ? '–' : km(tramos[i]) + (cierra && i === puntos.length - 1 ? ' (cierra)' : '')));
        cuerpo.appendChild(tr);
      });
      tablaCaja.appendChild(t);
    }

    function agregar(p) {
      if (puntos.length >= 30) { pista.textContent = 'Máximo 30 puntos. Borra alguno para seguir.'; return; }
      esEjemplo = false;
      puntos.push(p);
      nuevo = puntos.length - 1;
      pintar();
    }
    function ejemplo() { puntos = [C.bogota.slice(), C.medellin.slice(), C.cali.slice()]; esEjemplo = true; cerrar.checked = true; pintar(); }
    function quitarGoma() { if (goma) { goma.setAttribute('d', ''); gomaTexto.textContent = ''; } }

    function montar(datos) {
      mapa = mapaBase(datos, P, {
        deptos: true,
        nombres: [{ t: 'Mar Caribe', lon: -76.9, lat: 11.9, mar: true }, { t: 'Pacífico', lon: -78.6, lat: 4.6, mar: true },
          { t: 'Venezuela', lon: -68.6, lat: 8.3 }, { t: 'Brasil', lon: -68, lat: -1.6 }, { t: 'Perú', lon: -74.2, lat: -3.2 }, { t: 'Ecuador', lon: -78.2, lat: -1.2 }],
        ciudades: {
          'Bogotá': { mini: true, dx: '1em' }, 'Medellín': { mini: true, izq: true, dx: '-1em' }, 'Cali': { mini: true, izq: true, dx: '-1em' }, 'Barranquilla': { mini: true, dy: '1em' },
          'Cartagena': { izq: true }, 'Bucaramanga': {}, 'Cúcuta': {}, 'Pasto': { mini: true }, 'Leticia': { mini: true, izq: true }, 'Villavicencio': {},
          'Quibdó': {}, 'Mitú': {}, 'Puerto Carreño': { izq: true, mini: true }, 'Riohacha': { mini: true }
        }
      });
      capaArea = svg('g', {}, mapa);
      capaLineas = svg('g', {}, mapa);
      goma = svg('path', { 'class': 'g-goma' }, mapa);
      capaVertices = svg('g', {}, mapa);
      gomaTexto = svg('text', { 'class': 'm-ciudad-txt', 'stroke-width': '0.22em', 'font-size': '1.05em' }, mapa);
      mira = svg('path', { 'class': 'g-mira' }, mapa);
      mapa.setAttribute('tabindex', '0');
      mapa.setAttribute('role', 'application');
      mapa.setAttribute('aria-label', 'Mapa de Colombia para medir. Mueve la mira con las flechas y pon un punto con Entrar. La tecla de borrar quita el último.');
      caja.appendChild(mapa);
      var carga = $('[data-carga]', raiz);
      if (carga) { carga.remove(); }
      alCambiarAncho(caja, function (ancho) {
        u = mapa.ajustar(ancho);
        var kmPixel = u / P.ky * 111;
        $('[data-pixel]').textContent = 'A este tamaño, un píxel del mapa son unos ' + num(kmPixel, 1) + ' km; si necesitas más, escribe las coordenadas.';
        pintar();
      });

      mapa.addEventListener('pointerdown', function (e) {
        var g = e.target.closest ? e.target.closest('.g-vertice') : null;
        enPunto = !!g;
        if (!g) { return; }
        arrastrando = Number(g.getAttribute('data-i'));
        mapa.setPointerCapture(e.pointerId);
        e.preventDefault();
      });
      mapa.addEventListener('pointermove', function (e) {
        var p = enDibujo(mapa, e);
        if (arrastrando >= 0) {
          esEjemplo = false;
          puntos[arrastrando] = limitar(p[0], p[1]);
          quitarGoma();
          luego();
          return;
        }
        if (e.pointerType !== 'mouse' || !puntos.length) { return; }
        var fin = limitar(p[0], p[1]), ini = puntos[puntos.length - 1], i = inversa(ini, fin);
        goma.setAttribute('d', 'M' + camino([ini, fin]));
        gomaTexto.setAttribute('x', p[0] + (p[0] > P.W * 0.72 ? -12 : 12) * u);
        gomaTexto.setAttribute('y', p[1] + 18 * u);
        gomaTexto.setAttribute('text-anchor', p[0] > P.W * 0.72 ? 'end' : 'start');
        gomaTexto.textContent = km(i.s);
      });
      mapa.addEventListener('pointerleave', quitarGoma);
      mapa.addEventListener('pointerup', function () { arrastrando = -1; });
      mapa.addEventListener('pointercancel', function () { arrastrando = -1; });
      /* con el dedo sobre un punto, la página no se desplaza (touch-action no vale en un <g> de SVG);
         sobre el mapa vacío sí se puede deslizar la página */
      mapa.addEventListener('touchmove', function (e) { if (arrastrando > -1 && e.cancelable) { e.preventDefault(); } }, { passive: false });
      mapa.addEventListener('click', function (e) {
        if (enPunto) { enPunto = false; return; }
        var p = enDibujo(mapa, e);
        quitarGoma();
        agregar(limitar(p[0], p[1]));
      });
      mapa.addEventListener('keydown', function (e) {
        var paso = (e.shiftKey ? 40 : 8) * u, mueve = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (mueve) {
          e.preventDefault();
          cursorT = [Math.max(0, Math.min(P.W, cursorT[0] + mueve[0] * paso)), Math.max(0, Math.min(P.H, cursorT[1] + mueve[1] * paso))];
          pintarMira();
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault(); agregar(limitar(cursorT[0], cursorT[1])); pintarMira();
        } else if (e.key === 'Backspace' || e.key === 'Delete') {
          e.preventDefault(); puntos.pop(); esEjemplo = false; pintar();
        }
      });
      mapa.addEventListener('focus', function () { if (mapa.matches(':focus-visible')) { pintarMira(); } });
      mapa.addEventListener('blur', function () { mira.setAttribute('d', ''); });
      ejemplo();
      /* la figura de ejemplo se dibuja una vez al llegar a ella */
      var dibujada = false;
      alVerse(caja, function (si) {
        if (!si || dibujada || reducido.matches || !esEjemplo) { return; }
        dibujada = true;
        mapa.classList.add('es-entrando');
        window.setTimeout(function () { mapa.classList.remove('es-entrando'); }, 1800);
      }, 0.5);
    }
    function pintarMira() {
      var x = cursorT[0], y = cursorT[1], r = 10 * u;
      mira.setAttribute('d', 'M' + (x - r) + ' ' + y + 'H' + (x + r) + 'M' + x + ' ' + (y - r) + 'V' + (y + r));
    }

    $('[data-ejemplo]', raiz).addEventListener('click', function () { if (mapa) { ejemplo(); } });
    $('[data-deshacer]', raiz).addEventListener('click', function () { if (mapa) { puntos.pop(); esEjemplo = false; quitarGoma(); pintar(); } });
    $('[data-borrar]', raiz).addEventListener('click', function () { if (mapa) { puntos = []; esEjemplo = false; quitarGoma(); pintar(); } });
    cerrar.addEventListener('change', function () { if (mapa) { pintar(); } });
    $('[data-manual]', raiz).addEventListener('submit', function (e) {
      e.preventDefault();
      var lat = Number($('[data-lat]', raiz).value), lon = Number($('[data-lon]', raiz).value);
      if (mapa && isFinite(lat) && isFinite(lon)) { agregar([lat, lon]); e.target.reset(); }
    });

    region().then(montar).catch(function () {
      var carga = $('[data-carga]', raiz);
      if (carga) { carga.remove(); }
      caja.appendChild(el('p', 'ej-nota', 'No se pudo cargar el mapa. Recarga la página.'));
    });
  }

  /* ====================================================================
     5. Pedido automatizado (todo ficticio)
     ==================================================================== */
  function pedido() {
    var raiz = $('#ej-pedido');
    if (!raiz) { return; }
    var productos = [
      { n: 'Pandebono', uno: 'pandebono', varios: 'pandebonos', p: 2200, c: 6, ya: 214 },
      { n: 'Almojábana', uno: 'almojábana', varios: 'almojábanas', p: 2500, c: 2, ya: 96 },
      { n: 'Tres leches', uno: 'porción de tres leches', varios: 'porciones de tres leches', p: 7500, c: 1, ya: 41 },
      { n: 'Café con leche', uno: 'café con leche', varios: 'cafés con leche', p: 3800, c: 0, ya: 133 }
    ];
    var DIAS = ['Jue', 'Vie', 'Sáb', 'Dom', 'Lun', 'Mar', 'Hoy'], porDia = [9, 12, 15, 11, 6, 8, 7], ventas = 1284300;
    var numero = 142, orden = null;
    var ruta = $('[data-ruta]', raiz), boleta = $('[data-boleta]', raiz), riel = $('[data-riel]', raiz), estaciones = $$('[data-est]', raiz),
      bEnviar = $('[data-enviar]', raiz), bPausa = $('[data-pausa]', raiz), total = $('[data-total]', raiz), voz = $('[data-aviso-voz]', raiz),
      barritas = $('[data-barritas]', raiz), ancho = window.matchMedia('(min-width: 64rem)');
    var paso = -1, reloj = 0, desdeCuando = 0, resta = 0, pausado = false, visible = false, yaCorrio = false;

    function pesos(v) { return '$' + num(v, 0); }
    function codigo(n) { return ('000' + n).slice(-4); }
    function suma() { return productos.reduce(function (s, x) { return s + x.p * x.c; }, 0); }

    /* ---------- armar el pedido ---------- */
    var listaP = $('[data-productos]', raiz);
    productos.forEach(function (x) {
      var li = el('li'), nombre = el('span'), pasos = el('span', 'ej-pasos'),
        menos = el('button', 'ej-btn', '−'), cuanto = el('output', null, x.c), mas = el('button', 'ej-btn', '+');
      nombre.appendChild(el('b', null, x.n));
      nombre.appendChild(el('small', null, pesos(x.p) + ' c/u'));
      menos.type = mas.type = 'button';
      menos.setAttribute('aria-label', 'Quitar uno de ' + x.n);
      mas.setAttribute('aria-label', 'Agregar uno de ' + x.n);
      function cambia(d) {
        x.c = Math.max(0, Math.min(12, x.c + d));
        cuanto.textContent = x.c;
        total.textContent = pesos(suma());
        bEnviar.disabled = suma() === 0;
      }
      menos.addEventListener('click', function () { cambia(-1); });
      mas.addEventListener('click', function () { cambia(1); });
      pasos.appendChild(menos); pasos.appendChild(cuanto); pasos.appendChild(mas);
      li.appendChild(nombre); li.appendChild(pasos);
      listaP.appendChild(li);
    });

    /* ---------- informe ---------- */
    barritas.textContent = '';
    var columnas = DIAS.map(function (d, i) {
      var s = el('span', i === DIAS.length - 1 ? 'es-hoy' : ''), barra = el('i'), v = el('b');
      s.appendChild(barra); s.appendChild(v); barritas.appendChild(s);
      return { s: s, i: barra, v: v };
    });

    function informe(conActual) {
      var datos = porDia.slice(), plata = ventas, unidades = productos.map(function (x) { return { n: x.uno, c: x.ya }; });
      if (conActual && orden) {
        datos[6] += 1; plata += orden.total;
        orden.items.forEach(function (it) { unidades[it.i].c += it.c; });
      }
      var tope = Math.max.apply(null, datos);
      columnas.forEach(function (c, i) {
        var f = datos[i] / tope * 0.86;
        c.i.style.transform = 'scaleY(' + f + ')';
        c.v.textContent = datos[i];
        c.v.style.bottom = 'calc(' + (f * 100) + '% + 2px)';
        c.s.title = DIAS[i] + ': ' + datos[i] + ' pedidos';
        c.s.classList.toggle('es-rotulada', i === 6 || datos[i] === tope);
      });
      barritas.setAttribute('aria-label', 'Pedidos por día, datos inventados: ' + DIAS.map(function (d, i) { return d + ' ' + datos[i]; }).join(', '));
      $('[data-pedidos]', raiz).textContent = datos.reduce(function (a, b) { return a + b; }, 0);
      $('[data-ventas]', raiz).textContent = pesos(plata);
      unidades.sort(function (a, b) { return b.c - a.c; });
      $('[data-top]', raiz).textContent = unidades[0].n;
    }

    /* ---------- un pedido nuevo ---------- */
    function tomar() {
      var items = [];
      productos.forEach(function (x, i) { if (x.c) { items.push({ i: i, n: x.n, c: x.c, v: x.p * x.c, frase: x.c + ' ' + (x.c === 1 ? x.uno : x.varios) }); } });
      return { num: numero, items: items, total: suma() };
    }
    /* lo del pedido anterior queda guardado en las cifras antes de crear otro */
    function archivar() {
      if (!orden) { return; }
      porDia[6] += 1; ventas += orden.total;
      orden.items.forEach(function (it) { productos[it.i].ya += it.c; });
    }
    function frase(items) {
      var t = items.map(function (i) { return i.frase; });
      return t.length > 1 ? t.slice(0, -1).join(', ') + ' y ' + t[t.length - 1] : t[0];
    }
    function escribir() {
      $('[data-chat-cliente]', raiz).textContent = 'Hola, quiero ' + frase(orden.items) + '. Paso mañana a las 8.';
      $('[data-chat-negocio]', raiz).textContent = 'Listo. Tu pedido #' + codigo(orden.num) + ' quedó anotado. Total: ' + pesos(orden.total) + '.';
      var hoja = $('[data-hoja]', raiz);
      var ultima = hoja.lastElementChild;
      var guardada = ultima ? ultima.cloneNode(true) : null;
      hoja.textContent = '';
      if (guardada) { guardada.className = ''; hoja.appendChild(guardada); }
      orden.items.forEach(function (it) {
        var tr = el('tr', 'es-nueva');
        [codigo(orden.num), it.n, it.c, pesos(it.v)].forEach(function (v) { tr.appendChild(el('td', null, v)); });
        hoja.appendChild(tr);
      });
      $('[data-toast-titulo]', raiz).textContent = 'Pedido nuevo #' + codigo(orden.num);
      $('[data-toast-texto]', raiz).textContent = pesos(orden.total) + ' · recoge mañana a las 8:00 a. m.';
      boleta.textContent = '#' + codigo(orden.num);
    }

    /* ---------- el viaje ---------- */
    function colocar() {
      var i = Math.max(0, paso), c = estaciones[i], x, y;
      if (ancho.matches) {
        x = c.offsetLeft + c.offsetWidth / 2 - boleta.offsetWidth / 2;
        y = riel.parentNode.offsetTop + 2 - boleta.offsetHeight / 2;
        riel.style.transform = 'scaleX(' + (i / 3) + ')';
      } else {
        x = Math.max(0, riel.parentNode.offsetLeft + 2 - boleta.offsetWidth / 2);
        y = c.offsetTop + 30 - boleta.offsetHeight / 2;
        riel.style.transform = 'scaleY(' + (i / 3) + ')';
      }
      boleta.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    }
    function marcar() {
      ruta.classList.toggle('es-andando', paso >= 0 && paso < 4);
      estaciones.forEach(function (c, i) {
        c.classList.remove('es-activa', 'es-espera');
        if (paso >= 0 && paso < 4) {
          if (i === paso) { void c.offsetWidth; c.classList.add('es-activa'); }
          if (i > paso) { c.classList.add('es-espera'); }
        }
      });
    }
    function ir(i) {
      paso = i;
      if (paso >= 4) { terminar(); return; }
      marcar();
      boleta.style.opacity = 1;
      colocar();
      if (paso === 3) { informe(true); }
      programar(paso === 3 ? 2400 : 2000);
    }
    function programar(ms) {
      window.clearTimeout(reloj);
      resta = ms;
      if (pausado || !visible || document.hidden) { return; }
      desdeCuando = Date.now();
      reloj = window.setTimeout(function () { ir(paso + 1); }, ms);
    }
    function detener() {
      window.clearTimeout(reloj);
      if (desdeCuando) { resta = Math.max(200, resta - (Date.now() - desdeCuando)); desdeCuando = 0; }
    }
    function terminar() {
      window.clearTimeout(reloj);
      paso = 4; pausado = false;
      marcar();
      boleta.style.opacity = 0;
      riel.style.transform = 'none';
      bPausa.disabled = true;
      bPausa.textContent = 'Pausar';
      voz.textContent = 'El pedido ' + codigo(orden.num) + ' llegó al chat, a la hoja, al aviso y al informe.';
    }
    function recorrer() {
      if (reducido.matches) { informe(true); paso = 3; terminar(); return; }
      informe(false);
      pausado = false;
      bPausa.disabled = false;
      bPausa.textContent = 'Pausar';
      /* la boleta aparece en la primera estación sin venir volando desde la última */
      boleta.style.transition = 'none';
      paso = 0; colocar();
      void boleta.offsetWidth;
      boleta.style.transition = '';
      desdeCuando = 0;
      ir(0);
    }

    bEnviar.addEventListener('click', function () {
      if (!suma()) { return; }
      yaCorrio = true;
      window.clearTimeout(reloj);
      archivar();
      numero += 1;
      orden = tomar();
      escribir();
      recorrer();
      if (!ancho.matches && !reducido.matches) { ruta.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
    bPausa.addEventListener('click', function () {
      if (paso < 0 || paso > 3) { return; }
      pausado = !pausado;
      bPausa.textContent = pausado ? 'Seguir' : 'Pausar';
      if (pausado) { detener(); } else { programar(resta); }
    });
    function reanudar() {
      if (paso < 0 || paso > 3 || pausado) { return; }
      if (visible && !document.hidden) { if (!desdeCuando) { programar(resta); } } else { detener(); }
    }
    document.addEventListener('visibilitychange', reanudar);
    alVerse(ruta, function (si, razon) {
      visible = si;
      if (si && razon >= (ancho.matches ? 0.6 : 0.15) && !yaCorrio && !reducido.matches) { yaCorrio = true; recorrer(); return; }
      reanudar();
    }, [0, 0.15, 0.6]);
    window.addEventListener('resize', function () { if (paso >= 0 && paso < 4) { colocar(); } });

    orden = tomar();
    informe(true);
  }

  /* ====================================================================
     6. Carrusel de las webs de muestra
     ==================================================================== */
  function carruselWebs() {
    var raiz = $('[data-carr]');
    if (!raiz) { return; }
    var pista = $('.ej-carr__pista', raiz), fichas = $$('.ej-web', raiz);
    $$('img', pista).forEach(function (img) {
      function sinFoto() { img.style.visibility = 'hidden'; }
      img.addEventListener('error', sinFoto);
      if (img.complete && !img.naturalWidth) { sinFoto(); }
    });
    if (fichas.length < 2) { return; }
    raiz.classList.add('es-carrusel');
    pista.tabIndex = 0;
    pista.setAttribute('aria-label', 'Webs de muestra: usa las flechas para pasar');
    raiz.setAttribute('role', 'region');
    raiz.setAttribute('aria-roledescription', 'carrusel');
    raiz.setAttribute('aria-label', 'Webs de muestra');

    var barra = el('div', 'ej-carr__barra'), posicion = el('p'), ant = el('button', 'ej-btn'), sig = el('button', 'ej-btn');
    posicion.setAttribute('aria-live', 'polite');
    ant.type = sig.type = 'button';
    ant.setAttribute('aria-label', 'Anterior');
    sig.setAttribute('aria-label', 'Siguiente');
    ant.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7"/></svg>';
    sig.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7"/></svg>';
    barra.appendChild(posicion); barra.appendChild(ant); barra.appendChild(sig);
    raiz.appendChild(barra);

    function maximo() { return pista.scrollWidth - pista.clientWidth; }
    function sitio(i) { return Math.min(maximo(), fichas[i].offsetLeft - fichas[0].offsetLeft); }
    var meta = null, relojMeta = 0;
    function mover(dir) {
      var x = meta === null ? pista.scrollLeft : meta, i, destino = null;
      if (dir > 0) { for (i = 0; i < fichas.length; i++) { if (sitio(i) > x + 8) { destino = sitio(i); break; } } }
      else { for (i = fichas.length - 1; i >= 0; i--) { if (sitio(i) < x - 8) { destino = sitio(i); break; } } }
      if (destino === null) { return; }
      meta = destino;
      window.clearTimeout(relojMeta);
      relojMeta = window.setTimeout(function () { meta = null; }, 900);
      pista.scrollTo({ left: destino, behavior: reducido.matches ? 'auto' : 'smooth' });
    }
    var pendiente = false;
    function medir() {
      pendiente = false;
      var cabe = maximo() <= 2;
      barra.hidden = cabe;
      var r = pista.getBoundingClientRect(), vistas = [];
      fichas.forEach(function (f, i) {
        var q = f.getBoundingClientRect();
        if (q.left >= r.left - 8 && q.right <= r.right + 8) { vistas.push(i + 1); }
      });
      if (vistas.length) { posicion.textContent = (vistas.length > 1 ? vistas[0] + ' y ' + vistas[vistas.length - 1] : vistas[0]) + ' de ' + fichas.length; }
      ant.setAttribute('aria-disabled', String(pista.scrollLeft <= 2));
      sig.setAttribute('aria-disabled', String(pista.scrollLeft >= maximo() - 2));
      ant.style.opacity = pista.scrollLeft <= 2 ? 0.45 : 1;
      sig.style.opacity = pista.scrollLeft >= maximo() - 2 ? 0.45 : 1;
    }
    function luego() { if (!pendiente) { pendiente = true; window.requestAnimationFrame(medir); } }
    ant.addEventListener('click', function () { mover(-1); });
    sig.addEventListener('click', function () { mover(1); });
    pista.addEventListener('keydown', function (e) {
      if (e.target !== pista || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) { return; }
      e.preventDefault();
      mover(e.key === 'ArrowRight' ? 1 : -1);
    });
    pista.addEventListener('scroll', luego, { passive: true });
    window.addEventListener('resize', luego);
    arrastrable(pista);
    medir();
  }

  [sismos, costa, medidor, pedido, carruselWebs].forEach(function (parte) {
    try { parte(); } catch (e) { if (window.console) { console.error(e); } }
  });
})();
