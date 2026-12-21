// ---------- Éléments de l'interface ----------
const fileInput = document.getElementById('file-input');
const uploadBox = document.getElementById('upload-box');
const uploadError = document.getElementById('upload-error');
const previewContainer = document.getElementById('preview-container');
const imagePreview = document.getElementById('image-preview');
const resetBtn = document.getElementById('reset-btn');
const estimateBtn = document.getElementById('estimate-btn');
const estimateBtnLabel = document.getElementById('estimate-btn-label');
const resultContainer = document.getElementById('result-container');
const loading = document.getElementById('loading');
const loadingSub = document.getElementById('loading-sub');
const finalResult = document.getElementById('final-result');
const objectNameEl = document.getElementById('object-name');
const priceDisplay = document.getElementById('price-display');
const platformGrid = document.getElementById('platform-grid');
const lbcPriceEl = document.getElementById('lbc-price');
const lbcLinkEl = document.getElementById('lbc-link');
const vintedPriceEl = document.getElementById('vinted-price');
const vintedLinkEl = document.getElementById('vinted-link');
const userContext = document.getElementById('user-context');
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
let currentController = null;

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
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
    imagePreview.src = previewUrl;
    uploadBox.classList.add('hidden');
    previewContainer.classList.remove('hidden');
    resultContainer.classList.add('hidden');
    finalResult.classList.add('hidden');
    finalResult.classList.remove('is-error');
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
    fileInput.value = '';
    selectedFile = null;
    lastResult = null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    imagePreview.removeAttribute('src');
    userContext.value = '';
    chips.forEach((c) => c.classList.remove('active'));
    uploadBox.classList.remove('hidden');
    previewContainer.classList.add('hidden');
    resultContainer.classList.add('hidden');
    finalResult.classList.add('hidden');
    finalResult.classList.remove('is-error');
    priceDisplay.classList.remove('is-error');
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
        chip.classList.toggle('active');
        const chipLabels = [...chips].map((c) => c.textContent.toLowerCase());
        const tags = [...chips]
            .filter((c) => c.classList.contains('active'))
            .map((c) => c.textContent.toLowerCase());
        const free = userContext.value
            .split(',')
            .map((t) => t.trim())
            .filter((t) => t && !chipLabels.includes(t.toLowerCase()));
        userContext.value = [...tags, ...free].join(', ');
    });
});

// ---------- Chargement et résultat ----------
function startLoadingMessages() {
    const messages = [
        'Identification de la marque et du modèle',
        'Analyse des tendances globales, Leboncoin et Vinted',
        'Calcul des fourchettes de prix'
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

function showResult({ name, global, leboncoin, vinted }) {
    clearInterval(loadingTimer);
    loading.classList.add('hidden');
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

    resetCopyButton();
    finalResult.classList.remove('hidden');
    estimateBtn.classList.add('hidden');
    newBtn.classList.remove('hidden');
}

function showError(message) {
    clearInterval(loadingTimer);
    loading.classList.add('hidden');
    finalResult.classList.add('is-error');
    finalResult
        .querySelectorAll('.result-label, .result-divider, .copy-btn, .disclaimer, .object-name')
        .forEach((el) => el.classList.add('hidden'));
    platformGrid.classList.add('hidden');
    priceDisplay.textContent = message;
    priceDisplay.classList.add('is-error');
    finalResult.classList.remove('hidden');
    estimateBtnLabel.textContent = 'Réessayer';
    estimateBtn.classList.remove('hidden');
    estimateBtn.disabled = false;
    newBtn.classList.add('hidden');
}

// ---------- Estimation ----------
estimateBtn.addEventListener('click', async () => {
    const file = selectedFile;
    if (!file) return;

    if (currentController) currentController.abort();
    const controller = new AbortController();
    currentController = controller;

    resultContainer.classList.remove('hidden');
    loading.classList.remove('hidden');
    finalResult.classList.add('hidden');
    newBtn.classList.add('hidden');
    estimateBtn.disabled = true;
    startLoadingMessages();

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
                userContext: userContext.value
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
            vinted: data.vinted || null
        };

        lastResult = result;
        showResult(result);
        saveToHistory({ ...result, price: globalPrice, thumbnail, date: Date.now() });
    } catch (error) {
        if (error.name === 'AbortError' || controller.signal.aborted) return;
        showError('Erreur : ' + error.message);
    } finally {
        if (currentController === controller) {
            currentController = null;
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
        const text = [
            lastResult.name,
            `Global : ${lastResult.global}`,
            `Leboncoin : ${lastResult.leboncoin || 'Non adapté'}`,
            `Vinted : ${lastResult.vinted || 'Non adapté'}`,
            '(estimation indicative EstiMate)'
        ].join('\n');
        await copyText(text);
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

function saveToHistory(entry) {
    const items = [entry, ...loadHistory()].slice(0, HISTORY_MAX);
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
    renderHistory();
}

function renderHistory() {
    const items = loadHistory();
    historyList.replaceChildren();
    historySection.classList.toggle('hidden', items.length === 0);
    navHistory.classList.toggle('hidden', items.length === 0);

    items.forEach((item) => {
        const li = document.createElement('li');
        li.className = 'history-item';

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
        if (parts.length > 0) {
            const platforms = document.createElement('p');
            platforms.className = 'history-platforms';
            platforms.textContent = parts.join(' · ');
            info.appendChild(platforms);
        }

        const price = document.createElement('span');
        price.className = 'history-price';
        price.textContent = item.global || item.price;

        li.append(thumb, info, price);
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

renderHistory();
