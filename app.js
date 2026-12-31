(() => {
  const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxASMOUKjb2dBxkhRLanX0MHvQ5-GZnzoq4goIxBkIyPdZYljLnnaCjx8O8kDiWnAH7wg/exec';
  const GOOGLE_CLIENT_ID = '791780948608-i7m2ndtt7enga17flnc20aq2of8pek5o.apps.googleusercontent.com';
  const SESSION_STORAGE_KEY = 'buzon_ujistardust_session_v1';

  const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
  const ALLOWED_EXTENSIONS = [
    'pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif',
    'doc', 'docx', 'odt', 'txt', 'ppt', 'pptx', 'xls', 'xlsx'
  ];

  const ALCANCE_PRIVADO = 'Privado (solo con código)';

  const AREAS = [
    'Aerodinámica',
    'Aviónica',
    'Estructura',
    'Junta Directiva',
    'Media y Marketing',
    'Patrocinio y presupuesto',
    'Propulsión',
    'Recuperación',
    'Seguridad y Operaciones',
    'General / Todo el equipo',
    'Prefiero no especificar'
  ];

  const AREAS_QUEJA = [...AREAS, 'Otro'];
  const AREAS_OTROS = [...AREAS, 'Otro'];

  const BASE_ARCHIVO_HELP =
    'Puedes subir archivos si los consideras necesarios para completar o apoyar tu envío (PDF, imágenes o documentos, máx. 10 MB).';

  // Reglas de campos que pueden sustituirse por un archivo adjunto o un enlace externo válido
  const OPTIONAL_WITH_FILE_RULES = {
    'Sugerencia de nombre de cohete': {
      inputId: 'significado-cohete',
      fieldKey: 'significadoCohete',
      label: 'Significado o por qué encaja',
      errorMsg: 'Explica aquí el significado o sube un archivo de justificación (o un enlace externo) abajo.'
    },
    'Sugerencia de empresa patrocinadora': {
      inputId: 'encaje-empresa',
      fieldKey: 'encajeEmpresa',
      label: 'Por qué encaja con el proyecto',
      errorMsg: 'Explica por qué encaja con el proyecto o sube un archivo de justificación (o un enlace externo) abajo.'
    },
    'Propuesta de colaboración (sin patrocinio: visitas, talleres, charlas…)': {
      inputId: 'actividad-colaboracion',
      fieldKey: 'actividadColaboracion',
      label: 'Qué se intercambiaría o en qué consistiría la actividad',
      errorMsg: 'Describe la propuesta o sube un archivo de justificación (o un enlace externo) abajo.'
    },
    'Queja o mejora interna': {
      inputId: 'solucion-queja',
      fieldKey: 'solucionQueja',
      label: 'Propuesta de solución',
      errorMsg: 'Añade una propuesta de solución o sube un archivo / enlace externo abajo con el detalle o la solución.'
    }
  };

  // Acceso con Google
  const headerBar = document.getElementById('header-bar');
  const logoutBtn = document.getElementById('btn-cerrar-sesion');
  const authScreen = document.getElementById('pantalla-acceso');
  const googleBtnWrap = document.getElementById('google-btn-wrap');
  const googleBtnEl = document.getElementById('google-signin-btn');
  const authStatusEl = document.getElementById('auth-status');
  const authErrorEl = document.getElementById('auth-error');
  const appContent = document.getElementById('app-contenido');

  // Navegación
  const tabEnviar = document.getElementById('tab-enviar');
  const tabSeguimiento = document.getElementById('tab-seguimiento');
  const vistaEnviar = document.getElementById('vista-enviar');
  const vistaSeguimiento = document.getElementById('vista-seguimiento');

  // Formulario y confirmación
  const form = document.getElementById('buzon-form');
  const confirmScreen = document.getElementById('pantalla-confirmacion');
  const refBlock = document.getElementById('bloque-referencia');
  const codeEl = document.getElementById('codigo-envio');
  const copyRefBtn = document.getElementById('btn-copiar-ref');
  const copyFeedback = document.getElementById('copy-feedback');

  const keyBlock = document.getElementById('bloque-clave-respuesta');
  const keyEl = document.getElementById('clave-respuesta');
  const copyKeyBtn = document.getElementById('btn-copiar-clave');
  const copyKeyFeedback = document.getElementById('copy-key-feedback');

  const receiptBlock = document.getElementById('bloque-justificante');
  const receiptSubtitle = document.getElementById('receipt-subtitle');
  const downloadPdfBtn = document.getElementById('btn-descargar-pdf');
  const downloadZipBtn = document.getElementById('btn-descargar-zip');
  const receiptFeedback = document.getElementById('receipt-feedback');

  const goTrackBtn = document.getElementById('btn-ir-seguimiento');
  const bannerError = document.getElementById('form-error');
  const submitBtn = document.getElementById('btn-enviar');
  const newBtn = document.getElementById('btn-nuevo-envio');

  const sections = document.querySelectorAll('[data-section]');
  const authorBlock = document.getElementById('bloque-autor');
  const otherAporteBlock = document.getElementById('bloque-otro-aporte');
  const otherAporteCheck = document.getElementById('check-aportacion-otro');
  const otherAreaQuejaBlock = document.getElementById('bloque-otra-area-queja');
  const otherAreaOtrosBlock = document.getElementById('bloque-otra-area-otros');
  const alcanceSugerencia = document.getElementById('alcance-sugerencia');

  const archivoReqEl = document.getElementById('req-archivo');
  const archivoHelpEl = document.getElementById('help-archivo');

  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('archivo-justificacion');
  const fileInfo = document.getElementById('file-info');
  const fileNameEl = document.getElementById('file-name');
  const removeFileBtn = document.getElementById('btn-quitar-archivo');

  // Seguimiento
  const lookupForm = document.getElementById('lookup-form');
  const lookupInput = document.getElementById('lookup-id');
  const lookupBtn = document.getElementById('btn-buscar-ref');
  const lookupResult = document.getElementById('lookup-result');
  const refreshBoardBtn = document.getElementById('btn-refrescar-tablero');
  const filterCat = document.getElementById('filtro-categoria');
  const filterStatus = document.getElementById('filtro-estado');
  const filterText = document.getElementById('filtro-texto');
  const boardStatus = document.getElementById('tablero-estado');
  const boardList = document.getElementById('tablero-lista');

  let sessionToken = '';
  let googleInitDone = false;
  let googleRetryTimer = null;
  let googleRetryCount = 0;
  let authBusy = false;

  let selectedFile = null;
  let currentRefId = '';
  let currentReplyKey = '';
  let lastReceiptData = null;
  let logoPdfCache = null;
  let logoPdfPromise = null;
  let alcanceManuallySet = false;
  let publicItems = [];
  let boardLoadedOnce = false;

  function isConfigured() {
    return Boolean(APPS_SCRIPT_URL && !APPS_SCRIPT_URL.includes('PEGA_AQUI'));
  }

  // --- SESIÓN Y ACCESO CON GOOGLE ---

  function parseExpiryMs(value) {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value < 1e12 ? value * 1000 : value;
    }
    const parsed = Date.parse(String(value));
    return Number.isNaN(parsed) ? null : parsed;
  }

  function getStoredSession() {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.token !== 'string' || !parsed.token.trim()) {
        return null;
      }
      const expMs = parseExpiryMs(parsed.expiresAt);
      if (expMs !== null && Date.now() >= expMs) {
        localStorage.removeItem(SESSION_STORAGE_KEY);
        return null;
      }
      return {
        token: parsed.token.trim(),
        expiresAt: parsed.expiresAt || null
      };
    } catch {
      return null;
    }
  }

  function saveSession(token, expiresAt) {
    sessionToken = token;
    try {
      localStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({ token, expiresAt: expiresAt || null })
      );
    } catch {
      // Si el navegador bloquea localStorage, la sesión funciona igualmente en memoria
    }
  }

  function clearSession() {
    sessionToken = '';
    publicItems = [];
    boardLoadedOnce = false;
    lastReceiptData = null;
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignorar errores de almacenamiento
    }
  }

  function setAuthStatus(message) {
    authStatusEl.textContent = message || '';
    authStatusEl.hidden = !message;
  }

  function setAuthError(message) {
    authErrorEl.textContent = message || '';
    authErrorEl.hidden = !message;
  }

  function clearGoogleRetryTimer() {
    if (googleRetryTimer !== null) {
      clearTimeout(googleRetryTimer);
      googleRetryTimer = null;
    }
  }

  function renderGoogleButton() {
    if (!(window.google && window.google.accounts && window.google.accounts.id)) {
      return false;
    }

    if (!googleInitDone) {
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCredentialResponse,
        auto_select: false,
        cancel_on_tap_outside: true
      });
      googleInitDone = true;
    }

    googleBtnEl.textContent = '';
    const availableWidth = googleBtnWrap.clientWidth || 280;
    const width = Math.min(280, Math.max(200, Math.floor(availableWidth - 4)));

    window.google.accounts.id.renderButton(googleBtnEl, {
      theme: 'outline',
      size: 'large',
      type: 'standard',
      shape: 'pill',
      text: 'signin_with',
      logo_alignment: 'left',
      width
    });

    return true;
  }

  function ensureGoogleButtonWithRetry() {
    clearGoogleRetryTimer();
    googleRetryCount = 0;

    const tryRender = () => {
      if (renderGoogleButton()) {
        clearGoogleRetryTimer();
        return;
      }
      googleRetryCount += 1;
      if (googleRetryCount >= 24) {
        clearGoogleRetryTimer();
        setAuthError(
          'No se pudo cargar el botón de inicio de sesión de Google. Comprueba tu conexión o desactiva bloqueadores de anuncios / protección estricta para esta página y recarga.'
        );
        return;
      }
      googleRetryTimer = setTimeout(tryRender, 250);
    };

    tryRender();
  }

  function showLockedView(errorMessage) {
    authScreen.hidden = false;
    appContent.hidden = true;
    headerBar.hidden = true;
    googleBtnWrap.hidden = false;
    setAuthStatus('');
    setAuthError(errorMessage || '');
    ensureGoogleButtonWithRetry();
  }

  function showUnlockedView() {
    clearGoogleRetryTimer();
    authScreen.hidden = true;
    appContent.hidden = false;
    headerBar.hidden = false;
    setAuthStatus('');
    setAuthError('');
    loadLogoForPdf();

    if (window.location.hash === '#seguimiento') {
      switchView('seguimiento');
    } else {
      switchView('enviar');
    }
  }

  async function postApi(payload, options) {
    const opts = options || {};
    if (!isConfigured()) {
      throw new Error('Falta configurar APPS_SCRIPT_URL en app.js.');
    }

    const body = Object.assign({}, payload);
    if (!opts.skipAuth) {
      if (!sessionToken) {
        showLockedView('Tu sesión ha caducado. Inicia sesión con Google de nuevo.');
        throw new Error('Sesión no iniciada.');
      }
      body.sessionToken = sessionToken;
    }

    const response = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    });

    const rawText = await response.text();
    let data;
    try {
      data = JSON.parse(rawText);
    } catch {
      throw new Error(
        'El servidor no devolvió una respuesta JSON válida. Asegúrate de publicar una Nueva versión en Apps Script con acceso para «Cualquier persona».'
      );
    }

    if (data && data.authError) {
      clearSession();
      showLockedView(data.error || 'Tu sesión ha caducado. Inicia sesión con Google de nuevo.');
      throw new Error(data.error || 'Tu sesión ha caducado.');
    }

    if (!response.ok || !data || !data.ok) {
      throw new Error((data && data.error) || 'No se pudo completar la operación.');
    }

    return data;
  }

  async function handleGoogleCredentialResponse(response) {
    if (authBusy) return;
    if (!response || !response.credential) {
      setAuthError('Google no devolvió una credencial válida. Inténtalo de nuevo.');
      return;
    }

    authBusy = true;
    setAuthError('');
    setAuthStatus('Verificando tu acceso…');

    try {
      const data = await postApi(
        { action: 'google_login', idToken: response.credential },
        { skipAuth: true }
      );
      const token = data.sessionToken || '';
      if (!token) {
        throw new Error('El servidor no devolvió un token de sesión válido.');
      }
      saveSession(token, data.expiresAt || null);
      showUnlockedView();
    } catch (err) {
      setAuthStatus('');
      setAuthError(err.message || 'No se pudo verificar tu cuenta de Google.');
    } finally {
      authBusy = false;
    }
  }

  async function bootstrapAuth() {
    if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID.includes('PEGA_AQUI')) {
      showLockedView('Falta configurar GOOGLE_CLIENT_ID en app.js.');
      return;
    }

    const stored = getStoredSession();
    if (!stored) {
      showLockedView('');
      return;
    }

    sessionToken = stored.token;
    authScreen.hidden = false;
    appContent.hidden = true;
    headerBar.hidden = true;
    googleBtnWrap.hidden = true;
    setAuthError('');
    setAuthStatus('Comprobando sesión…');

    try {
      const data = await postApi({ action: 'check_session' });
      saveSession(sessionToken, data.expiresAt || stored.expiresAt);
      showUnlockedView();
    } catch (err) {
      if (sessionToken) {
        showLockedView(err.message || 'No se pudo comprobar tu sesión. Inicia sesión de nuevo.');
      }
    }
  }

  function handleLogout() {
    clearSession();
    lookupInput.value = '';
    lookupResult.textContent = '';
    lookupResult.hidden = true;
    filterCat.value = '';
    filterStatus.value = '';
    filterText.value = '';
    boardList.textContent = '';
    boardStatus.textContent = '';
    resetForm({ skipScroll: true });
    if (window.location.hash === '#seguimiento') {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    if (
      window.google &&
      window.google.accounts &&
      window.google.accounts.id &&
      typeof window.google.accounts.id.disableAutoSelect === 'function'
    ) {
      window.google.accounts.id.disableAutoSelect();
    }
    showLockedView('');
  }

  // --- NAVEGACIÓN ---

  function switchView(view) {
    const isTrack = view === 'seguimiento';
    vistaEnviar.hidden = isTrack;
    vistaSeguimiento.hidden = !isTrack;
    tabEnviar.classList.toggle('is-active', !isTrack);
    tabSeguimiento.classList.toggle('is-active', isTrack);
    tabEnviar.setAttribute('aria-selected', String(!isTrack));
    tabSeguimiento.setAttribute('aria-selected', String(isTrack));

    if (isTrack) {
      if (window.location.hash !== '#seguimiento') {
        history.replaceState(null, '', '#seguimiento');
      }
      loadPublicBoard();
    } else if (window.location.hash === '#seguimiento') {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }

  function renderAreas(containerId, inputName, list) {
    const container = document.getElementById(containerId);
    const fragment = document.createDocumentFragment();

    list.forEach((area) => {
      const label = document.createElement('label');
      label.className = 'option-card';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.name = inputName;
      checkbox.value = area;

      const text = document.createElement('span');
      text.textContent = area;

      label.appendChild(checkbox);
      label.appendChild(text);
      fragment.appendChild(label);
    });

    container.appendChild(fragment);
  }

  function getRadioValue(name) {
    const checked = form.querySelector(`input[name="${name}"]:checked`);
    return checked ? checked.value : '';
  }

  function getCheckedValues(name) {
    return Array.from(form.querySelectorAll(`input[name="${name}"]:checked`)).map(
      (input) => input.value
    );
  }

  function getTextValue(id) {
    const el = document.getElementById(id);
    return el ? el.value.trim() : '';
  }

  function isOnlyAttachmentReference(text) {
    const normalized = String(text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[«»"'.,;:!?()]/g, '')
      .trim();
    if (!normalized) return true;
    return /^(esta\s+)?(en\s+)?(el\s+|un\s+|la\s+)?(documento|archivo|pdf|presentacion|dossier|enlace|link|adjunto)\s*(adjunto|subido|abajo)?$|^adjunto$|^ver\s+(el\s+|la\s+)?(documento|archivo|pdf|presentacion|dossier|adjunto|enlace|link)$/.test(normalized);
  }

  function setFieldError(fieldKey, message) {
    const group = form.querySelector(`[data-field="${fieldKey}"]`);
    const errorEl = form.querySelector(`[data-error="${fieldKey}"]`);
    if (group) group.classList.toggle('is-invalid', Boolean(message));
    if (errorEl) errorEl.textContent = message || '';
  }

  function clearFileRequiredError() {
    const errorEl = form.querySelector('[data-error="archivo"]');
    if (errorEl && errorEl.textContent.startsWith('Obligatorio si')) {
      setFieldError('archivo', '');
    }
  }

  function clearAllErrors() {
    form.querySelectorAll('.field-error').forEach((el) => {
      el.textContent = '';
    });
    form.querySelectorAll('.is-invalid').forEach((el) => {
      el.classList.remove('is-invalid');
    });
    bannerError.textContent = '';
    bannerError.hidden = true;
  }

  function showBannerError(message) {
    bannerError.textContent = message;
    bannerError.hidden = false;
  }

  function isValidHttpUrl(value) {
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function updateArchivoRequirement() {
    const categoria = getRadioValue('categoria');
    const rule = OPTIONAL_WITH_FILE_RULES[categoria];
    const hasValidLink = isValidHttpUrl(getTextValue('enlace-externo'));

    const needsFileOrLink = Boolean(
      rule &&
      isOnlyAttachmentReference(getTextValue(rule.inputId)) &&
      !hasValidLink
    );

    archivoReqEl.hidden = !needsFileOrLink;
    archivoHelpEl.textContent = needsFileOrLink
      ? `Obligatorio si dejas «${rule.label}» vacío (también puedes añadir un enlace externo abajo). PDF, imágenes o documentos, máx. 10 MB.`
      : BASE_ARCHIVO_HELP;

    if (!needsFileOrLink || selectedFile) {
      if (rule) setFieldError(rule.fieldKey, '');
      clearFileRequiredError();
    }
  }

  function updateVisibility() {
    const categoria = getRadioValue('categoria');
    const visibilidad = getRadioValue('visibilidad');
    const areasQueja = getCheckedValues('areasQueja');
    const areasOtros = getCheckedValues('areasOtros');

    sections.forEach((section) => {
      section.hidden = section.dataset.section !== categoria;
    });

    authorBlock.hidden = visibilidad !== 'Visible (con nombre)';
    otherAporteBlock.hidden = !(
      categoria === 'Sugerencia de empresa patrocinadora' &&
      otherAporteCheck.checked
    );
    otherAreaQuejaBlock.hidden = !(
      categoria === 'Queja o mejora interna' &&
      areasQueja.includes('Otro')
    );
    otherAreaOtrosBlock.hidden = !(
      categoria === 'Otros' &&
      areasOtros.includes('Otro')
    );
    alcanceSugerencia.hidden = categoria !== 'Queja o mejora interna';

    updateArchivoRequirement();
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function validateFileObject(file) {
    if (!file) return '';
    const parts = file.name.split('.');
    const ext = parts.length > 1 ? parts.pop().toLowerCase() : '';

    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return 'Formato no permitido. Usa PDF, imagen o documento (DOCX, ODT, TXT, PPTX, XLSX).';
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return 'El archivo supera el límite de 10 MB. Sube el archivo a una nube y usa el campo de enlace externo.';
    }
    return '';
  }

  function clearSelectedFile() {
    selectedFile = null;
    fileInput.value = '';
    fileInfo.hidden = true;
    fileNameEl.textContent = '';
  }

  function handleFileSelection(file) {
    setFieldError('archivo', '');
    if (!file) {
      clearSelectedFile();
      return;
    }

    const errMsg = validateFileObject(file);
    if (errMsg) {
      clearSelectedFile();
      setFieldError('archivo', errMsg);
      return;
    }

    selectedFile = file;
    fileNameEl.textContent = `${file.name} (${formatBytes(file.size)})`;
    fileInfo.hidden = false;

    const rule = OPTIONAL_WITH_FILE_RULES[getRadioValue('categoria')];
    if (rule) setFieldError(rule.fieldKey, '');
  }

  function fileToBase64Payload(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const commaIndex = result.indexOf(',');
        resolve({
          nombre: file.name,
          mimeType: file.type || 'application/octet-stream',
          base64: commaIndex >= 0 ? result.slice(commaIndex + 1) : result
        });
      };
      reader.onerror = () => reject(new Error('No se pudo leer el archivo adjunto.'));
      reader.readAsDataURL(file);
    });
  }

  async function computeSha256Hex(uint8Array) {
    if (window.crypto && window.crypto.subtle && typeof window.crypto.subtle.digest === 'function') {
      try {
        const hashBuffer = await window.crypto.subtle.digest('SHA-256', uint8Array);
        return Array.from(new Uint8Array(hashBuffer))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      } catch {
        return '';
      }
    }
    return '';
  }

  // --- GENERADORES LOCALES DE JUSTIFICANTE HÍBRIDO (PDF + ZIP SIN LIBRERÍAS EXTERNAS) ---

  const WINANSI_SPECIAL_MAP = {
    0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85,
    0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A,
    0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92,
    0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
    0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C,
    0x017E: 0x9E, 0x0178: 0x9F
  };

  function toWinAnsiBytes(str) {
    const out = [];
    const input = String(str || '');
    for (let i = 0; i < input.length; i += 1) {
      const code = input.charCodeAt(i);
      if ((code >= 0x20 && code <= 0x7E) || (code >= 0xA0 && code <= 0xFF)) {
        out.push(code);
      } else if (WINANSI_SPECIAL_MAP[code] !== undefined) {
        out.push(WINANSI_SPECIAL_MAP[code]);
      } else if (code === 0x09) {
        out.push(0x20);
      } else if (code === 0x0D || code === 0x0A) {
        // Ignorar saltos de línea dentro de una línea ya dividida
      } else {
        out.push(0x3F); // '?'
      }
    }
    return out;
  }

  function pdfHex(str) {
    const bytes = toWinAnsiBytes(str);
    let hex = '<';
    for (let i = 0; i < bytes.length; i += 1) {
      hex += bytes[i].toString(16).toUpperCase().padStart(2, '0');
    }
    hex += '>';
    return hex;
  }

  function estimatePdfTextWidth(text, fontSize, fontKey) {
    const s = String(text || '');
    if (fontKey === 'F3') {
      return s.length * fontSize * 0.61;
    }
    const boldFactor = fontKey === 'F2' ? 1.07 : 1.0;
    let width = 0;
    for (let i = 0; i < s.length; i += 1) {
      const ch = s[i];
      if ('iljtI.,:;!\'|()[] '.includes(ch)) width += 0.29;
      else if ('fkr'.includes(ch)) width += 0.36;
      else if ('mwMW@%'.includes(ch)) width += 0.84;
      else if (ch >= 'A' && ch <= 'Z') width += 0.69;
      else if (ch >= '0' && ch <= '9') width += 0.56;
      else if ('—–…«»€'.includes(ch)) width += 0.72;
      else width += 0.53;
    }
    return width * fontSize * boldFactor * 1.02;
  }

  function wrapPdfText(text, maxWidth, fontSize, fontKey) {
    const lines = [];
    const normalized = String(text || '').replace(/\r\n?/g, '\n');
    const paragraphs = normalized.split('\n');

    paragraphs.forEach((rawPara) => {
      const para = rawPara.replace(/\t/g, '  ').trimEnd();
      if (!para.trim()) {
        lines.push('');
        return;
      }
      const words = para.split(/\s+/);
      let current = '';

      words.forEach((word) => {
        if (!word) return;
        const candidate = current ? `${current} ${word}` : word;
        if (estimatePdfTextWidth(candidate, fontSize, fontKey) <= maxWidth) {
          current = candidate;
          return;
        }
        if (current) {
          lines.push(current);
          current = '';
        }
        if (estimatePdfTextWidth(word, fontSize, fontKey) <= maxWidth) {
          current = word;
          return;
        }
        // Corte seguro por carácter para URLs o huellas SHA-256 muy largas
        let chunk = '';
        for (let i = 0; i < word.length; i += 1) {
          const next = chunk + word[i];
          if (chunk && estimatePdfTextWidth(next, fontSize, fontKey) > maxWidth) {
            lines.push(chunk);
            chunk = word[i];
          } else {
            chunk = next;
          }
        }
        current = chunk;
      });

      if (current) lines.push(current);
    });

    return lines.length > 0 ? lines : [''];
  }

  function concatUint8Arrays(chunks) {
    let total = 0;
    for (let i = 0; i < chunks.length; i += 1) total += chunks[i].length;
    const merged = new Uint8Array(total);
    let offset = 0;
    for (let i = 0; i < chunks.length; i += 1) {
      merged.set(chunks[i], offset);
      offset += chunks[i].length;
    }
    return merged;
  }

  function asciiBytes(str) {
    const arr = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i += 1) {
      arr[i] = str.charCodeAt(i) & 0xFF;
    }
    return arr;
  }

  function formatLocalTimestamp(dateObj) {
    const d = dateObj || new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function sanitizeFilenamePart(name) {
    const cleaned = String(name || 'archivo')
      .replace(/[\\/:*?"<>|\x00-\x1F]+/g, '_')
      .replace(/\.{2,}/g, '.')
      .trim();
    return cleaned.slice(0, 80) || 'archivo';
  }

  const TEAM_LOGO_URL = 'logo.png';
  const PDF_LOGO_MAX_PX_W = 528;
  const PDF_LOGO_MAX_PX_H = 224;

  async function tryFlateCompress(bytes) {
    if (typeof CompressionStream !== 'function') return null;
    try {
      const cs = new CompressionStream('deflate');
      const writer = cs.writable.getWriter();
      const readPromise = new Response(cs.readable).arrayBuffer();
      const writePromise = writer.write(bytes).then(() => writer.close());
      const [compressedBuf] = await Promise.all([readPromise, writePromise]);
      return new Uint8Array(compressedBuf);
    } catch {
      return null;
    }
  }

  function loadImageFromUrl(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('No se pudo cargar logo.png'));
      img.src = url;
    });
  }

  async function getLogoImageSource() {
    try {
      const res = await fetch(TEAM_LOGO_URL);
      if (res.ok) {
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        try {
          const img = await loadImageFromUrl(objectUrl);
          return { img, objectUrl };
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          throw err;
        }
      }
    } catch {
      // Alternativa: usar el elemento <img> ya cargado en la página
    }

    const domLogo = document.querySelector('.team-logo');
    if (domLogo && domLogo.complete && domLogo.naturalWidth > 0) {
      return { img: domLogo, objectUrl: '' };
    }
    return null;
  }

  async function buildLogoPdfImage() {
    const source = await getLogoImageSource();
    if (!source) return null;

    try {
      const img = source.img;
      const natW = img.naturalWidth || img.width;
      const natH = img.naturalHeight || img.height;
      if (!natW || !natH) return null;

      const scale = Math.min(1, PDF_LOGO_MAX_PX_W / natW, PDF_LOGO_MAX_PX_H / natH);
      const width = Math.max(1, Math.round(natW * scale));
      const height = Math.max(1, Math.round(natH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      // Fondo blanco acorde a la insignia de la cabecera para conservar los colores originales
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      let rgba;
      try {
        rgba = ctx.getImageData(0, 0, width, height).data;
      } catch {
        // Si se abre en local con file:// y el navegador bloquea la lectura del canvas
        return null;
      }

      const rgb = new Uint8Array(width * height * 3);
      for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
        rgb[j] = rgba[i];
        rgb[j + 1] = rgba[i + 1];
        rgb[j + 2] = rgba[i + 2];
      }

      const compressed = await tryFlateCompress(rgb);
      return {
        width,
        height,
        data: compressed || rgb,
        compressed: Boolean(compressed)
      };
    } finally {
      if (source.objectUrl) {
        URL.revokeObjectURL(source.objectUrl);
      }
    }
  }

  function loadLogoForPdf() {
    if (logoPdfCache) return Promise.resolve(logoPdfCache);
    if (logoPdfPromise) return logoPdfPromise;

    logoPdfPromise = buildLogoPdfImage()
      .then((result) => {
        if (result) logoPdfCache = result;
        return result;
      })
      .catch(() => null)
      .finally(() => {
        logoPdfPromise = null;
      });

    return logoPdfPromise;
  }

  function buildReceiptPdfBytes(receipt, logoImg) {
    const pageW = 595.28;
    const pageH = 841.89;
    const marginX = 44;
    const contentW = pageW - marginX * 2;
    const bottomLimit = 56;
    const hasLogo = Boolean(logoImg && logoImg.data && logoImg.width > 0 && logoImg.height > 0);

    const pages = [];
    let ops = [];
    let y = pageH - 44;

    const fNum = (n) => n.toFixed(2);

    const roundedRectPath = (x, rectY, w, h, r) => {
      const k = 0.55228475 * r;
      return [
        `${fNum(x + r)} ${fNum(rectY)} m`,
        `${fNum(x + w - r)} ${fNum(rectY)} l`,
        `${fNum(x + w - r + k)} ${fNum(rectY)} ${fNum(x + w)} ${fNum(rectY + r - k)} ${fNum(x + w)} ${fNum(rectY + r)} c`,
        `${fNum(x + w)} ${fNum(rectY + h - r)} l`,
        `${fNum(x + w)} ${fNum(rectY + h - r + k)} ${fNum(x + w - r + k)} ${fNum(rectY + h)} ${fNum(x + w - r)} ${fNum(rectY + h)} c`,
        `${fNum(x + r)} ${fNum(rectY + h)} l`,
        `${fNum(x + r - k)} ${fNum(rectY + h)} ${fNum(x)} ${fNum(rectY + h - r + k)} ${fNum(x)} ${fNum(rectY + h - r)} c`,
        `${fNum(x)} ${fNum(rectY + r)} l`,
        `${fNum(x)} ${fNum(rectY + r - k)} ${fNum(x + r - k)} ${fNum(rectY)} ${fNum(x + r)} ${fNum(rectY)} c`,
        'h'
      ].join(' ');
    };

    const drawHeaderBar = (isFirstPage) => {
      if (isFirstPage) {
        ops.push('q');
        ops.push('0.502 0 0.502 rg');
        ops.push(`0 ${fNum(pageH - 86)} ${fNum(pageW)} 86 re f`);
        ops.push('0 0.624 0.890 rg');
        ops.push(`0 ${fNum(pageH - 90)} ${fNum(pageW)} 4 re f`);

        let textMaxW = contentW;
        if (hasLogo) {
          const maxLogoH = 54;
          const maxLogoW = 132;
          const padX = 6;
          const padY = 5;
          const scale = Math.min(maxLogoW / logoImg.width, maxLogoH / logoImg.height);
          const drawW = logoImg.width * scale;
          const drawH = logoImg.height * scale;
          const badgeW = drawW + padX * 2;
          const badgeH = drawH + padY * 2;
          const badgeX = pageW - marginX - badgeW;
          const badgeY = (pageH - 86) + (86 - badgeH) / 2;

          ops.push('1 1 1 rg');
          ops.push(`${roundedRectPath(badgeX, badgeY, badgeW, badgeH, 7)} f`);
          ops.push(`q ${fNum(drawW)} 0 0 ${fNum(drawH)} ${fNum(badgeX + padX)} ${fNum(badgeY + padY)} cm /Im1 Do Q`);
          textMaxW = badgeX - marginX - 16;
        }

        const titleLines = wrapPdfText(receipt.title, textMaxW, 17, 'F2');
        const subtitleLines = wrapPdfText(receipt.subtitle, textMaxW, 9.5, 'F1');

        ops.push('1 1 1 rg');
        if (titleLines.length === 1 && subtitleLines.length === 1) {
          ops.push(`BT /F2 17 Tf ${fNum(marginX)} ${fNum(pageH - 40)} Td ${pdfHex(titleLines[0])} Tj ET`);
          ops.push(`BT /F1 9.5 Tf ${fNum(marginX)} ${fNum(pageH - 60)} Td ${pdfHex(subtitleLines[0])} Tj ET`);
        } else {
          let ty = pageH - 32;
          titleLines.slice(0, 2).forEach((line) => {
            ops.push(`BT /F2 15.5 Tf ${fNum(marginX)} ${fNum(ty)} Td ${pdfHex(line)} Tj ET`);
            ty -= 18;
          });
          let sy = ty - 2;
          subtitleLines.slice(0, 2).forEach((line) => {
            ops.push(`BT /F1 9 Tf ${fNum(marginX)} ${fNum(sy)} Td ${pdfHex(line)} Tj ET`);
            sy -= 11;
          });
        }
        ops.push('Q');
        y = pageH - 110;
      } else {
        ops.push('q');
        ops.push('0.502 0 0.502 rg');
        ops.push(`0 ${fNum(pageH - 36)} ${fNum(pageW)} 36 re f`);
        ops.push('0 0.624 0.890 rg');
        ops.push(`0 ${fNum(pageH - 39)} ${fNum(pageW)} 3 re f`);

        let headerTextMaxW = contentW;
        if (hasLogo) {
          const maxMiniH = 22;
          const maxMiniW = 84;
          const padX = 4;
          const padY = 3;
          const scale = Math.min(maxMiniW / logoImg.width, maxMiniH / logoImg.height);
          const drawW = logoImg.width * scale;
          const drawH = logoImg.height * scale;
          const badgeW = drawW + padX * 2;
          const badgeH = drawH + padY * 2;
          const badgeX = pageW - marginX - badgeW;
          const badgeY = (pageH - 36) + (36 - badgeH) / 2;

          ops.push('1 1 1 rg');
          ops.push(`${roundedRectPath(badgeX, badgeY, badgeW, badgeH, 4)} f`);
          ops.push(`q ${fNum(drawW)} 0 0 ${fNum(drawH)} ${fNum(badgeX + padX)} ${fNum(badgeY + padY)} cm /Im1 Do Q`);
          headerTextMaxW = badgeX - marginX - 12;
        }

        const miniTitle = wrapPdfText(`${receipt.title} · ${receipt.id}`, headerTextMaxW, 10, 'F2')[0];
        ops.push('1 1 1 rg');
        ops.push(`BT /F2 10 Tf ${fNum(marginX)} ${fNum(pageH - 23)} Td ${pdfHex(miniTitle)} Tj ET`);
        ops.push('Q');
        y = pageH - 60;
      }
    };

    const startPage = (isFirstPage) => {
      if (ops.length > 0) pages.push(ops);
      ops = [];
      drawHeaderBar(isFirstPage);
    };

    const ensureSpace = (needed) => {
      if (y - needed < bottomLimit) {
        startPage(false);
      }
    };

    const drawSectionHeading = (label) => {
      ensureSpace(30);
      y -= 6;
      ops.push('q');
      ops.push('0.502 0 0.502 rg');
      ops.push(`BT /F2 11 Tf ${fNum(marginX)} ${fNum(y)} Td ${pdfHex(label)} Tj ET`);
      y -= 6;
      ops.push('0.780 0.467 0.780 RG 0.8 w');
      ops.push(`${fNum(marginX)} ${fNum(y)} m ${fNum(pageW - marginX)} ${fNum(y)} l S`);
      ops.push('Q');
      y -= 14;
    };

    const drawKeyValueRowsBox = (rows, fillRgb, strokeRgb) => {
      const innerPadX = 12;
      const innerPadY = 10;
      const labelW = 148;
      const valW = contentW - innerPadX * 2 - labelW - 8;
      const prepared = [];
      let boxH = innerPadY * 2;

      rows.forEach((row) => {
        const fontKey = row.mono ? 'F3' : 'F1';
        const fontSize = row.mono ? 8.8 : 9.3;
        const lineH = row.mono ? 12 : 12.8;
        const valLines = wrapPdfText(row.value, valW, fontSize, fontKey);
        const rowH = Math.max(lineH, valLines.length * lineH) + 4;
        prepared.push({ label: row.label, valLines, fontKey, fontSize, lineH, rowH });
        boxH += rowH;
      });

      ensureSpace(boxH + 10);
      const boxBottom = y - boxH;

      ops.push('q');
      ops.push(`${fillRgb} rg ${strokeRgb} RG 0.8 w`);
      ops.push(`${fNum(marginX)} ${fNum(boxBottom)} ${fNum(contentW)} ${fNum(boxH)} re B`);

      let rowY = y - innerPadY - 9;
      prepared.forEach((p) => {
        ops.push('0.388 0 0.388 rg');
        ops.push(`BT /F2 8.8 Tf ${fNum(marginX + innerPadX)} ${fNum(rowY)} Td ${pdfHex(p.label)} Tj ET`);

        ops.push('0 0 0 rg');
        let ly = rowY;
        p.valLines.forEach((line) => {
          ops.push(`BT /${p.fontKey} ${p.fontSize} Tf ${fNum(marginX + innerPadX + labelW + 8)} ${fNum(ly)} Td ${pdfHex(line)} Tj ET`);
          ly -= p.lineH;
        });
        rowY -= p.rowH;
      });

      ops.push('Q');
      y = boxBottom - 12;
    };

    const drawHighlightKeyBox = (label, code, noteText) => {
      const innerPadX = 12;
      const noteLines = wrapPdfText(noteText, contentW - innerPadX * 2, 8.4, 'F1');
      const boxH = 12 + 14 + 22 + noteLines.length * 11 + 8;
      ensureSpace(boxH + 10);

      const boxBottom = y - boxH;
      ops.push('q');
      ops.push('0.996 0.953 0.780 rg 0.961 0.620 0.043 RG 1 w');
      ops.push(`${fNum(marginX)} ${fNum(boxBottom)} ${fNum(contentW)} ${fNum(boxH)} re B`);

      ops.push('0.573 0.251 0.055 rg');
      ops.push(`BT /F2 8.5 Tf ${fNum(marginX + innerPadX)} ${fNum(y - 16)} Td ${pdfHex(label)} Tj ET`);

      ops.push('0 0 0 rg');
      ops.push(`BT /F3 13 Tf ${fNum(marginX + innerPadX)} ${fNum(y - 34)} Td ${pdfHex(code)} Tj ET`);

      ops.push('0.471 0.208 0.059 rg');
      let ny = y - 50;
      noteLines.forEach((line) => {
        ops.push(`BT /F1 8.4 Tf ${fNum(marginX + innerPadX)} ${fNum(ny)} Td ${pdfHex(line)} Tj ET`);
        ny -= 11;
      });

      ops.push('Q');
      y = boxBottom - 14;
    };

    const drawLabeledField = (label, value, isMono) => {
      const fontKey = isMono ? 'F3' : 'F1';
      const fontSize = isMono ? 8.3 : 9.4;
      const lineH = isMono ? 11.5 : 13;
      const lines = wrapPdfText(value, contentW, fontSize, fontKey);

      ensureSpace(16 + lineH);
      ops.push('q');
      ops.push('0.353 0.275 0.349 rg');
      ops.push(`BT /F2 8.6 Tf ${fNum(marginX)} ${fNum(y)} Td ${pdfHex(label)} Tj ET`);
      ops.push('Q');
      y -= 13;

      lines.forEach((line) => {
        ensureSpace(lineH + 2);
        if (line === '') {
          y -= lineH * 0.6;
          return;
        }
        ops.push('q');
        ops.push('0 0 0 rg');
        ops.push(`BT /${fontKey} ${fontSize} Tf ${fNum(marginX)} ${fNum(y)} Td ${pdfHex(line)} Tj ET`);
        ops.push('Q');
        y -= lineH;
      });

      y -= 9;
    };

    // Construcción del contenido
    startPage(true);

    drawKeyValueRowsBox(receipt.metaRows, '0.988 0.929 0.980', '0.890 0.761 0.878');

    if (receipt.replyKey) {
      drawHighlightKeyBox(
        'CLAVE PRIVADA DEL AUTOR (SOLO PARA RESPONDER O ACTUALIZAR)',
        receipt.replyKey,
        'Guárdala en privado: no se envía por correo ni se puede recuperar si la pierdes. Solo con esta clave podrás añadir aclaraciones o archivos corregidos en la pestaña Seguimiento.'
      );
    }

    drawSectionHeading(receipt.detailsHeading || 'Contenido registrado');
    receipt.fields.forEach((f) => {
      drawLabeledField(f.label, f.value, Boolean(f.mono));
    });

    drawSectionHeading('Archivo adjunto y enlace externo');
    if (receipt.file) {
      drawLabeledField('Nombre del archivo', `${receipt.file.name} (${formatBytes(receipt.file.size)})`, false);
      if (receipt.fileSha256) {
        drawLabeledField('Huella verificable SHA-256', receipt.fileSha256, true);
      } else {
        drawLabeledField('Huella verificable SHA-256', 'No disponible en este navegador.', false);
      }
      if (receipt.fileHashNote) {
        drawLabeledField('Verificación local / servidor', receipt.fileHashNote, false);
      }
    } else {
      drawLabeledField('Archivo adjunto', 'No se adjuntó ningún archivo.', false);
    }

    if (receipt.externalLink) {
      drawLabeledField(
        'Enlace externo de respaldo',
        `${receipt.externalLink}\n(Nota: en el justificante se conserva la dirección URL, no una copia del contenido externo.)`,
        false
      );
    } else {
      drawLabeledField('Enlace externo de respaldo', 'No se indicó ningún enlace externo.', false);
    }

    drawSectionHeading('Nota de privacidad y verificación');
    const privacyNote = receipt.file
      ? 'Este PDF se ha generado localmente en tu navegador sin guardar copias extra en Drive ni incluir tu correo de inicio de sesión de Google. Si descargaste también el archivo .ZIP, puedes comprobar que el adjunto no ha sido alterado calculando su SHA-256 (Linux: sha256sum <archivo>; macOS: shasum -a 256 <archivo>; Windows PowerShell: Get-FileHash <archivo> -Algorithm SHA256) y comparándolo con la huella de este PDF.'
      : 'Este PDF se ha generado localmente en tu navegador sin guardar copias extra en Drive ni incluir tu correo de inicio de sesión de Google.';
    wrapPdfText(privacyNote, contentW, 8.2, 'F1').forEach((line) => {
      ensureSpace(12);
      ops.push('q');
      ops.push('0.431 0.345 0.427 rg');
      ops.push(`BT /F1 8.2 Tf ${fNum(marginX)} ${fNum(y)} Td ${pdfHex(line)} Tj ET`);
      ops.push('Q');
      y -= 11;
    });

    if (ops.length > 0) pages.push(ops);

    // Añadir pie de página con numeración exacta X de Y
    const totalPages = pages.length;
    pages.forEach((pageOps, idx) => {
      pageOps.push('q');
      pageOps.push('0.890 0.761 0.878 RG 0.6 w');
      pageOps.push(`${fNum(marginX)} 38 m ${fNum(pageW - marginX)} 38 l S`);
      pageOps.push('0.431 0.345 0.427 rg');
      const footerLeft = `Justificante local · Buzón de sugerencias y quejas · ${receipt.id}`;
      const footerRight = `Página ${idx + 1} de ${totalPages}`;
      pageOps.push(`BT /F1 7.8 Tf ${fNum(marginX)} 26 Td ${pdfHex(footerLeft)} Tj ET`);
      const rightW = estimatePdfTextWidth(footerRight, 7.8, 'F1');
      pageOps.push(`BT /F1 7.8 Tf ${fNum(pageW - marginX - rightW)} 26 Td ${pdfHex(footerRight)} Tj ET`);
      pageOps.push('Q');
    });

    // Empaquetado binario PDF 1.4 exacto
    // Obj 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold, 5: F3 Courier, (6: Im1 si hay logo)
    const objBodies = [
      null, // índice 0 reservado
      asciiBytes('<< /Type /Catalog /Pages 2 0 R >>'),
      null, // se rellena cuando sepamos los IDs de las páginas
      asciiBytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'),
      asciiBytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'),
      asciiBytes('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>')
    ];

    let imageResPart = '';
    if (hasLogo) {
      const imgObjId = objBodies.length;
      const filterPart = logoImg.compressed ? '/Filter /FlateDecode ' : '';
      const imgHeader =
        `<< /Type /XObject /Subtype /Image /Width ${logoImg.width} /Height ${logoImg.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 ${filterPart}/Length ${logoImg.data.length} >>\nstream\n`;
      objBodies.push(
        concatUint8Arrays([
          asciiBytes(imgHeader),
          logoImg.data,
          asciiBytes('\nendstream')
        ])
      );
      imageResPart = ` /XObject << /Im1 ${imgObjId} 0 R >>`;
    }

    const pageIds = [];
    pages.forEach((pageOps) => {
      const pageObjId = objBodies.length;
      const contentObjId = pageObjId + 1;
      pageIds.push(`${pageObjId} 0 R`);

      const streamBytes = asciiBytes(pageOps.join('\n'));
      objBodies.push(
        asciiBytes(
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${fNum(pageW)} ${fNum(pageH)}] ` +
          `/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >>${imageResPart} >> /Contents ${contentObjId} 0 R >>`
        )
      );
      objBodies.push(
        concatUint8Arrays([
          asciiBytes(`<< /Length ${streamBytes.length} >>\nstream\n`),
          streamBytes,
          asciiBytes('\nendstream')
        ])
      );
    });

    objBodies[2] = asciiBytes(`<< /Type /Pages /Kids [${pageIds.join(' ')}] /Count ${pages.length} >>`);

    const parts = [new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x34, 0x0A, 0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A])];
    let currentOffset = parts[0].length;
    const offsets = [0];

    for (let i = 1; i < objBodies.length; i += 1) {
      offsets.push(currentOffset);
      const header = asciiBytes(`${i} 0 obj\n`);
      const footer = asciiBytes('\nendobj\n');
      parts.push(header, objBodies[i], footer);
      currentOffset += header.length + objBodies[i].length + footer.length;
    }

    const xrefOffset = currentOffset;
    const xrefLines = [`xref\n0 ${objBodies.length}\n`, '0000000000 65535 f \n'];
    for (let i = 1; i < objBodies.length; i += 1) {
      xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    xrefLines.push(`trailer\n<< /Size ${objBodies.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);
    parts.push(asciiBytes(xrefLines.join('')));

    return concatUint8Arrays(parts);
  }

  // CRC-32 estándar para archivos .ZIP
  const CRC32_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  function computeCrc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i += 1) {
      crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function buildZipBytes(entries) {
    const encoder = new TextEncoder();
    const now = new Date();
    const dosTime = ((now.getHours() & 0x1F) << 11) | ((now.getMinutes() & 0x3F) << 5) | (Math.floor(now.getSeconds() / 2) & 0x1F);
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7F) << 9) | (((now.getMonth() + 1) & 0x0F) << 5) | (now.getDate() & 0x1F);

    const localChunks = [];
    const centralChunks = [];
    let offset = 0;

    entries.forEach((entry) => {
      const nameBytes = encoder.encode(entry.name);
      const data = entry.data;
      const crc = computeCrc32(data);
      const size = data.length;

      const lfh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lfh.buffer);
      lv.setUint32(0, 0x04034B50, true); // PK\x03\x04
      lv.setUint16(4, 20, true);         // version needed
      lv.setUint16(6, 0x0800, true);     // UTF-8 filename flag
      lv.setUint16(8, 0, true);          // STORE (sin compresión)
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lfh.set(nameBytes, 30);

      localChunks.push(lfh, data);

      const cdh = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cdh.buffer);
      cv.setUint32(0, 0x02014B50, true); // PK\x01\x02
      cv.setUint16(4, 20, true);         // version made by
      cv.setUint16(6, 20, true);         // version needed
      cv.setUint16(8, 0x0800, true);     // UTF-8 filename flag
      cv.setUint16(10, 0, true);         // STORE
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cdh.set(nameBytes, 46);

      centralChunks.push(cdh);
      offset += lfh.length + size;
    });

    const centralBytes = concatUint8Arrays(centralChunks);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054B50, true); // PK\x05\x06
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralBytes.length, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return concatUint8Arrays([...localChunks, centralBytes, eocd]);
  }

  function buildVerificationTxt(receipt) {
    const lines = [
      'BUZÓN DE SUGERENCIAS Y QUEJAS — RESUMEN DE VERIFICACIÓN',
      '=======================================================',
      '',
      `Código de seguimiento: ${receipt.id}`,
      `Fecha de registro:     ${receipt.fecha}`
    ];
    if (receipt.replyKey) {
      lines.push(`Clave privada autor:   ${receipt.replyKey}`);
    }
    lines.push(
      '',
      'ARCHIVO ADJUNTO',
      '---------------',
      `Archivo incluido:      ${receipt.zipAttachmentName || receipt.file.name}`,
      `Tamaño original:       ${receipt.file.size} bytes (${formatBytes(receipt.file.size)})`,
      `Huella SHA-256:        ${receipt.fileSha256 || 'No disponible'}`,
      '',
      'CÓMO COMPROBAR LA INTEGRIDAD',
      '----------------------------',
      'Linux:              sha256sum "' + (receipt.zipAttachmentName || receipt.file.name) + '"',
      'macOS:              shasum -a 256 "' + (receipt.zipAttachmentName || receipt.file.name) + '"',
      'Windows PowerShell: Get-FileHash "' + (receipt.zipAttachmentName || receipt.file.name) + '" -Algorithm SHA256',
      '',
      'Si la huella coincide con la indicada arriba y en el PDF, el archivo es idéntico al enviado.'
    );
    return lines.join('\n') + '\n';
  }

  function triggerBlobDownload(bytes, mimeType, filename) {
    const blob = new Blob([bytes], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function setReceiptFeedbackMsg(el, message, isError) {
    if (!el) return;
    el.textContent = message || '';
    el.classList.toggle('is-error', Boolean(isError));
    el.hidden = !message;
  }

  async function downloadReceiptPdf(receipt, feedbackEl) {
    if (!receipt) return;
    try {
      const logoImg = await loadLogoForPdf();
      const pdfBytes = buildReceiptPdfBytes(receipt, logoImg);
      const fileName = `${receipt.filePrefix || 'justificante'}_${receipt.id}.pdf`;
      triggerBlobDownload(pdfBytes, 'application/pdf', fileName);
      setReceiptFeedbackMsg(feedbackEl, `Justificante descargado: ${fileName}`, false);
    } catch (err) {
      setReceiptFeedbackMsg(feedbackEl, err.message || 'No se pudo generar el PDF.', true);
    }
  }

  async function downloadReceiptZip(receipt, feedbackEl) {
    if (!receipt || !receipt.file || !receipt.file.bytes) return;
    try {
      const encoder = new TextEncoder();
      const logoImg = await loadLogoForPdf();
      const pdfBytes = buildReceiptPdfBytes(receipt, logoImg);
      const pdfName = `${receipt.filePrefix || 'justificante'}_${receipt.id}.pdf`;
      const safeAdjName = `adjunto_${sanitizeFilenamePart(receipt.file.name)}`;
      const receiptWithZipName = Object.assign({}, receipt, { zipAttachmentName: safeAdjName });
      const txtBytes = encoder.encode(buildVerificationTxt(receiptWithZipName));

      const zipBytes = buildZipBytes([
        { name: pdfName, data: pdfBytes },
        { name: safeAdjName, data: receipt.file.bytes },
        { name: 'verificacion_sha256.txt', data: txtBytes }
      ]);

      const zipName = `${receipt.zipPrefix || 'copia'}_${receipt.id}.zip`;
      triggerBlobDownload(zipBytes, 'application/zip', zipName);
      setReceiptFeedbackMsg(feedbackEl, `Copia .ZIP descargada: ${zipName}`, false);
    } catch (err) {
      setReceiptFeedbackMsg(feedbackEl, err.message || 'No se pudo generar el archivo .ZIP.', true);
    }
  }

  function buildReceiptFieldsFromSubmit(payload) {
    const fields = [];
    const pushIf = (label, value) => {
      const text = String(value || '').trim();
      if (text) fields.push({ label, value: text });
    };

    if (payload.visibilidad === 'Visible (con nombre)') {
      pushIf('Nombre o contacto', payload.autor);
    }

    switch (payload.categoria) {
      case 'Sugerencia de nombre de cohete':
        pushIf('Nombre propuesto', payload.nombreCohete);
        pushIf('Significado o por qué encaja', payload.significadoCohete);
        break;
      case 'Sugerencia de empresa patrocinadora':
        pushIf('Nombre de la empresa', payload.nombreEmpresa);
        pushIf('Qué podría aportar', (payload.aportaciones || []).join(', '));
        if (payload.otroAporte) pushIf('Otro aporte especificado', payload.otroAporte);
        pushIf('Web o contacto', payload.webEmpresa);
        pushIf('Por qué encaja con el proyecto', payload.encajeEmpresa);
        break;
      case 'Propuesta de colaboración (sin patrocinio: visitas, talleres, charlas…)':
        pushIf('Empresa, asociación, laboratorio u otro equipo', payload.entidadColaboracion);
        pushIf('Actividad o intercambio propuesto', payload.actividadColaboracion);
        pushIf('Recursos o tiempo necesarios', payload.recursosColaboracion);
        pushIf('Contacto de referencia', payload.contactoColaboracion);
        break;
      case 'Queja o mejora interna':
        pushIf('Área o departamento afectado', (payload.areasQueja || []).join(', '));
        if (payload.otraAreaQueja) pushIf('Otra área especificada', payload.otraAreaQueja);
        pushIf('Qué está ocurriendo', payload.queOcurre);
        pushIf('Impacto en el equipo o el proyecto', payload.impactoQueja);
        pushIf('Propuesta de solución', payload.solucionQueja);
        break;
      case 'Otros':
        pushIf('Título corto', payload.tituloOtros);
        pushIf('Descripción', payload.descripcionOtros);
        pushIf('Departamento o área relacionada', (payload.areasOtros || []).join(', '));
        if (payload.otraAreaOtros) pushIf('Otra área especificada', payload.otraAreaOtros);
        break;
      default:
        break;
    }

    if (fields.length === 0) {
      fields.push({ label: 'Resumen', value: 'Envío registrado sin campos de texto adicionales.' });
    }
    return fields;
  }

  // --- VALIDACIÓN Y ENVÍO DEL FORMULARIO PRINCIPAL ---

  function validateForm() {
    clearAllErrors();
    const errors = [];

    const addError = (fieldKey, message) => {
      setFieldError(fieldKey, message);
      errors.push(fieldKey);
    };

    const categoria = getRadioValue('categoria');
    const visibilidad = getRadioValue('visibilidad');
    const alcance = getRadioValue('alcance');
    const enlaceExterno = getTextValue('enlace-externo');
    const hasValidExternalLink = Boolean(enlaceExterno && isValidHttpUrl(enlaceExterno));

    if (!categoria) {
      addError('categoria', 'Selecciona una opción.');
    }
    if (!visibilidad) {
      addError('visibilidad', 'Elige si el envío es visible o anónimo.');
    }
    if (!alcance) {
      addError('alcance', 'Elige si puede verlo todo el equipo o solo con código.');
    }

    if (categoria === 'Sugerencia de nombre de cohete') {
      if (!getTextValue('nombre-cohete')) {
        addError('nombreCohete', 'Indica el nombre propuesto.');
      }
    }

    if (categoria === 'Sugerencia de empresa patrocinadora') {
      if (!getTextValue('nombre-empresa')) {
        addError('nombreEmpresa', 'Indica el nombre de la empresa.');
      }
      const aportaciones = getCheckedValues('aportaciones');
      if (aportaciones.length === 0) {
        addError('aportaciones', 'Marca al menos una opción.');
      }
      if (aportaciones.includes('otro') && !getTextValue('otro-aporte')) {
        addError('otroAporte', 'Especifica qué otra cosa podría aportar.');
      }
    }

    if (categoria === 'Propuesta de colaboración (sin patrocinio: visitas, talleres, charlas…)') {
      if (!getTextValue('entidad-colaboracion')) {
        addError('entidadColaboracion', 'Indica la empresa, asociación, laboratorio u otro equipo.');
      }
    }

    if (categoria === 'Queja o mejora interna') {
      const areasQueja = getCheckedValues('areasQueja');
      if (areasQueja.includes('Otro') && !getTextValue('otra-area-queja')) {
        addError('otraAreaQueja', 'Especifica qué otra área o departamento está afectado.');
      }
      if (isOnlyAttachmentReference(getTextValue('que-ocurre'))) {
        addError('queOcurre', 'Describe en texto qué está ocurriendo (no basta con remitir al archivo o enlace).');
      }
      if (isOnlyAttachmentReference(getTextValue('impacto-queja'))) {
        addError('impactoQueja', 'Indica en texto cómo afecta al equipo o al proyecto (no basta con remitir al archivo o enlace).');
      }
    }

    if (categoria === 'Otros') {
      if (!getTextValue('titulo-otros')) {
        addError('tituloOtros', 'Añade un título corto.');
      }
      if (!getTextValue('descripcion-otros')) {
        addError('descripcionOtros', 'Describe tu propuesta o comentario.');
      }
      const areasOtros = getCheckedValues('areasOtros');
      if (areasOtros.includes('Otro') && !getTextValue('otra-area-otros')) {
        addError('otraAreaOtros', 'Especifica qué otro departamento o área está relacionado.');
      }
    }

    // Validación compartida: texto O archivo adjunto O enlace externo válido
    const optRule = OPTIONAL_WITH_FILE_RULES[categoria];
    if (
      optRule &&
      isOnlyAttachmentReference(getTextValue(optRule.inputId)) &&
      !selectedFile &&
      !hasValidExternalLink
    ) {
      addError(optRule.fieldKey, optRule.errorMsg);
      addError(
        'archivo',
        `Obligatorio si dejas «${optRule.label}» vacío (también puedes añadir un enlace externo).`
      );
    }

    if (visibilidad === 'Visible (con nombre)' && !getTextValue('autor')) {
      addError('autor', 'Indica tu nombre o contacto, o cambia el envío a Anónimo (sin nombre).');
    }

    if (enlaceExterno && !hasValidExternalLink) {
      addError('enlaceExterno', 'Introduce una URL válida que empiece por http:// o https://.');
    }

    if (errors.length > 0) {
      const firstGroup = form.querySelector(`[data-field="${errors[0]}"]`);
      if (firstGroup) {
        firstGroup.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      showBannerError('Revisa los campos marcados antes de enviar.');
      return false;
    }

    return true;
  }

  async function buildPayload() {
    const categoria = getRadioValue('categoria');
    const visibilidad = getRadioValue('visibilidad');
    const alcance = getRadioValue('alcance');
    const aportaciones =
      categoria === 'Sugerencia de empresa patrocinadora'
        ? getCheckedValues('aportaciones')
        : [];
    const areasQueja =
      categoria === 'Queja o mejora interna'
        ? getCheckedValues('areasQueja')
        : [];
    const areasOtros =
      categoria === 'Otros'
        ? getCheckedValues('areasOtros')
        : [];

    const payload = {
      hp_campo: getTextValue('hp-campo'),
      categoria,
      visibilidad,
      alcance,
      autor: visibilidad === 'Visible (con nombre)' ? getTextValue('autor') : '',
      nombreCohete: categoria === 'Sugerencia de nombre de cohete' ? getTextValue('nombre-cohete') : '',
      significadoCohete: categoria === 'Sugerencia de nombre de cohete' ? getTextValue('significado-cohete') : '',
      nombreEmpresa: categoria === 'Sugerencia de empresa patrocinadora' ? getTextValue('nombre-empresa') : '',
      aportaciones,
      otroAporte:
        categoria === 'Sugerencia de empresa patrocinadora' && aportaciones.includes('otro')
          ? getTextValue('otro-aporte')
          : '',
      webEmpresa: categoria === 'Sugerencia de empresa patrocinadora' ? getTextValue('web-empresa') : '',
      encajeEmpresa: categoria === 'Sugerencia de empresa patrocinadora' ? getTextValue('encaje-empresa') : '',
      entidadColaboracion:
        categoria === 'Propuesta de colaboración (sin patrocinio: visitas, talleres, charlas…)'
          ? getTextValue('entidad-colaboracion')
          : '',
      actividadColaboracion:
        categoria === 'Propuesta de colaboración (sin patrocinio: visitas, talleres, charlas…)'
          ? getTextValue('actividad-colaboracion')
          : '',
      recursosColaboracion:
        categoria === 'Propuesta de colaboración (sin patrocinio: visitas, talleres, charlas…)'
          ? getTextValue('recursos-colaboracion')
          : '',
      contactoColaboracion:
        categoria === 'Propuesta de colaboración (sin patrocinio: visitas, talleres, charlas…)'
          ? getTextValue('contacto-colaboracion')
          : '',
      areasQueja,
      otraAreaQueja:
        categoria === 'Queja o mejora interna' && areasQueja.includes('Otro')
          ? getTextValue('otra-area-queja')
          : '',
      queOcurre: categoria === 'Queja o mejora interna' ? getTextValue('que-ocurre') : '',
      impactoQueja: categoria === 'Queja o mejora interna' ? getTextValue('impacto-queja') : '',
      solucionQueja: categoria === 'Queja o mejora interna' ? getTextValue('solucion-queja') : '',
      tituloOtros: categoria === 'Otros' ? getTextValue('titulo-otros') : '',
      descripcionOtros: categoria === 'Otros' ? getTextValue('descripcion-otros') : '',
      areasOtros,
      otraAreaOtros:
        categoria === 'Otros' && areasOtros.includes('Otro')
          ? getTextValue('otra-area-otros')
          : '',
      enlaceExterno: getTextValue('enlace-externo'),
      archivo: null
    };

    if (selectedFile) {
      payload.archivo = await fileToBase64Payload(selectedFile);
    }

    return payload;
  }

  function resetCopyButton(btn, feedbackEl, label) {
    if (!btn) return;
    btn.classList.remove('is-copied');
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
    if (feedbackEl) {
      feedbackEl.hidden = true;
      feedbackEl.textContent = '';
      feedbackEl.classList.remove('is-error');
    }
  }

  function setCopiedButtonState(btn, feedbackEl, ok) {
    if (!btn) return;
    btn.classList.toggle('is-copied', ok);
    const label = ok ? '¡Copiado!' : 'No se pudo copiar';
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
    if (feedbackEl) {
      feedbackEl.textContent = label;
      feedbackEl.classList.toggle('is-error', !ok);
      feedbackEl.hidden = false;
    }
  }

  async function copyTextWithFeedback(text, btn, feedbackEl) {
    if (!text) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedButtonState(btn, feedbackEl, true);
        return;
      }
    } catch {
      // Método alternativo
    }

    try {
      const temp = document.createElement('textarea');
      temp.value = text;
      temp.setAttribute('readonly', '');
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(temp);
      setCopiedButtonState(btn, feedbackEl, copied);
    } catch {
      setCopiedButtonState(btn, feedbackEl, false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!validateForm()) return;

    if (!isConfigured()) {
      showBannerError('Falta configurar APPS_SCRIPT_URL en app.js.');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Enviando…';

    try {
      const payload = await buildPayload();

      let fileCache = null;
      let localSha256 = '';
      if (selectedFile) {
        const bytes = new Uint8Array(await selectedFile.arrayBuffer());
        localSha256 = await computeSha256Hex(bytes);
        fileCache = {
          name: selectedFile.name,
          size: selectedFile.size,
          bytes
        };
      }

      payload.action = 'submit';
      const result = await postApi(payload);

      resetCopyButton(copyRefBtn, copyFeedback, 'Copiar código de seguimiento');
      resetCopyButton(copyKeyBtn, copyKeyFeedback, 'Copiar clave privada');
      setReceiptFeedbackMsg(receiptFeedback, '', false);

      form.hidden = true;
      confirmScreen.hidden = false;

      if (result.id) {
        currentRefId = String(result.id);
        currentReplyKey = result.replyKey ? String(result.replyKey) : '';

        codeEl.textContent = currentRefId;
        refBlock.hidden = false;
        goTrackBtn.hidden = false;

        if (currentReplyKey) {
          keyEl.textContent = currentReplyKey;
          keyBlock.hidden = false;
        } else {
          keyEl.textContent = '';
          keyBlock.hidden = true;
        }

        const serverSha = String(result.archivoSha256 || '');
        const finalSha = localSha256 || serverSha;
        let fileHashNote = '';
        if (fileCache) {
          if (localSha256 && serverSha) {
            fileHashNote = localSha256 === serverSha
              ? 'Verificado: la huella calculada en tu navegador coincide con la registrada en el servidor.'
              : 'Aviso: la huella local no coincide con la del servidor. Comprueba el archivo enviado.';
          } else if (serverSha) {
            fileHashNote = 'Huella registrada en el servidor al guardar el archivo.';
          }
        }

        const fechaRegistro = String(result.fecha || formatLocalTimestamp().slice(0, 10));
        lastReceiptData = {
          title: 'Justificante de envío',
          subtitle: 'Buzón de sugerencias y quejas · Copia local verificable',
          filePrefix: 'justificante',
          zipPrefix: 'copia_envio',
          id: currentRefId,
          fecha: fechaRegistro,
          replyKey: currentReplyKey,
          metaRows: [
            { label: 'Código de seguimiento', value: currentRefId, mono: true },
            { label: 'Fecha de registro', value: `${fechaRegistro} (generado: ${formatLocalTimestamp()})` },
            { label: 'Categoría', value: payload.categoria },
            { label: 'Visibilidad', value: payload.visibilidad },
            { label: 'Alcance', value: payload.alcance }
          ],
          detailsHeading: 'Datos registrados en el envío',
          fields: buildReceiptFieldsFromSubmit(payload),
          file: fileCache,
          fileSha256: finalSha,
          fileHashNote,
          externalLink: payload.enlaceExterno || ''
        };

        if (receiptSubtitle) {
          receiptSubtitle.textContent = fileCache
            ? 'El PDF incluye el resumen de tu envío, el código de seguimiento y la clave privada. El .ZIP añade además tu archivo adjunto original y un archivo de verificación.'
            : 'El PDF incluye el resumen de tu envío, el código de seguimiento y la clave privada.';
        }
        receiptBlock.hidden = false;
        downloadZipBtn.hidden = !fileCache;
      } else {
        currentRefId = '';
        currentReplyKey = '';
        lastReceiptData = null;
        refBlock.hidden = true;
        keyBlock.hidden = true;
        receiptBlock.hidden = true;
        goTrackBtn.hidden = true;
      }

      boardLoadedOnce = false;
      confirmScreen.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      showBannerError(err.message || 'Ha ocurrido un error al enviar. Inténtalo de nuevo.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Enviar';
    }
  }

  function resetForm(options) {
    const opts = options || {};
    form.reset();
    alcanceManuallySet = false;
    clearSelectedFile();
    clearAllErrors();
    currentRefId = '';
    currentReplyKey = '';
    lastReceiptData = null;
    resetCopyButton(copyRefBtn, copyFeedback, 'Copiar código de seguimiento');
    resetCopyButton(copyKeyBtn, copyKeyFeedback, 'Copiar clave privada');
    setReceiptFeedbackMsg(receiptFeedback, '', false);
    refBlock.hidden = true;
    keyBlock.hidden = true;
    if (receiptSubtitle) {
      receiptSubtitle.textContent = 'El PDF incluye el resumen de tu envío, el código de seguimiento y la clave privada.';
    }
    receiptBlock.hidden = true;
    downloadZipBtn.hidden = true;
    goTrackBtn.hidden = true;
    updateVisibility();
    confirmScreen.hidden = true;
    form.hidden = false;
    if (!opts.skipScroll) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // --- FUNCIONES DE SEGUIMIENTO Y RESPUESTA DEL AUTOR ---

  function statusClass(estado) {
    const map = {
      'Nueva': 'status-nueva',
      'En revisión': 'status-en-revision',
      'Esperando respuesta': 'status-esperando-respuesta',
      'Respuesta recibida': 'status-respuesta-recibida',
      'Aprobada': 'status-aprobada',
      'Descartada': 'status-descartada'
    };
    return map[estado] || 'status-en-revision';
  }

  function shortCategory(cat) {
    if (!cat) return '';
    if (cat.startsWith('Propuesta de colaboración')) return 'Propuesta de colaboración';
    return cat;
  }

  function formatUpdatesNoteText(count, lastDate) {
    const countTxt = count === 1
      ? '1 actualización del autor'
      : `${count} actualizaciones del autor`;
    return lastDate ? `${countTxt} (última: ${lastDate}).` : `${countTxt}.`;
  }

  function syncLocalBoardItemUpdate(id, newEstado, count, lastDate) {
    const target = publicItems.find((it) => it.id === id);
    if (!target) return;
    target.estado = newEstado;
    target.numActualizaciones = count;
    target.ultimaActualizacion = lastDate;
  }

  function buildReplySection(item, opts, cardRefs) {
    const isWaiting = item.estado === 'Esperando respuesta';
    const details = document.createElement('details');
    details.className = 'details-block reply-details' + (isWaiting ? ' is-waiting-reply' : '');
    if (isWaiting && opts.isLookup) {
      details.open = true;
    }

    const summary = document.createElement('summary');
    summary.textContent = isWaiting
      ? 'Responder al equipo (se espera tu respuesta)'
      : 'Responder o actualizar envío';
    details.appendChild(summary);

    const body = document.createElement('div');
    body.className = 'reply-body';

    const help = document.createElement('p');
    help.className = 'reply-help';
    help.textContent =
      'Solo el autor puede añadir aclaraciones, un archivo corregido o un enlace usando la clave privada RSP-... que recibió al enviar. El texto y los adjuntos solo los ve la junta en la hoja protegida.';
    body.appendChild(help);

    const uid = `${opts.isLookup ? 'lk' : 'bd'}-${item.id}-${Math.random().toString(36).slice(2, 7)}`;
    const replyForm = document.createElement('form');
    replyForm.className = 'reply-form';
    replyForm.noValidate = true;

    // Clave privada RSP-...
    const keyWrap = document.createElement('div');
    keyWrap.className = 'reply-field';
    const keyLabel = document.createElement('label');
    keyLabel.setAttribute('for', `${uid}-key`);
    keyLabel.textContent = 'Clave privada del autor';
    const keyInput = document.createElement('input');
    keyInput.id = `${uid}-key`;
    keyInput.type = 'text';
    keyInput.className = 'reply-key-input';
    keyInput.placeholder = 'RSP-XXXX-XXXX-XXXX';
    keyInput.maxLength = 32;
    keyInput.autocomplete = 'off';
    const keyHint = document.createElement('p');
    keyHint.className = 'reply-field-hint';
    keyHint.textContent = 'Es la clave privada que apareció al enviar la propuesta (no es el código ENV-...).';
    keyWrap.appendChild(keyLabel);
    keyWrap.appendChild(keyInput);
    keyWrap.appendChild(keyHint);
    replyForm.appendChild(keyWrap);

    // Mensaje
    const msgWrap = document.createElement('div');
    msgWrap.className = 'reply-field';
    const msgLabel = document.createElement('label');
    msgLabel.setAttribute('for', `${uid}-msg`);
    msgLabel.textContent = 'Aclaración o mensaje (opcional si adjuntas archivo o enlace)';
    const msgInput = document.createElement('textarea');
    msgInput.id = `${uid}-msg`;
    msgInput.rows = 3;
    msgInput.maxLength = 5000;
    msgInput.placeholder = 'Escribe aquí tu respuesta o explica qué has corregido…';
    msgWrap.appendChild(msgLabel);
    msgWrap.appendChild(msgInput);
    replyForm.appendChild(msgWrap);

    // Archivo opcional
    let replySelectedFile = null;
    const fileWrap = document.createElement('div');
    fileWrap.className = 'reply-field';
    const fileTitle = document.createElement('label');
    fileTitle.textContent = 'Archivo corregido o adicional (opcional, máx. 10 MB)';
    const fileRow = document.createElement('div');
    fileRow.className = 'reply-file-row';
    const fileInputEl = document.createElement('input');
    fileInputEl.id = `${uid}-file`;
    fileInputEl.type = 'file';
    fileInputEl.className = 'reply-file-input';
    fileInputEl.accept = '.pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.odt,.txt,.ppt,.pptx,.xls,.xlsx';
    const fileBtn = document.createElement('label');
    fileBtn.className = 'reply-file-btn';
    fileBtn.setAttribute('for', `${uid}-file`);
    fileBtn.textContent = 'Seleccionar archivo';
    const fileNameSpan = document.createElement('span');
    fileNameSpan.className = 'reply-file-name';
    fileNameSpan.textContent = 'Ningún archivo seleccionado.';
    const clearReplyFileBtn = document.createElement('button');
    clearReplyFileBtn.type = 'button';
    clearReplyFileBtn.className = 'btn-link';
    clearReplyFileBtn.textContent = 'Quitar';
    clearReplyFileBtn.hidden = true;

    fileRow.appendChild(fileInputEl);
    fileRow.appendChild(fileBtn);
    fileRow.appendChild(fileNameSpan);
    fileRow.appendChild(clearReplyFileBtn);
    fileWrap.appendChild(fileTitle);
    fileWrap.appendChild(fileRow);
    replyForm.appendChild(fileWrap);

    // Enlace externo opcional
    const linkWrap = document.createElement('div');
    linkWrap.className = 'reply-field';
    const linkLabel = document.createElement('label');
    linkLabel.setAttribute('for', `${uid}-link`);
    linkLabel.textContent = 'Enlace externo actualizado (opcional)';
    const linkInput = document.createElement('input');
    linkInput.id = `${uid}-link`;
    linkInput.type = 'url';
    linkInput.maxLength = 500;
    linkInput.placeholder = 'https://...';
    linkWrap.appendChild(linkLabel);
    linkWrap.appendChild(linkInput);
    replyForm.appendChild(linkWrap);

    const errBox = document.createElement('div');
    errBox.className = 'reply-error';
    errBox.setAttribute('role', 'alert');
    errBox.hidden = true;
    replyForm.appendChild(errBox);

    const actions = document.createElement('div');
    actions.className = 'reply-actions';
    const submitReplyBtn = document.createElement('button');
    submitReplyBtn.type = 'submit';
    submitReplyBtn.className = 'btn-primary btn-compact';
    submitReplyBtn.textContent = 'Enviar actualización';
    actions.appendChild(submitReplyBtn);
    replyForm.appendChild(actions);

    const showReplyErr = (msg) => {
      errBox.textContent = msg || '';
      errBox.hidden = !msg;
    };

    const clearReplyFile = () => {
      replySelectedFile = null;
      fileInputEl.value = '';
      fileNameSpan.textContent = 'Ningún archivo seleccionado.';
      clearReplyFileBtn.hidden = true;
    };

    fileInputEl.addEventListener('change', () => {
      showReplyErr('');
      const f = fileInputEl.files && fileInputEl.files[0] ? fileInputEl.files[0] : null;
      if (!f) {
        clearReplyFile();
        return;
      }
      const errMsg = validateFileObject(f);
      if (errMsg) {
        clearReplyFile();
        showReplyErr(errMsg);
        return;
      }
      replySelectedFile = f;
      fileNameSpan.textContent = `${f.name} (${formatBytes(f.size)})`;
      clearReplyFileBtn.hidden = false;
    });

    clearReplyFileBtn.addEventListener('click', () => {
      clearReplyFile();
      showReplyErr('');
    });

    replyForm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      showReplyErr('');

      const keyVal = keyInput.value.trim().toUpperCase();
      const mensaje = msgInput.value.trim();
      const enlace = linkInput.value.trim();
      const hasValidLink = Boolean(enlace && isValidHttpUrl(enlace));

      if (!keyVal) {
        showReplyErr('Introduce la clave privada del autor (RSP-...).');
        return;
      }
      if (enlace && !hasValidLink) {
        showReplyErr('El enlace externo debe empezar por http:// o https://.');
        return;
      }
      if (!mensaje && !replySelectedFile && !hasValidLink) {
        showReplyErr('Escribe un mensaje, adjunta un archivo o añade un enlace externo válido.');
        return;
      }

      submitReplyBtn.disabled = true;
      submitReplyBtn.textContent = 'Enviando…';

      try {
        let archivoPayload = null;
        let fileCache = null;
        let localSha256 = '';

        if (replySelectedFile) {
          const bytes = new Uint8Array(await replySelectedFile.arrayBuffer());
          localSha256 = await computeSha256Hex(bytes);
          fileCache = {
            name: replySelectedFile.name,
            size: replySelectedFile.size,
            bytes
          };
          archivoPayload = await fileToBase64Payload(replySelectedFile);
        }

        const data = await postApi({
          action: 'reply',
          id: item.id,
          replyKey: keyVal,
          mensaje,
          enlaceExterno: enlace,
          archivo: archivoPayload
        });

        const newEstado = data.estado || 'Respuesta recibida';
        const newCount = Number(data.numActualizaciones) || (Number(item.numActualizaciones) || 0) + 1;
        const newDate = data.ultimaActualizacion || data.fecha || formatLocalTimestamp().slice(0, 10);

        item.estado = newEstado;
        item.numActualizaciones = newCount;
        item.ultimaActualizacion = newDate;

        // Actualizar insignia de estado y nota de actualizaciones en la tarjeta actual
        if (cardRefs.badge) {
          cardRefs.badge.className = `status-badge ${statusClass(newEstado)}`;
          cardRefs.badge.textContent = newEstado;
        }
        details.classList.remove('is-waiting-reply');
        summary.textContent = 'Actualización enviada';

        if (cardRefs.updatesNote) {
          cardRefs.updatesNote.textContent = formatUpdatesNoteText(newCount, newDate);
          cardRefs.updatesNote.hidden = false;
        }

        syncLocalBoardItemUpdate(item.id, newEstado, newCount, newDate);

        // Preparar justificante local de la actualización
        const serverSha = String(data.archivoSha256 || '');
        const finalSha = localSha256 || serverSha;
        let fileHashNote = '';
        if (fileCache) {
          if (localSha256 && serverSha) {
            fileHashNote = localSha256 === serverSha
              ? 'Verificado: la huella calculada en tu navegador coincide con la registrada en el servidor.'
              : 'Aviso: la huella local no coincide con la del servidor.';
          } else if (serverSha) {
            fileHashNote = 'Huella registrada en el servidor al guardar el archivo.';
          }
        }

        const updateReceipt = {
          title: 'Justificante de actualización',
          subtitle: 'Buzón de sugerencias y quejas · Respuesta del autor',
          filePrefix: `justificante_upd${newCount}`,
          zipPrefix: `copia_upd${newCount}`,
          id: item.id,
          fecha: newDate,
          replyKey: '',
          metaRows: [
            { label: 'Código de seguimiento', value: item.id, mono: true },
            { label: 'Actualización n.º', value: String(newCount) },
            { label: 'Fecha de registro', value: `${newDate} (generado: ${formatLocalTimestamp()})` },
            { label: 'Categoría', value: item.categoria || '' },
            { label: 'Nuevo estado', value: newEstado }
          ],
          detailsHeading: 'Contenido de la actualización',
          fields: [
            {
              label: 'Mensaje del autor',
              value: mensaje || 'Sin texto adicional (solo archivo adjunto o enlace externo).'
            }
          ],
          file: fileCache,
          fileSha256: finalSha,
          fileHashNote,
          externalLink: enlace || ''
        };

        // Reemplazar formulario por caja de éxito + botones de justificante híbrido
        const successBox = document.createElement('div');
        successBox.className = 'reply-success';

        const sTitle = document.createElement('p');
        sTitle.className = 'reply-success-title';
        sTitle.textContent = 'Actualización registrada';
        successBox.appendChild(sTitle);

        const sText = document.createElement('p');
        sText.className = 'reply-success-text';
        sText.textContent =
          'El estado ha pasado a «Respuesta recibida» y se ha avisado a la junta. Puedes guardar una copia local de esta actualización (no se guarda tu correo de Google).';
        successBox.appendChild(sText);

        const btnRow = document.createElement('div');
        btnRow.className = 'reply-receipt-buttons';

        const pdfBtn = document.createElement('button');
        pdfBtn.type = 'button';
        pdfBtn.className = 'btn-primary btn-compact';
        pdfBtn.textContent = 'Descargar justificante (PDF)';
        btnRow.appendChild(pdfBtn);

        let zipBtn = null;
        if (fileCache) {
          zipBtn = document.createElement('button');
          zipBtn.type = 'button';
          zipBtn.className = 'btn-secondary btn-compact';
          zipBtn.textContent = 'Descargar copia completa (.ZIP)';
          btnRow.appendChild(zipBtn);
        }
        successBox.appendChild(btnRow);

        const fb = document.createElement('p');
        fb.className = 'receipt-feedback';
        fb.hidden = true;
        successBox.appendChild(fb);

        pdfBtn.addEventListener('click', () => downloadReceiptPdf(updateReceipt, fb));
        if (zipBtn) {
          zipBtn.addEventListener('click', () => downloadReceiptZip(updateReceipt, fb));
        }

        body.textContent = '';
        body.appendChild(successBox);
      } catch (err) {
        showReplyErr(err.message || 'No se pudo enviar la actualización.');
      } finally {
        submitReplyBtn.disabled = false;
        submitReplyBtn.textContent = 'Enviar actualización';
      }
    });

    body.appendChild(replyForm);
    details.appendChild(body);
    return details;
  }

  function createEntryCard(item, options) {
    const opts = options || {};
    const card = document.createElement('article');
    card.className = 'entry-card' + (item.oculto ? ' is-hidden-entry' : '');

    const meta = document.createElement('div');
    meta.className = 'entry-meta';

    const idSpan = document.createElement('span');
    idSpan.className = 'entry-id';
    idSpan.textContent = item.id || '';
    meta.appendChild(idSpan);

    if (item.fecha) {
      const dateSpan = document.createElement('span');
      dateSpan.className = 'entry-date';
      dateSpan.textContent = item.fecha;
      meta.appendChild(dateSpan);
    }

    if (item.categoria) {
      const catSpan = document.createElement('span');
      catSpan.className = 'entry-cat';
      catSpan.textContent = shortCategory(item.categoria);
      meta.appendChild(catSpan);
    }

    if (opts.showScope) {
      const scopeSpan = document.createElement('span');
      scopeSpan.className = 'entry-scope';
      scopeSpan.textContent = item.esPublico ? 'Público' : 'Privado';
      meta.appendChild(scopeSpan);
    }

    const badge = document.createElement('span');
    if (item.oculto && !opts.showScope) {
      badge.className = 'status-badge status-oculto';
      badge.textContent = 'Retirado';
    } else {
      badge.className = `status-badge ${statusClass(item.estado)}`;
      badge.textContent = item.estado || 'Nueva';
    }
    meta.appendChild(badge);
    card.appendChild(meta);

    const updatesNote = document.createElement('p');
    updatesNote.className = 'entry-updates-note';
    const countNum = Number(item.numActualizaciones) || 0;
    if (countNum > 0) {
      updatesNote.textContent = formatUpdatesNoteText(countNum, item.ultimaActualizacion || '');
      updatesNote.hidden = false;
    } else {
      updatesNote.hidden = true;
    }

    if (item.oculto) {
      const note = document.createElement('p');
      note.className = 'entry-note';
      note.textContent = `Retirado del tablero público — Motivo: ${item.motivoOculto}`;
      card.appendChild(note);

      if (opts.showScope && item.respuestaPublica) {
        const respBox = document.createElement('div');
        respBox.className = 'entry-response';
        const respLabel = document.createElement('span');
        respLabel.className = 'entry-response-label';
        respLabel.textContent = 'Respuesta pública';
        respBox.appendChild(respLabel);
        respBox.appendChild(document.createTextNode(item.respuestaPublica));
        card.appendChild(respBox);
      }

      if (item.puedeResponder) {
        card.appendChild(updatesNote);
        card.appendChild(buildReplySection(item, opts, { badge, updatesNote }));
      } else if (opts.showScope && item.motivoCierreRespuesta) {
        const closedNote = document.createElement('p');
        closedNote.className = 'entry-pending';
        closedNote.textContent = item.motivoCierreRespuesta;
        card.appendChild(closedNote);
      }
      return card;
    }

    if (item.resumen) {
      const title = document.createElement('h3');
      title.className = 'entry-title';
      title.textContent = item.resumen;
      card.appendChild(title);
    } else if (opts.showScope && !item.esPublico) {
      const privNote = document.createElement('p');
      privNote.className = 'entry-note';
      privNote.textContent = 'Envío privado: el contenido completo no se expone en la web.';
      card.appendChild(privNote);
    }

    if (item.respuestaPublica) {
      const respBox = document.createElement('div');
      respBox.className = 'entry-response';
      const respLabel = document.createElement('span');
      respLabel.className = 'entry-response-label';
      respLabel.textContent = 'Respuesta';
      respBox.appendChild(respLabel);
      respBox.appendChild(document.createTextNode(item.respuestaPublica));
      card.appendChild(respBox);
    } else {
      const pending = document.createElement('p');
      pending.className = 'entry-pending';
      pending.textContent = 'Sin respuesta pública todavía.';
      card.appendChild(pending);
    }

    card.appendChild(updatesNote);

    if (Array.isArray(item.detalles) && item.detalles.length > 0) {
      const details = document.createElement('details');
      details.className = 'details-block';
      const summary = document.createElement('summary');
      summary.textContent = 'Ver detalles de la propuesta';
      details.appendChild(summary);

      const body = document.createElement('div');
      body.className = 'details-body';

      item.detalles.forEach((d) => {
        const wrap = document.createElement('div');
        const label = document.createElement('span');
        label.className = 'detail-item-label';
        label.textContent = d.label;
        const val = document.createElement('p');
        val.className = 'detail-item-value';
        val.textContent = d.value;
        wrap.appendChild(label);
        wrap.appendChild(val);
        body.appendChild(wrap);
      });

      details.appendChild(body);
      card.appendChild(details);
    }

    if (item.puedeResponder) {
      card.appendChild(buildReplySection(item, opts, { badge, updatesNote }));
    } else if (
      item.motivoCierreRespuesta &&
      (opts.showScope || item.estado === 'Aprobada' || item.estado === 'Descartada')
    ) {
      const closedNote = document.createElement('p');
      closedNote.className = 'entry-pending';
      closedNote.textContent = item.motivoCierreRespuesta;
      card.appendChild(closedNote);
    }

    return card;
  }

  function renderPublicBoard() {
    const catVal = filterCat.value;
    const statusVal = filterStatus.value;
    const query = filterText.value.trim().toLowerCase();

    const filtered = publicItems.filter((item) => {
      if (catVal && item.categoria !== catVal) return false;
      if (statusVal && (item.oculto || item.estado !== statusVal)) return false;
      if (query) {
        const haystack = [
          item.id,
          item.categoria,
          item.estado,
          item.resumen,
          item.respuestaPublica,
          item.motivoOculto
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    boardList.textContent = '';

    if (publicItems.length === 0) {
      boardStatus.textContent = 'Aún no hay envíos publicados en el tablero público.';
      return;
    }

    if (filtered.length === 0) {
      boardStatus.textContent = 'Ningún envío coincide con los filtros actuales.';
      return;
    }

    boardStatus.textContent =
      filtered.length === 1
        ? '1 envío publicado.'
        : `${filtered.length} envíos publicados.`;

    const frag = document.createDocumentFragment();
    filtered.forEach((item) => {
      frag.appendChild(createEntryCard(item, { showScope: false, isLookup: false }));
    });
    boardList.appendChild(frag);
  }

  async function loadPublicBoard(force) {
    if (!sessionToken) return;
    if (boardLoadedOnce && !force) return;

    if (!isConfigured()) {
      boardStatus.textContent = 'Falta configurar APPS_SCRIPT_URL en app.js.';
      return;
    }

    refreshBoardBtn.disabled = true;
    boardStatus.textContent = 'Cargando tablero público…';

    try {
      const data = await postApi({ action: 'public' });

      publicItems = Array.isArray(data.items) ? data.items : [];
      boardLoadedOnce = true;
      renderPublicBoard();
    } catch (err) {
      boardStatus.textContent = err.message || 'No se pudo conectar con el servidor.';
    } finally {
      refreshBoardBtn.disabled = false;
    }
  }

  async function handleLookup(event) {
    if (event) event.preventDefault();
    const raw = lookupInput.value.trim().toUpperCase();
    lookupResult.hidden = false;
    lookupResult.textContent = '';

    const showLookupMsg = (text, isErr) => {
      const box = document.createElement('div');
      box.className = 'lookup-msg' + (isErr ? ' is-error' : '');
      box.textContent = text;
      lookupResult.textContent = '';
      lookupResult.appendChild(box);
    };

    if (!raw) {
      showLookupMsg('Escribe un código de referencia (ejemplo: ENV-A1B2C3).', true);
      return;
    }

    if (!isConfigured()) {
      showLookupMsg('Falta configurar APPS_SCRIPT_URL en app.js.', true);
      return;
    }

    lookupBtn.disabled = true;
    lookupBtn.textContent = 'Buscando…';

    try {
      const data = await postApi({ action: 'lookup', id: raw });

      if (!data.found || !data.item) {
        showLookupMsg(
          'No se encontró ningún envío con ese código. Comprueba que esté bien escrito (ejemplo: ENV-A1B2C3) o ten en cuenta que puede haberse eliminado.',
          false
        );
        return;
      }

      lookupResult.textContent = '';
      lookupResult.appendChild(createEntryCard(data.item, { showScope: true, isLookup: true }));
    } catch (err) {
      showLookupMsg(err.message || 'No se pudo consultar el envío.', true);
    } finally {
      lookupBtn.disabled = false;
      lookupBtn.textContent = 'Consultar';
    }
  }

  // --- INICIALIZACIÓN ---

  renderAreas('lista-areas-queja', 'areasQueja', AREAS_QUEJA);
  renderAreas('lista-areas-otros', 'areasOtros', AREAS_OTROS);

  logoutBtn.addEventListener('click', handleLogout);
  tabEnviar.addEventListener('click', () => switchView('enviar'));
  tabSeguimiento.addEventListener('click', () => switchView('seguimiento'));

  form.addEventListener('change', (event) => {
    if (event.target.name === 'alcance') {
      alcanceManuallySet = true;
    }
    if (event.target.name === 'categoria' && !alcanceManuallySet) {
      const newCat = getRadioValue('categoria');
      const targetVal = newCat === 'Queja o mejora interna' ? ALCANCE_PRIVADO : '';
      form.querySelectorAll('input[name="alcance"]').forEach((radio) => {
        radio.checked = radio.value === targetVal;
      });
    }
    if (
      event.target.name === 'categoria' ||
      event.target.name === 'visibilidad' ||
      event.target.name === 'alcance' ||
      event.target.name === 'aportaciones' ||
      event.target.name === 'areasQueja' ||
      event.target.name === 'areasOtros'
    ) {
      updateVisibility();
    }
  });

  form.addEventListener('input', (event) => {
    const id = event.target.id;
    if (
      id === 'significado-cohete' ||
      id === 'encaje-empresa' ||
      id === 'actividad-colaboracion' ||
      id === 'solucion-queja' ||
      id === 'enlace-externo'
    ) {
      updateArchivoRequirement();
    }
  });

  fileInput.addEventListener('change', () => {
    handleFileSelection(fileInput.files[0] || null);
  });

  removeFileBtn.addEventListener('click', () => {
    clearSelectedFile();
    setFieldError('archivo', '');
    updateArchivoRequirement();
  });

  dropzone.addEventListener('dragover', (event) => {
    event.preventDefault();
    dropzone.classList.add('is-dragover');
  });

  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('is-dragover');
  });

  dropzone.addEventListener('drop', (event) => {
    event.preventDefault();
    dropzone.classList.remove('is-dragover');
    const file = event.dataTransfer && event.dataTransfer.files ? event.dataTransfer.files[0] : null;
    handleFileSelection(file);
  });

  form.addEventListener('submit', handleSubmit);
  copyRefBtn.addEventListener('click', () => copyTextWithFeedback(currentRefId, copyRefBtn, copyFeedback));
  copyKeyBtn.addEventListener('click', () => copyTextWithFeedback(currentReplyKey, copyKeyBtn, copyKeyFeedback));
  downloadPdfBtn.addEventListener('click', () => downloadReceiptPdf(lastReceiptData, receiptFeedback));
  downloadZipBtn.addEventListener('click', () => downloadReceiptZip(lastReceiptData, receiptFeedback));

  goTrackBtn.addEventListener('click', () => {
    if (currentRefId) {
      lookupInput.value = currentRefId;
      switchView('seguimiento');
      handleLookup();
    }
  });
  newBtn.addEventListener('click', () => resetForm());

  lookupForm.addEventListener('submit', handleLookup);
  refreshBoardBtn.addEventListener('click', () => loadPublicBoard(true));
  filterCat.addEventListener('change', renderPublicBoard);
  filterStatus.addEventListener('change', renderPublicBoard);
  filterText.addEventListener('input', renderPublicBoard);

  updateVisibility();
  bootstrapAuth();
})();
