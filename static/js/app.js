/* ==========================================================================
   BigQuery Release Explorer - Client-Side App Logic
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // State management
    let state = {
        releases: [],
        filteredReleases: [],
        currentSearch: '',
        currentCategory: 'all',
        selectedReleaseForTweet: null,
        isLightMode: false
    };

    // DOM Elements
    const elements = {
        // App Layout / Themes
        themeSwitchCheckbox: document.getElementById('theme-switch-checkbox'),
        
        // Feed States
        loadingState: document.getElementById('loading-state'),
        errorState: document.getElementById('error-state'),
        errorMessage: document.getElementById('error-message'),
        errorRetryBtn: document.getElementById('error-retry-btn'),
        emptyState: document.getElementById('empty-state'),
        emptySearchTerm: document.getElementById('empty-search-term'),
        clearSearchFiltersBtn: document.getElementById('clear-search-filters-btn'),
        feedContainer: document.getElementById('feed-container'),
        timelineEventsList: document.getElementById('timeline-events-list'),
        
        // Filters & Sidebar
        searchInput: document.getElementById('search-input'),
        searchClearBtn: document.getElementById('search-clear-btn'),
        categoryChips: document.querySelectorAll('.filter-chip'),
        refreshFeedBtn: document.getElementById('refresh-feed-btn'),
        refreshSpinner: document.getElementById('refresh-spinner'),
        exportCsvBtn: document.getElementById('export-csv-btn'),
        
        // Stats
        statsTotalCount: document.getElementById('stats-total-count'),
        statsLastUpdated: document.getElementById('stats-last-updated'),
        
        // Tweet Composer Modal
        tweetModal: document.getElementById('tweet-modal'),
        closeModalBtn: document.getElementById('close-modal-btn'),
        tweetTextarea: document.getElementById('tweet-textarea'),
        tweetCharCount: document.getElementById('tweet-char-count'),
        tweetPreviewText: document.getElementById('tweet-preview-text'),
        modalCancelBtn: document.getElementById('modal-cancel-btn'),
        modalTweetBtn: document.getElementById('modal-tweet-btn'),
        
        // Detailed Drawer Side Panel
        detailDrawer: document.getElementById('detail-drawer'),
        closeDrawerBtn: document.getElementById('close-drawer-btn'),
        drawerTypeBadge: document.getElementById('drawer-type-badge'),
        drawerDateValue: document.getElementById('drawer-date-value'),
        drawerLinkValue: document.getElementById('drawer-link-value'),
        drawerTitle: document.getElementById('drawer-title'),
        drawerHtmlBody: document.getElementById('drawer-html-body'),
        drawerCopyBtn: document.getElementById('drawer-copy-btn'),
        copyBtnText: document.getElementById('copy-btn-text'),
        drawerTweetBtn: document.getElementById('drawer-tweet-btn'),
        
        // Navigation Aids
        mainContent: document.querySelector('.main-content'),
        backToTopBtn: document.getElementById('back-to-top-btn'),
        quickJumpSection: document.getElementById('quick-jump-section'),
        quickJumpList: document.getElementById('quick-jump-list')
    };

    // ==========================================================================
    // Initialization & Data Loading
    // ==========================================================================

    // Initialize Theme
    initTheme();

    // Initial Fetch of Data
    loadReleaseNotes();

    // Event Listeners for Loading / Refreshing
    elements.refreshFeedBtn.addEventListener('click', () => loadReleaseNotes(true));
    elements.errorRetryBtn.addEventListener('click', () => loadReleaseNotes(true));
    elements.exportCsvBtn.addEventListener('click', exportToCSV);

    // Back to Top Scroll and Click Listeners
    elements.mainContent.addEventListener('scroll', () => {
        if (elements.mainContent.scrollTop > 300) {
            elements.backToTopBtn.classList.add('visible');
        } else {
            elements.backToTopBtn.classList.remove('visible');
        }
    });

    elements.backToTopBtn.addEventListener('click', () => {
        elements.mainContent.scrollTo({ top: 0, behavior: 'smooth' });
    });

    async function loadReleaseNotes(forceRefresh = false) {
        setLoadingState(true);
        setErrorState(false);
        
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const result = await response.json();
            
            if (result.success) {
                state.releases = result.releases;
                
                // Update stats
                elements.statsTotalCount.textContent = state.releases.length;
                
                // Format last updated text
                const fetchedDate = new Date(result.last_fetched);
                elements.statsLastUpdated.textContent = fetchedDate.toLocaleTimeString([], { 
                    hour: '2-digit', 
                    minute: '2-digit' 
                }) + (result.is_fallback ? ' (Offline)' : '');
                
                applyFilters();
            } else {
                throw new Error(result.error || 'Unknown server error');
            }
        } catch (error) {
            console.error('Error fetching release notes:', error);
            elements.errorMessage.textContent = `Error: ${error.message}. Please verify the backend connection.`;
            setErrorState(true);
            setLoadingState(false);
        }
    }

    function setLoadingState(isLoading) {
        if (isLoading) {
            elements.loadingState.style.display = 'flex';
            elements.feedContainer.style.display = 'none';
            elements.emptyState.style.display = 'none';
            elements.refreshSpinner.classList.add('spinning');
            elements.refreshFeedBtn.disabled = true;
        } else {
            elements.loadingState.style.display = 'none';
            elements.refreshSpinner.classList.remove('spinning');
            elements.refreshFeedBtn.disabled = false;
        }
    }

    function setErrorState(isError) {
        elements.errorState.style.display = isError ? 'flex' : 'none';
        if (isError) {
            elements.feedContainer.style.display = 'none';
            elements.emptyState.style.display = 'none';
        }
    }

    // ==========================================================================
    // Filter & Search Logic
    // ==========================================================================

    // Categories filter click listeners
    elements.categoryChips.forEach(chip => {
        chip.addEventListener('click', () => {
            elements.categoryChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            state.currentCategory = chip.getAttribute('data-category');
            applyFilters();
        });
    });

    // Search Input listeners
    elements.searchInput.addEventListener('input', (e) => {
        state.currentSearch = e.target.value.trim().toLowerCase();
        
        // Show/hide search clear button
        if (state.currentSearch.length > 0) {
            elements.searchClearBtn.style.display = 'block';
        } else {
            elements.searchClearBtn.style.display = 'none';
        }
        
        applyFilters();
    });

    elements.searchClearBtn.addEventListener('click', () => {
        elements.searchInput.value = '';
        state.currentSearch = '';
        elements.searchClearBtn.style.display = 'none';
        applyFilters();
        elements.searchInput.focus();
    });

    elements.clearSearchFiltersBtn.addEventListener('click', () => {
        // Reset category filter to All
        elements.categoryChips.forEach(c => c.classList.remove('active'));
        document.getElementById('filter-all-btn').classList.add('active');
        state.currentCategory = 'all';

        // Reset search input
        elements.searchInput.value = '';
        state.currentSearch = '';
        elements.searchClearBtn.style.display = 'none';

        applyFilters();
    });

    function applyFilters() {
        const query = state.currentSearch;
        const cat = state.currentCategory;
        
        state.filteredReleases = state.releases.filter(release => {
            // Category filter
            const matchesCategory = cat === 'all' || release.type.toLowerCase() === cat.toLowerCase();
            
            // Search filter
            const matchesSearch = !query || 
                release.date.toLowerCase().includes(query) ||
                release.type.toLowerCase().includes(query) ||
                release.plain_text.toLowerCase().includes(query);
                
            return matchesCategory && matchesSearch;
        });

        renderFeed();
        setLoadingState(false);
    }

    // ==========================================================================
    // UI Rendering Timeline / Feed
    // ==========================================================================

    function renderFeed() {
        elements.timelineEventsList.innerHTML = '';
        
        if (state.filteredReleases.length === 0) {
            elements.feedContainer.style.display = 'none';
            elements.emptySearchTerm.textContent = state.currentSearch || state.currentCategory;
            elements.emptyState.style.display = 'flex';
            elements.quickJumpSection.style.display = 'none';
            return;
        }

        elements.emptyState.style.display = 'none';
        elements.feedContainer.style.display = 'block';

        // Group updates by date string (e.g. "June 17, 2026")
        const grouped = groupReleasesByDate(state.filteredReleases);

        // Setup monthly counts for TOC
        const monthCounts = {};
        state.filteredReleases.forEach(release => {
            const dateParts = release.date.split(' ');
            if (dateParts.length >= 3) {
                const monthYear = `${dateParts[0]} ${dateParts[2]}`;
                monthCounts[monthYear] = (monthCounts[monthYear] || 0) + 1;
            }
        });

        for (const [dateStr, updates] of Object.entries(grouped)) {
            const dateGroupDiv = document.createElement('div');
            dateGroupDiv.className = 'timeline-date-group';
            
            // Extract month and year to tag the date group
            const dateParts = dateStr.split(' ');
            if (dateParts.length >= 3) {
                const monthYear = `${dateParts[0]} ${dateParts[2]}`;
                dateGroupDiv.setAttribute('data-month-group', monthYear);
            }

            // Create timeline date header
            dateGroupDiv.innerHTML = `
                <div class="timeline-date-node"></div>
                <h3 class="timeline-date-title">${dateStr}</h3>
                <div class="date-updates-list" style="display: flex; flex-direction: column; gap: 16px; margin-left: 4px;">
                </div>
            `;

            const listContainer = dateGroupDiv.querySelector('.date-updates-list');

            // Render updates under this date group
            updates.forEach(update => {
                const card = createUpdateCard(update);
                listContainer.appendChild(card);
            });

            elements.timelineEventsList.appendChild(dateGroupDiv);
        }

        // Setup overflow gradient helper check
        checkCardsOverflow();

        // Render the quick-jump TOC in sidebar
        renderQuickJumpTOC(monthCounts);
    }

    function renderQuickJumpTOC(monthCounts) {
        elements.quickJumpList.innerHTML = '';
        const months = Object.keys(monthCounts);
        
        if (months.length > 0) {
            elements.quickJumpSection.style.display = 'block';
            months.forEach(monthYear => {
                const btn = document.createElement('button');
                btn.className = 'quick-jump-link';
                btn.innerHTML = `
                    <span>${monthYear}</span>
                    <span class="month-count">${monthCounts[monthYear]}</span>
                `;
                btn.addEventListener('click', () => {
                    const target = elements.timelineEventsList.querySelector(`[data-month-group="${monthYear}"]`);
                    if (target) {
                        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                });
                elements.quickJumpList.appendChild(btn);
            });
        } else {
            elements.quickJumpSection.style.display = 'none';
        }
    }

    function groupReleasesByDate(releases) {
        const groups = {};
        releases.forEach(release => {
            const dateKey = release.date;
            if (!groups[dateKey]) {
                groups[dateKey] = [];
            }
            groups[dateKey].push(release);
        });
        return groups;
    }

    function highlightText(text, searchVal) {
        if (!searchVal) return text;
        const regex = new RegExp(`(${escapeRegExp(searchVal)})`, 'gi');
        return text.replace(regex, '<mark class="search-highlight">$1</mark>');
    }

    function escapeRegExp(string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function createUpdateCard(update) {
        const card = document.createElement('div');
        card.className = 'update-card';
        card.setAttribute('data-id', update.id);
        
        // Pick first sentences/elements of HTML to display
        const displayBodyHTML = highlightText(update.content, state.currentSearch);
        const displayType = update.type;
        const badgeClass = displayType.toLowerCase();

        // Standard card inner layout
        card.innerHTML = `
            <div class="card-header">
                <div class="badge-wrapper">
                    <span class="type-badge ${badgeClass}">${displayType}</span>
                </div>
                <div class="card-actions">
                    <button class="icon-btn tweet-btn-quick" title="Tweet about this update" aria-label="Tweet update">
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                    </button>
                    <button class="icon-btn copy-btn-quick" title="Copy update description" aria-label="Copy description">
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/>
                        </svg>
                    </button>
                </div>
            </div>
            <div class="card-body">
                ${displayBodyHTML}
            </div>
            <div class="card-footer">
                <span class="card-date">${update.date}</span>
                <span class="read-more-link">
                    <span>Inspect</span>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6-1.41-1.41z"/>
                    </svg>
                </span>
            </div>
        `;

        // Card events: click anywhere on card (except icons/links) to open detailed drawer
        card.addEventListener('click', (e) => {
            const isClickingAction = e.target.closest('.card-actions') || e.target.closest('a');
            if (!isClickingAction) {
                openDetailDrawer(update);
            }
        });

        // Event listener for Quick Tweet
        card.querySelector('.tweet-btn-quick').addEventListener('click', (e) => {
            e.stopPropagation();
            openTweetModal(update);
        });

        // Event listener for Quick Copy
        card.querySelector('.copy-btn-quick').addEventListener('click', (e) => {
            e.stopPropagation();
            copyToClipboard(update.plain_text, card.querySelector('.copy-btn-quick'));
        });

        return card;
    }

    function checkCardsOverflow() {
        document.querySelectorAll('.update-card').forEach(card => {
            const body = card.querySelector('.card-body');
            // If body text exceeds normal height max, give it has-overflow
            if (body.scrollHeight > body.clientHeight) {
                body.classList.add('has-overflow');
            }
        });
    }

    // ==========================================================================
    // Detailed Drawer Logic
    // ==========================================================================

    function openDetailDrawer(update) {
        // Populate content
        elements.drawerTypeBadge.className = `type-badge ${update.type.toLowerCase()}`;
        elements.drawerTypeBadge.textContent = update.type;
        elements.drawerDateValue.textContent = update.date;
        elements.drawerLinkValue.href = update.link;
        
        // Generate nice title
        let autoTitle = update.type;
        // Check if there is a header tag content or get first few words
        const headerMatch = update.content.match(/<h3>(.*?)<\/h3>/i);
        if (headerMatch) {
            autoTitle = headerMatch[1];
        } else {
            // First 5-8 words
            const words = update.plain_text.split(' ');
            autoTitle = words.slice(0, 6).join(' ') + (words.length > 6 ? '...' : '');
        }
        elements.drawerTitle.textContent = autoTitle;
        elements.drawerHtmlBody.innerHTML = update.content;
        
        // Set drawer share buttons actions
        // Remove old event listeners
        elements.drawerTweetBtn.onclick = () => {
            openTweetModal(update);
        };
        elements.drawerCopyBtn.onclick = () => {
            copyToClipboard(update.plain_text, elements.drawerCopyBtn, true);
        };

        // Open Side drawer
        elements.detailDrawer.style.display = 'block';
        document.body.style.overflow = 'hidden'; // Lock main scroll
    }

    function closeDetailDrawer() {
        const panel = elements.detailDrawer.querySelector('.drawer-panel');
        panel.classList.add('sliding-out');
        
        // Wait for animation to finish
        panel.addEventListener('animationend', function handler() {
            panel.classList.remove('sliding-out');
            elements.detailDrawer.style.display = 'none';
            document.body.style.overflow = ''; // Unlock scroll
            panel.removeEventListener('animationend', handler);
        }, { once: true });
    }

    elements.closeDrawerBtn.addEventListener('click', closeDetailDrawer);
    // Clicking outside drawer panel closes it
    elements.detailDrawer.addEventListener('click', (e) => {
        if (e.target === elements.detailDrawer) {
            closeDetailDrawer();
        }
    });

    // ==========================================================================
    // Twitter Composer Modal Logic
    // ==========================================================================

    function openTweetModal(update) {
        state.selectedReleaseForTweet = update;
        
        // Generate optimal character-limited text pre-fill
        const tweetText = generateDefaultTweetText(update);
        elements.tweetTextarea.value = tweetText;
        updateCharCounter();
        
        // Show Modal
        elements.tweetModal.style.display = 'flex';
    }

    function closeTweetModal() {
        elements.tweetModal.style.display = 'none';
        state.selectedReleaseForTweet = null;
    }

    function generateDefaultTweetText(update) {
        const categoryTag = `#BigQuery #${update.type}`;
        const dateStr = update.date;
        const footer = `\n\nOriginal: ${update.link}`;
        
        // Buffer calculations for 280-char limit
        const decorationLength = `${categoryTag} update (${dateStr}): ""${footer}`.length;
        const maxSnippetLength = 280 - decorationLength - 3; // 3 for "..."
        
        let snippet = update.plain_text;
        if (snippet.length > maxSnippetLength) {
            snippet = snippet.substring(0, maxSnippetLength) + "...";
        }
        
        return `${categoryTag} update (${dateStr}): "${snippet}"${footer}`;
    }

    function updateCharCounter() {
        const len = elements.tweetTextarea.value.length;
        elements.tweetCharCount.textContent = `${len} / 280`;
        
        // Live preview update
        elements.tweetPreviewText.textContent = elements.tweetTextarea.value;
        
        // Warning triggers
        elements.tweetCharCount.className = 'char-counter';
        if (len >= 270) {
            elements.tweetCharCount.classList.add('danger');
        } else if (len >= 240) {
            elements.tweetCharCount.classList.add('warning');
        }
    }

    elements.tweetTextarea.addEventListener('input', updateCharCounter);
    elements.closeModalBtn.addEventListener('click', closeTweetModal);
    elements.modalCancelBtn.addEventListener('click', closeTweetModal);
    // Click outside modal card closes it
    elements.tweetModal.addEventListener('click', (e) => {
        if (e.target === elements.tweetModal) {
            closeTweetModal();
        }
    });

    elements.modalTweetBtn.addEventListener('click', () => {
        const text = elements.tweetTextarea.value;
        if (text.length > 280) {
            alert('Your tweet exceeds the 280 character limit! Please shorten it.');
            return;
        }
        
        // Open X web intent compose composer
        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer');
        closeTweetModal();
    });

    // ==========================================================================
    // Clipboard helper
    // ==========================================================================

    function copyToClipboard(text, buttonElement, isDrawer = false) {
        navigator.clipboard.writeText(text).then(() => {
            // Visual success indicator
            const originalHTML = buttonElement.innerHTML;
            
            if (isDrawer) {
                elements.copyBtnText.textContent = 'Copied!';
                buttonElement.style.borderColor = 'var(--color-feature)';
                buttonElement.style.color = 'var(--color-feature)';
                
                setTimeout(() => {
                    elements.copyBtnText.textContent = 'Copy Text';
                    buttonElement.style.borderColor = '';
                    buttonElement.style.color = '';
                }, 2000);
            } else {
                buttonElement.innerHTML = `
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="var(--color-feature)">
                        <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                    </svg>
                `;
                buttonElement.style.borderColor = 'var(--color-feature)';
                
                setTimeout(() => {
                    buttonElement.innerHTML = originalHTML;
                    buttonElement.style.borderColor = '';
                }, 2000);
            }
        }).catch(err => {
            console.error('Could not copy text to clipboard: ', err);
        });
    }

    // ==========================================================================
    // CSV Export Helper
    // ==========================================================================

    function exportToCSV() {
        if (state.filteredReleases.length === 0) {
            alert('There are no release notes matching the current filters to export!');
            return;
        }

        const headers = ['Date', 'Category/Type', 'Link', 'Plain Text Description'];
        
        function escapeCSVField(str) {
            if (str === null || str === undefined) return '';
            // Escape double quotes by doubling them, then wrap the field in double quotes
            return `"${str.toString().replace(/"/g, '""')}"`;
        }

        const rows = state.filteredReleases.map(release => [
            release.date,
            release.type,
            release.link,
            release.plain_text
        ]);

        const csvContent = [headers, ...rows]
            .map(row => row.map(escapeCSVField).join(','))
            .join('\r\n');

        // Add UTF-8 Byte Order Mark (BOM) so Excel reads international characters correctly
        const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvContent], { 
            type: 'text/csv;charset=utf-8;' 
        });
        
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        
        // Use clean date format for filename
        const today = new Date().toISOString().split('T')[0];
        link.setAttribute('href', url);
        link.setAttribute('download', `bigquery_release_notes_${today}.csv`);
        link.style.visibility = 'hidden';
        
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    // ==========================================================================
    // Theme Management (Dark / Light Theme Toggle)
    // ==========================================================================

    elements.themeSwitchCheckbox.addEventListener('change', (e) => {
        state.isLightMode = e.target.checked;
        applyTheme();
    });

    function initTheme() {
        // Respect localStorage preference
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme === 'light') {
            state.isLightMode = true;
        } else if (savedTheme === 'dark') {
            state.isLightMode = false;
        } else {
            // Check system preferences if no saved theme
            const systemPrefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
            state.isLightMode = systemPrefersLight;
        }
        applyTheme();
    }

    function applyTheme() {
        if (state.isLightMode) {
            document.body.classList.add('light-theme');
            elements.themeSwitchCheckbox.checked = true;
            localStorage.setItem('theme', 'light');
        } else {
            document.body.classList.remove('light-theme');
            elements.themeSwitchCheckbox.checked = false;
            localStorage.setItem('theme', 'dark');
        }
    }
});
