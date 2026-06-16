// Application State
let appState = {
    allNotes: [],
    filteredNotes: [],
    searchTerm: '',
    activeFilter: 'all',
    sortBy: 'newest',
    lastUpdated: ''
};

// UI Elements
const elements = {
    themeToggle: document.getElementById('theme-toggle'),
    sunIcon: document.getElementById('sun-icon'),
    moonIcon: document.getElementById('moon-icon'),
    searchInput: document.getElementById('search-input'),
    clearSearch: document.getElementById('clear-search'),
    filterChips: document.getElementById('filter-chips'),
    sortSelect: document.getElementById('sort-select'),
    loadingState: document.getElementById('loading-state'),
    errorState: document.getElementById('error-state'),
    errorMessage: document.getElementById('error-message'),
    emptyState: document.getElementById('empty-state'),
    notesContainer: document.getElementById('notes-container'),
    retryBtn: document.getElementById('retry-btn'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    // Stats elements
    statFeatures: document.getElementById('stat-features'),
    statChanges: document.getElementById('stat-changes'),
    statIssues: document.getElementById('stat-issues'),
    statLastUpdated: document.getElementById('stat-last-updated')
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    fetchReleaseNotes();
    setupEventListeners();
});

// Theme Management
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
        elements.sunIcon.style.display = 'none';
        elements.moonIcon.style.display = 'block';
    } else {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
        elements.sunIcon.style.display = 'block';
        elements.moonIcon.style.display = 'none';
    }
}

function toggleTheme() {
    const isDark = document.body.classList.contains('dark-theme');
    if (isDark) {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
        elements.sunIcon.style.display = 'none';
        elements.moonIcon.style.display = 'block';
        localStorage.setItem('theme', 'light');
    } else {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
        elements.sunIcon.style.display = 'block';
        elements.moonIcon.style.display = 'none';
        localStorage.setItem('theme', 'dark');
    }
}

// Event Listeners
function setupEventListeners() {
    // Theme toggle
    elements.themeToggle.addEventListener('click', toggleTheme);

    // Search input
    elements.searchInput.addEventListener('input', (e) => {
        appState.searchTerm = e.target.value.trim().toLowerCase();
        elements.clearSearch.style.display = appState.searchTerm ? 'flex' : 'none';
        applyFilters();
    });

    // Clear search button
    elements.clearSearch.addEventListener('click', () => {
        elements.searchInput.value = '';
        appState.searchTerm = '';
        elements.clearSearch.style.display = 'none';
        applyFilters();
        elements.searchInput.focus();
    });

    // Filter chips
    elements.filterChips.addEventListener('click', (e) => {
        const chip = e.target.closest('.chip');
        if (!chip) return;

        // Toggle active class
        elements.filterChips.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');

        appState.activeFilter = chip.dataset.filter;
        applyFilters();
    });

    // Sort select
    elements.sortSelect.addEventListener('change', (e) => {
        appState.sortBy = e.target.value;
        applyFilters();
    });

    // Retry and Reset buttons
    elements.retryBtn.addEventListener('click', fetchReleaseNotes);
    elements.resetFiltersBtn.addEventListener('click', resetFilters);
}

// Reset filters back to default
function resetFilters() {
    elements.searchInput.value = '';
    appState.searchTerm = '';
    elements.clearSearch.style.display = 'none';
    
    elements.filterChips.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    elements.filterChips.querySelector('[data-filter="all"]').classList.add('active');
    appState.activeFilter = 'all';
    
    elements.sortSelect.value = 'newest';
    appState.sortBy = 'newest';
    
    applyFilters();
}

// Fetch Data from Server
async function fetchReleaseNotes() {
    showState('loading');
    
    try {
        const response = await fetch('/api/release-notes');
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        const data = await response.json();
        if (data.status === 'success') {
            appState.allNotes = data.notes || [];
            
            // Format feed update date for stats
            if (appState.allNotes.length > 0) {
                // Find the latest note date
                const latestDate = appState.allNotes[0].date;
                appState.lastUpdated = latestDate || 'Unknown';
            } else {
                appState.lastUpdated = 'No updates';
            }
            
            calculateStats();
            applyFilters();
        } else {
            throw new Error(data.message || 'Unknown server error');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        elements.errorMessage.textContent = error.message || 'Unable to connect to the backend server. Please verify Flask is running.';
        showState('error');
    }
}

// Calculate Stats for Dashboard
function calculateStats() {
    let features = 0;
    let changes = 0;
    let issues = 0;

    appState.allNotes.forEach(note => {
        const type = (note.type || '').toLowerCase();
        if (type.includes('feature')) features++;
        else if (type.includes('change')) changes++;
        else if (type.includes('issue')) issues++;
    });

    // Animate stats counter
    animateCounter(elements.statFeatures, features);
    animateCounter(elements.statChanges, changes);
    animateCounter(elements.statIssues, issues);
    
    // Set last updated text
    elements.statLastUpdated.textContent = appState.lastUpdated;
}

// Helper to animate numbers
function animateCounter(element, targetValue) {
    let currentValue = 0;
    const duration = 800; // ms
    const stepTime = Math.max(Math.floor(duration / (targetValue || 1)), 15);
    const increment = Math.ceil(targetValue / (duration / stepTime));
    
    if (targetValue === 0) {
        element.textContent = '0';
        return;
    }

    const timer = setInterval(() => {
        currentValue += increment;
        if (currentValue >= targetValue) {
            element.textContent = targetValue;
            clearInterval(timer);
        } else {
            element.textContent = currentValue;
        }
    }, stepTime);
}

// Apply Search, Filters and Sorts
function applyFilters() {
    let result = [...appState.allNotes];

    // 1. Filter by category/type
    if (appState.activeFilter !== 'all') {
        result = result.filter(note => {
            const noteType = (note.type || '').toLowerCase();
            const filterType = appState.activeFilter.toLowerCase();
            return noteType === filterType;
        });
    }

    // 2. Filter by search term
    if (appState.searchTerm) {
        result = result.filter(note => {
            const titleMatch = (note.date || '').toLowerCase().includes(appState.searchTerm);
            const typeMatch = (note.type || '').toLowerCase().includes(appState.searchTerm);
            const descMatch = (note.description || '').toLowerCase().includes(appState.searchTerm);
            return titleMatch || typeMatch || descMatch;
        });
    }

    // 3. Sort Notes
    result.sort((a, b) => {
        // Fallback to updated timestamp comparison if dates are identical
        const dateA = new Date(a.updated || a.date);
        const dateB = new Date(b.updated || b.date);
        
        if (appState.sortBy === 'newest') {
            return dateB - dateA;
        } else {
            return dateA - dateB;
        }
    });

    appState.filteredNotes = result;
    renderNotes();
}

// Render Notes list
function renderNotes() {
    if (appState.filteredNotes.length === 0) {
        showState('empty');
        return;
    }

    showState('notes');
    elements.notesContainer.innerHTML = '';

    appState.filteredNotes.forEach((note, index) => {
        const card = createNoteCard(note, index);
        elements.notesContainer.appendChild(card);
    });

    // Reinitialize Lucide Icons for dynamically generated content
    lucide.createIcons();
}

// Create a Card Element for a Release Note
function createNoteCard(note, index) {
    const card = document.createElement('article');
    card.className = 'timeline-card card-glass animate-fade-in';
    
    // Set animation delay for nice staggered intro
    const delay = Math.min(index * 50, 400); // Caps delay at 400ms
    card.style.setProperty('--delay', `${delay}ms`);

    // Determine type properties
    const type = note.type || 'Update';
    const typeClass = type.toLowerCase();
    
    // Assign custom CSS property for indicator border glow
    let typeColor = 'var(--color-upd)';
    if (typeClass.includes('feature')) typeColor = 'var(--color-feat)';
    else if (typeClass.includes('change')) typeColor = 'var(--color-chg)';
    else if (typeClass.includes('issue')) typeColor = 'var(--color-iss)';
    else if (typeClass.includes('deprecation')) typeColor = 'var(--color-dep)';
    card.style.setProperty('--type-color', typeColor);

    // Build badge class
    let badgeClass = 'badge-update';
    if (typeClass.includes('feature')) badgeClass = 'badge-feature';
    else if (typeClass.includes('change')) badgeClass = 'badge-change';
    else if (typeClass.includes('issue')) badgeClass = 'badge-issue';
    else if (typeClass.includes('deprecation')) badgeClass = 'badge-deprecation';

    card.innerHTML = `
        <div class="card-meta">
            <div class="meta-left">
                <span class="meta-date">
                    <i data-lucide="calendar"></i>
                    ${note.date}
                </span>
                <span class="type-badge ${badgeClass}">${type}</span>
            </div>
            ${note.link ? `
                <div class="meta-right">
                    <a href="${note.link}" target="_blank" class="source-link" title="Open source documentation release note">
                        <span>Original docs</span>
                        <i data-lucide="external-link"></i>
                    </a>
                </div>
            ` : ''}
        </div>
        <div class="note-content">
            ${note.description}
        </div>
    `;

    return card;
}

// Show/Hide page states
function showState(state) {
    elements.loadingState.style.display = state === 'loading' ? 'flex' : 'none';
    elements.errorState.style.display = state === 'error' ? 'flex' : 'none';
    elements.emptyState.style.display = state === 'empty' ? 'flex' : 'none';
    elements.notesContainer.style.display = state === 'notes' ? 'flex' : 'none';
}
