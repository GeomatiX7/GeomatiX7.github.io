/* GeomatiX · portada viva, carruseles, profundidad, vistas de ejemplos, cómo trabajo y apariciones (solo index).
   Todo es mejora progresiva: si este archivo no carga o falla, la página se ve completa. */
(function () {
  'use strict';

  var reducido = window.matchMedia('(prefers-reduced-motion: reduce)');
  var ICONOS = {
    ant: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7"/></svg>',
    sig: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7"/></svg>',
    pausa: '<svg class="lleno" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
    seguir: '<svg class="lleno" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 5l12 7-12 7z"/></svg>'
  };

  function crear(etiqueta, clase, html) {
    var e = document.createElement(etiqueta);
    if (clase) { e.className = clase; }
    if (html) { e.innerHTML = html; }
    return e;
  }
  function boton(clase, nombre, html) {
    var b = crear('button', clase, html);
    b.type = 'button';
    b.setAttribute('aria-label', nombre);
    return b;
  }
  function alCambiar(consulta, fn) {
    if (consulta.addEventListener) { consulta.addEventListener('change', fn); }
  }

  /* ====================================================================
     Carruseles: la base es scroll-snap (CSS). Aquí van los botones, el
     teclado, el arrastre con ratón, la posición y el avance automático.
     ==================================================================== */
  function carrusel(raiz) {
    var pista = raiz.querySelector('.carrusel__pista');
    if (!pista) { return; }
    var pasos = Array.prototype.slice.call(pista.children);
    if (pasos.length < 2) { return; }

    var nombre = raiz.getAttribute('data-nombre') || 'Carrusel';
    var tiempo = Number(raiz.getAttribute('data-auto')) || 0;
    var escena = raiz.classList.contains('carrusel--escena');
    var total = pasos.length;
    var actual = -1;
    var anim = null;
    var estado = { usuario: false, encima: false, foco: false, visible: false };

    raiz.classList.add('es-activo');
    /* solo se anuncia como carrusel (y entra en el tabulador) mientras hay algo que pasar */
    var anunciado = null;
    function anunciar(si) {
      if (si === anunciado) { return; }
      anunciado = si;
      if (si) {
        raiz.setAttribute('role', 'region');
        raiz.setAttribute('aria-roledescription', 'carrusel');
        raiz.setAttribute('aria-label', nombre);
        pista.tabIndex = 0;
        pista.setAttribute('aria-label', nombre + ': usa las flechas para pasar');
      } else {
        ['role', 'aria-roledescription', 'aria-label'].forEach(function (a) { raiz.removeAttribute(a); });
        ['tabindex', 'aria-label'].forEach(function (a) { pista.removeAttribute(a); });
      }
    }
    if (escena) {
      pasos.forEach(function (p, i) {
        p.setAttribute('role', 'group');
        p.setAttribute('aria-roledescription', 'lámina');
        p.setAttribute('aria-label', (i + 1) + ' de ' + total);
      });
    }

    /* ---------- barra de controles ---------- */
    var barra = crear('div', 'carrusel__barra');
    var anterior = boton('carrusel__btn', 'Anterior', ICONOS.ant);
    var siguiente = boton('carrusel__btn', 'Siguiente', ICONOS.sig);
    var posicion = crear('p', 'carrusel__pos');
    var linea = null;
    var puntos = [];
    var play = null;

    if (escena) {
      posicion.className = 'solo-lectores';
      if (tiempo) {
        play = boton('carrusel__btn carrusel__play', 'Pausar el avance automático', ICONOS.pausa);
        barra.appendChild(play);
      }
      var lista = crear('div', 'carrusel__puntos');
      pasos.forEach(function (p, i) {
        var titulo = p.querySelector('h3');
        var b = boton('carrusel__punto', 'Ir a ' + (i + 1) + ' de ' + total + (titulo ? ': ' + titulo.textContent : ''), '<span><i></i></span>');
        b.addEventListener('click', function () { detener(); irA(i); });
        lista.appendChild(b);
        puntos.push(b);
      });
      barra.appendChild(anterior);
      barra.appendChild(lista);
      barra.appendChild(siguiente);
      barra.appendChild(posicion);
      raiz.appendChild(barra);
    } else {
      linea = crear('span', 'carrusel__linea', '<i></i>');
      linea.setAttribute('aria-hidden', 'true');
      barra.appendChild(posicion);
      barra.appendChild(linea);
      barra.appendChild(anterior);
      barra.appendChild(siguiente);
      raiz.insertBefore(barra, pista);
    }

    /* ---------- medidas ---------- */
    function margen() { return parseFloat(getComputedStyle(pista).paddingLeft) || 0; }
    function maximo() { return Math.max(0, pista.scrollWidth - pista.clientWidth); }
    function sitio(i) { return Math.min(maximo(), Math.max(0, pasos[i].offsetLeft - margen())); }
    function suave() { return reducido.matches ? 'auto' : 'smooth'; }
    /* meta: a dónde va la fila mientras todavía se está moviendo; los clics seguidos cuentan desde ahí */
    var meta = null, relojMeta = 0;
    function olvidar() { meta = null; window.clearTimeout(relojMeta); }
    function irA(i) {
      i = Math.max(0, Math.min(total - 1, i));
      olvidar();
      meta = sitio(i);
      relojMeta = window.setTimeout(olvidar, 1200);
      pista.scrollTo({ left: meta, behavior: suave() });
    }
    pista.addEventListener('scrollend', function () { if (meta !== null && Math.abs(pista.scrollLeft - meta) < 2) { olvidar(); } });
    ['pointerdown', 'touchstart', 'wheel'].forEach(function (gesto) { pista.addEventListener(gesto, olvidar, { passive: true }); });
    /* siguiente o anterior posición distinta de la actual (sirve con una o varias fichas a la vista) */
    function mover(dir) {
      var x = meta === null ? pista.scrollLeft : meta, i;
      if (dir > 0) {
        for (i = 0; i < total; i++) { if (sitio(i) > x + 8) { irA(i); return; } }
        if (escena) { irA(0); }
      } else {
        for (i = total - 1; i >= 0; i--) { if (sitio(i) < x - 8) { irA(i); return; } }
        if (escena) { irA(total - 1); }
      }
    }

    function medir() {
      var max = maximo(), x = pista.scrollLeft;
      var desborda = max > 4;
      raiz.classList.toggle('desborda', desborda);
      barra.hidden = !desborda;
      anunciar(desborda);
      var ini = x, fin = x + pista.clientWidth, primero = -1, ultimo = -1, cerca = 0, dist = Infinity;
      pasos.forEach(function (p, i) {
        /* cuenta como visible solo la ficha que se ve casi entera */
        var visto = Math.min(fin, p.offsetLeft + p.offsetWidth) - Math.max(ini, p.offsetLeft);
        if (visto >= p.offsetWidth * 0.9) { if (primero < 0) { primero = i; } ultimo = i; }
        var d = Math.abs(p.offsetLeft - margen() - x);
        if (d < dist) { dist = d; cerca = i; }
      });
      if (x >= max - 4 && desborda) { cerca = total - 1; }
      if (primero < 0) { primero = ultimo = cerca; }

      if (escena) {
        anterior.removeAttribute('aria-disabled');
        siguiente.removeAttribute('aria-disabled');
      } else {
        anterior.setAttribute('aria-disabled', String(x <= 4));
        siguiente.setAttribute('aria-disabled', String(x >= max - 4));
        var texto = (primero === ultimo ? String(primero + 1) : (primero + 1) + '–' + (ultimo + 1)) + ' de ' + total;
        if (posicion.textContent !== texto) { posicion.textContent = texto; }
        var parte = Math.min(1, pista.clientWidth / pista.scrollWidth);
        var avance = max ? (x / max) * (1 - parte) : 0;
        linea.firstChild.style.transform = 'translateX(' + (avance * 100) + '%) scaleX(' + parte + ')';
      }

      if (cerca !== actual) {
        actual = cerca;
        if (escena) {
          posicion.textContent = (actual + 1) + ' de ' + total;
          pasos.forEach(function (p, i) { p.classList.toggle('is-activa', i === actual); });
          puntos.forEach(function (b, i) {
            if (i === actual) { b.setAttribute('aria-current', 'true'); } else { b.removeAttribute('aria-current'); }
          });
          reiniciar();
        }
      }
    }

    /* ---------- avance automático: la barra del punto activo es el reloj ---------- */
    function andando() {
      return !!tiempo && !reducido.matches && !estado.usuario && !estado.encima && !estado.foco && estado.visible && !document.hidden;
    }
    function reiniciar() {
      if (anim) { anim.onfinish = null; anim.cancel(); anim = null; }
      if (!tiempo || reducido.matches || estado.usuario || !puntos[actual]) { return; }
      var relleno = puntos[actual].querySelector('i');
      if (!relleno.animate) { return; }
      anim = relleno.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: tiempo, fill: 'forwards' });
      anim.onfinish = function () { irA(actual >= total - 1 ? 0 : actual + 1); };
      sincronizar();
    }
    function sincronizar() {
      posicion.setAttribute('aria-live', andando() ? 'off' : 'polite');
      if (!anim) { return; }
      if (andando()) { anim.play(); } else { anim.pause(); }
    }
    function pintarPlay() {
      if (!play) { return; }
      play.hidden = reducido.matches;
      play.innerHTML = estado.usuario ? ICONOS.seguir : ICONOS.pausa;
      play.setAttribute('aria-label', estado.usuario ? 'Reanudar el avance automático' : 'Pausar el avance automático');
    }
    /* cualquier gesto de la persona apaga el avance automático; el botón lo vuelve a encender */
    function detener() {
      if (!tiempo || estado.usuario) { return; }
      estado.usuario = true;
      if (anim) { anim.onfinish = null; anim.cancel(); anim = null; }
      pintarPlay();
      sincronizar();
    }

    if (play) {
      play.addEventListener('click', function () {
        estado.usuario = !estado.usuario;
        /* pidió reanudar: que arranque ya, aunque el puntero siga sobre el botón */
        if (!estado.usuario) { estado.encima = false; }
        pintarPlay();
        reiniciar();
        sincronizar();
      });
    }
    anterior.addEventListener('click', function () {
      if (anterior.getAttribute('aria-disabled') === 'true') { return; }
      detener(); mover(-1);
    });
    siguiente.addEventListener('click', function () {
      if (siguiente.getAttribute('aria-disabled') === 'true') { return; }
      detener(); mover(1);
    });
    pista.addEventListener('keydown', function (e) {
      if (e.target !== pista || e.altKey || e.ctrlKey || e.metaKey) { return; }
      if (e.key === 'ArrowRight') { mover(1); }
      else if (e.key === 'ArrowLeft') { mover(-1); }
      else if (e.key === 'Home') { irA(0); }
      else if (e.key === 'End') { irA(total - 1); }
      else { return; }
      e.preventDefault();
      detener();
    });

    if (tiempo) {
      raiz.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { estado.encima = true; sincronizar(); } });
      raiz.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { estado.encima = false; sincronizar(); } });
      pista.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') { detener(); } });
      pista.addEventListener('click', detener);
      /* con el dedo solo cuenta un toque o un gesto de lado: bajar la página no apaga el avance */
      var toque = null;
      pista.addEventListener('touchstart', function (e) { toque = e.touches[0]; }, { passive: true });
      pista.addEventListener('touchmove', function (e) {
        var dx = toque ? Math.abs(e.touches[0].clientX - toque.clientX) : 0;
        if (dx > 12 && dx > Math.abs(e.touches[0].clientY - toque.clientY)) { detener(); }
      }, { passive: true });
      pista.addEventListener('wheel', function (e) { if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) { detener(); } }, { passive: true });
      raiz.addEventListener('focusin', function (e) { if (e.target !== play) { estado.foco = true; sincronizar(); } });
      raiz.addEventListener('focusout', function (e) {
        if (!e.relatedTarget || !raiz.contains(e.relatedTarget) || e.relatedTarget === play) { estado.foco = false; sincronizar(); }
      });
      document.addEventListener('visibilitychange', sincronizar);
    }

    /* ---------- arrastre con ratón (el táctil ya es nativo); si se arrastró, no hay clic ---------- */
    var agarre = null;
    pista.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0 || !raiz.classList.contains('desborda')) { return; }
      agarre = { x: e.clientX, izq: pista.scrollLeft, id: e.pointerId, movido: false, desde: actual };
    });
    pista.addEventListener('pointermove', function (e) {
      if (!agarre || e.pointerId !== agarre.id) { return; }
      var dx = e.clientX - agarre.x;
      if (!agarre.movido) {
        if (Math.abs(dx) < 8) { return; }
        agarre.movido = true;
        pista.classList.add('arrastrando');
        if (pista.setPointerCapture) { pista.setPointerCapture(e.pointerId); }
        var sel = window.getSelection && window.getSelection();
        if (sel) { sel.removeAllRanges(); }
      }
      pista.scrollLeft = agarre.izq - dx;
    });
    function soltar(e) {
      if (!agarre || e.pointerId !== agarre.id) { return; }
      var g = agarre; agarre = null;
      if (!g.movido) { return; }
      var dx = e.clientX - g.x;
      var x = pista.scrollLeft, mejor = 0, dist = Infinity, i;
      for (i = 0; i < total; i++) {
        var d = Math.abs(sitio(i) - x);
        if (d < dist) { dist = d; mejor = i; }
      }
      /* un tirón corto también pasa de ficha */
      if (Math.abs(dx) > 60 && mejor === g.desde) { mejor = g.desde + (dx < 0 ? 1 : -1); }
      pista.classList.remove('arrastrando');
      irA(mejor);
      function tragar(ev) { ev.preventDefault(); ev.stopPropagation(); }
      pista.addEventListener('click', tragar, true);
      window.setTimeout(function () { pista.removeEventListener('click', tragar, true); }, 0);
    }
    pista.addEventListener('pointerup', soltar);
    pista.addEventListener('pointercancel', soltar);
    pista.addEventListener('pointerleave', function (e) { if (agarre && !agarre.movido && e.pointerType === 'mouse') { agarre = null; } });
    pista.addEventListener('dragstart', function (e) { e.preventDefault(); });

    var pendiente = false;
    function pedirMedida() {
      if (pendiente) { return; }
      pendiente = true;
      window.requestAnimationFrame(function () { pendiente = false; medir(); });
    }
    pista.addEventListener('scroll', pedirMedida, { passive: true });
    pista.addEventListener('toggle', pedirMedida, true);
    if (window.ResizeObserver) { new ResizeObserver(pedirMedida).observe(pista); }
    else { window.addEventListener('resize', pedirMedida); }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        estado.visible = es[es.length - 1].isIntersecting;
        sincronizar();
      }, { threshold: 0.35 }).observe(pista);
    } else {
      estado.visible = true;
    }
    alCambiar(reducido, function () { pintarPlay(); reiniciar(); });
    pintarPlay();
    medir();
  }

  /* ====================================================================
     Portada viva: los puntos del SVG pasan a un lienzo donde cada uno se
     eleva según su radio (la altitud). El SVG queda como respaldo.
     ==================================================================== */
  function portadaViva() {
    var seccion = document.querySelector('.portada--viva');
    if (!seccion || reducido.matches || !window.fetch) { return; }
    var mapa = seccion.querySelector('.portada__mapa');
    var figura = seccion.querySelector('.portada__datos');
    var img = mapa && mapa.querySelector('img');
    var lienzo = document.createElement('canvas');
    var ctx = lienzo.getContext && lienzo.getContext('2d');
    if (!img || !ctx || !window.ResizeObserver || !window.IntersectionObserver) { return; }

    fetch(img.getAttribute('src'))
      .then(function (r) { if (!r.ok) { throw new Error(r.status); } return r.text(); })
      .then(function (svg) {
        var re = /<circle class="punto( punto--eje)?" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g;
        var puntos = [], m;
        while ((m = re.exec(svg))) {
          puntos.push({ eje: !!m[1], cx: +m[2], cy: +m[3], r: +m[4] });
        }
        if (puntos.length > 500) { montar(puntos); }
      })
      .catch(function () { /* se queda el SVG */ });

    function montar(puntos) {
      var ALTO = 165;               /* altura del punto más alto, en unidades del SVG */
      var INCLINA = 0.68;           /* inclinación en radianes (unos 39°) */
      var FOCO = 2200;              /* distancia de la cámara para la perspectiva */
      var DURA = 2100;              /* entrada, en ms */
      var rMin = Infinity, rMax = 0;
      puntos.forEach(function (p) { rMin = Math.min(rMin, p.r); rMax = Math.max(rMax, p.r); });
      puntos.forEach(function (p) {
        p.X = p.cx - 370;
        p.Y = p.cy - 500;
        p.h = Math.pow((p.r - rMin) / (rMax - rMin || 1), 0.8) * ALTO;
        p.lejos = p.Y < -170 ? 0 : (p.Y < 170 ? 1 : 2);
        p.sx = 0; p.sy = 0; p.gx = 0; p.gy = 0; p.esc = 1; p.sube = 0; p.f = 0;
      });
      /* los dos ejes: el meridiano 75° O (columna) y el Ecuador (fila); se cruzan en la X */
      var CX = 240.12 - 370, CY = 746.39 - 500;
      var meridiano = puntos.filter(function (p) { return Math.abs(p.X - CX) < 1; }).sort(function (a, b) { return a.Y - b.Y; });
      var ecuador = puntos.filter(function (p) { return Math.abs(p.Y - CY) < 1; }).sort(function (a, b) { return a.X - b.X; });
      var cruce = meridiano.filter(function (p) { return Math.abs(p.Y - CY) < 1; })[0];

      var W = 0, H = 0, dpr = 1;
      var plano = { e: 1, x: 0, y: 0 }, relieve = { e: 1, x: 0, y: 0 };
      var blanco = '#fff', senal = '#ffd43b';
      var t0 = 0, previo = 0, fase = 0, cuadro = 0;
      var visible = false, pausado = false, vivo = true, dibujado = false;
      var giro = 0, cabeceo = 0, metaGiro = 0, metaCabeceo = 0;
      var raton = { x: -9999, y: -9999, hay: false };

      function colores() {
        var cs = getComputedStyle(seccion);
        blanco = cs.color || blanco;
        senal = cs.getPropertyValue('--color-senal').trim() || senal;
      }

      function proyecta(X, Y, Z, cg, sg, cp, sp) {
        var x = X * cg - Y * sg;
        var y = X * sg + Y * cg;
        var k = FOCO / (FOCO - (y * sp + Z * cp));
        return [x * k, (y * cp - Z * sp) * k, k];
      }

      /* escala y centro para que el mapa quepa entero, plano (entrada) e inclinado */
      function encajar(inclina, giros) {
        var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        giros.forEach(function (g) {
          var cg = Math.cos(g), sg = Math.sin(g), cp = Math.cos(inclina), sp = Math.sin(inclina);
          puntos.forEach(function (p) {
            [0, inclina ? p.h : 0].forEach(function (z) {
              var q = proyecta(p.X, p.Y, z, cg, sg, cp, sp);
              if (q[0] < x0) { x0 = q[0]; } if (q[0] > x1) { x1 = q[0]; }
              if (q[1] < y0) { y0 = q[1]; } if (q[1] > y1) { y1 = q[1]; }
            });
          });
        });
        var borde = 14;
        var e = Math.min((W - 2 * borde) / (x1 - x0), (H - 2 * borde) / (y1 - y0));
        return { e: e, x: W / 2 - e * (x0 + x1) / 2, y: H / 2 - e * (y0 + y1) / 2 };
      }

      function tamano() {
        var w = mapa.clientWidth, h = mapa.clientHeight;
        if (!w || !h) { return; }
        W = w; H = h;
        dpr = Math.min(2, window.devicePixelRatio || 1);
        lienzo.width = Math.round(W * dpr);
        lienzo.height = Math.round(H * dpr);
        plano = encajar(0, [0]);
        relieve = encajar(INCLINA, [-0.17, 0, 0.17]);
        dibujar(performance.now());
        pedir();
      }

      function acota(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
      function sale(v) { return 1 - Math.pow(1 - v, 3); }
      function vaiven(v) { return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; }

      function dibujar(ahora) {
        if (!W) { return; }
        var t = t0 ? ahora - t0 : 0;
        var k = vaiven(acota((t - 200) / (DURA - 200)));
        var g = (-0.11 + Math.sin(fase * Math.PI * 2 / 18000) * 0.09) * k + giro;
        var inclina = INCLINA * k + cabeceo;
        var cg = Math.cos(g), sg = Math.sin(g), cp = Math.cos(inclina), sp = Math.sin(inclina);
        var e = plano.e + (relieve.e - plano.e) * k;
        var ox = plano.x + (relieve.x - plano.x) * k;
        var oy = plano.y + (relieve.y - plano.y) * k;
        var radio = Math.min(110, W * 0.2);

        puntos.forEach(function (p) {
          /* entrada: el relieve sube de norte a sur */
          p.sube = sale(acota((t - 350 - (p.Y + 500) * 0.9) / 750));
          var base = proyecta(p.X, p.Y, 0, cg, sg, cp, sp);
          p.gx = ox + base[0] * e; p.gy = oy + base[1] * e;
          var alto = p.h * p.sube;
          var alta = proyecta(p.X, p.Y, alto, cg, sg, cp, sp);
          p.sx = ox + alta[0] * e; p.sy = oy + alta[1] * e; p.esc = alta[2];
          p.f = 0;
          if (raton.hay) {
            var d = Math.hypot(p.sx - raton.x, p.sy - raton.y);
            if (d < radio) {
              p.f = Math.pow(1 - d / radio, 2);
              var mas = proyecta(p.X, p.Y, alto + p.f * 46 * k, cg, sg, cp, sp);
              p.sx = ox + mas[0] * e; p.sy = oy + mas[1] * e;
            }
          }
        });

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);

        /* sombra en el plano y pie de cada columna */
        ctx.fillStyle = blanco;
        ctx.globalAlpha = 0.2 * k;
        ctx.beginPath();
        puntos.forEach(function (p) { ctx.rect(p.gx - 0.8, p.gy - 0.8, 1.6, 1.6); });
        ctx.fill();
        ctx.strokeStyle = blanco;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = Math.max(0.8, 2.2 * e);
        ctx.beginPath();
        puntos.forEach(function (p) {
          if (p.gy - p.sy > 2) { ctx.moveTo(p.gx, p.gy); ctx.lineTo(p.sx, p.sy); }
        });
        ctx.stroke();

        /* los dos ejes como perfiles del terreno; el meridiano sigue de borde a borde sobre el plano */
        var norte = proyecta(CX, -500, 0, cg, sg, cp, sp), sur = proyecta(CX, 500, 0, cg, sg, cp, sp);
        ctx.strokeStyle = senal;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = Math.max(1.2, 2.4 * e);
        ctx.beginPath();
        ctx.moveTo(ox + norte[0] * e, oy + norte[1] * e);
        meridiano.forEach(function (p) { ctx.lineTo(p.sx, p.sy); });
        ctx.lineTo(ox + sur[0] * e, oy + sur[1] * e);
        ecuador.forEach(function (p, i) { if (i) { ctx.lineTo(p.sx, p.sy); } else { ctx.moveTo(p.sx, p.sy); } });
        ctx.stroke();

        /* puntos: tres tonos de fondo a frente y los ejes en la señal */
        [[0, 0.68], [1, 0.84], [2, 1]].forEach(function (tono) {
          ctx.fillStyle = blanco;
          ctx.globalAlpha = tono[1];
          ctx.beginPath();
          puntos.forEach(function (p) {
            if (p.eje || p.f > 0.02 || p.lejos !== tono[0]) { return; }
            var r = (p.r + 0.6) * e * p.esc * (1 + 0.18 * k * p.sube);
            ctx.moveTo(p.sx + r, p.sy);
            ctx.arc(p.sx, p.sy, r, 0, 6.2832);
          });
          ctx.fill();
        });
        ctx.globalAlpha = 1;
        [false, true].forEach(function (deEje) {
          ctx.fillStyle = deEje ? senal : blanco;
          ctx.beginPath();
          puntos.forEach(function (p) {
            if (p.eje !== deEje || (!deEje && p.f <= 0.02)) { return; }
            var r = (p.r + 0.6) * e * p.esc * (1 + 0.18 * k * p.sube + p.f * 0.9);
            ctx.moveTo(p.sx + r, p.sy);
            ctx.arc(p.sx, p.sy, r, 0, 6.2832);
          });
          ctx.fill();
        });

        /* la X en el cruce del Ecuador con el meridiano */
        if (cruce) {
          var lado = Math.max(7, 15 * e);
          ctx.strokeStyle = senal;
          ctx.lineWidth = Math.max(3, 6.5 * e);
          ctx.beginPath();
          ctx.moveTo(cruce.sx - lado, cruce.sy - lado); ctx.lineTo(cruce.sx + lado, cruce.sy + lado);
          ctx.moveTo(cruce.sx + lado, cruce.sy - lado); ctx.lineTo(cruce.sx - lado, cruce.sy + lado);
          ctx.stroke();
        }

        if (!dibujado) { dibujado = true; mapa.classList.add('con-lienzo'); }
      }

      function sePuede() { return vivo && visible && !document.hidden; }
      function pedir() {
        if (!cuadro && sePuede()) { cuadro = window.requestAnimationFrame(paso); }
      }
      function paso(ahora) {
        cuadro = 0;
        if (!sePuede()) { previo = 0; return; }
        if (!t0) { t0 = ahora; }
        var dt = previo ? Math.min(64, ahora - previo) : 16;
        previo = ahora;
        if (!pausado) { fase += dt; }
        var suaviza = 1 - Math.pow(0.001, dt / 700);
        giro += (metaGiro - giro) * suaviza;
        cabeceo += (metaCabeceo - cabeceo) * suaviza;
        dibujar(ahora);
        var quieto = pausado && ahora - t0 > DURA + 400 && Math.abs(metaGiro - giro) < 0.001 && Math.abs(metaCabeceo - cabeceo) < 0.001;
        if (quieto) { previo = 0; } else { pedir(); }
      }

      /* respuesta al puntero: toda la portada inclina el mapa; los puntos cercanos suben */
      function apunta(e) {
        var s = seccion.getBoundingClientRect(), c = lienzo.getBoundingClientRect();
        metaGiro = ((e.clientX - s.left) / s.width - 0.5) * 0.34;
        metaCabeceo = -((e.clientY - s.top) / s.height - 0.5) * 0.22;
        raton.x = e.clientX - c.left;
        raton.y = e.clientY - c.top;
        raton.hay = true;
        pedir();
      }
      function suelta() { raton.hay = false; metaGiro = 0; metaCabeceo = 0; pedir(); }
      seccion.addEventListener('pointermove', apunta, { passive: true });
      seccion.addEventListener('pointerdown', apunta, { passive: true });
      seccion.addEventListener('pointerleave', suelta);
      seccion.addEventListener('pointercancel', suelta);
      seccion.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') { suelta(); } });

      lienzo.setAttribute('aria-hidden', 'true');
      mapa.appendChild(lienzo);
      var leyendaMapa = figura.querySelector('figcaption');
      var textoQuieto = leyendaMapa && leyendaMapa.textContent;
      if (leyendaMapa) { leyendaMapa.textContent = textoQuieto + ' El relieve está exagerado.'; }

      var parar = crear('button', 'portada__pausa');
      parar.type = 'button';
      function rotulo() {
        parar.innerHTML = (pausado ? ICONOS.seguir : ICONOS.pausa) + '<span>' + (pausado ? 'Mover el mapa' : 'Pausar el mapa') + '</span>';
      }
      parar.addEventListener('click', function () { pausado = !pausado; rotulo(); previo = 0; pedir(); });
      rotulo();
      figura.appendChild(parar);

      var observaTamano = new ResizeObserver(function () { tamano(); });
      var observaVista = new IntersectionObserver(function (es) {
        visible = es[es.length - 1].isIntersecting;
        previo = 0;
        pedir();
      });
      var observaTema = new MutationObserver(function () { colores(); dibujar(performance.now()); });
      colores();
      observaTamano.observe(mapa);
      observaVista.observe(mapa);
      observaTema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
      alCambiar(window.matchMedia('(prefers-color-scheme: dark)'), function () { colores(); dibujar(performance.now()); });
      document.addEventListener('visibilitychange', function () { previo = 0; pedir(); });

      /* si la persona pide menos movimiento con la página abierta, vuelve el SVG */
      alCambiar(reducido, function () {
        if (!reducido.matches) { return; }
        vivo = false;
        observaTamano.disconnect();
        observaVista.disconnect();
        observaTema.disconnect();
        mapa.classList.remove('con-lienzo');
        lienzo.remove();
        parar.remove();
        if (leyendaMapa) { leyendaMapa.textContent = textoQuieto; }
      });
    }
  }

  /* ====================================================================
     Apariciones: nada se esconde. Cada bloque que asoma por abajo sube unos
     píxeles; solo se mueve, sin fundido, porque el aviso llega cuando ya está
     pintado y bajarle la opacidad lo haría parpadear.
     ==================================================================== */
  function apariciones() {
    if (reducido.matches || !window.IntersectionObserver || !Element.prototype.animate) { return; }
    var observa = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (!en.isIntersecting) { return; }
        observa.unobserve(en.target);
        /* si apareció de golpe (menú, ancla, salto), ya se está leyendo: no se toca */
        if (reducido.matches || en.boundingClientRect.top < window.innerHeight * 0.85) { return; }
        en.target.animate(
          [{ transform: 'translateY(28px)' }, { transform: 'none' }],
          { duration: 620, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
        );
      });
    });
    var bloques = document.querySelectorAll('.destacados__cab, .carrusel--escena, .vistas__cab, .vista, .vistas__webs, .trabajo__intro, .grupo__cab, .carrusel--fichas, .seccion > .titular, .carrusel--ofertas, .ofertas__pie, .sobre__texto, .canal, .pie__izq, .pie__der');
    Array.prototype.forEach.call(bloques, function (b) {
      if (b.getBoundingClientRect().top > window.innerHeight) { observa.observe(b); }
    });
  }

  /* ====================================================================
     Ofertas en celular: el detalle se pliega para acortar la página.
     Sin JS queda abierto. La oferta a la que apunta el ancla no se pliega.
     ==================================================================== */
  function ofertas() {
    var angosto = window.matchMedia('(max-width: 47.99rem)');
    var detalles = Array.prototype.slice.call(document.querySelectorAll('.oferta__det'));
    function apuntada(d) {
      var titulo = d.closest('.oferta').querySelector('[id]');
      return !!titulo && location.hash === '#' + titulo.id;
    }
    var mas = document.querySelector('.ofertas__mas');
    function ajustar() {
      detalles.forEach(function (d) { d.open = !angosto.matches || apuntada(d); });
      if (mas) { mas.open = !angosto.matches || location.hash === '#complementos'; }
    }
    alCambiar(angosto, ajustar);
    window.addEventListener('hashchange', function () { detalles.forEach(function (d) { if (apuntada(d)) { d.open = true; } }); });
    window.addEventListener('beforeprint', function () { detalles.forEach(function (d) { d.open = true; }); if (mas) { mas.open = true; } });
    ajustar();
  }

  function entre01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  /* junta los avisos de desplazamiento en un solo dibujo por cuadro */
  function porCuadro(fn) {
    var pedido = false;
    return function () {
      if (pedido) { return; }
      pedido = true;
      window.requestAnimationFrame(function () { pedido = false; fn(); });
    };
  }

  /* ====================================================================
     Destacados con profundidad: según cuánto le falta a cada lámina para
     quedar al frente, la caja se inclina y sus capas corren a distinta
     velocidad. Sigue al dedo, al ratón y al avance automático.
     ==================================================================== */
  function profundidad() {
    var raiz = document.querySelector('.carrusel--escena');
    if (!raiz || reducido.matches || !window.ResizeObserver) { return; }
    var pista = raiz.querySelector('.carrusel__pista');
    var laminas = Array.prototype.map.call(pista.children, function (li) {
      return {
        li: li, caja: li.querySelector('.lamina__caja'), texto: li.querySelector('.lamina__texto'),
        capas: Array.prototype.slice.call(li.querySelectorAll('[data-z]')), x: 0, ancho: 1, d: null
      };
    });
    var vivo = true;
    function medir() {
      var margen = parseFloat(getComputedStyle(pista).paddingLeft) || 0;
      laminas.forEach(function (o) { o.x = o.li.offsetLeft - margen; o.ancho = o.li.offsetWidth || 1; o.d = null; });
      pintar();
    }
    function pintar() {
      if (!vivo) { return; }
      var x = pista.scrollLeft;
      laminas.forEach(function (o) {
        var d = Math.max(-1.3, Math.min(1.3, (o.x - x) / o.ancho));
        if (o.d !== null && Math.abs(d - o.d) < 0.002) { return; }
        o.d = d;
        var a = Math.min(1, Math.abs(d)), quieta = a < 0.004;
        o.caja.style.transformOrigin = d > 0 ? '0 50%' : '100% 50%';
        o.caja.style.transform = quieta ? '' : 'perspective(1500px) rotateY(' + (-d * 10).toFixed(2) + 'deg) scale(' + (1 - a * 0.06).toFixed(3) + ')';
        o.capas.forEach(function (c) { c.style.translate = quieta ? '' : (d * c.getAttribute('data-z') * 64).toFixed(1) + 'px 0'; });
        o.texto.style.translate = quieta ? '' : (d * 56).toFixed(1) + 'px 0';
        o.texto.style.opacity = quieta ? '' : (1 - a * 0.65).toFixed(2);
      });
    }
    raiz.classList.add('con-profundidad');
    pista.addEventListener('scroll', porCuadro(pintar), { passive: true });
    new ResizeObserver(porCuadro(medir)).observe(pista);
    medir();
    alCambiar(reducido, function () {
      if (!reducido.matches) { return; }
      vivo = false;
      raiz.classList.remove('con-profundidad');
      laminas.forEach(function (o) {
        o.caja.style.transform = ''; o.texto.style.translate = ''; o.texto.style.opacity = '';
        o.capas.forEach(function (c) { c.style.translate = ''; });
      });
    });
  }

  /* las composiciones de Libriki se inclinan hacia el puntero */
  function inclinar() {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) { return; }
    Array.prototype.forEach.call(document.querySelectorAll('.media-libriki, .pila'), function (el) {
      var x = 0, y = 0;
      var poner = porCuadro(function () { el.style.setProperty('--mx', x.toFixed(3)); el.style.setProperty('--my', y.toFixed(3)); });
      el.addEventListener('pointermove', function (e) {
        if (reducido.matches) { return; }
        var r = el.getBoundingClientRect();
        x = entre01((e.clientX - r.left) / r.width) * 2 - 1;
        y = entre01((e.clientY - r.top) / r.height) * 2 - 1;
        poner();
      }, { passive: true });
      el.addEventListener('pointerleave', function () { x = 0; y = 0; poner(); });
    });
  }

  /* ====================================================================
     Vistas de ejemplos: el movimiento vive en el CSS; aquí solo se decide
     si corre (a la vista, pestaña abierta y sin pausa).
     ==================================================================== */
  function vistas() {
    var seccion = document.querySelector('.vistas');
    var boton_ = seccion && seccion.querySelector('.vistas__pausa');
    if (!boton_ || !window.IntersectionObserver) { return; }
    var pausado = false;
    function correr() { seccion.classList.toggle('en-pausa', pausado || document.hidden); }
    function rotular() {
      boton_.hidden = reducido.matches;
      boton_.innerHTML = (pausado ? ICONOS.seguir : ICONOS.pausa) + '<span>' + (pausado ? 'Mover las vistas' : 'Pausar las vistas') + '</span>';
    }
    boton_.addEventListener('click', function () { pausado = !pausado; rotular(); correr(); });
    /* cada vista por separado: solo anima la que está a la vista */
    var observa = new IntersectionObserver(function (es) {
      es.forEach(function (en) { en.target.classList.toggle('visto', en.isIntersecting); });
    }, { threshold: 0.2 });
    Array.prototype.forEach.call(seccion.querySelectorAll('.v-lienzo, .web'), function (el) { observa.observe(el); });
    document.addEventListener('visibilitychange', correr);
    alCambiar(reducido, rotular);
    seccion.classList.add('vivo');
    rotular();
    correr();
  }

  /* ====================================================================
     Cifras y símbolos que se construyen cuando quedan a la vista. Lo que ya
     se ve al cargar no se toca; sin JS o sin movimiento, todo está armado.
     ==================================================================== */
  function armar() {
    if (reducido.matches || !window.IntersectionObserver) { return; }
    function escribir(el, v, decimales) { el.textContent = v.toFixed(decimales).replace('.', ','); }
    function contar(lista) {
      Array.prototype.forEach.call(lista.querySelectorAll('[data-cuenta]'), function (el) {
        var texto = el.getAttribute('data-cuenta');
        var meta = parseFloat(texto.replace(',', '.'));
        var decimales = (texto.split(',')[1] || '').length;
        var t0 = 0;
        function paso(t) {
          if (!t0) { t0 = t; }
          var k = entre01((t - t0) / 900);
          escribir(el, meta * (1 - Math.pow(1 - k, 3)), decimales);
          if (k < 1) { window.requestAnimationFrame(paso); }
        }
        window.requestAnimationFrame(paso);
      });
    }
    var observa = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        var el = en.target;
        var cifras = el.classList.contains('cifras');
        if (en.intersectionRatio >= 0.55) {
          if (el.classList.contains('por-armar')) {
            el.classList.remove('por-armar');
            if (cifras) { contar(el); }
          }
          observa.unobserve(el);
        } else if (!en.isIntersecting && !el.classList.contains('por-armar')) {
          el.classList.add('por-armar');
          if (cifras) {
            Array.prototype.forEach.call(el.querySelectorAll('[data-cuenta]'), function (n) { n.textContent = '0'; });
          }
        }
      });
    }, { threshold: [0, 0.55] });
    Array.prototype.forEach.call(document.querySelectorAll('[data-arma], .cifras'), function (el) { observa.observe(el); });
    window.addEventListener('beforeprint', function () {
      Array.prototype.forEach.call(document.querySelectorAll('.por-armar'), function (el) { el.classList.remove('por-armar'); });
    });
  }

  /* ====================================================================
     Cómo trabajo: el desplazamiento levanta, mide, construye y verifica un
     plano de ejemplo. La escena va pegada (sticky): no se atrapa el scroll.
     ==================================================================== */
  function como() {
    var caja = document.querySelector('.como');
    if (!caja || reducido.matches || !window.IntersectionObserver) { return; }
    var ruta = caja.querySelector('.ruta');
    var pasos = Array.prototype.slice.call(ruta.querySelectorAll('.paso'));
    var barra = caja.querySelector('.como__avance i');
    var estado = caja.querySelector('.como__estado');
    var textoQuieto = estado.textContent;
    var textos = ['Levanto: los puntos del terreno.', 'Mido: las estaciones y los lados de la poligonal.', 'Construyo: el plano, con vías y lotes.', 'Verifico: la poligonal cierra.'];
    var piezas = Array.prototype.map.call(caja.querySelectorAll('[data-t]'), function (e) {
      return { e: e, t: e.getAttribute('data-t'), de: +e.getAttribute('data-de'), a: +e.getAttribute('data-a'), k: -1 };
    });
    var ancho = window.matchMedia('(min-width: 64rem)');
    var actual = -1, vivo = true, escuchando = false;

    function pintar() {
      if (!vivo) { return; }
      var r = ruta.getBoundingClientRect();
      var relleno = parseFloat(getComputedStyle(ruta).paddingBottom) || 0;
      var linea = window.innerHeight * (ancho.matches ? 0.45 : 0.8);
      var p = entre01((linea - r.top) / Math.max(1, r.height - relleno));
      /* cada paso termina de armarse un poco antes de pasar al siguiente */
      piezas.forEach(function (o) {
        var k = entre01((p - o.de * 0.94) / ((o.a - o.de) * 0.94));
        if (Math.abs(k - o.k) < 0.004 && k !== 0 && k !== 1) { return; }
        if (k === o.k) { return; }
        o.k = k;
        var s = o.e.style;
        if (o.t === 'dibuja') { s.strokeDashoffset = 1 - k; s.opacity = k ? 1 : 0; return; }
        s.opacity = k;
        if (o.t === 'brota') { s.transform = k < 1 ? 'scale(' + (0.3 + 0.7 * k) + ')' : ''; }
        if (o.t === 'sube') { s.transform = k < 1 ? 'translateY(' + ((1 - k) * 16) + 'px)' : ''; }
      });
      barra.style.transform = 'scaleX(' + p + ')';
      var n = Math.min(pasos.length - 1, Math.floor(p * pasos.length));
      if (n !== actual) {
        actual = n;
        pasos.forEach(function (li, i) { li.classList.toggle('es-actual', i === n); });
        estado.textContent = textos[n];
      }
    }
    var alBajar = porCuadro(pintar);
    function escuchar(si) {
      if (si === escuchando) { return; }
      escuchando = si;
      window[si ? 'addEventListener' : 'removeEventListener']('scroll', alBajar, { passive: true });
    }

    caja.classList.add('ligada');
    pintar();
    new IntersectionObserver(function (es) { escuchar(es[es.length - 1].isIntersecting); alBajar(); }, { rootMargin: '25% 0px' }).observe(caja);
    window.addEventListener('resize', alBajar);
    alCambiar(reducido, function () {
      if (!reducido.matches) { return; }
      vivo = false;
      escuchar(false);
      caja.classList.remove('ligada');
      pasos.forEach(function (li) { li.classList.remove('es-actual'); });
      piezas.forEach(function (o) { o.e.removeAttribute('style'); });
      estado.textContent = textoQuieto;
    });
  }

  /* cada parte por separado: si una falla, las otras siguen */
  [
    ofertas,
    como,
    function () { Array.prototype.forEach.call(document.querySelectorAll('[data-carrusel]'), carrusel); },
    profundidad,
    inclinar,
    vistas,
    armar,
    portadaViva,
    apariciones
  ].forEach(function (parte) {
    try { parte(); } catch (e) { if (window.console) { console.error(e); } }
  });

  /* anclas dentro de un carrusel: además de bajar, hay que correr la fila hasta la ficha */
  function alinear() {
    var destino = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (!destino) { return; }
    var ficha = destino.closest('.carrusel__pista > *');
    if (ficha) { ficha.scrollIntoView({ block: 'start', inline: 'start' }); }
    return !!ficha;
  }
  window.addEventListener('hashchange', alinear);
  /* segundo clic en el mismo enlace: no hay hashchange */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a && a.hash === location.hash) { window.setTimeout(alinear, 0); }
  });

  /* si se entró con un ancla, se vuelve a alinear: los carruseles cambiaron el alto de la página */
  if (location.hash.length > 1) {
    window.addEventListener('load', function () {
      var destino = document.getElementById(location.hash.slice(1));
      if (destino && !alinear()) { destino.scrollIntoView(); }
    });
  }
})();
