/**
 * Negative Space AI - Multi-Category Safety Analysis
 * 
 * Handles image upload and Gemini API integration for
 * "absence-aware reasoning" across multiple safety domains.
 */

// ===========================================
// DOM Element References
// ===========================================

const uploadArea = document.getElementById('uploadArea');
const uploadPlaceholder = document.getElementById('uploadPlaceholder');
const imageInput = document.getElementById('imageInput');
const previewImage = document.getElementById('previewImage');
const apiKeyInput = document.getElementById('apiKey');
const analyzeBtn = document.getElementById('analyzeBtn');
const btnText = document.querySelector('.btn-text');
const btnLoader = document.querySelector('.btn-loader');
const outputSection = document.getElementById('outputSection');
const outputContainer = document.getElementById('outputContainer');
const errorMessage = document.getElementById('errorMessage');
const themeToggle = document.getElementById('themeToggle');
const categoryButtons = document.querySelectorAll('.category-btn');

// ===========================================
// State Variables
// ===========================================

let selectedImageBase64 = null;
let selectedCategory = 'urban'; // Default category

// ===========================================
// Theme Management
// ===========================================

function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
}

themeToggle?.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
});

// ===========================================
// Category Management
// ===========================================

categoryButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        // Remove active class from all buttons
        categoryButtons.forEach(b => b.classList.remove('active'));
        // Add active class to clicked button
        btn.classList.add('active');
        // Update selected category
        selectedCategory = btn.getAttribute('data-category');
        // Clear previous results
        outputSection.classList.add('hidden');
        hideError();
    });
});

// ===========================================
// Gemini API Configuration
// ===========================================

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent';

/**
 * Category-specific prompts for absence-aware reasoning
 */
const CATEGORY_PROMPTS = {
    urban: `You are an expert reviewer specializing in Urban Safety.

Assume the uploaded image belongs to the Urban Safety domain.

Your task is NOT to describe what is present.
Your task is to identify what SHOULD exist in this context but is missing.

Follow these steps:
1. State the assumptions you are making based on the category.
2. Identify critical missing elements relevant to Urban Safety.
3. Explain why each missing element matters.
4. Describe the potential risks caused by these absences.
5. Provide a confidence level (Low / Medium / High).

Use cautious, risk-based language.

Focus on:
- Missing traffic signs, signals, or road markings
- Absent pedestrian infrastructure (crosswalks, sidewalks, ramps)
- Missing safety barriers or guardrails
- Absent lighting in areas that need it
- Missing accessibility features
- Absent emergency access points
- Missing lane dividers or directional indicators

OUTPUT FORMAT (use exactly this structure for each missing element):

## Missing Element: [Name of missing element]
**Why It Matters:** [Explain the purpose this element serves]
**Risk Caused:** [Describe the specific danger or problem caused by its absence]
**Confidence Level:** [Low / Medium / High]

---

Analyze the image and identify 3-5 critical missing elements.`,

    construction: `You are an expert reviewer specializing in Construction & Site Safety.

Assume the uploaded image belongs to the Construction & Site Safety domain.

Your task is NOT to describe what is present.
Your task is to identify what SHOULD exist in this context but is missing.

Follow these steps:
1. State the assumptions you are making based on the category.
2. Identify critical missing elements relevant to Construction & Site Safety.
3. Explain why each missing element matters.
4. Describe the potential risks caused by these absences.
5. Provide a confidence level (Low / Medium / High).

Use cautious, risk-based language.

Focus on:
- Missing personal protective equipment (PPE)
- Absent safety barriers or perimeter fencing
- Missing warning signs or hazard markers
- Absent fall protection systems
- Missing fire safety equipment
- Absent first aid stations
- Missing proper scaffolding or support structures
- Absent emergency exits or evacuation routes

OUTPUT FORMAT (use exactly this structure for each missing element):

## Missing Element: [Name of missing element]
**Why It Matters:** [Explain the purpose this element serves]
**Risk Caused:** [Describe the specific danger or problem caused by its absence]
**Confidence Level:** [Low / Medium / High]

---

Analyze the image and identify 3-5 critical missing elements.`,

    design: `You are an expert reviewer specializing in Product / Design Review.

Assume the uploaded image belongs to the Product / Design Review domain.

Your task is NOT to describe what is present.
Your task is to identify what SHOULD exist in this context but is missing.

Follow these steps:
1. State the assumptions you are making based on the category.
2. Identify critical missing elements relevant to Product / Design Review.
3. Explain why each missing element matters.
4. Describe the potential risks caused by these absences.
5. Provide a confidence level (Low / Medium / High).

Use cautious, risk-based language.

Focus on:
- Missing user interface elements or controls
- Absent accessibility features
- Missing safety warnings or labels
- Absent user guidance or instructions
- Missing error prevention mechanisms
- Absent feedback indicators
- Missing compliance certifications or marks
- Absent ergonomic considerations

OUTPUT FORMAT (use exactly this structure for each missing element):

## Missing Element: [Name of missing element]
**Why It Matters:** [Explain the purpose this element serves]
**Risk Caused:** [Describe the specific danger or problem caused by its absence]
**Confidence Level:** [Low / Medium / High]

---

Analyze the image and identify 3-5 critical missing elements.`
};

// ===========================================
// Event Listeners
// ===========================================

uploadArea.addEventListener('click', () => {
    imageInput.click();
});

imageInput.addEventListener('change', handleFileSelect);

uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('drag-over');
});

uploadArea.addEventListener('dragleave', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');

    const files = e.dataTransfer.files;
    if (files.length > 0) {
        processFile(files[0]);
    }
});

apiKeyInput.addEventListener('input', updateAnalyzeButton);

analyzeBtn.addEventListener('click', analyzeImage);

// ===========================================
// File Handling Functions
// ===========================================

function handleFileSelect(event) {
    const file = event.target.files[0];
    if (file) {
        processFile(file);
    }
}

function processFile(file) {
    if (!file.type.startsWith('image/')) {
        showError('Please select a valid image file.');
        return;
    }

    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
        showError('Image size must be less than 10MB.');
        return;
    }

    const reader = new FileReader();

    reader.onload = (e) => {
        const base64Data = e.target.result;

        previewImage.src = base64Data;
        previewImage.classList.remove('hidden');
        uploadPlaceholder.classList.add('hidden');

        selectedImageBase64 = base64Data.split(',')[1];

        updateAnalyzeButton();
        hideError();
    };

    reader.onerror = () => {
        showError('Failed to read the image file.');
    };

    reader.readAsDataURL(file);
}

// ===========================================
// UI Helper Functions
// ===========================================

function updateAnalyzeButton() {
    const hasImage = selectedImageBase64 !== null;
    const hasApiKey = apiKeyInput.value.trim().length > 0;

    analyzeBtn.disabled = !(hasImage && hasApiKey);
}

function setLoading(isLoading) {
    if (isLoading) {
        btnText.classList.add('hidden');
        btnLoader.classList.remove('hidden');
        analyzeBtn.disabled = true;
    } else {
        btnText.classList.remove('hidden');
        btnLoader.classList.add('hidden');
        updateAnalyzeButton();
    }
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
}

function hideError() {
    errorMessage.classList.add('hidden');
}

// ===========================================
// Gemini API Integration with Retry Logic
// ===========================================

async function analyzeImage() {
    hideError();
    outputSection.classList.add('hidden');

    const apiKey = apiKeyInput.value.trim();

    if (!apiKey) {
        showError('Please enter your Gemini API key.');
        return;
    }

    if (!selectedImageBase64) {
        showError('Please upload an image first.');
        return;
    }

    setLoading(true);

    const maxRetries = 3;
    const baseDelay = 2000;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            if (attempt > 1) {
                showError(`API overloaded. Retrying... (Attempt ${attempt}/${maxRetries})`);
            }

            const prompt = CATEGORY_PROMPTS[selectedCategory];

            const requestBody = {
                contents: [
                    {
                        parts: [
                            {
                                text: prompt
                            },
                            {
                                inline_data: {
                                    mime_type: 'image/jpeg',
                                    data: selectedImageBase64
                                }
                            }
                        ]
                    }
                ],
                generationConfig: {
                    temperature: 0.7,
                    topK: 40,
                    topP: 0.95,
                    maxOutputTokens: 2048
                }
            };

            const response = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestBody)
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                const errorMessage = errorData.error?.message || `API request failed with status ${response.status}`;

                const isOverloaded = errorMessage.toLowerCase().includes('overloaded') ||
                    errorMessage.toLowerCase().includes('rate limit') ||
                    errorMessage.toLowerCase().includes('quota') ||
                    response.status === 429 ||
                    response.status === 503;

                if (isOverloaded && attempt < maxRetries) {
                    const delay = baseDelay * Math.pow(2, attempt - 1);
                    console.log(`API overloaded. Waiting ${delay}ms before retry ${attempt + 1}...`);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    continue;
                }

                throw new Error(errorMessage);
            }

            const data = await response.json();
            const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;

            if (!textResponse) {
                throw new Error('No response received from Gemini API.');
            }

            hideError();
            displayResults(textResponse);
            setLoading(false);
            return;

        } catch (error) {
            console.error(`Analysis error (attempt ${attempt}):`, error);

            if (attempt === maxRetries) {
                showError(`Analysis failed after ${maxRetries} attempts: ${error.message}`);
                setLoading(false);
                return;
            }

            const delay = baseDelay * Math.pow(2, attempt - 1);
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }
}

// ===========================================
// Results Display
// ===========================================

function displayResults(response) {
    const formattedResponse = formatResponse(response);

    outputContainer.innerHTML = formattedResponse;
    outputSection.classList.remove('hidden');

    outputSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function formatResponse(text) {
    const sections = text.split('---').filter(s => s.trim());

    if (sections.length === 0) {
        return `<div class="raw-response">${escapeHtml(text).replace(/\n/g, '<br>')}</div>`;
    }

    let html = '';

    sections.forEach(section => {
        const trimmedSection = section.trim();
        if (!trimmedSection) return;

        const elementMatch = trimmedSection.match(/##\s*Missing Element:\s*(.+)/i);
        const whyMatch = trimmedSection.match(/\*\*Why It Matters:\*\*\s*(.+)/i);
        const riskMatch = trimmedSection.match(/\*\*Risk Caused:\*\*\s*(.+)/is);
        const confidenceMatch = trimmedSection.match(/\*\*Confidence Level:\*\*\s*(.+)/i);

        if (elementMatch) {
            const confidence = confidenceMatch ? confidenceMatch[1].trim() : 'Medium';
            const confidenceClass = confidence.toLowerCase();

            html += `
                <div class="missing-element">
                    <div class="element-header">
                        <h3 class="element-title">🚫 ${escapeHtml(elementMatch[1])}</h3>
                        <span class="confidence-badge confidence-${confidenceClass}">${escapeHtml(confidence)}</span>
                    </div>
                    ${whyMatch ? `<p class="element-detail"><strong>Why It Matters:</strong> ${escapeHtml(whyMatch[1])}</p>` : ''}
                    ${riskMatch ? `<p class="element-detail risk"><strong>Risk Caused:</strong> ${escapeHtml(riskMatch[1].split('\n')[0])}</p>` : ''}
                </div>
            `;
        } else {
            html += `<div class="missing-element">${escapeHtml(trimmedSection).replace(/\n/g, '<br>')}</div>`;
        }
    });

    return html || `<div class="raw-response">${escapeHtml(text).replace(/\n/g, '<br>')}</div>`;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ===========================================
// Export & Share Functions
// ===========================================

function exportResults() {
    const output = outputContainer.textContent;
    const blob = new Blob([output], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `negative-space-analysis-${selectedCategory}-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
}

function shareResults() {
    const output = outputContainer.textContent;
    if (navigator.share) {
        navigator.share({
            title: 'Negative Space Analysis Results',
            text: output
        }).catch(err => console.log('Share failed:', err));
    } else {
        navigator.clipboard.writeText(output).then(() => {
            alert('Results copied to clipboard!');
        });
    }
}

// ===========================================
// Initialize
// ===========================================

initTheme();

const storedApiKey = localStorage.getItem('gemini_api_key');
if (storedApiKey) {
    apiKeyInput.value = storedApiKey;
    updateAnalyzeButton();
}

apiKeyInput.addEventListener('blur', () => {
    const key = apiKeyInput.value.trim();
    if (key) {
        localStorage.setItem('gemini_api_key', key);
    }
});

console.log('Negative Space AI initialized. Ready to analyze missing elements across multiple categories.');
