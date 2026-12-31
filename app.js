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
  const goTrackBtn = document.getElementById('btn-ir-seguimiento');
  const bannerError = document.getElementById('form-error');
  const submitBtn = document.getElementById('btn-enviar');
  const newBtn = document.getElementById('btn-nuevo-envio');

  const sections = document.querySelectorAll('[data-section]');
  const authorBlock = document.getElementById('bloque-autor');
  const otherAporteBlock = document.getElementById('bloque-otro-aporte');
  const otherAporteCheck = document.getElementById('check-aportacion-otro');
  const otherAreaQuejaBlock = document.getElementById('bloque-otra-area-queja');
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
      // Si authError ya limpió la sesión y mostró el login, no sobrescribimos su mensaje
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
    alcanceSugerencia.hidden = categoria !== 'Queja o mejora interna';

    updateArchivoRequirement();
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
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

    const parts = file.name.split('.');
    const ext = parts.length > 1 ? parts.pop().toLowerCase() : '';

    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      clearSelectedFile();
      setFieldError(
        'archivo',
        'Formato no permitido. Usa PDF, imagen o documento (DOCX, ODT, TXT, PPTX, XLSX).'
      );
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      clearSelectedFile();
      setFieldError(
        'archivo',
        'El archivo supera el límite de 10 MB. Sube el archivo a una nube y usa el campo de enlace externo.'
      );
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
      areasOtros: categoria === 'Otros' ? getCheckedValues('areasOtros') : [],
      enlaceExterno: getTextValue('enlace-externo'),
      archivo: null
    };

    if (selectedFile) {
      payload.archivo = await fileToBase64Payload(selectedFile);
    }

    return payload;
  }

  function resetCopyFeedback() {
    copyRefBtn.classList.remove('is-copied');
    copyRefBtn.setAttribute('aria-label', 'Copiar referencia');
    copyRefBtn.setAttribute('title', 'Copiar referencia');
    if (copyFeedback) {
      copyFeedback.hidden = true;
      copyFeedback.textContent = '';
      copyFeedback.classList.remove('is-error');
    }
  }

  function setCopiedFeedback(ok) {
    copyRefBtn.classList.toggle('is-copied', ok);
    const label = ok ? '¡Copiado!' : 'No se pudo copiar';
    copyRefBtn.setAttribute('aria-label', label);
    copyRefBtn.setAttribute('title', label);
    if (copyFeedback) {
      copyFeedback.textContent = label;
      copyFeedback.classList.toggle('is-error', !ok);
      copyFeedback.hidden = false;
    }
  }

  async function copyReference() {
    if (!currentRefId) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(currentRefId);
        setCopiedFeedback(true);
        return;
      }
    } catch {
      // Método alternativo
    }

    try {
      const temp = document.createElement('textarea');
      temp.value = currentRefId;
      temp.setAttribute('readonly', '');
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(temp);
      setCopiedFeedback(copied);
    } catch {
      setCopiedFeedback(false);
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
      payload.action = 'submit';

      const result = await postApi(payload);

      resetCopyFeedback();
      form.hidden = true;
      confirmScreen.hidden = false;

      if (result.id) {
        currentRefId = String(result.id);
        codeEl.textContent = `Referencia: ${currentRefId}`;
        refBlock.hidden = false;
        goTrackBtn.hidden = false;
      } else {
        currentRefId = '';
        refBlock.hidden = true;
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
    resetCopyFeedback();
    refBlock.hidden = true;
    goTrackBtn.hidden = true;
    updateVisibility();
    confirmScreen.hidden = true;
    form.hidden = false;
    if (!opts.skipScroll) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // --- FUNCIONES DE SEGUIMIENTO ---

  function statusClass(estado) {
    const map = {
      'Nueva': 'status-nueva',
      'En revisión': 'status-en-revision',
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
      frag.appendChild(createEntryCard(item, { showScope: false }));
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
      lookupResult.appendChild(createEntryCard(data.item, { showScope: true }));
    } catch (err) {
      showLookupMsg(err.message || 'No se pudo consultar el envío.', true);
    } finally {
      lookupBtn.disabled = false;
      lookupBtn.textContent = 'Consultar';
    }
  }

  // --- INICIALIZACIÓN ---

  renderAreas('lista-areas-queja', 'areasQueja', AREAS_QUEJA);
  renderAreas('lista-areas-otros', 'areasOtros', AREAS);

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
      event.target.name === 'areasQueja'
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
  copyRefBtn.addEventListener('click', copyReference);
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
