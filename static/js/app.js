/* ==========================================================================
   BigQuery Release Pulse - JavaScript Core
   ========================================================================== */

// Global State
let allUpdates = [];
let filteredUpdates = [];
let selectedUpdateIds = new Set();
let currentFilter = 'all';
let searchQuery = '';

// SVG Circumference for Circle Progress Ring
const RING_CIRCUMFERENCE = 88;

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const syncText = document.getElementById('sync-text');
const warningBanner = document.getElementById('warning-banner');
const warningMessage = document.getElementById('warning-message');

const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const statIssues = document.getElementById('stat-issues');
const statAnnouncements = document.getElementById('stat-announcements');

const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search-btn');
const categoryPills = document.getElementById('category-pills');
const selectedCountText = document.getElementById('selected-count-text');
const tweetSelectedBtn = document.getElementById('tweet-selected-btn');
const exportCsvBtn = document.getElementById('export-csv-btn');
const exportBtnText = document.getElementById('export-btn-text');
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const themeIcon = document.getElementById('theme-icon');

const loadingGrid = document.getElementById('loading-grid');
const updatesGrid = document.getElementById('updates-grid');
const emptyState = document.getElementById('empty-state');
const errorState = document.getElementById('error-state');
const errorDescription = document.getElementById('error-description');
const retryBtn = document.getElementById('retry-btn');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const cancelTweetBtn = document.getElementById('cancel-tweet-btn');
const sendIntentBtn = document.getElementById('send-intent-btn');
const tweetTextarea = document.getElementById('tweet-textarea');
const autoShortenBtn = document.getElementById('auto-shorten-btn');
const charCounter = document.getElementById('char-counter');
const charProgressRing = document.getElementById('char-progress-ring');
const hashtagPills = document.querySelectorAll('.hashtag-pill');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    fetchReleases();
    setupEventListeners();
    initProgressRing();
});

// Setup Event Listeners
function setupEventListeners() {
    // Refresh & Retry
    refreshBtn.addEventListener('click', () => fetchReleases(true));
    retryBtn.addEventListener('click', () => fetchReleases(true));
    
    // Theme Toggle
    themeToggleBtn.addEventListener('click', toggleTheme);
    
    // Search
    searchInput.addEventListener('input', handleSearch);
    clearSearchBtn.addEventListener('click', clearSearch);
    
    // Category Filter Pills
    categoryPills.addEventListener('click', handleCategoryFilter);
    
    // Multi-Select Action
    tweetSelectedBtn.addEventListener('click', openTweetComposerForSelected);
    exportCsvBtn.addEventListener('click', exportToCSV);
    
    // Modal Close
    closeModalBtn.addEventListener('click', closeComposer);
    cancelTweetBtn.addEventListener('click', closeComposer);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeComposer();
    });
    
    // Tweet Actions
    tweetTextarea.addEventListener('input', updateCharCountAndProgress);
    autoShortenBtn.addEventListener('click', handleAutoShorten);
    sendIntentBtn.addEventListener('click', sendTweetIntent);
    
    // Hashtags Toggle
    hashtagPills.forEach(pill => {
        pill.addEventListener('click', () => toggleHashtag(pill.dataset.tag));
    });
}

// Progress Ring Initial Setup
function initProgressRing() {
    charProgressRing.style.strokeDasharray = `${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`;
    charProgressRing.style.strokeDashoffset = RING_CIRCUMFERENCE;
}

// Fetch Release Notes
async function fetchReleases(forceRefresh = false) {
    showLoadingState();
    
    const url = `/api/releases${forceRefresh ? '?force_refresh=true' : ''}`;
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Server returned status ${response.status}`);
        }
        
        const data = await response.json();
        
        if (!data.success && !data.updates.length) {
            throw new Error(data.error || 'Failed parsing XML feed');
        }
        
        // Populate state
        allUpdates = data.updates || [];
        selectedUpdateIds.clear();
        
        // Render Stats
        renderStats(data);
        
        // Show Warning Banner if loaded from expired cache fallback
        if (data.source === 'expired_cache_fallback' && data.warning) {
            warningBanner.classList.remove('hidden');
            warningMessage.textContent = data.warning;
            showToast('Warning', 'Loaded offline cached data. Google Feed is currently unreachable.', 'warning');
        } else {
            warningBanner.classList.add('hidden');
            if (forceRefresh) {
                showToast('Success', 'Successfully fetched latest release notes.', 'success');
            }
        }
        
        // Update Sync Status Text
        updateSyncText(data);
        
        // Apply Filter and Render Grid
        applyFilterAndSearch();
        
    } catch (err) {
        console.error('Fetch error:', err);
        showErrorState(err.message);
        showToast('Error', 'Failed syncing updates. Check your connection.', 'error');
    }
}

// Show/Hide States
function showLoadingState() {
    loadingGrid.classList.remove('hidden');
    updatesGrid.classList.add('hidden');
    emptyState.classList.add('hidden');
    errorState.classList.add('hidden');
    
    refreshBtn.disabled = true;
    refreshIcon.classList.add('spin');
    syncText.textContent = 'Syncing...';
}

function showErrorState(message) {
    loadingGrid.classList.add('hidden');
    updatesGrid.classList.add('hidden');
    emptyState.classList.add('hidden');
    errorState.classList.remove('hidden');
    
    errorDescription.textContent = message || 'An error occurred while fetching the release notes.';
    
    refreshBtn.disabled = false;
    refreshIcon.classList.remove('spin');
}

function updateSyncText(data) {
    refreshBtn.disabled = false;
    refreshIcon.classList.remove('spin');
    
    if (data.timestamp) {
        const date = new Date(data.timestamp * 1000);
        const relativeTime = getRelativeTimeString(date);
        syncText.textContent = `Synced ${relativeTime} (${data.source === 'network' ? 'fresh' : 'cached'})`;
    } else {
        syncText.textContent = 'Sync failed';
    }
}

// Helper: Relative Time String
function getRelativeTimeString(date) {
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    
    return date.toLocaleDateString();
}

// Render Header Stats Bar
function renderStats(data) {
    const updates = data.updates || [];
    statTotal.textContent = updates.length;
    
    const features = updates.filter(u => u.type.toLowerCase() === 'feature').length;
    const announcements = updates.filter(u => u.type.toLowerCase() === 'announcement').length;
    const issuesAndChanges = updates.filter(u => {
        const t = u.type.toLowerCase();
        return t === 'issue' || t === 'changed' || t === 'deprecated';
    }).length;
    
    statFeatures.textContent = features;
    statAnnouncements.textContent = announcements;
    statIssues.textContent = issuesAndChanges;
}

// Update Pill Counts
function updatePillCounts() {
    // Count matches based on search query
    const activeSearchUpdates = searchQuery 
        ? allUpdates.filter(u => matchesSearch(u, searchQuery))
        : allUpdates;
        
    document.getElementById('count-all').textContent = activeSearchUpdates.length;
    
    const categories = ['Feature', 'Announcement', 'Issue', 'Changed', 'Deprecated', 'Resolved'];
    categories.forEach(cat => {
        const count = activeSearchUpdates.filter(u => u.type === cat).length;
        const idMap = {
            'Feature': 'count-feature',
            'Announcement': 'count-announcement',
            'Issue': 'count-issue',
            'Changed': 'count-changed',
            'Deprecated': 'count-deprecated',
            'Resolved': 'count-resolved'
        };
        document.getElementById(idMap[cat]).textContent = count;
    });
}

// Search Logic
function handleSearch(e) {
    searchQuery = e.target.value.toLowerCase().stripHtmlTagsFilter();
    clearSearchBtn.classList.toggle('hidden', searchQuery.length === 0);
    applyFilterAndSearch();
}

String.prototype.stripHtmlTagsFilter = function() {
    return this.replace(/<[^>]*>/g, '');
};

function clearSearch() {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.classList.add('hidden');
    applyFilterAndSearch();
}

// Category Pill Logic
function handleCategoryFilter(e) {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    
    // Toggle active classes
    categoryPills.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    
    currentFilter = pill.dataset.category;
    applyFilterAndSearch();
}

// Combine Filtering and Searching
function applyFilterAndSearch() {
    filteredUpdates = allUpdates.filter(update => {
        // Category Filter
        const matchesCategory = currentFilter === 'all' || update.type === currentFilter;
        // Search Filter
        const matchesQuery = !searchQuery || matchesSearch(update, searchQuery);
        
        return matchesCategory && matchesQuery;
    });
    
    updatePillCounts();
    renderGrid();
    updateSelectionUI();
}

function matchesSearch(update, query) {
    return update.text.toLowerCase().includes(query) || 
           update.type.toLowerCase().includes(query) || 
           update.date.toLowerCase().includes(query);
}

// Render Updates Grid
function renderGrid() {
    loadingGrid.classList.add('hidden');
    
    if (filteredUpdates.length === 0) {
        updatesGrid.classList.add('hidden');
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    updatesGrid.classList.remove('hidden');
    
    updatesGrid.innerHTML = '';
    filteredUpdates.forEach(update => {
        const isSelected = selectedUpdateIds.has(update.id);
        const card = document.createElement('div');
        card.className = `card ${isSelected ? 'selected' : ''}`;
        card.dataset.id = update.id;
        
        const badgeClass = update.type.toLowerCase();
        
        card.innerHTML = `
            <div class="card-header">
                <div class="badge-and-date">
                    <span class="badge ${badgeClass}">${update.type}</span>
                    <span class="card-date">${update.date}</span>
                </div>
                <label class="card-selector" title="Select for Tweet">
                    <input type="checkbox" class="update-checkbox" data-id="${update.id}" ${isSelected ? 'checked' : ''}>
                    <span class="checkmark"></span>
                </label>
            </div>
            <div class="card-body">
                ${update.html}
            </div>
            <div class="card-footer">
                <a href="${update.link}" target="_blank" class="doc-link" title="Open official GCP documentation">
                    <i class="fa-solid fa-arrow-up-right-from-square"></i>
                    <span>Official Release Notes</span>
                </a>
                <div class="card-actions">
                    <button class="btn-card-action btn-card-copy" title="Copy to Clipboard" data-id="${update.id}">
                        <i class="fa-regular fa-copy"></i>
                    </button>
                    <button class="btn-card-action btn-card-tweet" title="Share on X" data-id="${update.id}">
                        <i class="fa-brands fa-x-twitter"></i>
                    </button>
                </div>
            </div>
        `;
        
        // Checkbox toggle event
        const checkbox = card.querySelector('.update-checkbox');
        checkbox.addEventListener('change', (e) => handleCheckboxChange(update.id, e.target.checked, card));
        
        // Background card selection helper (clicking on card details toggles selection, except when clicking links/buttons)
        card.addEventListener('click', (e) => {
            if (e.target.tagName.toLowerCase() === 'a' || 
                e.target.closest('a') || 
                e.target.closest('.card-actions') || 
                e.target.closest('.card-selector')) {
                return;
            }
            const newCheckedState = !checkbox.checked;
            checkbox.checked = newCheckedState;
            handleCheckboxChange(update.id, newCheckedState, card);
        });
        
        // Individual Copy Action
        card.querySelector('.btn-card-copy').addEventListener('click', (e) => {
            e.stopPropagation();
            copyCardToClipboard(update, card.querySelector('.btn-card-copy'));
        });
        
        // Individual Tweet Action
        card.querySelector('.btn-card-tweet').addEventListener('click', (e) => {
            e.stopPropagation();
            openTweetComposerForSingle(update);
        });
        
        updatesGrid.appendChild(card);
    });
}

// Handle Checkbox Selection
function handleCheckboxChange(id, isChecked, cardElement) {
    if (isChecked) {
        selectedUpdateIds.add(id);
        cardElement.classList.add('selected');
    } else {
        selectedUpdateIds.delete(id);
        cardElement.classList.remove('selected');
    }
    
    updateSelectionUI();
}

function updateSelectionUI() {
    const size = selectedUpdateIds.size;
    selectedCountText.textContent = `${size} update${size !== 1 ? 's' : ''} selected`;
    tweetSelectedBtn.disabled = size === 0;
    
    // Dynamically update the Export button text based on selection state
    if (size > 0) {
        exportBtnText.textContent = `Export Selected (${size}) to CSV`;
    } else {
        const count = filteredUpdates ? filteredUpdates.length : 0;
        exportBtnText.textContent = `Export Filtered (${count}) to CSV`;
    }
}

// Toast Notifications Helper
function showToast(title, message, type = 'success') {
    const container = document.getElementById('toast-container');
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icons = {
        success: 'fa-circle-check',
        error: 'fa-circle-exclamation',
        warning: 'fa-triangle-exclamation'
    };
    
    toast.innerHTML = `
        <div class="toast-icon"><i class="fa-solid ${icons[type]}"></i></div>
        <div class="toast-content">
            <div class="toast-title">${title}</div>
            <div class="toast-message">${message}</div>
        </div>
        <button class="toast-close"><i class="fa-solid fa-xmark"></i></button>
    `;
    
    toast.querySelector('.toast-close').addEventListener('click', () => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    });
    
    container.appendChild(toast);
    
    // Auto-remove after 4 seconds
    setTimeout(() => {
        if (toast.parentNode) {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }
    }, 4000);
}

// Twitter Intent Logic
function calculateTweetLength(text) {
    // Regular expression for matching URLs
    const urlRegex = /https?:\/\/[^\s$.?#].[^\s]*/gi;
    const urls = text.match(urlRegex) || [];
    let len = text.length;
    
    // Twitter/X intent shortens all links to a 23-character t.co URL
    urls.forEach(url => {
        len = len - url.length + 23;
    });
    
    return len;
}

// Setup and Open Composer (Single Card)
function openTweetComposerForSingle(update) {
    const hashtags = '#BigQuery #GoogleCloud';
    
    // Construct a beautiful draft
    let desc = update.text;
    
    // Draft layout
    const textDraft = `BigQuery ${update.type} (${update.date}): ${desc}\n\nRead more: ${update.link}\n${hashtags}`;
    
    tweetTextarea.value = textDraft;
    
    // Set active status on suggested hashtags if they are present in draft
    updateHashtagPillStates(textDraft);
    
    // Update preview card details
    document.getElementById('tweet-preview-desc').textContent = update.text;
    
    // Open Modal
    openModal();
}

// Setup and Open Composer (Multiple Selected Cards)
function openTweetComposerForSelected() {
    const selectedList = allUpdates.filter(u => selectedUpdateIds.has(u.id));
    if (selectedList.length === 0) return;
    
    const hashtags = '#BigQuery #GCP';
    const date = selectedList[0].date;
    const primaryLink = selectedList[0].link;
    
    let draft = `BigQuery Updates (${date}):\n`;
    
    selectedList.forEach(item => {
        // Take a truncated brief description
        let textBrief = item.text.length > 50 ? `${item.text.slice(0, 47)}...` : item.text;
        draft += `• [${item.type}] ${textBrief}\n`;
    });
    
    draft += `\nRead details: ${primaryLink}\n${hashtags}`;
    tweetTextarea.value = draft;
    
    updateHashtagPillStates(draft);
    document.getElementById('tweet-preview-desc').textContent = `${selectedList.length} updates compiled. Link opens the primary release note.`;
    
    openModal();
}

function openModal() {
    tweetModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    updateCharCountAndProgress();
}

function closeComposer() {
    tweetModal.classList.add('hidden');
    document.body.style.overflow = '';
}

// Character Limit Counter Progress Circle Arc
function updateCharCountAndProgress() {
    const text = tweetTextarea.value;
    const count = calculateTweetLength(text);
    const limit = 280;
    const remaining = limit - count;
    
    charCounter.textContent = remaining;
    
    // Style adjustments
    if (remaining < 0) {
        charCounter.className = 'char-counter error';
        charProgressRing.style.stroke = 'var(--category-issue)';
        sendIntentBtn.disabled = true;
    } else if (remaining <= 20) {
        charCounter.className = 'char-counter warning';
        charProgressRing.style.stroke = 'var(--category-changed)';
        sendIntentBtn.disabled = false;
    } else {
        charCounter.className = 'char-counter';
        charProgressRing.style.stroke = 'var(--primary)';
        sendIntentBtn.disabled = false;
    }
    
    // Update progress ring SVG offset
    const fraction = Math.min(count / limit, 1);
    const offset = RING_CIRCUMFERENCE - (fraction * RING_CIRCUMFERENCE);
    charProgressRing.style.strokeDashoffset = offset;
    
    // Sync hashtag pill active highlight on manual text changes
    updateHashtagPillStates(text);
}

// Smart Auto-Shortener
function handleAutoShorten() {
    const text = tweetTextarea.value;
    const currentLength = calculateTweetLength(text);
    if (currentLength <= 280) {
        showToast('Info', 'Draft already fits the character limit.', 'success');
        return;
    }
    
    // Parse links, hashtags, headers, and the primary description text
    // A standard draft format is: "Header Info: Description... \n\nLinks\nHashtags"
    // Let's identify the link URL
    const urlRegex = /(https?:\/\/[^\s$.?#].[^\s]*)/gi;
    const urls = text.match(urlRegex) || [];
    
    // Identify existing hashtags
    const tagRegex = /(#[a-zA-Z0-9_]+)/g;
    const hashtags = text.match(tagRegex) || [];
    
    // Construct target text structure:
    // Left-over characters for description:
    // 280 - (total links * 23) - (total hashtags lengths + spaces) - (Header formatting details) - (safety margin)
    const linksSpace = urls.length * 23;
    const tagsText = hashtags.join(' ');
    const tagsSpace = tagsText.length ? tagsText.length + 1 : 0;
    const metaSpace = linksSpace + tagsSpace + 10; // 10 chars safety spacing
    
    const allowedDescLength = 280 - metaSpace;
    
    if (allowedDescLength <= 30) {
        showToast('Error', 'Too many links/tags to fit within limit.', 'error');
        return;
    }
    
    // Extract base description to shorten
    let cleanedText = text;
    urls.forEach(url => { cleanedText = cleanedText.replace(url, ''); });
    hashtags.forEach(tag => { cleanedText = cleanedText.replace(tag, ''); });
    cleanedText = cleanedText.replace(/\s+/g, ' ').stripHtmlTagsFilter().trim();
    
    // Split into prefix (e.g. "BigQuery Feature (June 17, 2026):") and actual body
    const headerPrefixRegex = /^(BigQuery\s+\w+\s+\([^)]+\):)/i;
    const prefixMatch = cleanedText.match(headerPrefixRegex);
    
    let prefix = '';
    let bodyText = cleanedText;
    
    if (prefixMatch) {
        prefix = prefixMatch[1] + ' ';
        bodyText = cleanedText.replace(prefixMatch[1], '').trim();
    }
    
    const prefixLen = prefix.length;
    const bodyLimit = allowedDescLength - prefixLen - 4; // 4 for " ..."
    
    if (bodyLimit <= 10) {
        showToast('Error', 'Cannot shorten intelligently. Shorten manual text instead.', 'error');
        return;
    }
    
    const shortenedBody = bodyText.slice(0, bodyLimit) + '...';
    
    // Reconstruct Draft
    let finalDraft = `${prefix}${shortenedBody}\n\n`;
    if (urls.length) finalDraft += `${urls.join('\n')}\n`;
    if (tagsText) finalDraft += `${tagsText}`;
    
    tweetTextarea.value = finalDraft.trim();
    updateCharCountAndProgress();
    showToast('Success', 'Shortened tweet text to fit character limit.', 'success');
}

// Toggle Hashtags
function toggleHashtag(tag) {
    let text = tweetTextarea.value;
    
    if (text.includes(tag)) {
        // Remove tag and clean up extra spaces/newlines
        const regex = new RegExp(`\\s*${tag}`, 'g');
        text = text.replace(regex, '');
    } else {
        // Append tag
        if (text.length > 0 && !text.endsWith('\n') && !text.endsWith(' ')) {
            text += ' ';
        }
        text += tag;
    }
    
    tweetTextarea.value = text;
    updateCharCountAndProgress();
}

function updateHashtagPillStates(text) {
    hashtagPills.forEach(pill => {
        const tag = pill.dataset.tag;
        pill.classList.toggle('active', text.includes(tag));
    });
}

// Open Twitter Intent Link
function sendTweetIntent() {
    const text = tweetTextarea.value;
    const urlEncodedText = encodeURIComponent(text);
    const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${urlEncodedText}`;
    
    // Open in a new tab/window
    window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer');
    
    showToast('Success', 'Opened Twitter/X composer in a new tab.', 'success');
    closeComposer();
}

// Copy Card Plain Text to Clipboard
function copyCardToClipboard(update, btn) {
    const textToCopy = `${update.date} - ${update.type}\n${update.text}\n\nDetails: ${update.link}`;
    
    navigator.clipboard.writeText(textToCopy).then(() => {
        showToast('Success', 'Copied update details to clipboard!', 'success');
        
        // Visual button confirmation state
        const icon = btn.querySelector('i');
        icon.className = 'fa-solid fa-check';
        btn.style.borderColor = 'var(--category-feature)';
        btn.style.color = 'var(--category-feature)';
        
        setTimeout(() => {
            icon.className = 'fa-regular fa-copy';
            btn.style.borderColor = '';
            btn.style.color = '';
        }, 2000);
    }).catch(err => {
        console.error('Clipboard copy failed:', err);
        showToast('Error', 'Failed to copy to clipboard.', 'error');
    });
}

// Export Selected or Filtered Updates to CSV Format
function exportToCSV() {
    const itemsToExport = selectedUpdateIds.size > 0
        ? allUpdates.filter(u => selectedUpdateIds.has(u.id))
        : filteredUpdates;
        
    if (itemsToExport.length === 0) {
        showToast('Warning', 'No updates available to export.', 'warning');
        return;
    }
    
    // Build CSV Content
    const headers = ['Date', 'Type', 'Description', 'Link'];
    const csvRows = [headers.join(',')];
    
    itemsToExport.forEach(item => {
        const row = [
            item.date,
            item.type,
            item.text,
            item.link
        ].map(val => {
            const escaped = (val || '').replace(/"/g, '""');
            if (escaped.includes(',') || escaped.includes('"') || escaped.includes('\n') || escaped.includes('\r')) {
                return `"${escaped}"`;
            }
            return escaped;
        });
        csvRows.push(row.join(','));
    });
    
    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    
    // Direct browser download
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    
    const timestamp = new Date().toISOString().split('T')[0];
    const count = itemsToExport.length;
    const scope = selectedUpdateIds.size > 0 ? 'selected' : 'filtered';
    link.setAttribute('download', `bigquery_releases_${scope}_${timestamp}_${count}.csv`);
    
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showToast('Success', `Successfully exported ${count} updates to CSV.`, 'success');
}

// Initialize Theme from localStorage
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
        themeIcon.className = 'fa-solid fa-moon';
    } else {
        document.body.classList.remove('light-theme');
        themeIcon.className = 'fa-solid fa-sun';
    }
}

// Toggle light/dark mode theme
function toggleTheme() {
    const isLight = document.body.classList.toggle('light-theme');
    if (isLight) {
        localStorage.setItem('theme', 'light');
        themeIcon.className = 'fa-solid fa-moon';
        showToast('Theme Changed', 'Switched to Light Mode', 'success');
    } else {
        localStorage.setItem('theme', 'dark');
        themeIcon.className = 'fa-solid fa-sun';
        showToast('Theme Changed', 'Switched to Dark Mode', 'success');
    }
}
