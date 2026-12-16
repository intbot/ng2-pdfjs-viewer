(function() {
  'use strict';
  
  // All outgoing postMessages target '/' (same-origin). The component requires
  // the viewer assets to be served from the host app's origin (it reaches into
  // the iframe document directly), so a cross-origin parent is unsupported and
  // must not receive viewer state.
  const PARENT_ORIGIN = '/';

  // Version of the ng2-pdfjs-viewer package these assets came from. The
  // package build (lib/scripts/stamp-version.mjs) replaces the token in dist;
  // in a source checkout it stays as it is, which the component reads as
  // "unknown". It travels in the readiness message so the component can tell
  // when the served assets and the installed package are different releases.
  const WRAPPER_VERSION = '__NG2_PDFJS_VIEWER_VERSION__';
  // One id per load of this page. Lets the component notice that the page was
  // reloaded behind its back (a reader pressing F5 in an external window).
  const INSTANCE_ID = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  // Marker the component looks for when the viewer never reports ready: it
  // tells "this script did not run" apart from "PDF.js did not start".
  window.__ng2PdfJsViewerWrapper = { version: WRAPPER_VERSION, instanceId: INSTANCE_ID };

  // The window this viewer answers to. Embedded: the page holding the iframe.
  // External-window mode: this page is a top-level window opened by the
  // component, so the peer is its opener. Looked up on every use, because an
  // opener can be closed or navigated away while this window stays open; with
  // no peer the viewer keeps working on its own and outgoing messages are
  // dropped.
  const IS_TOP_LEVEL = window.parent === window;
  function getPeer() {
    try {
      if (!IS_TOP_LEVEL) {
        return window.parent;
      }
      const opener = window.opener;
      if (!opener || opener.closed) {
        return null;
      }
      // An opener that has gone to another site (reading its location throws)
      // or to a blank page is no peer. Posting to it anyway would only make
      // the browser log a target-origin mismatch for every message.
      return opener.location.origin === window.location.origin ? opener : null;
    } catch (_) {
      return null;
    }
  }

  // External-window mode only: the component tags each load with a channel id
  // in the viewer URL and ignores messages that do not carry it (two viewers
  // sharing a named window, or the previous document still unloading).
  let channelId = null;
  try {
    channelId = new URLSearchParams(window.location.search).get('ng2channel');
  } catch (_) {
    // ignore
  }

  // Every outgoing message goes through here. Never throws: a peer that is
  // gone must not break the viewer.
  function postToPeer(message) {
    try {
      const peer = getPeer();
      if (!peer) {
        return false;
      }
      if (channelId) {
        message.channel = channelId;
      }
      peer.postMessage(message, PARENT_ORIGIN);
      return true;
    } catch (_) {
      return false;
    }
  }

  // #region Legacy URL Parameters
  // viewer.html opened by a hand-built link, with no component around it:
  // viewer.html?file=...&download=false&print=false. Up to 20.0.1 the
  // component configured the viewer through these parameters, and the README
  // gave them for "open in a new tab" links. The component still writes them
  // for a window opened with noopener, which has no other way in.
  //
  // They are read once, here. A host component's configuration always wins:
  // what can be applied at once is applied before the host is told the
  // viewer is ready, so its first configuration overrides it, and the rest
  // is skipped when a host has spoken by then (hostConfigured).
  //
  // The URL is attacker-reachable. Unknown parameters are ignored. Every
  // value is reduced to a boolean or to a member of a fixed set before use;
  // the two free-text ones (fileName, errorMessage) are cut down to short
  // plain text and only ever reach the page as a text node or a file name.
  // The button switches can hide a button and never show one.
  const LEGACY_BUTTON_IDS = {
    openFile: ['openFile', 'secondaryOpenFile'],
    download: ['downloadButton', 'secondaryDownload'],
    print: ['printButton', 'secondaryPrint'],
    find: ['viewFindButton', null],
    fullScreen: ['presentationMode', null],
    viewBookmark: ['viewBookmark', null],
  };
  const LEGACY_CURSORS = { HAND: 'hand', H: 'hand', SELECT: 'select', S: 'select' };
  const LEGACY_SCROLLS = {
    VERTICAL: 'vertical', V: 'vertical', HORIZONTAL: 'horizontal', H: 'horizontal',
    WRAPPED: 'wrapped', W: 'wrapped', PAGE: 'page', P: 'page',
  };
  const LEGACY_SPREADS = { NONE: 'none', N: 'none', ODD: 'odd', O: 'odd', EVEN: 'even', E: 'even' };
  const LEGACY_FILE_NAME_MAX = 150;
  const LEGACY_ERROR_MESSAGE_MAX = 300;

  // A plain file name: the last path segment, without control characters or
  // the characters a file system refuses, at most 150 characters, ending in
  // .pdf. Null when nothing usable is left.
  function sanitizeFileName(value) {
    if (typeof value !== 'string' || value.length > 2000) {
      return null;
    }
    let name = value.split(/[\\/]/).pop();
    name = name.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
      .replace(/[<>:"|?*]/g, '')
      .replace(/^[.\s]+/, '')
      .trim();
    if (/\.pdf$/i.test(name)) {
      name = name.slice(0, -4);
    }
    name = name.slice(0, LEGACY_FILE_NAME_MAX - 4).replace(/[.\s]+$/, '');
    return name ? `${name}.pdf` : null;
  }

  // One line of plain text, at most 300 characters. It is only ever shown
  // through textContent.
  function sanitizeErrorMessage(value) {
    if (typeof value !== 'string') {
      return '';
    }
    const text = value.slice(0, 4000)
      .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return text.length > LEGACY_ERROR_MESSAGE_MAX
      ? `${text.slice(0, LEGACY_ERROR_MESSAGE_MAX - 1)}\u2026`
      : text;
  }

  function readLegacyUrlParams(search) {
    const out = { hide: [] };
    let params;
    try {
      params = new URLSearchParams(search);
    } catch (_) {
      return out;
    }
    // "true"/"1" and "false"/"0" only; anything else is not a boolean
    const flag = (name) => {
      const value = params.get(name);
      if (typeof value !== 'string' || value.length > 5) {
        return undefined;
      }
      const lowered = value.trim().toLowerCase();
      if (lowered === 'true' || lowered === '1') return true;
      if (lowered === 'false' || lowered === '0') return false;
      return undefined;
    };
    const oneOf = (name, table) => {
      const value = params.get(name);
      if (typeof value !== 'string' || value.length > 16) {
        return undefined;
      }
      const key = value.trim().toUpperCase();
      return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;
    };

    for (const name of Object.keys(LEGACY_BUTTON_IDS)) {
      if (flag(name) === false) {
        out.hide.push(name);
      }
    }
    for (const name of ['startDownload', 'startPrint', 'lastpage', 'rotatecw', 'rotateccw', 'useOnlyCssZoom']) {
      if (flag(name) === true) {
        out[name] = true;
      }
    }
    out.cursor = oneOf('cursor', LEGACY_CURSORS);
    out.scroll = oneOf('scroll', LEGACY_SCROLLS);
    out.spread = oneOf('spread', LEGACY_SPREADS);

    const locale = params.get('locale');
    if (typeof locale === 'string' && /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,3}$/.test(locale)) {
      out.locale = locale;
    }

    const fileName = sanitizeFileName(params.get('fileName'));
    if (fileName) {
      out.fileName = fileName;
    }

    // 20.0.1 wrote errorMessage=undefined into every URL that had no message
    const errorMessage = params.get('errorMessage');
    if (typeof errorMessage === 'string' && errorMessage !== 'undefined') {
      out.errorMessage = sanitizeErrorMessage(errorMessage);
    }
    out.errorOverride = flag('errorOverride') === true;
    out.errorAppend = flag('errorAppend') !== false;
    out.errorShow = flag('errorShow') !== false;
    return out;
  }

  let legacyParams = { hide: [] };
  try {
    legacyParams = readLegacyUrlParams(window.location.search);
  } catch (_) {
    // ignore
  }
  // Set by the first control message of a host component (see
  // handleControlMessage). From then on the URL parameters count for nothing.
  let hostConfigured = false;
  // #endregion

  // #region URL Security Validation
  let originalFileUrl = null;
  let urlValidationEnabled = true;

  // Read the urlValidation flag and baseline the file URL for THIS document
  // load. The baseline is deliberately not persisted across navigations: every
  // legitimate load (pdfSrc change, refresh) navigates the iframe and re-runs
  // this script, so a persisted baseline only produces false "tampered" alerts.
  // What we can and do detect is tampering WITHIN a load (hash/history changes).
  try {
    const __urlParams = new URLSearchParams(window.location.search);
    const __uv = __urlParams.get('urlValidation');
    if (__uv !== null) {
      const lowered = String(__uv).toLowerCase();
      urlValidationEnabled = !(lowered === '0' || lowered === 'false' || lowered === 'off');
    }
    originalFileUrl = __urlParams.get('file');
  } catch (_) {
    // ignore
  }

  function validateCurrentUrl() {
    if (!urlValidationEnabled || !originalFileUrl) {
      return true; // Skip validation if disabled or no original URL
    }

    const currentFileParam = new URLSearchParams(window.location.search).get('file');
    if (currentFileParam !== originalFileUrl) {
      showSecurityError('Unauthorized file access detected. The file URL has been tampered with.');
      return false;
    }

    return true;
  }

  function showSecurityError(message) {
    log(`Security warning: ${message}`, 'warn');

    // Send notification to parent window for Angular template handling
    postToPeer({
      type: 'ng2-pdfjs-viewer-security-warning',
      message: message,
      originalUrl: originalFileUrl,
      currentUrl: new URLSearchParams(window.location.search).get('file')
    });
  }

  // Detect in-document URL tampering (hash change / history manipulation)
  window.addEventListener('hashchange', validateCurrentUrl);
  window.addEventListener('popstate', validateCurrentUrl);
  // #endregion

  // #region Engine start failure
  // If PDF.js can't start (a browser too old for it, or one of its files failed
  // to load), PDFViewerApplication never appears and the host would show its
  // loading overlay forever. This script runs before the module scripts, so it
  // sees their errors; by DOMContentLoaded they have all run. Report it like a
  // document error and let the host app decide what its users see.
  let engineError = null;
  // Resolves to a short reason a script failed to load ('' when unknown)
  let engineErrorCause = Promise.resolve('');
  window.addEventListener('error', (event) => {
    if (engineError || typeof PDFViewerApplication !== 'undefined') return;
    const target = event.target;
    if (target && target.tagName === 'SCRIPT') {
      engineError = { name: 'ViewerLoadError', message: `Failed to load ${target.src}` };
      engineErrorCause = probeFailedScript(target.src);
    } else {
      engineError = { name: 'UnsupportedBrowser', message: event.message || 'Script error' };
    }
  }, true);

  // The error event of a script does not say why it failed. One HEAD request
  // for the same file does: a missing file, the app's index.html served in its
  // place, or a MIME type the browser refuses to run as a module. Best effort:
  // when the probe itself fails the reason is left out.
  function probeFailedScript(src) {
    if (!src || typeof fetch !== 'function') {
      return Promise.resolve('');
    }
    return fetch(src, { method: 'HEAD', cache: 'no-store' }).then((response) => {
      if (!response.ok) {
        return `the server answered HTTP ${response.status}`;
      }
      const type = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (/^(text|application)\/(x-)?(javascript|ecmascript)$/.test(type)) {
        return '';
      }
      if (type === 'text/html') {
        return 'the server answered with an HTML page (MIME type "text/html"), which is what a ' +
          'single-page-app fallback to index.html does for a file that is not there';
      }
      return `the server sent it with MIME type "${type || 'none'}", and browsers only run ` +
        'module scripts served as text/javascript';
    }).catch(() => '');
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (typeof PDFViewerApplication !== 'undefined') return;
    const { name, message } = engineError || { name: 'ViewerLoadError', message: 'PDF.js did not start' };
    // The probe started when the script failed, so it has usually answered by
    // now; never hold the report back for more than a second.
    const cause = Promise.race([
      engineErrorCause,
      new Promise((resolve) => setTimeout(() => resolve(''), 1000)),
    ]);
    cause.then((reason) => {
      const detail = reason ? `${message}: ${reason}` : message;
      const text = name === 'UnsupportedBrowser'
        ? `This browser can't run the PDF viewer (${detail})`
        : `The PDF viewer couldn't start (${detail})`;
      log(text, 'error');
      sendStateChangeNotification('loading', false, 'system');
      sendStateChangeNotification('error', text, 'system');
      sendEventNotification('documentError', { message: text, source: 'viewer', name });
      if (IS_TOP_LEVEL) {
        showErrorBar(text);
      }
    });
  });
  // #endregion

  // Readiness entry points (observer-free). PDF.js dispatches 'webviewerloaded'
  // on parent.document for same-origin embeds (the Angular component listens
  // there itself) and falls back to this document for cross-origin parents.
  // Either way, window.PDFViewerApplication is assigned before that dispatch,
  // and module scripts have run by DOMContentLoaded - so both hooks below see
  // the application object.
  // Init-time AppOptions from the host component (&pjsOptions=<json>). Must be
  // applied in the 'webviewerloaded' window: the viewer module has evaluated
  // (PDFViewerApplicationOptions exists) but run()/initialize() has not read
  // the options yet. Allowlisted - the URL is attacker-reachable surface.
  const PJS_OPTION_ALLOWLIST = new Set([
    'enableSignatureEditor', 'enableComment', 'enableXfa', 'enableScripting',
    'enablePermissions', 'enableAutoLinking', 'enableHighlightFloatingButton',
    'forcePageColors', 'pageColorsBackground', 'pageColorsForeground',
    'highlightEditorColors', 'defaultZoomValue', 'viewOnLoad',
    'sidebarViewOnLoad', 'scrollModeOnLoad', 'spreadModeOnLoad',
    'cursorToolOnLoad', 'printResolution', 'maxCanvasPixels', 'textLayerMode',
    'disablePageLabels', 'ignoreDestinationZoom', 'historyUpdateUrl',
    'disableHistory',
    // Page organization (views-manager editing: reorder/delete/extract/merge)
    'enableMerge', 'enableSplitMerge', 'enableUpdatedAddImage',
  ]);
  let initOptionsApplied = false;

  function applyInitTimeOptions() {
    if (initOptionsApplied || typeof PDFViewerApplicationOptions === 'undefined') {
      return;
    }
    initOptionsApplied = true;
    try {
      const raw = new URLSearchParams(window.location.search).get('pjsOptions');
      if (!raw) return;
      const parsed = JSON.parse(raw);
      for (const key of Object.keys(parsed)) {
        const value = parsed[key];
        const okType = ['string', 'number', 'boolean'].includes(typeof value);
        if (PJS_OPTION_ALLOWLIST.has(key) && okType) {
          PDFViewerApplicationOptions.set(key, value);
        } else {
          log(`Ignoring pjsOptions key outside allowlist: ${key}`, 'warn');
        }
      }
    } catch (error) {
      log(`Failed to apply init-time options: ${error.message}`, 'error');
    }
  }

  const onWebviewerLoaded = (event) => {
    // The parent document hears this event from every embedded viewer; only
    // react to the dispatch coming from this window.
    if (event.detail && event.detail.source && event.detail.source !== window) {
      return;
    }
    // Before the relay: a host component sets its own locale in there, and
    // that has to come second to win
    applyLegacyStartParams();
    relayWebviewerLoadedToOpener();
    applyInitTimeOptions();
    // Must land before _initializeViewerComponents destructures
    // externalServices - i.e. before run() proceeds past this event.
    patchSignatureStorage();
    checkViewerReadiness();
  };
  // For same-origin embeds (the normal ng2-pdfjs-viewer case) PDF.js dispatches
  // 'webviewerloaded' on parent.document, NOT on this document - listening only
  // here would miss it and the options would be applied after run() has already
  // read them. Register on both; the parent registration is best-effort
  // (cross-origin parents throw, and there PDF.js falls back to this document).
  // External-window mode: PDF.js dispatches 'webviewerloaded' on
  // parent.document, and a top-level window is its own parent, so the
  // component in the opener never hears it. Hand the opener's document the
  // same event PDF.js gives the parent of an embedded viewer. It is dispatched
  // synchronously, so the component can still set the locale and bind to the
  // event bus before run() goes on. Best effort: no opener, a closed one or
  // one on another origin is skipped.
  let webviewerLoadedRelayed = false;
  function relayWebviewerLoadedToOpener() {
    if (!IS_TOP_LEVEL || webviewerLoadedRelayed) {
      return;
    }
    webviewerLoadedRelayed = true;
    try {
      const opener = window.opener;
      if (!opener || opener.closed || !opener.document) {
        return;
      }
      opener.document.dispatchEvent(new CustomEvent('webviewerloaded', {
        bubbles: true,
        cancelable: true,
        detail: { source: window },
      }));
    } catch (_) {
      // Opener gone or on another origin: this viewer runs on its own
    }
  }

  document.addEventListener('webviewerloaded', onWebviewerLoaded);
  try {
    if (window.parent !== window && window.parent.document) {
      window.parent.document.addEventListener('webviewerloaded', onWebviewerLoaded);
      window.addEventListener('pagehide', () => {
        try {
          window.parent.document.removeEventListener('webviewerloaded', onWebviewerLoaded);
        } catch (_) { /* parent already gone */ }
      });
    }
  } catch (_) {
    // Cross-origin parent: PDF.js dispatches on this document instead.
  }
  document.addEventListener('DOMContentLoaded', () => {
    applyLegacyStartParams();
    if (typeof PDFViewerApplication !== 'undefined') {
      applyInitTimeOptions();
      patchSignatureStorage();
      checkViewerReadiness();
    }
  });
  
  // #region Legacy URL Parameters: Applying Them
  // What needs no document: the hidden buttons, and the two options PDF.js
  // reads while it initializes. Runs once, before PDF.js initializes and
  // before a host component is told the viewer exists.
  let legacyStartParamsApplied = false;
  function applyLegacyStartParams() {
    if (legacyStartParamsApplied) {
      return;
    }
    legacyStartParamsApplied = true;
    try {
      for (const name of legacyParams.hide) {
        const ids = LEGACY_BUTTON_IDS[name];
        toggleButtonVisibility(ids[0], ids[1], false);
      }
      if (typeof PDFViewerApplicationOptions !== 'undefined' && PDFViewerApplicationOptions) {
        if (legacyParams.locale) {
          PDFViewerApplicationOptions.set('localeProperties', { lang: legacyParams.locale });
        }
        if (legacyParams.useOnlyCssZoom) {
          setCssZoom(true);
        }
      }
    } catch (error) {
      log(`Failed to apply URL parameters: ${error.message}`, 'error');
    }
  }

  // What needs the document, as in 20.0.1 once its pages are loaded: the
  // tools and modes, the download name, then the actions. First document
  // only, and not at all when a host component has configured this viewer:
  // its inputs say what happens on load.
  let legacyDocumentParamsApplied = false;
  function applyLegacyDocumentParams(app) {
    if (legacyDocumentParamsApplied) {
      return;
    }
    legacyDocumentParamsApplied = true;
    if (hostConfigured || !app.pdfDocument) {
      return;
    }
    const run = (action, payload) => {
      try {
        updateControl(action, payload);
      } catch (_) {
        // logged by updateControl; the other parameters still apply
      }
    };
    if (legacyParams.cursor) run('set-cursor', legacyParams.cursor);
    if (legacyParams.scroll) run('set-scroll', legacyParams.scroll);
    if (legacyParams.spread) run('set-spread', legacyParams.spread);
    if (legacyParams.fileName) run('set-download-filename', legacyParams.fileName);
    if (legacyParams.rotatecw) run('trigger-rotate-cw', true);
    if (legacyParams.rotateccw) run('trigger-rotate-ccw', true);
    if (legacyParams.lastpage) run('go-to-last-page', true);
    if (legacyParams.startDownload) run('trigger-download', true);
    if (legacyParams.startPrint) run('trigger-print', true);
  }

  // The first control message of a host component
  function onHostConfigured() {
    if (hostConfigured) {
      return;
    }
    hostConfigured = true;
    if (!IS_TOP_LEVEL) {
      // Embedded in a component: it shows a failed load itself
      removeErrorBar();
    }
  }
  // #endregion

  // #region Error Bar
  // Stock PDF.js 6 reports a failed load on the console only. In a window of
  // its own (external-window mode, a hand-built link to viewer.html) nothing
  // else can show it, so the failure goes in a bar under the toolbar, where
  // PDF.js 2 had one. Embedded in a component the bar stays away: the
  // component has its own display, in the host page.
  //
  // The text is PDF.js's message for the failure; errorMessage is appended
  // to it, or replaces it (errorOverride, or errorAppend=false). The
  // settings start from the URL parameters and are replaced by the host
  // component's ('set-error-config').
  const errorDisplay = {
    show: legacyParams.errorShow !== false,
    message: legacyParams.errorMessage || '',
    override: legacyParams.errorOverride === true,
    append: legacyParams.errorAppend !== false,
  };
  // The failure on display (PDF.js's text), null when there is none
  let currentErrorText = null;
  let errorBarTimer = null;

  function composeErrorText(raw) {
    const custom = errorDisplay.message;
    if (!custom) {
      return raw;
    }
    return errorDisplay.override || !errorDisplay.append ? custom : `${raw} ${custom}`;
  }

  function renderErrorBar() {
    if (currentErrorText === null || typeof document.createElement !== 'function') {
      return;
    }
    let bar = document.getElementById('ng2ErrorBar');
    if (!errorDisplay.show) {
      if (bar) bar.remove();
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'ng2ErrorBar';
      bar.className = 'ng2-error-bar';
      bar.setAttribute('role', 'alert');
      const text = document.createElement('span');
      text.className = 'ng2-error-bar-text';
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'ng2-error-bar-close';
      close.setAttribute('aria-label', 'Close');
      close.textContent = '\u00d7';
      close.addEventListener('click', removeErrorBar);
      bar.appendChild(text);
      bar.appendChild(close);
      (document.getElementById('mainContainer') || document.body).appendChild(bar);
    }
    // textContent: the message can come from the URL, and is never markup
    bar.firstChild.textContent = composeErrorText(currentErrorText);
  }

  function showErrorBar(text) {
    currentErrorText = text;
    if (errorBarTimer !== null) {
      clearTimeout(errorBarTimer);
      errorBarTimer = null;
    }
    if (IS_TOP_LEVEL) {
      renderErrorBar();
    } else if (!hostConfigured) {
      // In a frame with no component heard from yet: either there is none
      // (viewer.html in a hand-made iframe) or its first message is on its
      // way. Give it a moment before drawing what it would draw itself.
      errorBarTimer = setTimeout(() => {
        errorBarTimer = null;
        if (!hostConfigured) {
          renderErrorBar();
        }
      }, 300);
    }
  }

  function removeErrorBar() {
    currentErrorText = null;
    if (errorBarTimer !== null) {
      clearTimeout(errorBarTimer);
      errorBarTimer = null;
    }
    const bar = document.getElementById('ng2ErrorBar');
    if (bar) {
      bar.remove();
    }
  }
  // #endregion

  // #region Host View Requests Between The Two Initial Views
  // For a document whose pages differ in size PDF.js sets its initial view
  // twice: when the first page is in, and again when all pages are (or 10
  // seconds have passed), from the bookmark and zoom it started with. A zoom
  // or page the host asks for between the two, typically from an
  // (onDocumentLoad) handler, would be undone by the second pass. What the
  // host asked for in that window is kept here and applied again after it.
  //
  // One record per document, from 'pagesinit' until the second pass is over:
  // { pdfDocument, pagesLoaded, zoom?, page? }
  let viewSettle = null;

  // A zoom or page from the host. Before the first pass it reaches PDF.js as
  // the initial view (updateZoom, setPageNumber) and there is nothing to keep.
  function noteHostView(app, part) {
    if (viewSettle && viewSettle.pdfDocument === app.pdfDocument && app.isInitialViewSet) {
      Object.assign(viewSettle, part);
    }
  }

  function finishViewSettle(app, record) {
    if (viewSettle !== record) {
      return; // done already, or another document's turn
    }
    viewSettle = null;
    const viewer = app.pdfViewer;
    if (app.pdfDocument !== record.pdfDocument || !viewer || viewer.hasEqualPageSizes !== false) {
      return; // equal page sizes: there was no second pass
    }
    if (record.zoom !== undefined) {
      updateZoom(record.zoom);
    }
    if (record.page >= 1 && record.page <= app.pagesCount) {
      app.page = record.page;
    }
  }

  function installViewSettle(app) {
    // PDF.js makes its second pass in the microtasks that follow whichever
    // comes last, the first pass or the pages; a timer started from there
    // runs after it.
    const finishSoon = (record) => {
      if (record.pagesLoaded && app.isInitialViewSet) {
        setTimeout(() => finishViewSettle(app, record), 0);
      }
    };
    app.eventBus.on('pagesinit', () => {
      const record = (viewSettle = { pdfDocument: app.pdfDocument, pagesLoaded: false });
      const pagesPromise = app.pdfViewer && app.pdfViewer.pagesPromise;
      if (pagesPromise && typeof pagesPromise.then === 'function') {
        pagesPromise.then(() => {
          record.pagesLoaded = true;
          finishSoon(record);
        }, () => {});
      }
    });
    // Dispatched right after the first pass
    app.eventBus.on('documentinit', () => {
      const record = viewSettle;
      if (!record) {
        return;
      }
      finishSoon(record);
      // PDF.js stops waiting for the pages 10 seconds after the first pass
      setTimeout(() => finishViewSettle(app, record), 10250);
    });
  }

  // A page the host just went to. PDF.js notes where the view is on its next
  // scroll event ('updateviewarea' follows), and a zoom change before that
  // scrolls back to where the view was: page then zoom from one handler
  // ended on the old page.
  let hostPageJumpPending = false;
  // #endregion

  // #region Constants and Configuration
  // Command tracking for zoom to prevent infinite loops
  const ZoomCommandTracker = {
    activeZoomCommand: false,
    
    markZoomCommandStart() {
      this.activeZoomCommand = true;
    },
    
    markZoomCommandEnd() {
      this.activeZoomCommand = false;
    },
    
    isZoomCommandActive() {
      return this.activeZoomCommand;
    }
  };
  
  // Readiness state management
  const ViewerReadiness = {
    NOT_LOADED: 0,
    VIEWER_LOADED: 1,      // PDFViewerApplication exists
    VIEWER_INITIALIZED: 2, // PDFViewerApplication.initialized = true
    EVENTBUS_READY: 3,     // Event bus is available and ready
    COMPONENTS_READY: 4,   // All required components available
    DOCUMENT_LOADED: 5     // PDF document fully loaded
  };
  
  // Pure event-driven architecture - no action categorization needed
  // All actions are dispatched at required readiness levels by Universal Dispatcher
  // #endregion

  // #region State Management
  let currentReadiness = ViewerReadiness.NOT_LOADED;
  let diagnosticLogs = false; // Default to false for production
  // #endregion

  // #region Utility Functions
  function log(message, level = 'info') {
    if (!diagnosticLogs) return; // Only log when diagnostic logs are enabled
    
    const timestamp = new Date().toISOString();
    const prefix = '[PostMessage]';
    
      switch (level) {
        case 'error':
        console.error(`${prefix} ${timestamp} ERROR: ${message}`);
          break;
        case 'warn':
        console.warn(`${prefix} ${timestamp} WARN: ${message}`);
          break;
        default:
        console.log(`${prefix} ${timestamp} INFO: ${message}`);
    }
  }

  // Set diagnostic logs mode
  function setDiagnosticLogs(enabled) {
    diagnosticLogs = enabled;
  }

  // Button visibility control helper (consolidated from separate module).
  // Toggle PDF.js's own `hidden` (so a button PDF.js hides by default, e.g.
  // openFile, is revealed on show) AND our `ng2-btn-hidden`. The latter is what
  // makes a HIDE stick: PDF.js re-asserts `hidden` on the print button on every
  // document load via its `printingallowed` handler, which would otherwise wipe
  // our hide and bring the button back (Issue #373, deterministic with the fast
  // local load of a Blob source). `ng2-btn-hidden` (display:none !important) is
  // never touched by PDF.js, so the consumer's choice survives.
  function toggleButtonVisibility(primaryId, secondaryId, visible) {
    const ids = secondaryId ? [primaryId, secondaryId] : [primaryId];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) continue;
      el.classList.toggle('hidden', !visible);
      el.classList.toggle('ng2-btn-hidden', !visible);
    }
  }

  // Generic element visibility control for toolbar/sidebar groups
  function toggleElementVisibilityById(elementId, visible) {
    const el = document.getElementById(elementId);
    if (!el) {
      log(`Element not found for visibility toggle: ${elementId}`, 'warn');
      return;
    }
    el.classList.toggle('hidden', !visible);
  }

  // Toolbar section visibility control that preserves layout
  function toggleToolbarSectionVisibility(elementId, visible) {
    const el = document.getElementById(elementId);
    if (!el) {
      log(`Toolbar section not found for visibility toggle: ${elementId}`, 'warn');
      return;
    }
    
    // Use CSS class instead of inline styles (CSP-safe)
    el.classList.toggle('ng2-hidden-section', !visible);
  }
  
  // Readiness state management. Fires only on increases; announces each
  // increase at EVENTBUS_READY or above to the parent (which gates queued
  // actions on the reported level).
  function setReadiness(readiness) {
    if (readiness <= currentReadiness) {
      return;
    }
    log(`Readiness state changed: ${currentReadiness} → ${readiness}`);
    currentReadiness = readiness;
    if (currentReadiness >= ViewerReadiness.EVENTBUS_READY) {
      initializePostMessageAPI();
    }
  }
  
  // Note: Density styles now loaded from external ng2-customization.css (CSP-safe)
  
  // Enhanced zoom transformation function
  function transformZoomFromViewer(scale, app) {
    if (typeof scale === 'string') {
      return scale;
    }
    
    if (app?.pdfViewer) {
      const viewer = app.pdfViewer;
      
      // Check for special zoom modes
      const specialModes = ['page-fit', 'page-width', 'page-actual', 'auto'];
      if (specialModes.includes(viewer.currentScaleValue)) {
        return viewer.currentScaleValue;
      }
      
      // Check predefined zoom levels
      const predefinedZooms = {
        0.5: '0.5', 0.75: '0.75', 1: '1', 1.25: '1.25', 
        1.5: '1.5', 2: '2', 3: '3', 4: '4'
      };
      
      for (const [zoomLevel, zoomValue] of Object.entries(predefinedZooms)) {
        if (Math.abs(scale - parseFloat(zoomLevel)) < 0.01) {
          return zoomValue;
        }
      }
    }
    
    return typeof scale === 'number' ? `${Math.round(scale * 100)}%` : 'auto';
  }

  // Send state change notifications to Angular component
  function sendStateChangeNotification(property, value, source = 'user') {
    try {
      const message = {
        type: 'state-change',
        property: property,
        value: value,
        source: source,
        timestamp: Date.now()
      };

      postToPeer(message);
    } catch (error) {
      log(`Failed to send state change notification: ${error.message}`, 'error');
    }
  }

  // Send event notifications to Angular component
  function sendEventNotification(eventName, eventData) {
    try {
      const message = {
        type: 'event-notification',
        eventName: eventName,
        eventData: eventData,
        timestamp: Date.now()
      };

      postToPeer(message);
    } catch (error) {
      log(`Failed to send event notification: ${error.message}`, 'error');
    }
  }

  function sendResponse(id, response) {
    if (id) {
      postToPeer({
        type: 'control-response',
        id: id,
        ...response,
        timestamp: Date.now()
      });
    }
  }

  function getState() {
    const app = PDFViewerApplication;
    if (!app) {
      return { ready: false };
    }
    
    return {
      ready: app.initialized,
      page: app.page,
      pagesCount: app.pagesCount,
      currentScale: app.pdfViewer ? app.pdfViewer.currentScale : null,
      currentScaleValue: app.pdfViewer ? app.pdfViewer.currentScaleValue : null,
      pagesRotation: app.pdfViewer ? app.pdfViewer.pagesRotation : null,
      scrollMode: app.pdfViewer ? app.pdfViewer.scrollMode : null,
      spreadMode: app.pdfViewer ? app.pdfViewer.spreadMode : null
    };
  }

  // Common control update utilities
  const ControlUtils = {
    // Common mode update pattern with event bus. A value that is not in the
    // map throws, so the control response says success: false instead of
    // reporting a change that did not happen (setScroll('diagonal')).
    updateModeViaEventBus: function(eventName, modeValue, modeMap, propertyName) {
      const app = PDFViewerApplication;
      if (!app?.eventBus) {
        log('EventBus not available for mode update', 'error');
        throw new Error(`Cannot set the ${propertyName}: the viewer is not ready`);
      }

      const upperMode = typeof modeValue === 'string' ? modeValue.trim().toUpperCase() : modeValue;
      const mode = Object.prototype.hasOwnProperty.call(modeMap, upperMode) ? modeMap[upperMode] : undefined;
      if (mode === undefined) {
        log(`Unknown ${propertyName}: ${modeValue}`, 'warn');
        const names = Object.keys(modeMap).filter((key) => key.length > 1).map((key) => key.toLowerCase());
        throw new Error(`Unknown ${propertyName} "${modeValue}": use ${names.join(', ')}`);
      }
      app.eventBus.dispatch(eventName, { mode });

      // NOTE: State change notifications are sent by the bidirectional event listeners
      // when the actual mode change occurs in PDF.js, not immediately when we dispatch
      // This prevents infinite loops and ensures we only notify on actual changes
    }
  };
  // #endregion

  // #region Initialization and Setup
  
  // Enhanced readiness checking with proper async initialization handling
  function checkViewerReadiness() {
    const app = PDFViewerApplication;
    
    if (!app) {
      setReadiness(ViewerReadiness.NOT_LOADED);
      return;
    }
    
    setReadiness(ViewerReadiness.VIEWER_LOADED);
    
    // Handle async initialization properly
    if (app.initializedPromise) {
      app.initializedPromise.then(() => {
        setReadiness(ViewerReadiness.VIEWER_INITIALIZED);
        
        // Check if event bus is ready
        if (app.eventBus && typeof app.eventBus.dispatch === 'function') {
          setReadiness(ViewerReadiness.EVENTBUS_READY);
          
          // Check if key components are available
          if (app.pdfViewer && app.pdfCursorTools) {
            setReadiness(ViewerReadiness.COMPONENTS_READY);
            
            // CSS zoom setting is now handled via PostMessage configuration
            // No need to check global window variables
          }
        }
      }).catch(error => {
        log(`PDFViewerApplication initialization failed: ${error.message}`, 'error');
      });
    } else if (app.initialized) {
      // Fallback for synchronous check (though this should be async)
      setReadiness(ViewerReadiness.VIEWER_INITIALIZED);
      
      // Check if event bus is ready
      if (app.eventBus && typeof app.eventBus.dispatch === 'function') {
        setReadiness(ViewerReadiness.EVENTBUS_READY);
        
        // Check if key components are available
        if (app.pdfViewer && app.pdfCursorTools) {
          setReadiness(ViewerReadiness.COMPONENTS_READY);
          
          // CSS zoom setting is now handled via PostMessage configuration
          // No need to check global window variables
        }
      }
    }
  }
  
  let apiInitialized = false; // One-time setup guard

  function initializePostMessageAPI() {
    if (!apiInitialized) {
      apiInitialized = true;

      // Add message listener
      window.addEventListener('message', handleControlMessage);

      // Expose API for external access
      window.Ng2PdfJsViewerAPI = {
        updateControl: updateControl,
        getState: getState,
        isReady: () => currentReadiness >= ViewerReadiness.EVENTBUS_READY,
        getReadiness: () => currentReadiness
      };

      // Set up event listeners for readiness changes
      setupReadinessEventListeners();
    }

    // Announce every readiness increase - the parent gates queued actions
    // (e.g. document-level ones) on the reported level.
    postToPeer({
      type: 'postmessage-ready',
      timestamp: Date.now(),
      readiness: currentReadiness,
      version: WRAPPER_VERSION,
      instanceId: INSTANCE_ID
    });
  }
  
  function setupReadinessEventListeners() {
    const app = PDFViewerApplication;
    if (!app || !app.eventBus) return;
    
    // Set up error event listeners immediately (before document loads)
    setupErrorEventListeners();
    
    // Loading state integration for overlay control
    // MUST be set up early (before document loading begins) to catch documentinit/pagesinit events
    // Event-driven only; idempotent notifications, no flags or polling
    app.eventBus.on('documentinit', () => sendStateChangeNotification('loading', true, 'system'));
    app.eventBus.on('pagesinit', () => sendStateChangeNotification('loading', true, 'system'));
    app.eventBus.on('pagerendered', () => sendStateChangeNotification('loading', false, 'system'));
    app.eventBus.on('pagesloaded', () => sendStateChangeNotification('loading', false, 'system'));
    
    // A new document is coming up: the failure of the previous one is history
    app.eventBus.on('pagesinit', removeErrorBar);

    // Zoom and page asked for around PDF.js's two initial views
    installViewSettle(app);
    app.eventBus.on('updateviewarea', () => { hostPageJumpPending = false; });

    // URL parameters that need the document. After the microtasks of
    // 'pagesloaded', where PDF.js may set its initial view a second time.
    app.eventBus.on('pagesloaded', () => setTimeout(() => applyLegacyDocumentParams(app), 0));

    // Listen for document loaded event
    app.eventBus.on('documentloaded', () => {
      setReadiness(ViewerReadiness.DOCUMENT_LOADED);
      
      // Set up bidirectional event listeners once document is loaded
      setupBidirectionalEventListeners();
    });
    
    // Listen for pages loaded event
    app.eventBus.on('pagesloaded', () => {
      // Ensure we're at least at components ready level
      if (currentReadiness < ViewerReadiness.COMPONENTS_READY) {
        setReadiness(ViewerReadiness.COMPONENTS_READY);
      }
    });

    // Form widget edit relay for [(formData)] two-way binding
    installFormChangeRelay();

    // Put zoom and page right for a viewer that loaded while it had no size
    installHiddenViewRestore(app);

    // Page-organization relay (reorder/delete/extract/merge via the views
    // manager when enablePageEditing is on)
    app.eventBus.on('pagesedited', (evt) => {
      // PDF.js dispatches { source, pagesMapper, type } where type is the
      // operation name ('move', 'delete', 'copy', 'extract', ...).
      sendEventNotification('pagesEdited', {
        operation: (evt && (evt.type || evt.operation)) || 'edit',
        pagesCount: app.pagesCount,
      });
    });

    // Watermark virtualized pages as they render
    app.eventBus.on('pagerendered', (evt) => {
      if (watermarkConfig && evt && evt.source && evt.source.div) {
        applyWatermarkToPage(evt.source.div);
      }
    });

    // Print blocking must wrap the viewer's own window.print replacement,
    // which exists only after the viewer module ran - hence installed here.
    if (!window._ng2PrintWrapped) {
      window._ng2PrintWrapped = true;
      const viewerPrint = window.print.bind(window);
      window.print = function () {
        if (protectionState.blockPrint) {
          log('Printing blocked by content protection', 'warn');
          return;
        }
        viewerPrint();
      };
    }

    // Download blocking. Every way PDF.js saves the document - its toolbar
    // buttons, Ctrl+S, a SaveAs action inside a PDF, triggerDownload() - ends
    // in downloadManager.download(), so that is where blockDownload stops
    // it; hiding the buttons alone left the other routes open.
    // getDocumentAsBlob() is the host app's own call and is not affected.
    try {
      const downloadManager = app.downloadManager;
      if (downloadManager && typeof downloadManager.download === 'function' && !downloadManager._ng2DownloadWrapped) {
        const viewerDownload = downloadManager.download.bind(downloadManager);
        downloadManager.download = function (...args) {
          if (protectionState.blockDownload) {
            log('Download blocked by content protection', 'warn');
            return undefined;
          }
          return viewerDownload(...args);
        };
        downloadManager._ng2DownloadWrapped = true;
      }
    } catch (_) {
      // no download manager in this build: the buttons and shortcut are still blocked
    }

    // Annotation editor state relay (PDF.js 5.4+ event name). Carries the
    // undo/redo/empty/edit flags hosts need for save-button UX. PDF.js nests
    // the flags under evt.details ({ source, details: {...} }); only plain
    // fields are forwarded - the event object itself is not cloneable.
    app.eventBus.on('editingstateschanged', (evt) => {
      const state = (evt && evt.details) || evt || {};
      sendEventNotification('annotationEditorStateChange', {
        isEditing: state.isEditing === true,
        isEmpty: state.isEmpty === true,
        hasSomethingToUndo: state.hasSomethingToUndo === true,
        hasSomethingToRedo: state.hasSomethingToRedo === true,
        hasSelectedEditor: state.hasSelectedEditor === true,
      });
    });

    // Mode switches (user clicking editor toolbar buttons) relay so [annotationEditor]
    // two-way consumers can track the active editor.
    app.eventBus.on('switchannotationeditormode', (evt) => {
      const names = { '-1': 'disable', 0: 'none', 3: 'freetext', 9: 'highlight', 13: 'stamp', 15: 'ink', 101: 'signature', 102: 'comment' };
      sendEventNotification('annotationEditorModeChange', {
        mode: names[String(evt.mode)] ?? 'none',
      });
    });

    // Password-protected documents never reach documentinit/pagesloaded until
    // unlocked, so the host spinner would cover the password dialog forever
    // (issue #303). PDF.js exposes no eventBus event for the prompt, so wrap
    // its open() to drop the loading overlay and tell the host app.
    try {
      const prompt = app.passwordPrompt;
      if (prompt && typeof prompt.open === 'function' && !prompt._ng2OpenPatched) {
        const originalOpen = prompt.open.bind(prompt);
        prompt.open = function (...args) {
          sendStateChangeNotification('loading', false, 'system');
          sendEventNotification('passwordPrompt', {});
          return originalOpen(...args);
        };
        prompt._ng2OpenPatched = true;
      }
    } catch (_) {
      // prompt unavailable (non-standard build) - spinner keeps default behavior
    }
  }
  // #endregion

  // #region Message Handling
  function handleControlMessage(event) {
    // Accept control messages only from the embedding window. Anything else
    // (other iframes, extensions, unrelated broadcasts) must not drive the
    // viewer - and null/foreign data must not throw on destructuring.
    // In external-window mode the embedding window is the opener; there the
    // sender's origin is checked too, because an opener can be navigated to
    // another site while this window stays open.
    const peer = getPeer();
    if (!peer || event.source !== peer || !event.data) {
      return;
    }
    if (IS_TOP_LEVEL && event.origin !== window.location.origin) {
      return;
    }
    // Tagged for another load of this window (a viewer whose document was
    // replaced here by another viewer sharing the window's name)
    if (channelId && event.data.channel !== channelId) {
      return;
    }

    const { type, action, payload, id } = event.data;

    if (type === 'host-response') {
      // Reply to a wrapper-initiated request (e.g. signature storage hooks)
      const pending = pendingHostRequests.get(event.data.requestId);
      if (pending) {
        pendingHostRequests.delete(event.data.requestId);
        if (event.data.error) {
          pending.reject(new Error(event.data.error));
        } else {
          pending.resolve(event.data.data);
        }
      }
      return;
    }

    if (type === 'control-update') {
      onHostConfigured();
      try {
        // Universal Dispatcher has already verified readiness - just execute.
        // Query actions return data (possibly a Promise); plain actions
        // return undefined and keep the original response shape.
        const result = updateControl(action, payload);
        Promise.resolve(result).then(
          (data) => sendResponse(
            id,
            data !== undefined
              ? { success: true, action, data }
              : { success: true, action, payload }
          ),
          (error) => {
            const errorMsg = `Error processing ${action}: ${error.message}`;
            log(errorMsg, 'error');
            sendResponse(id, { success: false, error: errorMsg });
          }
        );
      } catch (error) {
        const errorMsg = `Error processing ${action}: ${error.message}`;
        log(errorMsg, 'error');
        sendResponse(id, { success: false, error: errorMsg });
      }
    }
  }
  // #endregion

  // #region Host Signature Storage
  // When the host app provides a [signatureStorage] hook, saved signatures
  // round-trip to the parent (server/per-user persistence) instead of this
  // iframe's localStorage. The PDF.js factory is patched at webviewerloaded;
  // the returned storage delegates per call, so the host can enable the hook
  // any time before the user first opens the signature dialog.
  let hostSignatureStorageEnabled = false;
  let hostRequestSeq = 0;
  const pendingHostRequests = new Map();

  function requestFromHost(action, payload) {
    return new Promise((resolve, reject) => {
      const requestId = 'host-' + (++hostRequestSeq);
      pendingHostRequests.set(requestId, { resolve, reject });
      postToPeer({
        type: 'host-request',
        requestId: requestId,
        action: action,
        payload: payload,
        timestamp: Date.now()
      });
      setTimeout(() => {
        if (pendingHostRequests.delete(requestId)) {
          reject(new Error('Host request timed out: ' + action));
        }
      }, 10000);
    });
  }

  let signatureUuidCounter = 0;
  function generateSignatureUuid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const bytes = crypto.getRandomValues(new Uint8Array(8));
      let hex = '';
      for (let i = 0; i < bytes.length; i++) {
        hex += bytes[i].toString(16).padStart(2, '0');
      }
      return 'sig-' + hex;
    }
    // Last resort for environments without Web Crypto: this id is only a
    // storage key for a saved signature, never a security token.
    return 'sig-' + Date.now().toString(36) + '-' + (++signatureUuidCounter).toString(36);
  }

  let signatureStoragePatched = false;
  function patchSignatureStorage() {
    if (signatureStoragePatched) {
      return;
    }
    const app = typeof PDFViewerApplication !== 'undefined' ? PDFViewerApplication : null;
    const services = app && app.externalServices;
    if (!services || typeof services.createSignatureStorage !== 'function') {
      return;
    }
    signatureStoragePatched = true;
    const origFactory = services.createSignatureStorage.bind(services);
    services.createSignatureStorage = (eventBus, signal) => {
      const stock = origFactory(eventBus, signal);
      // Same surface as PDF.js's SignatureStorage (all async); the 5-signature
      // cap matches the stock UI's expectations. Every host round-trip is
      // guarded: PDF.js awaits these in unprotected paths (dialog open, add
      // button), so a hook failure/timeout must degrade gracefully, never
      // reject into the viewer UI.
      return {
        async getAll() {
          if (!hostSignatureStorageEnabled) {
            return stock.getAll();
          }
          try {
            const obj = await requestFromHost('signature-storage-get-all', null);
            return new Map(Object.entries(obj || {}));
          } catch (e) {
            log('signatureStorage getAll failed: ' + e.message, 'warn');
            return new Map();
          }
        },
        async size() {
          if (!hostSignatureStorageEnabled) {
            return stock.size();
          }
          return (await this.getAll()).size; // getAll never rejects
        },
        async isFull() {
          if (!hostSignatureStorageEnabled) {
            return stock.isFull();
          }
          return (await this.size()) >= 5;
        },
        async create(data) {
          if (!hostSignatureStorageEnabled) {
            return stock.create(data);
          }
          try {
            if (await this.isFull()) {
              return null;
            }
            const uuid = generateSignatureUuid();
            await requestFromHost('signature-storage-save', { uuid: uuid, data: data });
            return uuid;
          } catch (e) {
            // PDF.js treats a null create as 'not stored' and carries on
            log('signatureStorage save failed: ' + e.message, 'warn');
            return null;
          }
        },
        async delete(uuid) {
          if (!hostSignatureStorageEnabled) {
            return stock.delete(uuid);
          }
          try {
            await requestFromHost('signature-storage-delete', { uuid: uuid });
            return true;
          } catch (e) {
            log('signatureStorage delete failed: ' + e.message, 'warn');
            return false;
          }
        }
      };
    };
  }
  // #endregion

  // #region Annotation Restore
  // Rebuild editor annotations from their serialized form (the exact format
  // 'get-annotations' returns) by riding PDF.js's own page-clone machinery:
  // entries written to annotationStorage with isClone are picked up by
  // findClonesForPage() whenever a page's editor layer renders. isCopy makes
  // render() paint content for editors without an annotationElementId, and
  // isClone also suppresses the paste offset, so annotations land exactly
  // where they were exported. For pages whose editor layer is already
  // rendered, findClonesForPage is invoked directly.
  function countPendingRestores(storage) {
    // Raw clone data still waiting for its page to render (deserialized
    // editors are class instances and expose serialize()). AnnotationStorage
    // is iterable as [id, value] pairs - the same iteration
    // findClonesForPage uses.
    let pending = 0;
    try {
      for (const pair of storage) {
        const value = pair && pair[1];
        if (value && value.isClone === true && typeof value.serialize !== 'function') {
          pending++;
        }
      }
    } catch (_) {
      // Not iterable in this PDF.js build - report none pending
    }
    return pending;
  }

  // Best-effort input points for signature strokes: the non-copy serialized
  // form carries bezier outlines ('lines': [NaN,NaN,NaN,NaN, x1,y1, then
  // (c1x,c1y,c2x,c2y,x,y) triples]) but no input points, while PDF.js's draw
  // deserializer requires paths.{lines,points}. Derive the on-curve points
  // from each line - the same data the deserializer's own !lines branch
  // round-trips from.
  function pointsFromLine(line) {
    const pts = [line[4], line[5]];
    for (let i = 6; i + 5 < line.length; i += 6) {
      pts.push(line[i + 4], line[i + 5]);
    }
    return pts;
  }

  function sanitizeRestoreItem(data) {
    const clean = {};
    for (const key of Object.keys(data)) {
      // An own '__proto__'/'constructor' key (possible through structured
      // clone) would mutate the copy's prototype via [[Set]] - drop them.
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      clean[key] = data[key];
    }
    if (clean.isSignature === true && !clean.paths && Array.isArray(clean.lines)) {
      clean.paths = {
        lines: clean.lines,
        points: clean.lines.map(pointsFromLine),
      };
    }
    return clean;
  }

  function restoreEditorAnnotations(list) {
    const app = PDFViewerApplication;
    const storage = app.pdfDocument.annotationStorage;
    const layerProps = app.pdfViewer && app.pdfViewer._layerProperties;
    const uiManager = layerProps && layerProps.annotationEditorUIManager;
    if (!uiManager || typeof uiManager.getId !== 'function' ||
        typeof uiManager.findClonesForPage !== 'function') {
      // Without the editor UI manager nothing can ever pick the entries up,
      // and non-editor ids would silently corrupt save-document output.
      throw new Error('Annotation editor is not initialized - cannot restore annotations');
    }
    const pageIndexes = new Set();
    const pendingBefore = countPendingRestores(storage);
    let queued = 0;
    let rejected = 0;
    for (const data of list) {
      // An out-of-range pageIndex would make PDF.js's save path reject for
      // the rest of the session - validate instead of queueing blindly.
      if (!data || !Number.isInteger(data.pageIndex) ||
          data.pageIndex < 0 || data.pageIndex >= app.pagesCount) {
        rejected++;
        continue;
      }
      const clean = sanitizeRestoreItem(data);
      const id = uiManager.getId();
      storage.setValue(id, Object.assign(clean, {
        id: id,
        isCopy: true,
        isClone: true
      }));
      pageIndexes.add(clean.pageIndex);
      queued++;
    }
    const pulls = [];
    for (const pageIndex of pageIndexes) {
      const pageView = app.pdfViewer.getPageView(pageIndex);
      const builder = pageView && pageView.annotationEditorLayer;
      const layer = builder && builder.annotationEditorLayer;
      if (layer && layer.div) {
        pulls.push(
          Promise.resolve(uiManager.findClonesForPage(layer)).then(() => {
            // layer.render() recomputes div.hidden, but a direct pull does
            // not - unhide layers that just gained their first editors
            // (mode 'none' keeps empty layers hidden).
            layer.div.hidden = layer.isEmpty;
          }).catch(() => {})
        );
      }
    }
    return Promise.all(pulls).then(() => {
      // Diff against the pre-call snapshot so leftovers from earlier calls
      // are not billed to this one (approximate when a pull consumes an old
      // pending entry on the same page - clamped to stay sane).
      const pending = Math.max(0, countPendingRestores(storage) - pendingBefore);
      return {
        restored: Math.max(0, queued - pending),
        pending: pending,
        rejected: rejected,
      };
    });
  }
  // #endregion

  // #region Control Update Functions
  function updateControl(action, payload) {
    const app = PDFViewerApplication;
    
    // Validate that PDFViewerApplication is available
    if (!app) {
      log('PDFViewerApplication not available', 'error');
      return;
    }
    
    try {
      // Note: Density styles loaded from external ng2-customization.css (CSP-safe)
      switch (action) {
        // Button visibility controls (using consolidated helper function)
        case 'show-download':
          toggleButtonVisibility('downloadButton', 'secondaryDownload', payload);
          break;
        case 'show-print':
          toggleButtonVisibility('printButton', 'secondaryPrint', payload);
          break;
        case 'show-fullscreen':
          toggleButtonVisibility('presentationMode', null, payload);
          break;
        case 'show-find':
          toggleButtonVisibility('viewFindButton', null, payload);
          break;
        case 'show-bookmark':
          toggleButtonVisibility('viewBookmark', null, payload);
          break;
        case 'show-openfile':
          toggleButtonVisibility('openFile', 'secondaryOpenFile', payload);
          break;
        case 'show-annotations':
          toggleAnnotations(payload);
          break;
        
        case 'set-toolbar-density': {
          // Apply compact/comfortable density by toggling a class on #toolbarContainer
          const container = document.getElementById('toolbarContainer');
          if (container) {
            container.classList.remove('density-default','density-compact','density-comfortable');
            const density = typeof payload === 'string' ? payload : 'default';
            container.classList.add(`density-${density}`);
          }
          break;
        }
        case 'set-sidebar-width': {
          // Use CSS variable only (CSP-safe) - width applied via ng2-customization.css.
          // #viewsManager defines its own --sidebar-width locally, so the value is
          // carried on a dedicated inherited variable and re-mapped there.
          const outer = document.getElementById('outerContainer');
          if (outer && typeof payload === 'string' && payload.trim() !== '') {
            outer.style.setProperty('--ng2-sidebar-width', payload);
          }
          break;
        }
        case 'set-toolbar-position': {
          const outer = document.getElementById('outerContainer');
          if (outer) {
            outer.classList.remove('toolbar-bottom');
            if (payload === 'bottom') outer.classList.add('toolbar-bottom');
          }
          break;
        }
        case 'set-sidebar-position': {
          const outer = document.getElementById('outerContainer');
          if (outer) {
            outer.classList.remove('sidebar-right');
            if (payload === 'right') outer.classList.add('sidebar-right');
          }
          break;
        }
        case 'set-responsive-breakpoint': {
          const value = typeof payload === 'number' ? `${payload}px` : `${payload}`;
          const outer = document.getElementById('outerContainer');
          if (outer && value) {
            outer.style.setProperty('--ng2-responsive-breakpoint', value);
          }
          break;
        }
        
        case 'show-toolbar-left':
          toggleToolbarSectionVisibility('toolbarViewerLeft', payload);
          break;
        case 'show-toolbar-middle':
          toggleToolbarSectionVisibility('toolbarViewerMiddle', payload);
          break;
        case 'show-toolbar-right':
          toggleToolbarSectionVisibility('toolbarViewerRight', payload);
          break;
        case 'show-secondary-toolbar-toggle':
          toggleElementVisibilityById('secondaryToolbarToggle', payload);
          break;
        case 'show-sidebar':
          // PDF.js 5.4+ replaced #sidebarContainer with the #viewsManager panel;
          // also hide its toolbar toggle so a hidden sidebar can't be reopened.
          toggleElementVisibilityById('viewsManager', payload);
          toggleElementVisibilityById('viewsManagerToggleButton', payload);
          break;
        case 'show-sidebar-left':
          // Old #toolbarSidebarLeft (view-switch buttons) maps to the views
          // selector dropdown in the redesigned sidebar header.
          toggleElementVisibilityById('viewsManagerSelector', payload);
          break;
        case 'show-sidebar-right':
          // Old #toolbarSidebarRight (current-outline button) equivalent.
          toggleElementVisibilityById('viewsManagerCurrentOutlineButton', payload);
          break;
        
        // Mode controls
        case 'set-zoom':
          if (hostPageJumpPending && app.isInitialViewSet && app.pdfViewer &&
              typeof app.pdfViewer.update === 'function') {
            // Let PDF.js see the page it was just sent to (see hostPageJumpPending)
            hostPageJumpPending = false;
            app.pdfViewer.update();
          }
          updateZoom(payload);
          noteHostView(app, { zoom: payload });
          break;
        case 'set-cursor':
          updateCursor(payload);
          break;
        case 'set-scroll':
          // The eventBus dispatch makes PDF.js set pdfViewer.scrollMode itself
          ControlUtils.updateModeViaEventBus('switchscrollmode', payload,
            { 'VERTICAL': 0, 'V': 0, 'HORIZONTAL': 1, 'H': 1, 'WRAPPED': 2, 'W': 2, 'PAGE': 3, 'P': 3 },
            'scroll mode');
          break;
        case 'set-spread':
          ControlUtils.updateModeViaEventBus('switchspreadmode', payload,
            { 'NONE': 0, 'N': 0, 'ODD': 1, 'O': 1, 'EVEN': 2, 'E': 2 },
            'spread mode');
          break;
        
        // Navigation controls
        case 'set-page':
          setPageNumber(payload);
          hostPageJumpPending = app.isInitialViewSet === true;
          noteHostView(app, { page: parseInt(payload, 10) });
          break;
        case 'set-rotation':
          // Universal Dispatcher guarantees PDFViewerApplication.initialized at readiness level 5
          const rotation = parseInt(payload, 10);
          if ([0, 90, 180, 270].includes(rotation)) {
            // Set rotation on pdfViewer to trigger proper refresh
            PDFViewerApplication.pdfViewer.pagesRotation = rotation;
            // Note: No need to send state change notification here - 
            // PDF.js will fire 'rotationchanging' event which we handle separately
          } else {
            log(`Invalid rotation: ${payload}`, 'warn');
            throw new Error(`Invalid rotation "${payload}": use 0, 90, 180 or 270`);
          }
          break;
        case 'go-to-last-page':
          if (payload === true) {
            // Universal Dispatcher guarantees PDFViewerApplication.initialized at readiness level 5.
            // Through setPageNumber, so that before the initial view is set
            // the page is handed to PDF.js as the initial one.
            setPageNumber(PDFViewerApplication.pagesCount);
            hostPageJumpPending = app.isInitialViewSet === true;
            noteHostView(app, { page: PDFViewerApplication.pagesCount });
          }
          break;
        case 'go-to-named-dest':
          // Validate that payload is not empty or null before processing
          if (!payload || typeof payload !== 'string' || payload.trim() === '') {
            log(`Skipping invalid named destination: "${payload}"`);
            break;
          }
          
          // Universal Dispatcher guarantees PDFViewerApplication.pdfLinkService at readiness level 5
          return goToNamedDestination(payload);
        case 'update-page-mode': {
          // Universal Dispatcher guarantees PDFViewerApplication.eventBus at readiness level 4
          const mode = typeof payload === 'string' && payload.trim() !== '' ? payload.trim().toLowerCase() : 'none';
          // The values PDF.js's own 'pagemode' handler knows; it only logs
          // anything else to the console
          if (!['none', 'thumbs', 'bookmarks', 'outline', 'attachments', 'layers'].includes(mode)) {
            throw new Error(`Unknown page mode "${payload}": use none, thumbs, bookmarks, attachments or layers`);
          }
          PDFViewerApplication.eventBus.dispatch('pagemode', { mode });
          break;
        }
        
        // Configuration actions
        case 'set-download-filename':
          setDownloadFilename(payload);
          break;

        // Auto actions - Universal Dispatcher guarantees eventBus availability at readiness level 5
        case 'trigger-download':
          if (payload === true) {
            // Blocked by contentProtection: say so, instead of success for a
            // download that the block below then swallows
            if (protectionState.blockDownload) {
              throw new Error('Download is blocked by contentProtection (blockDownload)');
            }
            PDFViewerApplication.eventBus.dispatch('download');
          }
          break;
        case 'trigger-print':
          if (payload === true) {
            if (protectionState.blockPrint) {
              throw new Error('Printing is blocked by contentProtection (blockPrint)');
            }
            PDFViewerApplication.eventBus.dispatch('print');
          }
          break;
        case 'trigger-rotate-cw':
          if (payload === true) {
            PDFViewerApplication.eventBus.dispatch('rotatecw');
          }
          break;
        case 'trigger-rotate-ccw':
          if (payload === true) {
            PDFViewerApplication.eventBus.dispatch('rotateccw');
          }
          break;
        
        // CSS zoom
        case 'set-external-link-target': {
          // PDFLinkService reads externalLinkTarget from AppOptions only at
          // construction, so post-init changes go straight to the instance.
          const targets = { none: 0, self: 1, blank: 2, parent: 3, top: 4 };
          const targetKey = typeof payload === 'string' ? payload.toLowerCase() : 'blank';
          if (targetKey in targets && PDFViewerApplication.pdfLinkService) {
            PDFViewerApplication.pdfLinkService.externalLinkTarget = targets[targetKey];
          } else {
            log(`Invalid external link target: ${payload}`, 'warn');
          }
          break;
        }
        case 'set-remember-last-view':
          // viewOnLoad: 0 = restore previous position (PDF.js default),
          // 1 = always open at the initial view. Read during document load,
          // so the level-3 dispatch lands in time.
          if (typeof PDFViewerApplicationOptions !== 'undefined') {
            PDFViewerApplicationOptions.set('viewOnLoad', payload === false ? 1 : 0);
          }
          break;
        case 'set-css-zoom':
          setCssZoom(payload);
          break;

        // Theme & Visual Customization Actions
        case 'set-theme':
          setTheme(payload);
          break;
        case 'set-primary-color':
          setPrimaryColor(payload);
          break;
        case 'set-background-color':
          setBackgroundColor(payload);
          break;
        case 'set-page-border-color':
          setPageBorderColor(payload);
          break;
        case 'set-page-spacing':
          if (payload) {
            setPageSpacing(payload.margin, payload.spreadMargin, payload.border);
          }
          break;
        case 'set-toolbar-color':
          setToolbarColor(payload);
          break;
        case 'set-text-color':
          setTextColor(payload);
          break;
        case 'set-border-radius':
          setBorderRadius(payload);
          break;
        case 'set-custom-css':
          // A string. Component builds up to 26.7.0 sent { css, nonce } when
          // cspNonce was set; the nonce has had no use since 26.5.0.
          if (typeof payload === 'string') {
            setCustomCSS(payload, null);
          } else if (payload && typeof payload === 'object') {
            setCustomCSS(payload.css, payload.nonce);
          }
          break;
        
        case 'set-diagnostic-logs':
          setDiagnosticLogs(payload);
          break;
        case 'set-error-config':
          // The host component's error inputs, for the bar in a pop-up
          if (payload && typeof payload === 'object') {
            errorDisplay.show = payload.show !== false;
            errorDisplay.message = typeof payload.message === 'string' ? payload.message : '';
            errorDisplay.override = payload.override === true;
            errorDisplay.append = payload.append !== false;
            if (IS_TOP_LEVEL) {
              renderErrorBar(); // a failure already on display takes the new text
            }
          }
          break;
        case 'set-url-validation':
          urlValidationEnabled = payload === true;
          log(`URL validation ${urlValidationEnabled ? 'enabled' : 'disabled'}`);
          break;

        // Annotation editing
        case 'set-annotation-editor-mode': {
          const modes = {
            disable: -1, none: 0, freetext: 3, highlight: 9,
            stamp: 13, ink: 15, signature: 101, comment: 102,
          };
          const modeKey = typeof payload === 'string' ? payload.toLowerCase() : 'none';
          if (!(modeKey in modes)) {
            throw new Error(`Invalid annotation editor mode: ${payload}`);
          }
          app.eventBus.dispatch('switchannotationeditormode', {
            source: null,
            mode: modes[modeKey],
          });
          break;
        }
        case 'set-highlight-editor-colors':
          // Read when the highlight editor initializes - level 3 dispatch
          // lands before the first document opens.
          if (typeof payload === 'string' && payload.trim() !== '' &&
              typeof PDFViewerApplicationOptions !== 'undefined') {
            PDFViewerApplicationOptions.set('highlightEditorColors', payload);
          }
          break;
        case 'get-annotations': {
          // Serialized state of every editor-created/modified annotation.
          // Plain JSON-safe objects (bitmaps are excluded by PDF.js's own
          // serialization for transfer).
          const storage = app.pdfDocument && app.pdfDocument.annotationStorage;
          if (!storage) {
            throw new Error('No document loaded');
          }
          const serializable = storage.serializable;
          const all = serializable && serializable.map
            ? Array.from(serializable.map.values())
            : [];
          // Only editor-created annotations are exported: form-field values
          // and comment-popup edits also live in annotationStorage but have
          // no pageIndex and cannot round-trip through set-annotations.
          const list = all.filter((item) =>
            item && typeof item.pageIndex === 'number');
          // Make the payload JSON-safe: typed arrays (ink/highlight/signature
          // geometry is Float32Array in serialized form) become plain arrays
          // so the data survives the round-trip intact; ImageBitmaps (stamp
          // images) cannot be serialized and are dropped.
          return JSON.parse(JSON.stringify(list, (key, value) => {
            if (typeof value === 'object' && value !== null &&
                typeof ImageBitmap !== 'undefined' && value instanceof ImageBitmap) {
              return undefined;
            }
            return ArrayBuffer.isView(value) ? Array.from(value) : value;
          }));
        }
        case 'set-signature-storage':
          // Route saved-signature persistence through the host's
          // [signatureStorage] hook instead of iframe localStorage.
          hostSignatureStorageEnabled = payload === true;
          break;
        case 'set-annotations': {
          // Restore previously exported annotations (get-annotations format)
          // into the live editor. Resolves with { restored, pending } -
          // 'pending' items apply as their pages' editor layers render.
          if (!app.pdfDocument) {
            throw new Error('No document loaded');
          }
          return restoreEditorAnnotations(Array.isArray(payload) ? payload : []);
        }
        case 'save-document': {
          // Full document bytes including annotation/form edits.
          if (!app.pdfDocument) {
            throw new Error('No document loaded');
          }
          return app.pdfDocument.saveDocument().then((bytes) => ({
            bytes,
            filename: app._contentDispositionFilename || 'document.pdf',
          }));
        }

        // Whole-toolbar visibility (recipe for fully custom host toolbars;
        // recurring user ask). The outerContainer class reclaims the height.
        case 'show-toolbar': {
          const outer = document.getElementById('outerContainer');
          if (outer) {
            outer.classList.toggle('ng2-toolbar-hidden', payload === false);
          }
          break;
        }

        // Document text extraction (BYO-AI integrations, host-side search UX)
        case 'get-document-text':
          return getDocumentText(payload || {});

        // Read-aloud via Web Speech over the extracted page text
        case 'read-aloud':
          return handleReadAloud(payload || {});

        // Form support
        case 'get-form-data':
          return getFormData();
        case 'set-form-data':
          return setFormFields(payload || {});
        case 'set-form-field':
          if (!payload || typeof payload.name !== 'string') {
            throw new Error('set-form-field requires { name, value }');
          }
          return setFormFields({ [payload.name]: payload.value }, true);

        // Content protection (deterrence, not DRM - documented as such)
        case 'set-content-protection':
          applyContentProtection(payload || {});
          break;
        case 'set-watermark':
          setWatermark(payload);
          break;

        // Programmatic find/search
        case 'search':
          return runSearch(payload);
        case 'search-next':
          return continueSearch(false);
        case 'search-previous':
          return continueSearch(true);
        case 'clear-search':
          app.eventBus.dispatch('findbarclose', { source: null });
          lastFindState = null;
          break;

        case 'configure': {
          // Batched configuration snapshot: payload is [{action, payload}].
          // Steps are isolated so one bad property cannot abort the rest;
          // failures surface in the control response (and are logged by the
          // inner updateControl call).
          const failed = [];
          // Steps that answer later (a named destination is looked up in the
          // worker) are waited for, so their failure is reported with the
          // batch instead of surfacing as an unhandled rejection.
          const pending = [];
          for (const step of Array.isArray(payload) ? payload : []) {
            try {
              const result = updateControl(step.action, step.payload);
              if (result && typeof result.then === 'function') {
                pending.push(result.then(null, () => { failed.push(step.action); }));
              }
            } catch (_) {
              failed.push(step.action);
            }
          }
          const report = () => {
            if (failed.length > 0) {
              throw new Error(`configure failed for: ${failed.join(', ')}`);
            }
          };
          if (pending.length > 0) {
            return Promise.all(pending).then(report);
          }
          report();
          break;
        }

        default: {
          // Event enablement: 'enable-page-rendered' -> eventEnablement.pageRendered
          if (action.startsWith('enable-')) {
            const key = action.slice(7).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
            if (key in eventEnablement) {
              eventEnablement[key] = payload === true;
              // Idle tracking installs document-wide activity listeners - only
              // pay for them while idle events are actually enabled.
              if (key === 'idle') {
                if (payload === true) {
                  setupIdleDetection();
                } else {
                  cleanupIdleDetection();
                }
              }
              break;
            }
          }
          // 'set-error-message' / 'set-error-override' / 'set-error-append' are
          // composed entirely in the Angular component; tolerate them silently
          // for older component builds that still dispatch them.
          if (!action.startsWith('set-error-')) {
            log(`Unknown action: ${action}`, 'warn');
          }
        }
      }
    } catch (error) {
      log(`Error in updateControl for action ${action}: ${error.message}`, 'error');
      throw error;
    }
  }
  // #endregion

  // #region Page Navigation
  // Go to a 1-based page. A page outside the document throws, so the control
  // response is { success: false, error } and setPage() / goToPage() no longer
  // report success for a call that did nothing. In the initial 'configure'
  // batch (the page input) the throw is caught per step and the page is
  // skipped, as before.
  function setPageNumber(payload) {
    const app = PDFViewerApplication;
    // Universal Dispatcher guarantees PDFViewerApplication.initialized at readiness level 5
    const pageNumber = parseInt(payload, 10);
    const pagesCount = app.pagesCount;
    if (!(pageNumber > 0 && pageNumber <= pagesCount)) {
      log(`Invalid page number: ${payload}`, 'warn');
      throw new Error(pagesCount > 0
        ? `Page ${payload} is out of range: valid pages are 1 to ${pagesCount}`
        : `Page ${payload} is out of range: no document is loaded`);
    }
    if (!app.isInitialViewSet) {
      // 'documentloaded' (level 5) fires BEFORE PDF.js applies its
      // initial view, so a direct page assignment here would be
      // overridden by setInitialView (history restore / default).
      // initialBookmark is PDF.js's native initial-page channel and
      // takes precedence over stored history (issue #309).
      app.initialBookmark = `page=${pageNumber}`;
    } else {
      app.page = pageNumber;
    }
  }

  // Go to a named destination. PDF.js's own goToDestination() only logs to
  // the console when the document has no destination of that name; here the
  // name is looked up first, so the control response is { success: false }
  // for a name that leads nowhere.
  function goToNamedDestination(name) {
    const app = PDFViewerApplication;
    if (!app.pdfDocument) {
      return Promise.reject(new Error('No document loaded'));
    }
    return app.pdfDocument.getDestination(name).then((explicit) => {
      if (!Array.isArray(explicit)) {
        console.warn(`ng2-pdfjs-viewer: named destination "${name}" was not found in this document; ignored.`);
        throw new Error(`Named destination "${name}" was not found in this document`);
      }
      return app.pdfLinkService.goToDestination(name);
    }).then(() => undefined);
  }
  // #endregion

  // #region Outline And Find Payloads
  // 1-based page number a destination points at, or undefined when it does
  // not resolve to a page of this document. `dest` is a named destination
  // (string) or an explicit destination array, as PDF.js hands them out.
  async function resolveDestPageNumber(pdfDocument, dest) {
    try {
      const explicit = typeof dest === 'string'
        ? await pdfDocument.getDestination(dest)
        : dest;
      if (!Array.isArray(explicit)) {
        return undefined;
      }
      const ref = explicit[0];
      let pageNumber;
      if (ref && typeof ref === 'object') {
        pageNumber = (typeof pdfDocument.cachedPageNumber === 'function' && pdfDocument.cachedPageNumber(ref)) ||
          (await pdfDocument.getPageIndex(ref)) + 1;
      } else if (Number.isInteger(ref)) {
        pageNumber = ref + 1;
      }
      return pageNumber >= 1 && pageNumber <= pdfDocument.numPages ? pageNumber : undefined;
    } catch (_) {
      return undefined; // unknown name or a reference to a page that is not there
    }
  }

  // pdfDocument.getOutline() as plain data for postMessage: title, the
  // destination and the page it resolves to, an external URL where the item
  // is a link, and the children. PDF.js's own objects (colors as typed
  // arrays, attachment contents) stay behind. A null outline gives [].
  function serializeOutline(pdfDocument, outline) {
    if (!Array.isArray(outline)) {
      return Promise.resolve([]);
    }
    return Promise.all(outline.map(async (item) => {
      const node = { title: typeof item.title === 'string' ? item.title : '' };
      if (item.dest) {
        node.dest = typeof item.dest === 'string' ? item.dest : JSON.parse(JSON.stringify(item.dest));
        const pageNumber = await resolveDestPageNumber(pdfDocument, item.dest);
        if (pageNumber !== undefined) {
          node.pageNumber = pageNumber;
        }
      }
      if (typeof item.url === 'string') {
        node.url = item.url;
      }
      if (typeof item.action === 'string') {
        node.action = item.action;
      }
      if (item.bold) node.bold = true;
      if (item.italic) node.italic = true;
      node.items = await serializeOutline(pdfDocument, item.items);
      return node;
    }));
  }

  // The 'find' event as the onFind payload. PDF.js dropped its phraseSearch
  // flag: a string query is matched as one phrase, an array of terms (a
  // #search= URL without phrase=true) term by term.
  function buildFindData(event) {
    const terms = Array.isArray(event.query) ? event.query : null;
    return {
      query: terms ? terms.join(' ') : (event.query || ''),
      phraseSearch: typeof event.phraseSearch === 'boolean' ? event.phraseSearch : !terms,
      caseSensitive: event.caseSensitive || false,
      entireWord: event.entireWord || false,
      highlightAll: event.highlightAll || false,
      findPrevious: event.findPrevious || false
    };
  }
  // #endregion

  // #region View Restore After A Hidden Spell
  // A viewer that loads, or is given a zoom or a page, while it has no size
  // (inside a display:none tab panel, a collapsed accordion) works from a
  // zero-size container: the fit modes compute a negative scale and the
  // scroll to the page fails ("offsetParent is not set -- cannot scroll").
  // PDF.js does not put that right when the viewer is shown - 'auto' comes
  // out as page-fit, and a numeric zoom is left at the top of page 1. So
  // when a zoom or page change happens at zero size, the wrapper waits until
  // the viewer has a real size and applies the same zoom value, and the page
  // it was sent to, again.
  //
  // Only such a change arms it: a viewer that stays visible never gets here,
  // and one that is hidden and shown with nothing changed in between keeps
  // its scroll position. It runs once per hidden spell, so the zooming and
  // scrolling the user does afterwards are left alone.
  let hiddenView = null; // { page? } while a restore is pending

  function viewerHasNoSize(app) {
    const container = app.pdfViewer && app.pdfViewer.container;
    return !!container && (container.clientWidth === 0 || container.clientHeight === 0);
  }

  function restoreHiddenView(app, page) {
    const viewer = app.pdfViewer;
    if (!app.pdfDocument || !viewer) {
      return;
    }
    // The zoom that was asked for is intact; the scale computed from it is
    // not. Assigning it again recomputes the scale and scrolls back to the
    // position PDF.js holds.
    const zoom = viewer.currentScaleValue;
    if (zoom) {
      const negativeScale = !(viewer.currentScale > 0);
      viewer.currentScaleValue = zoom;
      // 'auto' picks its formula from the page's orientation, which reads
      // wrong while the page views still have their negative size. The first
      // assignment gives them a real size; the second lets 'auto' see it.
      if (negativeScale && !(parseFloat(zoom) > 0)) {
        viewer.currentScaleValue = zoom;
      }
    }
    // A page it was sent to while hidden was never scrolled to
    if (page >= 1 && page <= viewer.pagesCount) {
      viewer.currentPageNumber = page;
    }
  }

  function installHiddenViewRestore(app) {
    let sizeObserver = null;
    const onSize = () => {
      if (!hiddenView || viewerHasNoSize(app)) {
        return; // still hidden
      }
      const page = hiddenView.page;
      hiddenView = null;
      window.removeEventListener('resize', onSize, true);
      if (sizeObserver) {
        sizeObserver.disconnect();
        sizeObserver = null;
      }
      restoreHiddenView(app, page);
    };
    const onViewChange = (evt) => {
      if (!viewerHasNoSize(app)) {
        return;
      }
      if (!hiddenView) {
        hiddenView = {};
        // Two signals, whichever comes first. A viewer that never had a size
        // gets a resize event when it is shown; the capture phase puts this
        // ahead of PDF.js's own resize handling, which would first move a
        // numeric-zoom viewer to page 1. A viewer that was visible before
        // comes back at its old size with no resize event, and only the
        // observer reports it.
        window.addEventListener('resize', onSize, true);
        if (typeof ResizeObserver === 'function') {
          sizeObserver = new ResizeObserver(onSize);
          sizeObserver.observe(app.pdfViewer.container);
        }
      }
      if (evt && evt.pageNumber) {
        // 'pagechanging': the page input, setPage(), the last-view history
        // or the document's open action moved it while hidden
        hiddenView.page = evt.pageNumber;
      }
    };
    app.eventBus.on('scalechanging', onViewChange);
    app.eventBus.on('pagechanging', onViewChange);
  }
  // #endregion

  // #region Document Text & Read-Aloud
  // Extract page text via the pdf.js text API. Used by host apps for BYO-AI
  // chat/summarization and by the read-aloud feature below. {from, to} are
  // 1-based and clamped to the document.
  function getDocumentText(options) {
    const app = PDFViewerApplication;
    const doc = app.pdfDocument;
    if (!doc) {
      return Promise.reject(new Error('No document loaded'));
    }
    const from = Math.max(1, options.from || 1);
    const to = Math.min(doc.numPages, options.to || doc.numPages);
    const tasks = [];
    for (let pageNumber = from; pageNumber <= to; pageNumber++) {
      tasks.push(
        doc.getPage(pageNumber).then((page) =>
          page.getTextContent().then((content) => ({
            page: pageNumber,
            text: content.items.map((item) => item.str).join(' ')
              .replace(/\s+/g, ' ').trim(),
          }))
        )
      );
    }
    return Promise.all(tasks);
  }

  // Read-aloud state machine on the iframe's speechSynthesis. Reads sentence
  // by sentence (one utterance each - also dodges Chrome's long-utterance
  // stalls), page by page from the given/current page, advancing the visible
  // page and highlighting the sentence being read in the text layer.
  // 'session' invalidates in-flight async chains (text-layer waits, utterance
  // callbacks) when reading restarts or stops - without it a quick
  // start-while-active spawns parallel reading chains.
  const readAloud = { active: false, page: 0, rate: 1, highlighted: [], session: 0 };

  function sendReadAloudState(status, sentence) {
    sendEventNotification('readAloudStateChange', {
      status,
      page: readAloud.page,
      sentence: sentence || undefined,
    });
  }

  function clearTtsHighlight() {
    for (const el of readAloud.highlighted) {
      el.classList.remove('ng2-tts-current');
    }
    readAloud.highlighted = [];
  }

  function getTextLayerDiv(pageNumber) {
    const app = PDFViewerApplication;
    const pageView = app.pdfViewer && app.pdfViewer.getPageView(pageNumber - 1);
    const textLayer = pageView && pageView.textLayer;
    return (textLayer && textLayer.div) || null;
  }

  // Resolve with the page's text layer div once it has content, or null on
  // timeout (text layer disabled / page not rendered) - callers fall back to
  // plain text extraction without highlighting.
  function waitForTextLayer(pageNumber, timeoutMs) {
    const existing = getTextLayerDiv(pageNumber);
    if (existing && existing.childNodes.length > 0) {
      return Promise.resolve(existing);
    }
    return new Promise((resolve) => {
      const app = PDFViewerApplication;
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        app.eventBus.off('textlayerrendered', handler);
        resolve(getTextLayerDiv(pageNumber));
      };
      const handler = (evt) => {
        if (evt && evt.pageNumber === pageNumber) finish();
      };
      app.eventBus.on('textlayerrendered', handler);
      setTimeout(finish, timeoutMs);
    });
  }

  // Leaf spans of the text layer that carry visible text, in reading order
  function collectTextSpans(layerDiv) {
    const spans = [];
    layerDiv.querySelectorAll('span').forEach((s) => {
      if (s.firstElementChild) return; // only leaves hold text directly
      const t = s.textContent;
      if (t && t.trim() !== '') spans.push(s);
    });
    return spans;
  }

  const SENTENCE_RE = /[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g;

  // Split the page into sentences, each knowing which text-layer spans it
  // covers (span granularity - a boundary span highlights with both
  // neighbors, which reads naturally).
  function buildSentencesFromSpans(spans) {
    let full = '';
    const ranges = [];
    for (const el of spans) {
      const start = full.length;
      full += el.textContent;
      ranges.push({ start, end: full.length, el });
      full += ' ';
    }
    const sentences = [];
    let m;
    while ((m = SENTENCE_RE.exec(full)) !== null) {
      const text = m[0].replace(/\s+/g, ' ').trim();
      if (!text) continue;
      const start = m.index;
      const end = m.index + m[0].length;
      const els = [];
      for (const r of ranges) {
        if (r.start < end && r.end > start) els.push(r.el);
      }
      sentences.push({ text, els });
    }
    return sentences;
  }

  function splitPlainSentences(text) {
    const out = [];
    let m;
    while ((m = SENTENCE_RE.exec(text)) !== null) {
      const t = m[0].replace(/\s+/g, ' ').trim();
      if (t) out.push({ text: t, els: [] });
    }
    return out;
  }

  function ttsSessionLive(session) {
    return readAloud.active && readAloud.session === session;
  }

  function speakSentence(pageNumber, sentences, index, session) {
    if (!ttsSessionLive(session)) return;
    if (index >= sentences.length) {
      clearTtsHighlight();
      speakPage(pageNumber + 1, session);
      return;
    }
    const sentence = sentences[index];
    clearTtsHighlight();
    for (const el of sentence.els) {
      el.classList.add('ng2-tts-current');
    }
    readAloud.highlighted = sentence.els.slice();
    const utterance = new SpeechSynthesisUtterance(sentence.text);
    utterance.rate = readAloud.rate;
    utterance.onend = () => {
      if (ttsSessionLive(session)) speakSentence(pageNumber, sentences, index + 1, session);
    };
    utterance.onerror = (event) => {
      // speechSynthesis.cancel() reports the cut-off utterance as an error
      // ('interrupted'/'canceled') — that's a deliberate stop, not a failure.
      const reason = event && event.error;
      if (!ttsSessionLive(session) || reason === 'interrupted' || reason === 'canceled') return;
      readAloud.active = false;
      clearTtsHighlight();
      sendReadAloudState('error');
    };
    sendReadAloudState('reading', sentence.text);
    window.speechSynthesis.speak(utterance);
  }

  function speakPage(pageNumber, session) {
    const app = PDFViewerApplication;
    if (!ttsSessionLive(session)) return;
    if (!app.pdfDocument || pageNumber > app.pagesCount) {
      readAloud.active = false;
      clearTtsHighlight();
      sendReadAloudState('finished');
      return;
    }
    readAloud.page = pageNumber;
    if (app.page !== pageNumber) {
      app.page = pageNumber; // follow the reading position
    }
    // Prefer the rendered text layer (enables sentence highlighting); fall
    // back to raw extraction when it isn't available in time.
    waitForTextLayer(pageNumber, 1500).then((layerDiv) => {
      if (!ttsSessionLive(session)) return;
      if (layerDiv) {
        const sentences = buildSentencesFromSpans(collectTextSpans(layerDiv));
        if (sentences.length === 0) {
          speakPage(pageNumber + 1, session);
          return;
        }
        speakSentence(pageNumber, sentences, 0, session);
        return;
      }
      getDocumentText({ from: pageNumber, to: pageNumber }).then((pages) => {
        if (!ttsSessionLive(session)) return;
        const text = pages[0] && pages[0].text;
        if (!text) {
          speakPage(pageNumber + 1, session);
          return;
        }
        const sentences = splitPlainSentences(text);
        if (sentences.length === 0) {
          speakPage(pageNumber + 1, session);
          return;
        }
        speakSentence(pageNumber, sentences, 0, session);
      }).catch(() => {
        if (!ttsSessionLive(session)) return;
        readAloud.active = false;
        clearTtsHighlight();
        sendReadAloudState('error');
      });
    });
  }

  function handleReadAloud(payload) {
    const synth = window.speechSynthesis;
    if (!synth) {
      return Promise.reject(new Error('Speech synthesis not supported in this browser'));
    }
    const command = payload.command || 'start';
    switch (command) {
      case 'start': {
        synth.cancel();
        // cancel() does not clear a global paused state left by pause() -
        // without this the new utterances queue silently into a paused synth
        synth.resume();
        readAloud.active = true;
        readAloud.session++;
        readAloud.rate = typeof payload.rate === 'number' ? payload.rate : 1;
        const fromPage = Math.max(1, payload.fromPage || PDFViewerApplication.page || 1);
        speakPage(fromPage, readAloud.session);
        break;
      }
      case 'pause':
        synth.pause();
        sendReadAloudState('paused');
        break;
      case 'resume':
        synth.resume();
        sendReadAloudState('reading');
        break;
      case 'stop':
        readAloud.active = false;
        readAloud.session++;
        synth.cancel();
        synth.resume(); // clear any lingering paused state (see 'start')
        clearTtsHighlight();
        sendReadAloudState('stopped');
        break;
      default:
        return Promise.reject(new Error(`Unknown read-aloud command: ${command}`));
    }
    return Promise.resolve({ status: command, page: readAloud.page });
  }
  // #endregion

  // #region Form Support
  // AcroForm field access. Values live in PDF.js's annotationStorage (the
  // source of truth for save/print); visible widgets are synced through the
  // DOM so PDF.js's own input listeners do the storage bookkeeping when the
  // page is rendered, with a direct storage write as the fallback for pages
  // that have not rendered yet.
  //
  // pdfDocument.getFieldObjects() resolves with a Map of field name -> array
  // of field objects in PDF.js 6.5 (a plain object in the builds before it,
  // null for a document without fields). Everything below reads it through
  // these two helpers, so both shapes work. One name can carry several
  // objects: the widgets of a radio group, the same text field shown on two
  // pages, and a parent node (type '', only kidIds) that is not a field.
  function fieldEntries(fields) {
    if (!fields) {
      return [];
    }
    if (typeof fields.entries === 'function' && typeof fields.get === 'function') {
      return Array.from(fields.entries());
    }
    return Object.keys(fields).map((name) => [name, fields[name]]);
  }

  // The widgets of one field: parent nodes and push buttons hold no value
  function fieldWidgets(objs) {
    return (Array.isArray(objs) ? objs : []).filter(
      (obj) => obj && obj.type && obj.type !== 'button'
    );
  }

  function widgetsByName(fields, name) {
    if (!fields) {
      return [];
    }
    if (typeof fields.get === 'function' && typeof fields.entries === 'function') {
      return fieldWidgets(fields.get(name));
    }
    return Object.prototype.hasOwnProperty.call(fields, name) ? fieldWidgets(fields[name]) : [];
  }

  // What the user (or set-form-data) changed, if anything: PDF.js keeps it in
  // annotationStorage under the widget's id
  function storedFieldValue(storage, obj) {
    try {
      const stored = storage.getRawValue(obj.id);
      return stored && stored.value !== undefined ? stored.value : undefined;
    } catch (_) {
      return undefined; // unmodified field
    }
  }

  // On/off state of one checkbox or radio widget. Untouched, the field value
  // from the file names the widget that is on by its export value.
  function widgetIsOn(storage, obj) {
    const stored = storedFieldValue(storage, obj);
    if (typeof stored === 'boolean') {
      return stored;
    }
    return obj.value !== undefined && obj.value !== null && obj.value !== 'Off' &&
      (obj.exportValues === undefined || obj.value === obj.exportValues);
  }

  // One value per field name, as the FormDataMap type describes it:
  //  - text and dropdown: the string (a dropdown gives its export value);
  //  - checkbox: true or false;
  //  - radio group: the export value of the selected button, or null;
  //  - checkboxes that share a name but have different export values behave
  //    like a radio group and are reported like one.
  function readFieldValue(storage, widgets) {
    const first = widgets[0];
    if (first.type === 'radiobutton') {
      const on = widgets.find((obj) => widgetIsOn(storage, obj));
      return on ? (on.exportValues === undefined ? true : on.exportValues) : null;
    }
    if (first.type === 'checkbox') {
      const exports = new Set(widgets.map((obj) => obj.exportValues));
      if (exports.size > 1) {
        const on = widgets.find((obj) => widgetIsOn(storage, obj));
        return on ? on.exportValues : null;
      }
      return widgets.some((obj) => widgetIsOn(storage, obj));
    }
    for (const obj of widgets) {
      const stored = storedFieldValue(storage, obj);
      if (stored !== undefined) {
        return stored;
      }
    }
    return first.value === undefined ? null : first.value;
  }

  function getFormData() {
    const app = PDFViewerApplication;
    if (!app.pdfDocument) {
      return Promise.reject(new Error('No document loaded'));
    }
    return app.pdfDocument.getFieldObjects().then((fields) => {
      const storage = app.pdfDocument.annotationStorage;
      const data = {};
      for (const [name, objs] of fieldEntries(fields)) {
        const widgets = fieldWidgets(objs);
        if (widgets.length > 0) {
          data[name] = readFieldValue(storage, widgets);
        }
      }
      return data;
    });
  }

  // strict: a name the document does not have is an error (setFormField);
  // otherwise it is reported in `unknown` and the rest is applied (formData).
  function setFormFields(values, strict) {
    const app = PDFViewerApplication;
    if (!app.pdfDocument) {
      return Promise.reject(new Error('No document loaded'));
    }
    const names = Object.keys(values || {});
    if (names.length === 0) {
      return Promise.resolve({ applied: 0, unknown: [] }); // nothing to write
    }
    return app.pdfDocument.getFieldObjects().then((fields) => {
      if (!fields) {
        throw new Error('Document has no form fields');
      }
      const storage = app.pdfDocument.annotationStorage;
      const unknown = [];
      let applied = 0;
      for (const name of names) {
        const widgets = widgetsByName(fields, name);
        if (widgets.length === 0) {
          unknown.push(name);
          continue;
        }
        for (const obj of widgets) {
          applyFieldValue(storage, obj, values[name]);
        }
        applied++;
      }
      if (unknown.length > 0) {
        if (strict) {
          throw new Error(`Unknown form field: ${unknown.join(', ')}`);
        }
        log(`Unknown form fields ignored: ${unknown.join(', ')}`, 'warn');
      }
      return { applied, unknown };
    });
  }

  function findFieldElement(obj) {
    for (const section of document.querySelectorAll('.annotationLayer [data-annotation-id]')) {
      if (section.getAttribute('data-annotation-id') === obj.id) {
        return section.querySelector('input, textarea, select');
      }
    }
    return null;
  }

  function applyFieldValue(storage, obj, value) {
    const element = findFieldElement(obj);

    if (obj.type === 'checkbox') {
      const checked = value === true || value === 'true' ||
        (typeof value === 'string' && value !== 'false' && value === obj.exportValues);
      if (element && element.type === 'checkbox') {
        if (element.checked !== checked) {
          element.checked = checked;
          element.dispatchEvent(new Event('change', { bubbles: true }));
        }
      } else {
        storage.setValue(obj.id, { value: checked });
      }
    } else if (obj.type === 'radiobutton') {
      const selected = value === obj.exportValues;
      if (element && element.type === 'radio') {
        if (selected) {
          if (!element.checked) {
            element.checked = true;
            element.dispatchEvent(new Event('change', { bubbles: true }));
          }
        } else if (element.checked) {
          // No button of the group is wanted (null, or a value none of them
          // has): a radio cannot be un-clicked, so clear it here
          element.checked = false;
          storage.setValue(obj.id, { value: false });
        }
      } else {
        storage.setValue(obj.id, { value: selected });
      }
    } else if (element) {
      const text = value === null || value === undefined ? '' : String(value);
      if (element.tagName === 'SELECT' && !Array.from(element.options).some((o) => o.value === text)) {
        // A dropdown takes its export value; the text it shows works too
        const byLabel = Array.from(element.options).find((o) => o.textContent === text);
        if (byLabel) {
          element.value = byLabel.value;
        } else {
          element.selectedIndex = -1;
        }
      } else {
        element.value = text;
      }
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      storage.setValue(obj.id, {
        value: value === null || value === undefined ? '' : String(value),
      });
    }
  }

  // Relay user edits in form widgets to the host (debounced; powers
  // [(formData)] two-way binding). Programmatic writes via the synthetic
  // events above also land here - the component suppresses no-op echoes.
  let formChangeTimer = null;
  function installFormChangeRelay() {
    document.addEventListener('change', onFormWidgetEvent, true);
    document.addEventListener('input', onFormWidgetEvent, true);
  }
  function onFormWidgetEvent(event) {
    const target = event.target;
    if (!target || !target.closest || !target.closest('.annotationLayer')) {
      return;
    }
    clearTimeout(formChangeTimer);
    formChangeTimer = setTimeout(() => {
      getFormData().then(
        (data) => sendStateChangeNotification('formData', data, 'user'),
        () => { /* document closed mid-debounce */ }
      );
    }, 150);
  }
  // #endregion

  // #region Content Protection
  const protectionState = { blockPrint: false, blockDownload: false, disableTextSelection: false };

  function protectionKeyHandler(event) {
    if (!event.ctrlKey && !event.metaKey) return;
    const key = (event.key || '').toLowerCase();
    if ((protectionState.blockPrint && key === 'p') ||
        (protectionState.blockDownload && key === 's')) {
      event.preventDefault();
      event.stopPropagation();
    }
  }
  window.addEventListener('keydown', protectionKeyHandler, true);

  // disableTextSelection: the stylesheet makes the page text unselectable.
  // This is the second line behind it: whatever still got selected in the
  // pages (select-all, a script) is not handed to the clipboard. Text in the
  // toolbar, in form fields and in dialogs is outside #viewer and copies
  // as usual.
  function protectionCopyHandler(event) {
    if (!protectionState.disableTextSelection) return;
    const pages = document.getElementById('viewer');
    const selection = window.getSelection && window.getSelection();
    if (!pages || !selection || selection.isCollapsed) return;
    const target = event.target;
    if (target && target.closest && target.closest('input, textarea, select, [contenteditable="true"]')) {
      return; // typing into a form field or an annotation editor
    }
    if (selection.containsNode(pages, true)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }
  document.addEventListener('copy', protectionCopyHandler, true);
  document.addEventListener('cut', protectionCopyHandler, true);

  function applyContentProtection(config) {
    protectionState.blockPrint = config.blockPrint === true;
    protectionState.blockDownload = config.blockDownload === true;
    protectionState.disableTextSelection = config.disableTextSelection === true;
    const viewer = document.getElementById('viewerContainer');
    if (viewer) {
      viewer.classList.toggle('ng2-no-text-select', protectionState.disableTextSelection);
    }
    if (protectionState.disableTextSelection) {
      // Text that was selected before the switch does not stay selected
      try {
        const selection = window.getSelection && window.getSelection();
        const pages = document.getElementById('viewer');
        if (selection && pages && !selection.isCollapsed && selection.containsNode(pages, true)) {
          selection.removeAllRanges();
        }
      } catch (_) {
        // no selection API: nothing to clear
      }
    }
  }

  // Watermark overlays: one per rendered page, driven by pagerendered so
  // virtualized pages get theirs on first render.
  let watermarkConfig = null;

  function setWatermark(config) {
    watermarkConfig = (config && typeof config.text === 'string' && config.text.trim() !== '')
      ? config
      : null;
    document.querySelectorAll('.ng2-watermark').forEach((el) => el.remove());
    if (watermarkConfig) {
      document.querySelectorAll('.pdfViewer .page').forEach((page) => applyWatermarkToPage(page));
    }
  }

  function applyWatermarkToPage(page) {
    if (!watermarkConfig || page.querySelector('.ng2-watermark')) {
      return;
    }
    const overlay = document.createElement('div');
    overlay.className = 'ng2-watermark';
    const label = document.createElement('span');
    label.textContent = watermarkConfig.text;
    if (watermarkConfig.color) overlay.style.setProperty('--ng2-watermark-color', watermarkConfig.color);
    if (watermarkConfig.opacity !== undefined) overlay.style.setProperty('--ng2-watermark-opacity', String(watermarkConfig.opacity));
    if (watermarkConfig.fontSize) overlay.style.setProperty('--ng2-watermark-font-size', watermarkConfig.fontSize);
    if (watermarkConfig.rotation !== undefined) overlay.style.setProperty('--ng2-watermark-rotation', `${watermarkConfig.rotation}deg`);
    overlay.appendChild(label);
    page.appendChild(overlay);
  }
  // #endregion

  // #region Programmatic Find
  // State of the last programmatic search so search-next/previous can reissue
  // the query the way PDF.js's own findbar does ('again' dispatches).
  let lastFindState = null;

  function buildFindResult() {
    const app = PDFViewerApplication;
    const ctrl = app.findController;
    const matchesPerPage = (ctrl && ctrl.pageMatches)
      ? ctrl.pageMatches.map((m) => (m ? m.length : 0))
      : [];
    const pagesWithMatches = [];
    for (let i = 0; i < matchesPerPage.length; i++) {
      if (matchesPerPage[i] > 0) pagesWithMatches.push(i + 1);
    }
    const selected = ctrl && ctrl.selected ? ctrl.selected : null;
    return {
      total: matchesPerPage.reduce((a, b) => a + b, 0),
      current: selected && selected.pageIdx >= 0
        ? { page: selected.pageIdx + 1, matchIndex: selected.matchIdx }
        : null,
      matchesPerPage,
      pagesWithMatches,
    };
  }

  // Dispatch a find and resolve once the controller goes quiet. The find
  // controller reports progressively (state/match-count events per page as
  // text extraction completes), so "first non-pending state" would return
  // page-1-only counts. A short quiet period after the last progress event
  // captures the full-document result; a hard cap bounds pathological cases.
  function dispatchFindAndWait(findPayload) {
    const app = PDFViewerApplication;
    const QUIET_MS = 300;
    const MAX_WAIT_MS = 10000;
    return new Promise((resolve, reject) => {
      let settled = false;
      let quietTimer = null;
      const cleanup = () => {
        app.eventBus.off('updatefindcontrolstate', onProgress);
        app.eventBus.off('updatefindmatchescount', onProgress);
        clearTimeout(quietTimer);
        clearTimeout(capTimer);
      };
      const finish = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(buildFindResult());
      };
      const onProgress = () => {
        clearTimeout(quietTimer);
        quietTimer = setTimeout(finish, QUIET_MS);
      };
      const capTimer = setTimeout(finish, MAX_WAIT_MS);
      app.eventBus.on('updatefindcontrolstate', onProgress);
      app.eventBus.on('updatefindmatchescount', onProgress);
      // Arm the quiet timer up front: a query with zero matches may produce
      // few or no further progress events.
      quietTimer = setTimeout(finish, QUIET_MS * 3);
      try {
        app.eventBus.dispatch('find', findPayload);
      } catch (error) {
        settled = true;
        cleanup();
        reject(error);
      }
    });
  }

  function runSearch(options) {
    const app = PDFViewerApplication;
    if (!app.pdfDocument) {
      return Promise.reject(new Error('No document loaded'));
    }
    const opts = (typeof options === 'string') ? { query: options } : (options || {});
    if (!opts.query || (typeof opts.query === 'string' && opts.query.trim() === '')) {
      return Promise.reject(new Error('Search query is required'));
    }
    lastFindState = {
      source: null,
      type: '',
      query: opts.query,
      caseSensitive: opts.caseSensitive === true,
      entireWord: opts.entireWord === true,
      highlightAll: opts.highlightAll !== false,
      matchDiacritics: opts.matchDiacritics === true,
      findPrevious: false,
    };
    return dispatchFindAndWait(lastFindState);
  }

  function continueSearch(previous) {
    if (!lastFindState) {
      return Promise.reject(new Error('No active search - call search() first'));
    }
    const payload = Object.assign({}, lastFindState, {
      type: 'again',
      findPrevious: previous === true,
    });
    return dispatchFindAndWait(payload);
  }
  // #endregion

  // #region Mode Control Functions
  function toggleAnnotations(visible) {
    const app = PDFViewerApplication;

    // Drive PDF.js itself where possible: mode -1 (DISABLE) tears down the
    // editing UI, 0 (NONE) restores it. Requires a loaded document with an
    // editor UI manager; otherwise fall back to the visual toggle below.
    try {
      const mode = visible ? 0 : -1;
      if (app?.eventBus && app?.pdfViewer?.pdfDocument && app.pdfViewer.annotationEditorMode !== mode) {
        app.eventBus.dispatch('switchannotationeditormode', { source: null, mode });
      }
    } catch (_) {
      // editor unavailable (document permissions / not loaded yet)
    }

    // Mirror PDF.js's own hiding: both the button group and its separator
    toggleElementVisibilityById('editorModeButtons', visible);
    toggleElementVisibilityById('editorModeSeparator', visible);
  }

  function updateZoom(zoom) {
    const app = PDFViewerApplication;
    if (!app || !app.pdfViewer || !app.eventBus) {
      log('PDFViewerApplication, pdfViewer, or eventBus not ready for zoom update', 'warn');
      return;
    }

    // A percentage ("150%") becomes the scale factor ("1.5") both paths below
    // expect; PDF.js's scalechanged would read "150%" as 150x.
    if (typeof zoom === 'string' && /^\s*\d+(\.\d+)?\s*%\s*$/.test(zoom)) {
      zoom = String(parseFloat(zoom) / 100);
    }

    // Anything that is neither a named zoom nor a positive number is refused
    // here, so setZoom('banana') answers success: false instead of reporting
    // a change that did not happen. The one other accepted form is PDF.js's
    // "zoom,left,top" ("150,0,400"), which it only reads for the first view.
    const namedZooms = ['auto', 'page-actual', 'page-fit', 'page-width', 'page-height'];
    const isNamedOrNumber = (value) => namedZooms.includes(value) ||
      ((typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) &&
        Number.isFinite(Number(value)) && Number(value) > 0);
    const withOffsets = typeof zoom === 'string' && /^[^,]+(,\s*-?\d+(\.\d+)?){1,2}\s*$/.test(zoom) &&
      isNamedOrNumber(zoom.split(',')[0].trim());
    if (!isNamedOrNumber(zoom) && !(withOffsets && !app.isInitialViewSet)) {
      log(`Invalid zoom value: ${zoom}`, 'warn');
      throw new Error(withOffsets
        ? `Zoom "${zoom}" (zoom with offsets) is only read when a document opens`
        : `Invalid zoom value "${zoom}": use auto, page-fit, page-width, page-actual, page-height, a scale factor or a percentage`);
    }

    // Before PDF.js applies its initial view, a live scalechanged dispatch
    // would be overridden by setInitialView ('auto' default or history
    // restore). defaultZoomValue is the native channel for the initial scale
    // and wins over history-stored zoom in both setInitialView branches
    // (issue #294). Live updates after that point keep the dispatch path.
    if (!app.isInitialViewSet && typeof PDFViewerApplicationOptions !== 'undefined') {
      try {
        // Our zoom input uses scale factors: zoom="1.6" means 160%.
        // PDF.js defaultZoomValue expects "160" for that same 160% zoom.
        // Convert only for initialization; live scalechanged values stay "1.6".
        const numericZoom = Number(zoom);
        PDFViewerApplicationOptions.set(
          'defaultZoomValue', String(numericZoom > 0 ? numericZoom * 100 : zoom)
        );
        return;
      } catch (_) {
        // fall through to the live dispatch below
      }
    }

    // Mark zoom command as active to prevent infinite loop
    ZoomCommandTracker.markZoomCommandStart();

    try {
      // Acceptable values: "auto", "page-fit", "page-width", "page-actual", "page-height", or a number/string number like "1.25"
      const validStringZooms = ['auto', 'page-actual', 'page-fit', 'page-width', 'page-height'];
      
      // Check if it's a valid string zoom
      if (validStringZooms.includes(zoom)) {
        // Dispatch the scalechanged event exactly like the UI does
        app.eventBus.dispatch("scalechanged", {
          source: app.toolbar,  // Use toolbar as source, just like the UI does
          value: zoom
        });
        return;
      }
      
      // Check if it's a valid numeric zoom (including decimal strings like "1.25")
      const numericZoom = Number(zoom);
      if (!isNaN(numericZoom) && numericZoom > 0) {
        // Dispatch the scalechanged event exactly like the UI does
        app.eventBus.dispatch("scalechanged", {
          source: app.toolbar,  // Use toolbar as source, just like the UI does
          value: zoom
        });
        return;
      }
      
      // If we get here, it's invalid
      log(`Invalid zoom value: ${zoom}`, 'warn');
    } finally {
      // Always clear the command flag, even if there's an error
      ZoomCommandTracker.markZoomCommandEnd();
    }
  }

  function updateCursor(cursor) {
    // Universal Dispatcher guarantees PDFViewerApplication availability at readiness level 4
    const app = PDFViewerApplication;
    
    const cursorTool = typeof cursor === 'string' && cursor.trim() !== '' ? cursor.trim().toUpperCase() : 'SELECT';

    let toolId;
    switch (cursorTool) {
      case 'HAND':
      case 'H':
        toolId = 1; // HAND
        break;
      case 'SELECT':
      case 'S':
        toolId = 0; // SELECT
        break;
      case 'ZOOM':
      case 'Z':
        // CursorTool.ZOOM is in PDF.js's enum, but its viewer has no such
        // tool: switchTool(2) logs "unsupported value" and changes nothing.
        log('The zoom cursor tool is not available in this PDF.js viewer', 'warn');
        throw new Error('The zoom cursor tool is not available in the PDF.js viewer: use select or hand');
      default:
        // Used to fall back to the select tool and report success
        log(`Unknown cursor tool: ${cursor}`, 'warn');
        throw new Error(`Unknown cursor "${cursor}": use select or hand`);
    }

    // Update cursor using event bus dispatch (PDF.js v4.x)
    if (app.eventBus && typeof app.eventBus.dispatch === 'function') {
      app.eventBus.dispatch('switchcursortool', {
        tool: toolId
      });
    } else {
      log('EventBus not available for cursor update', 'warn');
      throw new Error('Cannot set the cursor: the viewer is not ready');
    }
  }

  // #endregion

  // #region CSS Zoom Functions

  // PDF.js 5.4+ removed pdfViewer.useOnlyCssZoom; maxCanvasPixels = 0 is the
  // supported equivalent (pages are never re-rendered above their initial
  // canvas size, so zooming scales via CSS only). The option is read when page
  // views are created, so this must run before the document is opened — which
  // the initial configure batch guarantees.
  let defaultMaxCanvasPixels = null;

  function setCssZoom(useCssZoom) {
    try {
      if (typeof PDFViewerApplicationOptions !== 'undefined' && PDFViewerApplicationOptions) {
        if (defaultMaxCanvasPixels === null) {
          defaultMaxCanvasPixels = PDFViewerApplicationOptions.get('maxCanvasPixels');
        }
        PDFViewerApplicationOptions.set(
          'maxCanvasPixels',
          useCssZoom === true ? 0 : defaultMaxCanvasPixels
        );
      }
    } catch (error) {
      log(`Error setting CSS zoom: ${error.message}`, 'error');
    }
  }

  function setDownloadFilename(filename) {
    try {
      if (filename && PDFViewerApplication) {
        // Ensure filename ends with .pdf if not already present
        const processedFilename = /\.pdf$/i.test(filename) ? filename : `${filename}.pdf`;
        
        // Set the content disposition filename that PDF.js uses for downloads
        PDFViewerApplication._contentDispositionFilename = processedFilename;
      } else {
        log('Cannot set download filename - invalid filename or PDFViewerApplication not available', 'warn');
      }
    } catch (error) {
      log(`Error setting download filename: ${error.message}`, 'error');
    }
  }
  // #endregion

  // #region Event Configuration Functions
  // Event enablement state stored locally (not in global window variables)
  // This follows v5-upgrade.md principles while maintaining functionality
  
  // Local state for event enablement
  const eventEnablement = {
    beforePrint: false,
    afterPrint: false,
    pagesLoaded: false,
    pageChange: false,
    // documentError defaults ON: a fast first-load failure (e.g. 404) fires
    // 'documenterror' before the enable round-trip arrives, and losing that
    // event permanently is worse than an unsolicited one.
    documentError: true,
    documentInit: false,
    pagesInit: false,
    presentationModeChanged: false,
    openFile: false,
    find: false,
    updateFindMatchesCount: false,
    metadataLoaded: false,
    outlineLoaded: false,
    pageRendered: false,
    annotationLayerRendered: false,
    bookmarkClick: false,
    idle: false,
    sidebarViewChanged: false,
    layersChanged: false,
    namedAction: false,
    documentProperties: false
  };
  
  // Enablement is written table-driven from the 'enable-*' actions in
  // updateControl's default branch.
  // #endregion

  // #region Theme & Visual Customization Functions
  
  // Theme management variables
  let currentTheme = 'light';
  
  function setTheme(theme) {
    currentTheme = theme || 'light';
    
    // Apply theme-specific CSS classes (CSP-safe)
    const body = document.body;
    if (body) {
      // Remove ALL theme classes including active states
      body.classList.remove('ng2-theme-light', 'ng2-theme-dark', 'ng2-theme-auto', 
                           'ng2-theme-dark-active', 'ng2-theme-light-active');
      
      // Add new theme class
      body.classList.add(`ng2-theme-${currentTheme}`);
      
      // Apply auto theme detection
      if (currentTheme === 'auto') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        const activeClass = prefersDark ? 'ng2-theme-dark-active' : 'ng2-theme-light-active';
        body.classList.add(activeClass);
        
        // Listen for theme changes
        if (!window.ng2ThemeMediaListener) {
          const mediaListener = window.matchMedia('(prefers-color-scheme: dark)');
          mediaListener.addListener((e) => {
            if (currentTheme === 'auto') {
              body.classList.remove('ng2-theme-dark-active', 'ng2-theme-light-active');
              const newActiveClass = e.matches ? 'ng2-theme-dark-active' : 'ng2-theme-light-active';
              body.classList.add(newActiveClass);
            }
          });
          window.ng2ThemeMediaListener = mediaListener;
        }
      }
      
      // Force style recalculation
      body.offsetHeight; // Trigger reflow
    }
    
    // Note: Theme styles now loaded from external ng2-customization.css (CSP-safe)
  }
  
  function setPrimaryColor(color) {
    setCSSVariable('--ng2-primary-color', color);
  }
  
  function setBackgroundColor(color) {
    setCSSVariable('--ng2-background-color', color);
  }
  
  function setPageSpacing(margin, spreadMargin, border) {
    if (margin !== undefined) {
      setCSSVariable('--page-margin', margin);
    }
    if (spreadMargin !== undefined) {
      setCSSVariable('--spreadHorizontalWrapped-margin-LR', spreadMargin);
    }
    if (border !== undefined) {
      setCSSVariable('--page-border', border);
    }
  }
  
  function setPageBorderColor(color) {
    setCSSVariable('--ng2-page-border-color', color);
  }
  
  function setToolbarColor(color) {
    setCSSVariable('--ng2-toolbar-color', color);
  }
  
  function setTextColor(color) {
    setCSSVariable('--ng2-text-color', color);
  }
  
  function setBorderRadius(radius) {
    setCSSVariable('--ng2-border-radius', radius);
  }
  
  // The viewer's CSP (PDF.js 6.4+) blocks inline <style> elements, so custom CSS goes in a
  // constructable stylesheet, the same way PDF.js adds its print styles. CSP doesn't apply
  // to those, so the nonce is no longer needed and is ignored. @import rules aren't allowed.
  let customSheet = null;
  function setCustomCSS(css, nonce) {
    if (customSheet) {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== customSheet);
      customSheet = null;
    }
    if (css) {
      customSheet = new CSSStyleSheet();
      customSheet.replaceSync(css);
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, customSheet];
    }
  }
  
  // Helper function to set CSS custom properties
  function setCSSVariable(property, value) {
    if (value) {
      document.documentElement.style.setProperty(property, value);
      // Also set on body for better compatibility
      document.body.style.setProperty(property, value);
    } else {
      document.documentElement.style.removeProperty(property);
      document.body.style.removeProperty(property);
    }
  }
  
  // Note: Theme styles now loaded from external ng2-customization.css (CSP-safe)
  
  // #endregion

  // #region Error Event Listeners (Early Setup)
  let errorListenersSetup = false; // Flag to prevent multiple setups
  
  function setupErrorEventListeners() {
    // Prevent multiple setups
    if (errorListenersSetup) {
      return;
    }
    
    const app = PDFViewerApplication;
    if (!app || !app.eventBus) {
      log('Cannot setup error listeners: EventBus not available', 'warn');
      return;
    }

    // Listen for document errors (including file origin errors)
    app.eventBus.on('documenterror', (event) => {
      log(`🔴 DOCUMENT ERROR EVENT FIRED: ${event.message}`, 'error');
      // Always hide loading spinner on document error
      sendStateChangeNotification('loading', false, 'system');
      
      // Send error state notification for custom error display
      const errorMessage = event.message || 'An error occurred while loading the PDF.';
      sendStateChangeNotification('error', errorMessage, 'system');
      showErrorBar(errorMessage);
      
      // Send document error events only if enabled
      if (eventEnablement.documentError) {
        log(`Document error event received: ${event.message}`);
        const errorData = {
          message: event.message || 'Unknown document error',
          source: event.source ? 'PDFViewerApplication' : 'unknown',
          name: event.name || 'DocumentError'
        };
        sendEventNotification('documentError', errorData);
      }
    });

    // Listen for other potential error events
    app.eventBus.on('loaderror', (event) => {
      log(`🔴 LOAD ERROR EVENT FIRED: ${event.message}`, 'error');
      // Hide loading spinner on load error
      sendStateChangeNotification('loading', false, 'system');
    });

    app.eventBus.on('error', (event) => {
      log(`🔴 GENERIC ERROR EVENT FIRED: ${event.message}`, 'error');
      // Hide loading spinner on any error
      sendStateChangeNotification('loading', false, 'system');
    });

    errorListenersSetup = true;
    log('Error event listeners set up successfully', 'info');
  }

  // #region Bidirectional Event Listeners
  let bidirectionalListenersSetup = false; // Flag to prevent multiple setups
  
  function setupBidirectionalEventListeners() {
    // Prevent multiple setups
    if (bidirectionalListenersSetup) {
      return;
    }

    // Add global error handler for iframe-level errors
    window.addEventListener('error', (event) => {
      log(`🔴 GLOBAL ERROR: ${event.message}`, 'error');
      // Hide loading spinner on any global error
      sendStateChangeNotification('loading', false, 'system');
    });

    window.addEventListener('unhandledrejection', (event) => {
      log(`🔴 UNHANDLED PROMISE REJECTION: ${event.reason}`, 'error');
      // Hide loading spinner on unhandled promise rejection
      sendStateChangeNotification('loading', false, 'system');
    });
    
    bidirectionalListenersSetup = true;
    const app = PDFViewerApplication;
    if (!app || !app.eventBus) {
      log('Cannot setup bidirectional listeners: EventBus not available', 'warn');
      return;
    }

    // Zoom changes are reported via the 'scalechanging' event listener below;
    // sidebar/page-mode changes via 'sidebarviewchanged'. No property or
    // method monkey-patching - PDF.js's event bus already covers both.

    // Listen for additional PDF.js events that might indicate property changes
    if (app.eventBus) {
      
      // Listen for scale changing events with intelligent user vs programmatic detection
      app.eventBus.on('scalechanging', (event) => {

        
        // Skip notification if this is from our own zoom command
        if (ZoomCommandTracker.isZoomCommandActive()) {
          log('Skipping zoom notification - programmatic change from our command');
          return;
        }
        
        // Use event context to determine if this is a user-initiated change
        let isUserInitiated = false;
        let zoomValue;
        
        if (event.presetValue && typeof event.presetValue === 'string') {
          // User clicked zoom buttons (Page Fit, Page Width, Auto, etc.)

          isUserInitiated = true;
          zoomValue = event.presetValue;
        } else if (typeof event.scale === 'number' && !event.presetValue) {
          // Could be mouse wheel (user) or other programmatic change
          // For now, assume it's user-initiated (mouse wheel, etc.)
          // Future enhancement: could add more sophisticated detection
          log('Assuming user-initiated scale change (mouse wheel, etc.)');
          isUserInitiated = true;
          zoomValue = transformZoomFromViewer(event.scale, app);
        }
        
        if (isUserInitiated) {

          sendStateChangeNotification('zoom', zoomValue, 'user');
      } else {
          log('Skipping zoom notification - not identified as user-initiated');
        }
      });

      // Listen for other relevant events
      app.eventBus.on('switchscrollmode', (event) => {
        
        const scrollMap = {
          0: 'vertical',   // ScrollMode.VERTICAL
          1: 'horizontal', // ScrollMode.HORIZONTAL
          2: 'wrapped',    // ScrollMode.WRAPPED
          3: 'page'        // ScrollMode.PAGE
        };
        
        const scrollName = scrollMap[event.mode] || 'vertical';
        log(`Scroll mode changed via event to: ${scrollName}`);
        sendStateChangeNotification('scroll', scrollName, 'user');
      });

      app.eventBus.on('switchspreadmode', (event) => {
        
        const spreadMap = {
          0: 'none', // SpreadMode.NONE
          1: 'odd',  // SpreadMode.ODD
          2: 'even'  // SpreadMode.EVEN
        };
        
        const spreadName = spreadMap[event.mode] || 'none';
        log(`Spread mode changed via event to: ${spreadName}`);
        sendStateChangeNotification('spread', spreadName, 'user');
      });

      app.eventBus.on('switchcursortool', (event) => {
        
        const cursorMap = {
          0: 'select', // CursorTool.SELECT
          1: 'hand',   // CursorTool.HAND
          2: 'zoom'    // CursorTool.ZOOM
        };
        
        const cursorName = cursorMap[event.tool] || 'select';
        log(`Cursor changed via event to: ${cursorName}`);
        sendStateChangeNotification('cursor', cursorName, 'user');
      });

      app.eventBus.on('sidebarviewchanged', (event) => {
        
        const pageModeMap = {
          0: 'none',        // SidebarView.NONE
          1: 'thumbs',      // SidebarView.THUMBS
          2: 'bookmarks',   // SidebarView.OUTLINE
          3: 'attachments', // SidebarView.ATTACHMENTS
          4: 'layers'       // SidebarView.LAYERS
        };
        
        const pageModeName = pageModeMap[event.view] || 'none';
        log(`Page mode changed via event to: ${pageModeName}`);
        sendStateChangeNotification('pageMode', pageModeName, 'user');
      });

      // Listen for rotation changes (when user rotates via UI or programmatically)
      app.eventBus.on('rotationchanging', (event) => {
        log(`Rotation changed via event to: ${event.pagesRotation}`);
        sendStateChangeNotification('rotation', event.pagesRotation, 'user');
      });

      // Note: Error event listeners are set up earlier in setupErrorEventListeners()

      app.eventBus.on('documentinit', (event) => {
        // Send document init events only if enabled
        if (eventEnablement.documentInit) {
          sendEventNotification('documentInit', null);
        }
      });

      app.eventBus.on('pagesinit', (event) => {
        // Send pages init events only if enabled
        if (eventEnablement.pagesInit) {
          const pageCount = app.pagesCount || 0;
          const pagesData = {
            pagesCount: pageCount
          };
          sendEventNotification('pagesInit', pagesData);
        }
      });

      app.eventBus.on('presentationmodechanged', (event) => {
        // Send presentation mode events only if enabled
        if (eventEnablement.presentationModeChanged) {
          // Map PDF.js PresentationModeState to boolean
          // FULLSCREEN = 3, CHANGING = 2, NORMAL = 1, UNKNOWN = 0
          const isActive = event.state === 3; // PresentationModeState.FULLSCREEN
          const isChanging = event.state === 2; // PresentationModeState.CHANGING
          const presentationData = {
            active: isActive,
            switchInProgress: isChanging
          };
          sendEventNotification('presentationModeChanged', presentationData);
        }
      });

      app.eventBus.on('fileinputchange', (event) => {
        // Send open file events only if enabled
        if (eventEnablement.openFile) {
          sendEventNotification('openFile', null);
        }
      });

      app.eventBus.on('find', (event) => {
        // Send find events only if enabled
        if (eventEnablement.find) {
          sendEventNotification('find', buildFindData(event));
        }
      });

      app.eventBus.on('updatefindmatchescount', (event) => {
        // Send find matches count events only if enabled
        if (eventEnablement.updateFindMatchesCount) {
          const countData = {
            current: event.matchesCount?.current || 0,
            total: event.matchesCount?.total || 0
          };
          sendEventNotification('updateFindMatchesCount', countData);
        }
      });

      app.eventBus.on('metadataloaded', (event) => {
        // Send metadata loaded events only if enabled
        if (eventEnablement.metadataLoaded) {
          const info = app.documentInfo;
          const metadataData = {
            title: info?.Title,
            author: info?.Author,
            subject: info?.Subject,
            keywords: info?.Keywords,
            creator: info?.Creator,
            producer: info?.Producer,
            creationDate: info?.CreationDate,
            modificationDate: info?.ModDate,
            pdfFormatVersion: info?.PDFFormatVersion,
            isLinearized: info?.IsLinearized,
            isAcroFormPresent: info?.IsAcroFormPresent,
            isXFAPresent: info?.IsXFAPresent,
            isCollectionPresent: info?.IsCollectionPresent
          };
          sendEventNotification('metadataLoaded', metadataData);
        }
      });

      app.eventBus.on('outlineloaded', (event) => {
        // Send outline loaded events only if enabled
        if (eventEnablement.outlineLoaded) {
          const hasOutline = (event.outlineCount || 0) > 0;
          const pdfDocument = app.pdfDocument;
          if (!hasOutline || !pdfDocument) {
            sendEventNotification('outlineLoaded', { items: [], hasOutline });
            return;
          }
          // The event carries only a count; the items come from the document.
          // Their destinations are resolved to page numbers first, so the
          // notification follows the event by a few worker round-trips.
          pdfDocument.getOutline()
            .then((outline) => serializeOutline(pdfDocument, outline))
            .catch(() => [])
            .then((items) => {
              if (pdfDocument === app.pdfDocument) {
                sendEventNotification('outlineLoaded', { items, hasOutline });
              }
            });
        }
      });

      app.eventBus.on('pagerendered', (event) => {
        // Send page rendered events only if enabled
        if (eventEnablement.pageRendered) {
          const renderData = {
            pageNumber: event.pageNumber || 1,
            // Don't include source as it contains canvas element that can't be cloned
        timestamp: Date.now()
          };
          sendEventNotification('pageRendered', renderData);
        }
      });

      // Sidebar view switches (thumbnails/outline/attachments/layers panel).
      // PDF.js SidebarView enum: -1 unknown, 0 none, 1 thumbs, 2 outline,
      // 3 attachments, 4 layers.
      app.eventBus.on('sidebarviewchanged', (event) => {
        if (eventEnablement.sidebarViewChanged) {
          const names = { 0: 'none', 1: 'thumbs', 2: 'outline', 3: 'attachments', 4: 'layers' };
          sendEventNotification('sidebarViewChanged', {
            view: names[event.view] || 'unknown'
          });
        }
      });

      // Optional-content (layers) lifecycle: 'loaded' when the layers panel is
      // populated for a layered PDF, 'changed' on every visibility toggle.
      app.eventBus.on('layersloaded', (event) => {
        if (eventEnablement.layersChanged) {
          sendEventNotification('layersChanged', {
            reason: 'loaded',
            layersCount: event.layersCount || 0
          });
        }
      });
      app.eventBus.on('optionalcontentconfigchanged', () => {
        if (eventEnablement.layersChanged) {
          sendEventNotification('layersChanged', { reason: 'changed' });
        }
      });

      // Embedded named actions (GoToPage, Print, NextPage, ...) triggered by
      // links/JavaScript inside the document itself.
      app.eventBus.on('namedaction', (event) => {
        if (eventEnablement.namedAction) {
          sendEventNotification('namedAction', { action: event.action || '' });
        }
      });

      // User opened the document-properties dialog.
      app.eventBus.on('documentproperties', () => {
        if (eventEnablement.documentProperties) {
          sendEventNotification('documentProperties', {});
        }
      });

      // Note: Loading state listeners are now set up earlier in setupReadinessEventListeners()
      // to ensure they catch documentinit/pagesinit events that fire before documentloaded

      // New high-value events
      
      // Annotation Layer Rendered - Native PDF.js event
      app.eventBus.on('annotationlayerrendered', (event) => {
        // Send annotation layer rendered events only if enabled
        if (eventEnablement.annotationLayerRendered) {
          const renderData = {
            pageNumber: event.pageNumber || 1,
            error: event.error || null,
            // Epoch ms, same base as every other event timestamp
            timestamp: Date.now()
          };
          sendEventNotification('annotationLayerRendered', renderData);
        }
      });
      
      // Reset idle timer when the PDF document changes; no-ops while idle
      // events are disabled (resetIdleTimer checks the flag).
      app.eventBus.on('documentloaded', resetIdleTimer);
    }

    // Initialize custom event implementations
    initializeCustomEvents(app);
  }

  // Initialize custom event implementations
  function initializeCustomEvents(app) {
    // Idle detection installs document-wide activity listeners; defer until
    // 'enable-idle' actually arrives (see updateControl's default branch).
    if (eventEnablement.idle) {
      setupIdleDetection();
    }
    interceptOutlineClicks(app);
  }

  // Idle Detection - Custom activity tracking
  let idleTimer = null;
  let idleListenersSetup = false;
  let idleCleanupListeners = []; // Track listeners for cleanup
  const IDLE_TIMEOUT = 30000; // 30 seconds default

  function resetIdleTimer() {
    if (idleTimer) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
    // Set up idle timer only if enabled
    if (eventEnablement.idle) {
      idleTimer = setTimeout(() => {
        sendEventNotification('idle', null);
      }, IDLE_TIMEOUT);
    }
  }

  function cleanupIdleDetection() {
    // Clear timer
    if (idleTimer) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
    
    // Remove all tracked event listeners
    idleCleanupListeners.forEach(({ element, event, handler, options }) => {
      element.removeEventListener(event, handler, options);
    });
    idleCleanupListeners = [];
    idleListenersSetup = false;
    
    log('Idle detection cleanup completed');
  }

  function setupIdleDetection() {
    // Prevent multiple setups
    if (idleListenersSetup) {
      log('Idle detection already setup, skipping');
      return;
    }
    
    idleListenersSetup = true;
    
    // Helper to add and track event listeners
    const addTrackedListener = (element, event, handler, options) => {
      element.addEventListener(event, handler, options);
      idleCleanupListeners.push({ element, event, handler, options });
    };

    // Track mouse activity
    addTrackedListener(document, 'mousemove', resetIdleTimer, { passive: true });
    addTrackedListener(document, 'mousedown', resetIdleTimer, { passive: true });
    addTrackedListener(document, 'click', resetIdleTimer, { passive: true });
    
    // Track keyboard activity  
    addTrackedListener(document, 'keydown', resetIdleTimer, { passive: true });
    addTrackedListener(document, 'keypress', resetIdleTimer, { passive: true });
    
    // Track scroll activity
    addTrackedListener(document, 'scroll', resetIdleTimer, { passive: true });
    addTrackedListener(document, 'wheel', resetIdleTimer, { passive: true });
    
    // Track touch activity
    addTrackedListener(document, 'touchstart', resetIdleTimer, { passive: true });
    addTrackedListener(document, 'touchmove', resetIdleTimer, { passive: true });
    
    // Start initial timer
    resetIdleTimer();

    // Cleanup on document unload
    const unloadHandler = () => {
      cleanupIdleDetection();
    };
    addTrackedListener(window, 'beforeunload', unloadHandler, { passive: true });


  }

  // Bookmark Click - Intercept outline item clicks
  let bookmarkInterceptionSetup = false;
  
  function interceptOutlineClicks(app) {
    // Prevent multiple setups
    if (bookmarkInterceptionSetup) {
      log('Bookmark click interception already setup, skipping');
      return;
    }
    
    // Check if PDF outline viewer is available immediately
    if (app && app.pdfOutlineViewer && app.pdfOutlineViewer._bindLink) {
      const originalBindLink = app.pdfOutlineViewer._bindLink;
      
      app.pdfOutlineViewer._bindLink = function(element, params) {
        // Call original bind method first
        originalBindLink.call(this, element, params);
        
        // Intercept bookmark clicks only if enabled
        if (eventEnablement.bookmarkClick) {
          const originalOnClick = element.onclick;
          element.onclick = function(evt) {
            // Extract bookmark data
            const bookmarkData = {
              title: element.textContent?.trim() || 'Unknown',
              dest: params.dest || null,
              action: params.action || undefined,
              url: params.url || undefined,
              pageNumber: undefined, // Filled in below when the destination resolves to a page
              isCurrentItem: element.classList.contains('currentTreeItem')
            };
            
            log(`Bookmark clicked: ${bookmarkData.title}`);
            // The page number takes a worker round-trip for a named
            // destination; the notification waits for it, the navigation
            // below does not.
            const pdfDocument = app.pdfDocument;
            if (params.dest && pdfDocument) {
              resolveDestPageNumber(pdfDocument, params.dest).then((pageNumber) => {
                bookmarkData.pageNumber = pageNumber;
                sendEventNotification('bookmarkClick', bookmarkData);
              });
            } else {
              sendEventNotification('bookmarkClick', bookmarkData);
            }
            
            // Call original handler to preserve navigation functionality
            if (originalOnClick) {
              return originalOnClick.call(this, evt);
            }
            return false;
          };
        }
      };
      
      bookmarkInterceptionSetup = true;

    } else {
      // If outline viewer is not available yet, defer setup using event-driven approach
      // Hook into outlineloaded event to retry when outline becomes available
      if (app && app.eventBus) {
        const outlineLoadedHandler = () => {
          if (!bookmarkInterceptionSetup) {
            interceptOutlineClicks(app); // Retry when outline is loaded
          }
        };
        app.eventBus.on('outlineloaded', outlineLoadedHandler);
        log('Bookmark click interception deferred until outline loads');
      } else {
        log('Unable to setup bookmark click interception - event bus not available', 'warn');
      }
    }
  }
  // #endregion

  // Readiness is normally kicked off by the webviewerloaded intercept above.
  // Belt-and-braces fallback for exotic load orderings.
  window.addEventListener('load', () => {
    if (currentReadiness === ViewerReadiness.NOT_LOADED && typeof PDFViewerApplication !== 'undefined') {
      checkViewerReadiness();
    }
  });
})();