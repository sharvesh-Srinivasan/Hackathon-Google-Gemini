/**
 * Negative Space AI - Main JavaScript
 * 
 * Handles image upload and Gemini API integration for
 * "absence-aware reasoning" - detecting what's MISSING in urban scenes.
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

// ===========================================
// State Variables
// ===========================================

let selectedImageBase64 = null; // Stores the base64-encoded image data

// ===========================================
// Gemini API Configuration
// ===========================================

// Using Gemini 3 Flash Preview for image analysis
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent';

/**
 * The prompt for Gemini that emphasizes "absence-aware reasoning"
 * Explicitly instructs the AI to NOT describe what it sees,
 * but to reason about what SHOULD exist but is MISSING.
 */
const NEGATIVE_SPACE_PROMPT = `You are an expert in urban planning, traffic safety, and infrastructure analysis.

CRITICAL INSTRUCTIONS - READ CAREFULLY:
- You must perform "absence-aware reasoning"
- Do NOT describe, summarize, or list what you see in the image
- Do NOT mention objects, people, vehicles, or elements that ARE present
- Focus ONLY on what is MISSING from this scene

Your task:
1. First, silently infer the CONTEXT of this scene (type of street, urban environment, likely purpose)
2. Based on that context, identify what critical elements SHOULD exist but appear to be MISSING
3. For each missing element, explain WHY it matters and what RISK its absence causes

OUTPUT FORMAT (use exactly this structure for each missing element):

## Missing Element: [Name of missing element]
**Why It Matters:** [Explain the purpose this element serves]
**Risk Caused:** [Describe the specific danger or problem caused by its absence]

---

Analyze the image and identify 3-5 critical missing elements. Be specific and practical.
Focus on safety-critical absences like:
- Missing traffic signs, signals, or road markings
- Absent pedestrian infrastructure (crosswalks, sidewalks, ramps)
- Missing safety barriers or guardrails
- Absent lighting in areas that need it
- Missing accessibility features
- Absent emergency access points
- Missing lane dividers or directional indicators

Remember: You are reasoning about NEGATIVE SPACE - the things that AREN'T there but SHOULD be.`;

// ===========================================
// Event Listeners
// ===========================================

// Click on upload area to trigger file input
uploadArea.addEventListener('click', () => {
    imageInput.click();
});

// Handle file selection via input
imageInput.addEventListener('change', handleFileSelect);

// Drag and drop functionality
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

// API key input - enable/disable analyze button
apiKeyInput.addEventListener('input', updateAnalyzeButton);

// Analyze button click
analyzeBtn.addEventListener('click', analyzeImage);

// ===========================================
// File Handling Functions
// ===========================================

/**
 * Handles file selection from the file input
 */
function handleFileSelect(event) {
    const file = event.target.files[0];
    if (file) {
        processFile(file);
    }
}

/**
 * Processes the selected file - validates and converts to base64
 */
function processFile(file) {
    // Validate file type
    if (!file.type.startsWith('image/')) {
        showError('Please select a valid image file.');
        return;
    }

    // Validate file size (max 10MB for Gemini)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
        showError('Image size must be less than 10MB.');
        return;
    }

    // Read and convert to base64
    const reader = new FileReader();
    
    reader.onload = (e) => {
        const base64Data = e.target.result;
        
        // Display preview
        previewImage.src = base64Data;
        previewImage.classList.remove('hidden');
        uploadPlaceholder.classList.add('hidden');
        
        // Store base64 data (remove the data URL prefix for API)
        selectedImageBase64 = base64Data.split(',')[1];
        
        // Update button state
        updateAnalyzeButton();
        
        // Clear any previous errors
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

/**
 * Updates the analyze button state based on inputs
 */
function updateAnalyzeButton() {
    const hasImage = selectedImageBase64 !== null;
    const hasApiKey = apiKeyInput.value.trim().length > 0;
    
    analyzeBtn.disabled = !(hasImage && hasApiKey);
}

/**
 * Shows loading state on the button
 */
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

/**
 * Displays an error message
 */
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
}

/**
 * Hides the error message
 */
function hideError() {
    errorMessage.classList.add('hidden');
}

// ===========================================
// Gemini API Integration
// ===========================================

/**
 * Main function to analyze the image using Gemini API
 */
async function analyzeImage() {
    // Clear previous results and errors
    hideError();
    outputSection.classList.add('hidden');
    
    // Get API key
    const apiKey = apiKeyInput.value.trim();
    
    if (!apiKey) {
        showError('Please enter your Gemini API key.');
        return;
    }

    if (!selectedImageBase64) {
        showError('Please upload an image first.');
        return;
    }

    // Show loading state
    setLoading(true);

    try {
        // Prepare the API request
        const requestBody = {
            contents: [
                {
                    parts: [
                        {
                            text: NEGATIVE_SPACE_PROMPT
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

        // Make the API call
        const response = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });

        // Handle response
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error?.message || `API request failed with status ${response.status}`);
        }

        const data = await response.json();

        // Extract the text response
        const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!textResponse) {
            throw new Error('No response received from Gemini API.');
        }

        // Display the results
        displayResults(textResponse);

    } catch (error) {
        console.error('Analysis error:', error);
        showError(`Analysis failed: ${error.message}`);
    } finally {
        setLoading(false);
    }
}

/**
 * Displays the Gemini API results in a formatted way
 */
function displayResults(response) {
    // Format the response for better display
    const formattedResponse = formatResponse(response);
    
    // Show the output section
    outputContainer.innerHTML = formattedResponse;
    outputSection.classList.remove('hidden');
    
    // Scroll to results
    outputSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * Formats the Gemini response for HTML display
 * Converts markdown-style formatting to styled HTML
 */
function formatResponse(text) {
    // Split by the separator to get individual elements
    const sections = text.split('---').filter(s => s.trim());
    
    if (sections.length === 0) {
        // If no structured sections, just display as-is with basic formatting
        return `<div class="raw-response">${escapeHtml(text).replace(/\n/g, '<br>')}</div>`;
    }

    let html = '';

    sections.forEach(section => {
        const trimmedSection = section.trim();
        if (!trimmedSection) return;

        // Extract the missing element name
        const elementMatch = trimmedSection.match(/##\s*Missing Element:\s*(.+)/i);
        const whyMatch = trimmedSection.match(/\*\*Why It Matters:\*\*\s*(.+)/i);
        const riskMatch = trimmedSection.match(/\*\*Risk Caused:\*\*\s*(.+)/is);

        if (elementMatch) {
            html += `
                <div class="missing-element">
                    <h3>🚫 ${escapeHtml(elementMatch[1])}</h3>
                    ${whyMatch ? `<p class="why-matters"><strong>Why It Matters:</strong> ${escapeHtml(whyMatch[1])}</p>` : ''}
                    ${riskMatch ? `<p class="risk"><strong>Risk Caused:</strong> ${escapeHtml(riskMatch[1].split('\n')[0])}</p>` : ''}
                </div>
            `;
        } else {
            // Fallback for non-standard formatting
            html += `<div class="missing-element">${escapeHtml(trimmedSection).replace(/\n/g, '<br>')}</div>`;
        }
    });

    return html || `<div class="raw-response">${escapeHtml(text).replace(/\n/g, '<br>')}</div>`;
}

/**
 * Escapes HTML special characters to prevent XSS
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ===========================================
// Initialize
// ===========================================

// Check if there's a stored API key (optional convenience feature)
// Note: In a real app, you'd want more secure storage
const storedApiKey = localStorage.getItem('gemini_api_key');
if (storedApiKey) {
    apiKeyInput.value = storedApiKey;
    updateAnalyzeButton();
}

// Save API key on change (optional convenience feature)
apiKeyInput.addEventListener('blur', () => {
    const key = apiKeyInput.value.trim();
    if (key) {
        localStorage.setItem('gemini_api_key', key);
    }
});

console.log('Negative Space AI initialized. Ready to analyze missing elements.');
