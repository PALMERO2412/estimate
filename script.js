// ---------- Éléments de l'interface ----------
const fileInput = document.getElementById('file-input');
const uploadBox = document.getElementById('upload-box');
const uploadError = document.getElementById('upload-error');
const previewContainer = document.getElementById('preview-container');
const previewFrame = document.getElementById('preview-frame');
const previewZoomBtn = document.getElementById('preview-zoom-btn');
const imagePreview = document.getElementById('image-preview');
const imageModal = document.getElementById('image-modal');
const imageModalImg = document.getElementById('image-modal-img');
const closeImageModalBtn = document.getElementById('close-image-modal');
const resetBtn = document.getElementById('reset-btn');
const estimateBtn = document.getElementById('estimate-btn');
const estimateBtnLabel = document.getElementById('estimate-btn-label');
const resultContainer = document.getElementById('result-container');
const loading = document.getElementById('loading');
const loadingSub = document.getElementById('loading-sub');
const finalResult = document.getElementById('final-result');
const historyOriginBadge = document.getElementById('history-origin-badge');
const objectNameEl = document.getElementById('object-name');
const priceDisplay = document.getElementById('price-display');
const platformGrid = document.getElementById('platform-grid');
const lbcPriceEl = document.getElementById('lbc-price');
const lbcLinkEl = document.getElementById('lbc-link');
const vintedPriceEl = document.getElementById('vinted-price');
const vintedLinkEl = document.getElementById('vinted-link');
const adviceBox = document.getElementById('advice-box');
const adviceTitle = document.getElementById('advice-title');
const confidenceBadge = document.getElementById('confidence-badge');
const adviceMain = document.getElementById('advice-main');
const priceGauge = document.getElementById('price-gauge');
const gaugeRangeFill = document.getElementById('gauge-range-fill');
const gaugeMarkerFast = document.getElementById('gauge-marker-fast');
const gaugeMarkerMid = document.getElementById('gauge-marker-mid');
const gaugeMarkerNego = document.getElementById('gauge-marker-nego');
const gaugeMinLabel = document.getElementById('gauge-min-label');
const gaugeMaxLabel = document.getElementById('gauge-max-label');
const adviceSub = document.getElementById('advice-sub');
const adviceTip = document.getElementById('advice-tip');
const userContext = document.getElementById('user-context');
const clearContextBtn = document.getElementById('clear-context');
const charCount = document.getElementById('char-count');
const stepPill = document.getElementById('step-pill');
const copyBtn = document.getElementById('copy-btn');
const copyLabel = document.getElementById('copy-label');
const newBtn = document.getElementById('new-btn');
const chips = document.querySelectorAll('.chip');
const historySection = document.getElementById('history');
const historyList = document.getElementById('history-list');
const clearHistoryBtn = document.getElementById('clear-history');
const navHistory = document.getElementById('nav-history');
const openLegalBtn = document.getElementById('open-legal');
const legalModal = document.getElementById('legal-modal');
const closeLegalBtn = document.getElementById('close-legal');

const HISTORY_KEY = 'estimate-history';
const HISTORY_MAX = 5;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_EXT = /\.(jpe?g|png|webp)$/i;
const MAX_RAW_SIZE = 20 * 1024 * 1024; // 20 Mo avant redimensionnement

let selectedFile = null;
let previewUrl = null;
let loadingTimer = null;
let lastResult = null;
let lastEstimatedContext = null;
let hasActiveResult = false;
let isViewingHistory = false;
let currentController = null;
let themeTransitionTimer = null;

// ---------- Utilitaires ----------
function setStep(n) {
    stepPill.textContent = `Étape ${n}/2`;
}

function showUploadError(message) {
    uploadError.textContent = message;
    uploadError.classList.remove('hidden');
}

function clearUploadError() {
    uploadError.textContent = '';
    uploadError.classList.add('hidden');
}

function formatEuro(amount) {
    return `${new Intl.NumberFormat('fr-FR').format(Math.round(amount))} €`;
}

function roundPrice(value) {
    if (value < 20) return Math.max(1, Math.round(value));
    if (value < 100) return Math.round(value / 5) * 5;
    if (value < 500) return Math.round(value / 10) * 10;
    if (value < 2000) return Math.round(value / 25) * 25;
    if (value < 10000) return Math.round(value / 50) * 50;
    return Math.round(value / 100) * 100;
}

function parseRangeFromText(text) {
    if (!text) return null;
    const parts = text.split(/(?:[-–—]|\s+à\s+)/i);
    const nums = parts
        .map((p) => {
            const normalized = p.replace(/[\s\u00a0\u202f]/g, '');
            const matches = normalized.match(/\d+(?:[.,]\d+)?/g);
            if (!matches) return null;
            const raw = matches[0].replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.');
            const n = parseFloat(raw);
            return Number.isFinite(n) && n > 0 ? n : null;
        })
        .filter((n) => n !== null);
    if (nums.length >= 2) {
        return { min: Math.min(...nums), max: Math.max(...nums) };
    }
    return null;
}

function isWideRange(range, confidence) {
    if (confidence === 'Faible') return true;
    if (!range || range.min <= 0) return false;
    const spread = range.max - range.min;
    const ratio = spread / range.min;
    if (spread >= 500 && ratio >= 0.25) return true;
    return ratio >= 0.35;
}

function scrollToResult(force = false) {
    if (!resultContainer) return;
    if (!force && window.innerWidth > 900) return;
    const block = window.innerWidth <= 900 ? 'start' : 'center';
    requestAnimationFrame(() => {
        resultContainer.scrollIntoView({ behavior: 'smooth', block });
    });
}

function resizeImage(file, maxSize, quality) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("Lecture de l'image impossible."));
        reader.onload = (e) => {
            const img = new Image();
            img.onerror = () => reject(new Error("Format d'image non pris en charge (utilisez JPG, PNG ou WebP)."));
            img.onload = () => {
                const maxDim = Math.max(img.width, img.height);
                if (!maxDim) {
                    reject(new Error("Dimensions de l'image invalides."));
                    return;
                }
                const ratio = Math.min(1, maxSize / maxDim);
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(img.width * ratio);
                canvas.height = Math.round(img.height * ratio);
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    reject(new Error("Traitement d'image indisponible sur ce navigateur."));
                    return;
                }
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

function formatDate(ts) {
    return new Date(ts).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// ---------- Champ Précisions + bouton Réestimer ----------
function updateContextUI() {
    const len = userContext.value.length;
    if (charCount) charCount.textContent = `${len}/200`;
    if (clearContextBtn) clearContextBtn.classList.toggle('hidden', len === 0);

    const parts = userContext.value
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
    chips.forEach((chip) => {
        chip.classList.toggle('active', parts.includes(chip.textContent.trim().toLowerCase()));
    });

    if (hasActiveResult && !isViewingHistory && selectedFile) {
        const changed = userContext.value.trim() !== (lastEstimatedContext ?? '');
        estimateBtn.classList.toggle('hidden', !changed);
        estimateBtn.disabled = false;
        estimateBtnLabel.textContent = changed ? 'Réestimer avec ces précisions' : 'Estimer cet objet';
    }
}

userContext.addEventListener('input', updateContextUI);

if (clearContextBtn) {
    clearContextBtn.addEventListener('click', () => {
        userContext.value = '';
        updateContextUI();
        userContext.focus();
    });
}

// ---------- Visionneuse photo en grand ----------
function openImageModal() {
    if (!previewUrl || !imageModal || !imageModalImg) return;
    imageModalImg.src = previewUrl;
    if (typeof imageModal.showModal === 'function') {
        imageModal.showModal();
    }
}

if (previewZoomBtn && imageModal && closeImageModalBtn) {
    previewZoomBtn.addEventListener('click', openImageModal);
    closeImageModalBtn.addEventListener('click', () => imageModal.close());
    imageModal.addEventListener('click', (e) => {
        if (e.target === imageModal || e.target === imageModalImg) {
            imageModal.close();
        }
    });
    imageModal.addEventListener('close', () => {
        if (imageModalImg) imageModalImg.removeAttribute('src');
    });
}

// ---------- Sélection de la photo ----------
function handleFile(file) {
    if (!file) return;

    const validType = file.type ? ALLOWED_TYPES.includes(file.type) : ALLOWED_EXT.test(file.name);
    if (!validType) {
        fileInput.value = '';
        showUploadError('Format non pris en charge. Utilisez une photo JPG, PNG ou WebP.');
        return;
    }

    if (file.size > MAX_RAW_SIZE) {
        fileInput.value = '';
        showUploadError('Image trop volumineuse (20 Mo maximum).');
        return;
    }

    clearUploadError();
    selectedFile = file;
    hasActiveResult = false;
    isViewingHistory = false;
    lastEstimatedContext = null;
    if (previewFrame) previewFrame.classList.remove('is-scanning');
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
    imagePreview.src = previewUrl;
    uploadBox.classList.add('hidden');
    previewContainer.classList.remove('hidden');
    resultContainer.classList.add('hidden');
    finalResult.classList.add('hidden');
    finalResult.classList.remove('is-error');
    if (historyOriginBadge) historyOriginBadge.classList.add('hidden');
    newBtn.classList.add('hidden');
    estimateBtnLabel.textContent = 'Estimer cet objet';
    estimateBtn.classList.remove('hidden');
    estimateBtn.disabled = false;
    setStep(2);
}

fileInput.addEventListener('change', (e) => handleFile(e.target.files[0]));

// Glisser-déposer
['dragenter', 'dragover'].forEach((evt) =>
    uploadBox.addEventListener(evt, (e) => {
        e.preventDefault();
        uploadBox.classList.add('dragover');
    })
);
['dragleave', 'drop'].forEach((evt) =>
    uploadBox.addEventListener(evt, (e) => {
        e.preventDefault();
        uploadBox.classList.remove('dragover');
    })
);
uploadBox.addEventListener('drop', (e) => handleFile(e.dataTransfer.files[0]));

// ---------- Réinitialisation ----------
function resetScreen() {
    if (currentController) {
        currentController.abort();
        currentController = null;
    }
    clearInterval(loadingTimer);
    clearUploadError();
    if (imageModal && imageModal.open) imageModal.close();
    if (imageModalImg) imageModalImg.removeAttribute('src');
    fileInput.value = '';
    selectedFile = null;
    lastResult = null;
    lastEstimatedContext = null;
    hasActiveResult = false;
    isViewingHistory = false;
    if (previewFrame) previewFrame.classList.remove('is-scanning');
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    imagePreview.removeAttribute('src');
    userContext.value = '';
    updateContextUI();
    uploadBox.classList.remove('hidden');
    previewContainer.classList.add('hidden');
    resultContainer.classList.add('hidden');
    finalResult.classList.add('hidden');
    finalResult.classList.remove('is-error');
    if (historyOriginBadge) historyOriginBadge.classList.add('hidden');
    priceDisplay.classList.remove('is-error');
    if (adviceBox) adviceBox.classList.add('hidden');
    if (priceGauge) priceGauge.classList.add('hidden');
    newBtn.classList.add('hidden');
    estimateBtnLabel.textContent = 'Estimer cet objet';
    estimateBtn.classList.remove('hidden');
    estimateBtn.disabled = true;
    resetCopyButton();
    setStep(1);
}

resetBtn.addEventListener('click', resetScreen);

newBtn.addEventListener('click', () => {
    resetScreen();
    document.getElementById('estimer').scrollIntoView({ behavior: 'smooth' });
    fileInput.click();
});

// ---------- Raccourcis de précision ----------
chips.forEach((chip) => {
    chip.addEventListener('click', () => {
        const willActivate = !chip.classList.contains('active');
        const labelLower = chip.textContent.trim().toLowerCase();
        const chipLabels = [...chips].map((c) => c.textContent.trim().toLowerCase());
        const currentActive = [...chips]
            .filter((c) => c.classList.contains('active') && c.textContent.trim().toLowerCase() !== labelLower)
            .map((c) => c.textContent.trim().toLowerCase());
        const free = userContext.value
            .split(',')
            .map((t) => t.trim())
            .filter((t) => t && !chipLabels.includes(t.toLowerCase()));
        const nextActive = willActivate ? [...currentActive, labelLower] : currentActive;
        userContext.value = [...free, ...nextActive].join(', ').slice(0, 200);
        updateContextUI();
    });
});

// ---------- Chargement et résultat ----------
function startLoadingMessages() {
    const messages = [
        'Identification de la marque et du modèle',
        'Analyse des tendances globales, Leboncoin et Vinted',
        'Calcul du prix de mise en vente conseillé'
    ];
    let i = 0;
    loadingSub.textContent = messages[0];
    clearInterval(loadingTimer);
    loadingTimer = setInterval(() => {
        i = Math.min(i + 1, messages.length - 1);
        loadingSub.textContent = messages[i];
    }, 2500);
}

function setPlatformCard(priceEl, linkEl, value, searchUrl) {
    if (value) {
        priceEl.textContent = value;
        priceEl.classList.remove('is-na');
        linkEl.href = searchUrl;
        linkEl.classList.remove('hidden');
    } else {
        priceEl.textContent = 'Non adapté';
        priceEl.classList.add('is-na');
        linkEl.classList.add('hidden');
    }
}

function renderGauge({ range, suggestedPrice, fastPrice, negoPrice, wide }) {
    if (!priceGauge || !gaugeRangeFill || !gaugeMarkerFast || !gaugeMarkerMid || !gaugeMarkerNego) return;

    if (wide || !suggestedPrice || suggestedPrice < 5 || !fastPrice || !negoPrice) {
        priceGauge.classList.add('hidden');
        return;
    }

    const rawMin = range ? Math.min(range.min, fastPrice) : Math.round(fastPrice * 0.9);
    const rawMax = range ? Math.max(range.max, negoPrice) : Math.round(negoPrice * 1.1);
    const span = rawMax - rawMin;

    if (!(span > 0)) {
        priceGauge.classList.add('hidden');
        return;
    }

    const toPct = (v) => `${Math.max(0, Math.min(100, ((v - rawMin) / span) * 100)).toFixed(2)}%`;

    gaugeRangeFill.style.left = toPct(fastPrice);
    gaugeRangeFill.style.width = `${Math.max(0, Math.min(100, ((negoPrice - fastPrice) / span) * 100)).toFixed(2)}%`;
    gaugeMarkerFast.style.left = toPct(fastPrice);
    gaugeMarkerMid.style.left = toPct(suggestedPrice);
    gaugeMarkerNego.style.left = toPct(negoPrice);
    gaugeMarkerFast.title = `Vente rapide : ${formatEuro(fastPrice)}`;
    gaugeMarkerMid.title = `Prix conseillé : ${formatEuro(suggestedPrice)}`;
    gaugeMarkerNego.title = `Marge de négo : ${formatEuro(negoPrice)}`;
    gaugeMinLabel.textContent = formatEuro(rawMin);
    gaugeMaxLabel.textContent = formatEuro(rawMax);
    priceGauge.classList.remove('hidden');
}

function renderAdvice({ global, suggestedPrice, confidence, tip }) {
    if (!adviceBox) return;

    const range = parseRangeFromText(global);
    if (!suggestedPrice && !range) {
        adviceBox.classList.add('hidden');
        if (priceGauge) priceGauge.classList.add('hidden');
        return;
    }

    const baseConf = confidence || 'Moyenne';
    const wide = isWideRange(range, baseConf);
    const displayConf = wide && baseConf === 'Élevée' ? 'Moyenne' : baseConf;

    adviceBox.classList.toggle('is-wide', wide);
    adviceTitle.textContent = wide ? 'Estimation large' : 'Conseil de mise en vente';

    confidenceBadge.className = 'confidence-badge';
    if (displayConf === 'Élevée') {
        confidenceBadge.classList.add('is-high');
    } else if (displayConf === 'Faible') {
        confidenceBadge.classList.add('is-low');
    } else {
        confidenceBadge.classList.add('is-medium');
    }
    confidenceBadge.textContent = `Confiance\u00a0: ${displayConf}`;

    adviceMain.replaceChildren();
    adviceSub.replaceChildren();
    adviceTip.replaceChildren();

    let fastPrice = null;
    let negoPrice = null;

    if (wide) {
        if (suggestedPrice) {
            const strong = document.createElement('strong');
            strong.textContent = formatEuro(suggestedPrice);
            adviceMain.append('Repère provisoire autour de ', strong, '.');
        } else {
            adviceMain.textContent = 'La fourchette est trop large pour fixer un prix unique.';
        }

        if (range) {
            adviceSub.textContent = `Écart constaté\u00a0: ${formatEuro(range.max - range.min)}. Évitez de fixer le prix uniquement sur ce repère.`;
        } else {
            adviceSub.textContent = "Ajoutez plus de détails avant de fixer votre prix d'annonce.";
        }
        adviceSub.classList.remove('hidden');

        adviceTip.textContent = tip
            ? `Pour affiner (champ Précisions)\u00a0: ${tip}.`
            : "Pour affiner\u00a0: ajoutez l'année, la version ou l'état exact dans le champ Précisions.";
        adviceTip.classList.remove('hidden');
    } else {
        const strongMain = document.createElement('strong');
        strongMain.textContent = formatEuro(suggestedPrice);
        adviceMain.append('Vous pouvez proposer cet objet autour de ', strongMain, '.');

        if (suggestedPrice >= 5) {
            fastPrice = roundPrice(suggestedPrice * 0.9);
            negoPrice = roundPrice(suggestedPrice * 1.1);
            if (fastPrice >= suggestedPrice) fastPrice = Math.max(1, suggestedPrice - 1);
            if (negoPrice <= suggestedPrice) negoPrice = suggestedPrice + 1;

            const strongNego = document.createElement('strong');
            strongNego.textContent = formatEuro(negoPrice);
            const strongFast = document.createElement('strong');
            strongFast.textContent = formatEuro(fastPrice);

            adviceSub.append(
                'Afficher à ',
                strongNego,
                ' (marge de négo) ou ',
                strongFast,
                ' pour vendre vite.'
            );
            adviceSub.classList.remove('hidden');
        } else {
            adviceSub.classList.add('hidden');
        }

        if (tip && displayConf !== 'Élevée') {
            adviceTip.textContent = `Pour affiner (champ Précisions)\u00a0: ${tip}.`;
            adviceTip.classList.remove('hidden');
        } else {
            adviceTip.classList.add('hidden');
        }
    }

    renderGauge({ range, suggestedPrice, fastPrice, negoPrice, wide });
    adviceBox.classList.remove('hidden');
}

function showResult(result, options = {}) {
    const fromHistory = Boolean(options.fromHistory);
    const { name, global, leboncoin, vinted } = result;
    clearInterval(loadingTimer);
    if (previewFrame) previewFrame.classList.remove('is-scanning');
    loading.classList.add('hidden');
    resultContainer.classList.remove('hidden');

    if (historyOriginBadge) {
        historyOriginBadge.classList.toggle('hidden', !fromHistory);
    }

    objectNameEl.textContent = name;
    finalResult.classList.remove('is-error');
    finalResult
        .querySelectorAll('.result-label, .result-divider, .copy-btn, .disclaimer, .object-name')
        .forEach((el) => el.classList.remove('hidden'));
    priceDisplay.textContent = global;
    priceDisplay.classList.remove('is-error');

    const query = encodeURIComponent(name);
    setPlatformCard(
        lbcPriceEl,
        lbcLinkEl,
        leboncoin,
        `https://www.leboncoin.fr/recherche?text=${query}`
    );
    setPlatformCard(
        vintedPriceEl,
        vintedLinkEl,
        vinted,
        `https://www.vinted.fr/catalog?search_text=${query}`
    );
    platformGrid.classList.remove('hidden');

    renderAdvice(result);
    resetCopyButton();
    finalResult.classList.remove('hidden');

    hasActiveResult = true;
    isViewingHistory = fromHistory;

    if (fromHistory) {
        if (selectedFile) {
            estimateBtnLabel.textContent = 'Estimer la photo importée';
            estimateBtn.classList.remove('hidden');
            estimateBtn.disabled = false;
        } else {
            estimateBtn.classList.add('hidden');
        }
    } else {
        lastEstimatedContext = userContext.value.trim();
        estimateBtn.classList.add('hidden');
        updateContextUI();
    }

    newBtn.classList.remove('hidden');
    scrollToResult(fromHistory);
}

function showError(message) {
    clearInterval(loadingTimer);
    if (previewFrame) previewFrame.classList.remove('is-scanning');
    loading.classList.add('hidden');
    hasActiveResult = false;
    isViewingHistory = false;
    if (historyOriginBadge) historyOriginBadge.classList.add('hidden');
    finalResult.classList.add('is-error');
    finalResult
        .querySelectorAll('.result-label, .result-divider, .copy-btn, .disclaimer, .object-name')
        .forEach((el) => el.classList.add('hidden'));
    platformGrid.classList.add('hidden');
    if (adviceBox) adviceBox.classList.add('hidden');
    if (priceGauge) priceGauge.classList.add('hidden');
    priceDisplay.textContent = message;
    priceDisplay.classList.add('is-error');
    finalResult.classList.remove('hidden');
    estimateBtnLabel.textContent = 'Réessayer';
    estimateBtn.classList.remove('hidden');
    estimateBtn.disabled = false;
    newBtn.classList.add('hidden');
    scrollToResult();
}

// ---------- Estimation ----------
estimateBtn.addEventListener('click', async () => {
    const file = selectedFile;
    if (!file) return;

    if (currentController) currentController.abort();
    const controller = new AbortController();
    currentController = controller;

    const sentContext = userContext.value;

    resultContainer.classList.remove('hidden');
    loading.classList.remove('hidden');
    finalResult.classList.add('hidden');
    newBtn.classList.add('hidden');
    estimateBtn.disabled = true;
    if (previewFrame) previewFrame.classList.add('is-scanning');
    startLoadingMessages();
    scrollToResult();

    try {
        const [resized, thumbnail] = await Promise.all([
            resizeImage(file, 800, 0.8),
            resizeImage(file, 120, 0.7)
        ]);
        if (controller.signal.aborted) return;

        const resizedBase64 = resized.split(',')[1];

        const response = await fetch('/api/estimate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
                imageBase64: resizedBase64,
                userContext: sentContext
            })
        });
        if (controller.signal.aborted) return;

        const rawText = await response.text();
        let data = {};
        try {
            data = JSON.parse(rawText);
        } catch {
            // Réponse non-JSON (ex : timeout serveur)
        }

        if (!response.ok) {
            if (response.status === 429) {
                showError('Trop de demandes en ce moment. Réessayez dans une minute.');
            } else {
                showError(data.error?.message || `Erreur serveur (${response.status}). Réessayez.`);
            }
            return;
        }

        const globalPrice = data.global || data.price;
        if (!data.name || !globalPrice) {
            showError("Erreur d'analyse. Essayez avec une photo plus nette.");
            return;
        }

        const result = {
            name: data.name,
            global: globalPrice,
            leboncoin: data.leboncoin || null,
            vinted: data.vinted || null,
            suggestedPrice: typeof data.suggestedPrice === 'number' ? data.suggestedPrice : null,
            confidence: data.confidence || 'Moyenne',
            tip: data.tip || null
        };

        lastResult = result;
        showResult(result, { fromHistory: false });
        saveToHistory({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            ...result,
            price: globalPrice,
            thumbnail,
            date: Date.now()
        });
    } catch (error) {
        if (error.name === 'AbortError' || controller.signal.aborted) return;
        showError('Erreur : ' + error.message);
    } finally {
        if (currentController === controller) {
            currentController = null;
            if (previewFrame) previewFrame.classList.remove('is-scanning');
        }
    }
});

// ---------- Copier le résultat ----------
let copyTimer = null;

function resetCopyButton() {
    clearTimeout(copyTimer);
    copyBtn.classList.remove('copied');
    copyLabel.textContent = 'Copier le résultat';
}

async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text);
    }
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    if (!ok) throw new Error('copy failed');
}

copyBtn.addEventListener('click', async () => {
    if (!lastResult) return;
    try {
        const lines = [
            lastResult.name,
            `Global : ${lastResult.global}`,
            `Leboncoin : ${lastResult.leboncoin || 'Non adapté'}`,
            `Vinted : ${lastResult.vinted || 'Non adapté'}`
        ];
        if (lastResult.suggestedPrice) {
            lines.push(`Prix conseillé : ~${formatEuro(lastResult.suggestedPrice)} (confiance : ${lastResult.confidence || 'Moyenne'})`);
        }
        lines.push('(estimation indicative EstiMate)');
        await copyText(lines.join('\n'));
        copyBtn.classList.add('copied');
        copyLabel.textContent = 'Copié !';
    } catch {
        copyLabel.textContent = 'Copie impossible';
    }
    clearTimeout(copyTimer);
    copyTimer = setTimeout(resetCopyButton, 2000);
});

// ---------- Historique (LocalStorage) ----------
function loadHistory() {
    try {
        const items = JSON.parse(localStorage.getItem(HISTORY_KEY));
        return Array.isArray(items) ? items : [];
    } catch {
        return [];
    }
}

function writeHistory(items) {
    try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
    } catch {
        try {
            localStorage.setItem(
                HISTORY_KEY,
                JSON.stringify(items.map(({ thumbnail, ...rest }) => rest))
            );
        } catch {
            // Stockage indisponible
        }
    }
}

function saveToHistory(entry) {
    const items = [entry, ...loadHistory()].slice(0, HISTORY_MAX);
    writeHistory(items);
    renderHistory();
}

function deleteHistoryAt(index) {
    const items = loadHistory();
    items.splice(index, 1);
    writeHistory(items);
    renderHistory();
}

function openHistoryItem(item) {
    const globalPrice = item.global || item.price;
    if (!item.name || !globalPrice) return;
    if (currentController) {
        currentController.abort();
        currentController = null;
    }
    const result = {
        name: item.name,
        global: globalPrice,
        leboncoin: item.leboncoin || null,
        vinted: item.vinted || null,
        suggestedPrice: typeof item.suggestedPrice === 'number' ? item.suggestedPrice : null,
        confidence: item.confidence || 'Moyenne',
        tip: item.tip || null
    };
    lastResult = result;
    showResult(result, { fromHistory: true });
}

function renderHistory() {
    const items = loadHistory();
    historyList.replaceChildren();
    historySection.classList.toggle('hidden', items.length === 0);
    navHistory.classList.toggle('hidden', items.length === 0);

    items.forEach((item, index) => {
        const li = document.createElement('li');
        li.className = 'history-item';

        const selectBtn = document.createElement('button');
        selectBtn.type = 'button';
        selectBtn.className = 'history-select';
        selectBtn.setAttribute('aria-label', `Rouvrir l'estimation : ${item.name}`);
        selectBtn.addEventListener('click', () => openHistoryItem(item));

        let thumb;
        if (item.thumbnail && item.thumbnail.startsWith('data:image/')) {
            thumb = document.createElement('img');
            thumb.src = item.thumbnail;
            thumb.alt = '';
        } else {
            thumb = document.createElement('span');
            thumb.textContent = '📦';
        }
        thumb.className = 'history-thumb';

        const info = document.createElement('div');
        info.className = 'history-info';
        const name = document.createElement('p');
        name.className = 'history-name';
        name.textContent = item.name;
        name.title = item.name;
        const date = document.createElement('p');
        date.className = 'history-date';
        date.textContent = formatDate(item.date);
        info.append(name, date);

        const parts = [];
        if (item.leboncoin) parts.push(`LBC : ${item.leboncoin}`);
        if (item.vinted) parts.push(`Vinted : ${item.vinted}`);
        if (typeof item.suggestedPrice === 'number') parts.push(`Conseil : ~${formatEuro(item.suggestedPrice)}`);
        if (parts.length > 0) {
            const platforms = document.createElement('p');
            platforms.className = 'history-platforms';
            platforms.textContent = parts.join(' · ');
            info.appendChild(platforms);
        }

        const price = document.createElement('span');
        price.className = 'history-price';
        price.textContent = item.global || item.price;

        selectBtn.append(thumb, info, price);

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'history-delete';
        deleteBtn.textContent = '×';
        deleteBtn.setAttribute('aria-label', `Supprimer ${item.name} de l'historique`);
        deleteBtn.title = 'Supprimer';
        deleteBtn.addEventListener('click', () => deleteHistoryAt(index));

        li.append(selectBtn, deleteBtn);
        historyList.appendChild(li);
    });
}

clearHistoryBtn.addEventListener('click', () => {
    try {
        localStorage.removeItem(HISTORY_KEY);
    } catch {
        // Ignoré
    }
    renderHistory();
});

// ---------- Modale Mentions légales ----------
if (openLegalBtn && legalModal && closeLegalBtn) {
    openLegalBtn.addEventListener('click', () => {
        if (typeof legalModal.showModal === 'function') {
            legalModal.showModal();
        }
    });
    closeLegalBtn.addEventListener('click', () => legalModal.close());
    legalModal.addEventListener('click', (e) => {
        if (e.target === legalModal) legalModal.close();
    });
}

// ---------- Thème clair / sombre ----------
const THEME_KEY = 'estimate-theme';
const themeToggleBtn = document.getElementById('theme-toggle');
const themeColorMeta = document.querySelector('meta[name="theme-color"]');

function applyTheme(theme) {
    const isDark = theme === 'dark';
    if (isDark) {
        document.documentElement.setAttribute('data-theme', 'dark');
    } else {
        document.documentElement.removeAttribute('data-theme');
    }
    if (themeColorMeta) {
        themeColorMeta.setAttribute('content', isDark ? '#090A12' : '#FBFAF8');
    }
    if (themeToggleBtn) {
        const label = isDark ? 'Passer en mode clair' : 'Passer en mode sombre';
        themeToggleBtn.setAttribute('aria-label', label);
        themeToggleBtn.setAttribute('title', label);
        themeToggleBtn.setAttribute('aria-pressed', String(isDark));
    }
}

if (themeToggleBtn) {
    const currentTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    applyTheme(currentTheme);

    themeToggleBtn.addEventListener('click', () => {
        const root = document.documentElement;
        const nextTheme = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!reduceMotion) {
            root.classList.add('theme-transition');
            clearTimeout(themeTransitionTimer);
            themeTransitionTimer = setTimeout(() => {
                root.classList.remove('theme-transition');
            }, 320);
        }
        applyTheme(nextTheme);
        try {
            localStorage.setItem(THEME_KEY, nextTheme);
        } catch {
            // Stockage indisponible
        }
    });
}

updateContextUI();
renderHistory();
