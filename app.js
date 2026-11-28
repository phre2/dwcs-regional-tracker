/**
 * Regional Champions & DWCS Record Tracker
 * Modern Interactive Web Application
 */

// Community & Contributors Configuration (Edit here to update the footer)
const COMMUNITY_SHEET_URL = "https://docs.google.com/spreadsheets/d/1oXsW-hUrdzHqYaIGYyDUzhkQaXLMEkqKayUXblVkoXk/edit?usp=drivesdk";
const CONTRIBUTORS = [
  { handle: "@wichelanlego", url: "https://x.com/wichelanlego" },
  { handle: "@MunchkinMMA", url: "https://x.com/MunchkinMMA" }
]; // e.g. [{ handle: "@username", url: "https://x.com/username" }]

(function () {
  'use strict';

  // API Endpoint
  const DATA_API_URL = 'https://script.google.com/macros/s/AKfycbx5G9K9ymNO27q7GolyO4nen8QoDkYV9RMUHjbPz4EJ0TToJyVpwQnQSdar-gqgLnMa/exec';

  const VALID_SORT_COLUMNS = ['name', 'group', 'wins', 'losses', 'draws', 'nc', 'winRate', 'method', 'status'];

  // Application State
  const state = {
    data: {
      regional: {
        fighters: [],
        groupStats: {},
        overallWinPct: null
      },
      dwcs: {
        fighters: [],
        groupStats: {},
        overallWinPct: null
      }
    },
    updatedAt: null,
    currentTab: 'regional', // 'regional' | 'dwcs'
    searchTerm: '',
    selectedGroup: 'all',
    selectedStatus: 'all', // 'all' | 'active' | 'champion_active' | 'champion_inactive' | 'released'
    sortColumn: 'wins',
    sortDirection: 'desc'
  };

  // Status priority for intuitive sorting
  const STATUS_PRIORITY = {
    champion_active: 1,
    champion_inactive: 2,
    active: 3,
    released: 4
  };

  // DOM Elements Cache
  const elements = {};

  function initElements() {
    elements.themeToggle = document.getElementById('theme-toggle');
    elements.themeIcon = document.getElementById('theme-icon');
    elements.updateText = document.getElementById('update-text');

    // Tabs
    elements.tabRegional = document.getElementById('tab-regional');
    elements.tabDwcs = document.getElementById('tab-dwcs');
    elements.countRegional = document.getElementById('count-regional');
    elements.countDwcs = document.getElementById('count-dwcs');

    // KPI Cards
    elements.kpiTotalFighters = document.getElementById('kpi-total-fighters');
    elements.kpiFightersSub = document.getElementById('kpi-fighters-sub');
    elements.kpiRecord = document.getElementById('kpi-record');
    elements.kpiWinPct = document.getElementById('kpi-win-pct');
    elements.kpiWinPctSub = document.getElementById('kpi-win-pct-sub');
    elements.kpiChampions = document.getElementById('kpi-champions');
    elements.kpiChampsSub = document.getElementById('kpi-champs-sub');

    // Toolbar
    elements.searchInput = document.getElementById('search-input');
    elements.searchClear = document.getElementById('search-clear');
    elements.groupFilterLabel = document.getElementById('group-filter-label');
    elements.groupDropdown = document.getElementById('group-dropdown');
    elements.groupSelectTrigger = document.getElementById('group-select-trigger');
    elements.groupSelectText = document.getElementById('group-select-text');
    elements.groupSelectMenu = document.getElementById('group-select-menu');
    elements.statusPills = document.querySelectorAll('.pill-btn');
    elements.resultsCount = document.getElementById('results-count');
    elements.resetFiltersBtn = document.getElementById('reset-filters-btn');

    // Pill counters
    elements.pillCountAll = document.getElementById('pill-count-all');
    elements.pillCountActive = document.getElementById('pill-count-active');
    elements.pillCountChampActive = document.getElementById('pill-count-champion-active');
    elements.pillCountChampInactive = document.getElementById('pill-count-champion-inactive');
    elements.pillCountReleased = document.getElementById('pill-count-released');

    // Table & States
    elements.loadingState = document.getElementById('loading-state');
    elements.errorState = document.getElementById('error-state');
    elements.errorMessage = document.getElementById('error-message');
    elements.retryBtn = document.getElementById('retry-btn');
    elements.emptyState = document.getElementById('empty-state');
    elements.emptyResetBtn = document.getElementById('empty-reset-btn');
    elements.tableWrapper = document.getElementById('table-wrapper');
    elements.table = document.getElementById('fighters-table');
    elements.tableBody = document.getElementById('table-body');
    elements.thGroup = document.getElementById('th-group');
    elements.thGroupLabel = document.getElementById('th-group-label');
    elements.thMethod = document.getElementById('th-method');
    elements.thHeaders = document.querySelectorAll('.data-table th.sortable');

    // Contextual Chart Triggers & Modal
    elements.chartPrimaryBtn = document.getElementById('chart-primary-btn');
    elements.chartSecondaryBtn = document.getElementById('chart-secondary-btn');
    elements.chartModal = document.getElementById('chart-modal');
    elements.chartModalClose = document.getElementById('chart-modal-close');
    elements.chartModeCompare = document.getElementById('chart-mode-compare');
    elements.chartModeSingle = document.getElementById('chart-mode-single');
    elements.chartTitleInput = document.getElementById('chart-title-input');
    elements.chartGroupField = document.getElementById('chart-group-field');
    elements.chartGroupSelectLabel = document.getElementById('chart-group-select-label');
    elements.chartGroupSelect = document.getElementById('chart-group-select');
    elements.chartThemeBtns = document.querySelectorAll('[data-chart-theme]');
    elements.chartSortBtns = document.querySelectorAll('[data-chart-sort]');
    elements.chartFilterBtns = document.querySelectorAll('[data-chart-filter]');
    elements.chartChecklistLabel = document.getElementById('chart-checklist-label');
    elements.chartSelectedCount = document.getElementById('chart-selected-count');
    elements.chartSelectAll = document.getElementById('chart-select-all');
    elements.chartDeselectAll = document.getElementById('chart-deselect-all');
    elements.chartPresets = document.getElementById('chart-presets');
    elements.chartPresetBtns = document.querySelectorAll('[data-preset]');
    elements.chartChecklist = document.getElementById('chart-checklist');
    elements.chartCanvas = document.getElementById('chart-canvas');
    elements.chartPreviewEmpty = document.getElementById('chart-preview-empty');
    elements.chartDimensionsHint = document.getElementById('chart-dimensions-hint');
    elements.chartDownloadBtn = document.getElementById('chart-download-btn');

    // Footer
    elements.footerCredits = document.getElementById('footer-credits');
    elements.communitySheetLink = document.getElementById('community-sheet-link');
  }

  // ==========================================================================
  // Theme Management (Light / Dark Mode with localStorage persistence)
  // ==========================================================================

  function initTheme() {
    const savedTheme = localStorage.getItem('app_theme');
    const systemPrefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initialTheme = savedTheme || (systemPrefersDark ? 'dark' : 'light');

    setTheme(initialTheme);

    elements.themeToggle.addEventListener('click', () => {
      const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
      const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
      setTheme(newTheme);
      localStorage.setItem('app_theme', newTheme);
    });
  }

  function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    if (elements.themeIcon) {
      elements.themeIcon.textContent = theme === 'dark' ? '🌞' : '🌙';
      elements.themeToggle.setAttribute('title', theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode');
      elements.themeToggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode');
    }
    // Re-apply thermal gradient to WIN % cells after theme changes
    refreshWinPctColors();
  }

  // ==========================================================================
  // Data Normalization & Fetching
  // ==========================================================================

  /**
   * Normalizes raw fighter records ensuring proper status classification
   * (supporting active, champion_active, champion_inactive, released)
   * and winRate calculation matching the Google Sheet formula:
   * Wins / (Wins + Losses + Draws).
   */
  function normalizeFighter(raw) {
    let status = raw.status || 'active';

    // Normalize legacy status names
    if (status === 'champion') {
      status = 'champion_active';
    } else if (status === 'former_champion_released') {
      status = 'champion_inactive';
    }

    // Fallback based on rawColors if status is generic
    if (status !== 'champion_active' && status !== 'champion_inactive' && status !== 'released') {
      const nameHex = (raw.rawColors?.nameHex || '').toLowerCase();
      const statsHex = (raw.rawColors?.statsHex || '').toLowerCase();

      if (nameHex === '#d9ead3' && statsHex === '#e6b8af') {
        // Green name + Red stats = Former Champion who was released / retired
        status = 'champion_inactive';
      } else if (nameHex === '#e6b8af' || statsHex === '#e6b8af') {
        // Red stats = No longer in UFC
        status = 'released';
      } else if (nameHex === '#d9ead3' || statsHex === '#d9ead3') {
        // Green stats = UFC Champion (Active)
        status = 'champion_active';
      } else {
        // Neutral / White = Active in UFC roster
        status = 'active';
      }
    }

    const wins = Math.max(0, parseInt(raw.wins, 10) || 0);
    const losses = Math.max(0, parseInt(raw.losses, 10) || 0);
    const draws = Math.max(0, parseInt(raw.draws, 10) || 0);
    const nc = Math.max(0, parseInt(raw.nc, 10) || 0);

    // Formula coherent with Google Sheet groupStats: Wins / (Wins + Losses + Draws)
    const totalFightsWithDraws = wins + losses + draws;
    const winRate = totalFightsWithDraws > 0 ? (wins / totalFightsWithDraws) * 100 : null;

    return {
      name: String(raw.name || '').trim(),
      group: String(raw.group || '').trim(),
      wins,
      losses,
      draws,
      nc,
      winRate,
      method: String(raw.method || '').trim(),
      status
    };
  }

  async function fetchData() {
    showLoading();

    try {
      const response = await fetch(DATA_API_URL, {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}`);
      }

      const json = await response.json();

      const regPayload = json.regional || {};
      const dwcsPayload = json.dwcs || {};

      state.data.regional = {
        fighters: (Array.isArray(regPayload) ? regPayload : (regPayload.fighters || [])).map(normalizeFighter),
        groupStats: regPayload.groupStats || {},
        overallWinPct: regPayload.overallWinPct || null
      };

      state.data.dwcs = {
        fighters: (Array.isArray(dwcsPayload) ? dwcsPayload : (dwcsPayload.fighters || [])).map(normalizeFighter),
        groupStats: dwcsPayload.groupStats || {},
        overallWinPct: dwcsPayload.overallWinPct || null
      };

      state.updatedAt = json.updatedAt || new Date().toISOString();

      renderAppAfterDataLoad();
    } catch (err) {
      console.error('Failed to fetch data:', err);
      showError(err.message || 'Unable to connect to the Google Sheets data source.');
    }
  }

  function renderAppAfterDataLoad() {
    // Update Tab count badges
    if (elements.countRegional) elements.countRegional.textContent = state.data.regional.fighters.length;
    if (elements.countDwcs) elements.countDwcs.textContent = state.data.dwcs.fighters.length;

    // Update Last Updated Timestamp
    updateTimestampDisplay(state.updatedAt);

    // Apply shareable URL query parameters if present
    applyUrlParams();

    // Populate Group Select options for current tab
    populateGroupDropdown();

    // Render Data View
    render();

    // Show Table Container
    hideLoading();
  }

  function updateTimestampDisplay(isoString) {
    if (!elements.updateText) return;
    if (!isoString) {
      elements.updateText.textContent = 'Live data loaded';
      return;
    }

    try {
      const date = new Date(isoString);
      const formatted = date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
      elements.updateText.textContent = `Last updated: ${formatted}`;
    } catch (e) {
      elements.updateText.textContent = `Updated: ${isoString}`;
    }
  }

  function showLoading() {
    elements.loadingState.classList.remove('hidden');
    elements.errorState.classList.add('hidden');
    elements.emptyState.classList.add('hidden');
    elements.tableWrapper.classList.add('hidden');
  }

  function hideLoading() {
    elements.loadingState.classList.add('hidden');
    elements.tableWrapper.classList.remove('hidden');
  }

  function showError(msg) {
    elements.loadingState.classList.add('hidden');
    elements.emptyState.classList.add('hidden');
    elements.tableWrapper.classList.add('hidden');
    elements.errorState.classList.remove('hidden');
    if (elements.errorMessage) {
      elements.errorMessage.textContent = msg;
    }
  }

  // ==========================================================================
  // Group Dropdown (Promotion vs Season)
  // ==========================================================================

  function isDropdownOpen() {
    return elements.groupDropdown && elements.groupDropdown.classList.contains('open');
  }

  function openDropdown() {
    if (!elements.groupDropdown || !elements.groupSelectMenu || !elements.groupSelectTrigger) return;
    elements.groupDropdown.classList.add('open');
    elements.groupSelectMenu.classList.remove('hidden');
    elements.groupSelectTrigger.setAttribute('aria-expanded', 'true');

    // Keep selected item visible inside scrollable list without altering dropdown position
    const selectedItem = elements.groupSelectMenu.querySelector('.custom-select-option.selected');
    if (selectedItem) {
      selectedItem.scrollIntoView({ block: 'nearest' });
    }
  }

  function closeDropdown() {
    if (!elements.groupDropdown || !elements.groupSelectMenu || !elements.groupSelectTrigger) return;
    elements.groupDropdown.classList.remove('open');
    elements.groupSelectMenu.classList.add('hidden');
    elements.groupSelectTrigger.setAttribute('aria-expanded', 'false');
  }

  function toggleDropdown() {
    if (isDropdownOpen()) {
      closeDropdown();
    } else {
      openDropdown();
    }
  }

  function selectGroup(value) {
    state.selectedGroup = value || 'all';
    updateDropdownSelectionUI();
    render();
    syncUrlState();
  }

  function scrollToTableTopIfNeeded() {
    const tableContainer = elements.tableWrapper ? elements.tableWrapper.closest('.table-container') : null;
    if (!tableContainer) return;
    const rect = tableContainer.getBoundingClientRect();
    if (rect.top < 12 || rect.top > window.innerHeight * 0.75) {
      tableContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function updateDropdownSelectionUI() {
    const isDwcs = state.currentTab === 'dwcs';
    const allLabel = isDwcs ? 'All Seasons' : 'All Promotions';
    const displayLabel = state.selectedGroup === 'all' ? allLabel : state.selectedGroup;

    if (elements.groupSelectText) {
      elements.groupSelectText.textContent = displayLabel;
    }

    if (elements.groupSelectMenu) {
      const options = elements.groupSelectMenu.querySelectorAll('.custom-select-option');
      options.forEach(opt => {
        const val = opt.getAttribute('data-value');
        const isSelected = val === state.selectedGroup;
        opt.classList.toggle('selected', isSelected);
        opt.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        const checkEl = opt.querySelector('.custom-select-option-check');
        if (checkEl) {
          checkEl.textContent = isSelected ? '✓' : '';
        }
      });
    }
  }

  function populateGroupDropdown() {
    const isDwcs = state.currentTab === 'dwcs';
    const catData = state.data[state.currentTab] || { fighters: [], groupStats: {} };
    const fighters = catData.fighters || [];

    // Extract unique groups from groupStats or fighters
    const groupsSet = new Set(Object.keys(catData.groupStats || {}));
    if (groupsSet.size === 0) {
      fighters.forEach(f => {
        if (f.group) groupsSet.add(f.group);
      });
    }

    const groups = Array.from(groupsSet);

    if (isDwcs) {
      // Natural chronological sort for seasons (Season 1 to Season 10, Brazil, etc.)
      groups.sort((a, b) => {
        const numA = parseInt(a.replace(/\D/g, ''), 10) || 999;
        const numB = parseInt(b.replace(/\D/g, ''), 10) || 999;
        if (numA !== numB) return numA - numB;
        return a.localeCompare(b);
      });
    } else {
      // Alphabetical sort for promotions
      groups.sort((a, b) => a.localeCompare(b));
    }

    // Reset selection if previous group is no longer present
    if (state.selectedGroup !== 'all' && !groupsSet.has(state.selectedGroup)) {
      state.selectedGroup = 'all';
    }

    const allLabel = isDwcs ? 'All Seasons' : 'All Promotions';
    const items = [{ value: 'all', label: allLabel }, ...groups.map(g => ({ value: g, label: g }))];

    const fragment = document.createDocumentFragment();
    items.forEach(item => {
      const li = document.createElement('li');
      const isSelected = item.value === state.selectedGroup;
      li.className = `custom-select-option${isSelected ? ' selected' : ''}`;
      li.setAttribute('role', 'option');
      li.setAttribute('tabindex', '-1');
      li.setAttribute('data-value', item.value);
      li.setAttribute('aria-selected', isSelected ? 'true' : 'false');

      const labelSpan = document.createElement('span');
      labelSpan.textContent = item.label;

      const checkSpan = document.createElement('span');
      checkSpan.className = 'custom-select-option-check';
      checkSpan.setAttribute('aria-hidden', 'true');
      checkSpan.textContent = isSelected ? '✓' : '';

      li.appendChild(labelSpan);
      li.appendChild(checkSpan);
      fragment.appendChild(li);
    });

    elements.groupSelectMenu.innerHTML = '';
    elements.groupSelectMenu.appendChild(fragment);

    updateDropdownSelectionUI();
  }

  // ==========================================================================
  // Filtering & Sorting Core
  // ==========================================================================

  function getFilteredFighters() {
    const catData = state.data[state.currentTab] || { fighters: [] };
    const list = catData.fighters || [];
    const term = state.searchTerm.toLowerCase();
    const group = state.selectedGroup;
    const status = state.selectedStatus;

    return list.filter(f => {
      // Name Search filter
      if (term && !f.name.toLowerCase().includes(term)) {
        return false;
      }
      // Group filter (Promotion / Season)
      if (group !== 'all' && f.group !== group) {
        return false;
      }
      // Status pill filter
      if (status !== 'all') {
        if (status === 'champion_active' && f.status !== 'champion_active' && f.status !== 'champion') {
          return false;
        }
        if (status === 'champion_inactive' && f.status !== 'champion_inactive' && f.status !== 'former_champion_released') {
          return false;
        }
        if (status !== 'champion_active' && status !== 'champion_inactive' && f.status !== status) {
          return false;
        }
      }
      return true;
    });
  }

  function sortFighters(fighters) {
    const col = state.sortColumn;
    const dir = state.sortDirection === 'asc' ? 1 : -1;
    const isDwcs = state.currentTab === 'dwcs';

    return [...fighters].sort((a, b) => {
      let valA = a[col];
      let valB = b[col];

      // 1. Status sorting (by championship prestige rank)
      if (col === 'status') {
        const rankA = STATUS_PRIORITY[valA] || 99;
        const rankB = STATUS_PRIORITY[valB] || 99;
        if (rankA !== rankB) {
          return (rankA - rankB) * dir;
        }
      }
      // 2. Win rate sorting (fighters with no fights placed at bottom)
      else if (col === 'winRate') {
        if (valA === null && valB === null) return 0;
        if (valA === null) return 1; // Unrated always at the end
        if (valB === null) return -1;
        if (valA !== valB) {
          return (valA - valB) * dir;
        }
      }
      // 3. Numeric columns (wins, losses, draws, nc)
      else if (typeof valA === 'number' && typeof valB === 'number') {
        if (valA !== valB) {
          return (valA - valB) * dir;
        }
      }
      // 4. Group column in DWCS (Season 1, 2, ..., 10)
      else if (col === 'group' && isDwcs) {
        const numA = parseInt(String(valA).replace(/\D/g, ''), 10) || 999;
        const numB = parseInt(String(valB).replace(/\D/g, ''), 10) || 999;
        if (numA !== numB) {
          return (numA - numB) * dir;
        }
        const comp = String(valA || '').localeCompare(String(valB || ''));
        if (comp !== 0) return comp * dir;
      }
      // 5. General text columns (name, promotion, method)
      else {
        const strA = String(valA || '').toLowerCase();
        const strB = String(valB || '').toLowerCase();
        const comp = strA.localeCompare(strB);
        if (comp !== 0) {
          return comp * dir;
        }
      }

      // Tie-breakers: wins descending, then name ascending
      if (a.wins !== b.wins) {
        return b.wins - a.wins;
      }
      return a.name.localeCompare(b.name);
    });
  }

  // ==========================================================================
  // Render App (KPIs, Pills, Table, Results Summary)
  // ==========================================================================

  function render() {
    const isDwcs = state.currentTab === 'dwcs';
    const catData = state.data[state.currentTab] || { fighters: [], groupStats: {}, overallWinPct: null };
    const allTabFighters = catData.fighters || [];
    const filteredFighters = getFilteredFighters();
    const sortedFighters = sortFighters(filteredFighters);

    // 1. Update Labels & Headers for Promotion vs Season
    elements.groupFilterLabel.textContent = isDwcs ? 'Season:' : 'Promotion:';
    if (elements.thGroupLabel) {
      elements.thGroupLabel.textContent = isDwcs ? 'Season' : 'Promotion';
    }

    // Toggle Method Column
    if (elements.thMethod) {
      if (isDwcs) {
        elements.thMethod.classList.remove('hidden');
      } else {
        elements.thMethod.classList.add('hidden');
      }
    }

    // 2. Update KPI Summary Cards with Official Sheet Accuracy
    renderKPIs(filteredFighters, allTabFighters.length, catData);

    // 3. Update Status Pill Counters
    renderPillCounters();

    // 4. Update Header Sort Indicators
    renderSortHeaders();

    // 5. Update Filter Summary Bar, Reset Button & Chart Triggers
    renderFilterSummary(filteredFighters.length, allTabFighters.length);
    renderChartTriggerButtons();

    // 6. Render Table Rows or Empty State
    if (filteredFighters.length === 0) {
      elements.tableWrapper.classList.add('hidden');
      elements.emptyState.classList.remove('hidden');
    } else {
      elements.emptyState.classList.add('hidden');
      elements.tableWrapper.classList.remove('hidden');
      renderTableRows(sortedFighters, isDwcs);
    }
  }

  /**
   * Helper to format Win Percentage strings (handles raw values like '57,65%' or numeric)
   */
  function formatWinPct(val) {
    if (val === null || val === undefined || val === '') return '0.00%';
    const str = String(val).trim();
    return str.endsWith('%') ? str : `${str}%`;
  }

  function renderKPIs(filteredFighters, totalInTab, catData) {
    const isFilteredBySearchOrStatus = state.searchTerm !== '' || state.selectedStatus !== 'all';
    const isSpecificGroup = state.selectedGroup !== 'all';
    const groupStats = catData.groupStats || {};
    const overallWinPct = catData.overallWinPct;

    let displayRecord = '';
    let displayWinPct = '';
    let winPctSubtext = 'Wins / (Wins + Losses + Draws)';

    // Compute sums on the filtered fighters list
    let totalWins = 0;
    let totalLosses = 0;
    let totalDraws = 0;
    let totalNC = 0;
    let activeChamps = 0;
    let inactiveChamps = 0;

    for (let i = 0; i < filteredFighters.length; i++) {
      const f = filteredFighters[i];
      totalWins += f.wins;
      totalLosses += f.losses;
      totalDraws += f.draws;
      totalNC += f.nc;

      if (f.status === 'champion_active' || f.status === 'champion') {
        activeChamps++;
      } else if (f.status === 'champion_inactive' || f.status === 'former_champion_released') {
        inactiveChamps++;
      }
    }

    const totalFighters = filteredFighters.length;
    const totalChamps = activeChamps + inactiveChamps;

    // Case 1: Specific Promotion or Season selected, without search or status filters
    // Use the EXACT official groupStats values directly from Google Sheets
    if (isSpecificGroup && !isFilteredBySearchOrStatus && groupStats[state.selectedGroup]) {
      const gs = groupStats[state.selectedGroup];
      displayRecord = `${Number(gs.wins).toLocaleString()}-${Number(gs.losses).toLocaleString()}-${Number(gs.draws).toLocaleString()} (${Number(gs.nc).toLocaleString()} NC)`;
      displayWinPct = formatWinPct(gs.winPct);
      winPctSubtext = 'Official Google Sheet metric';
    }
    // Case 2: All selected, without search or status filters
    else if (!isSpecificGroup && !isFilteredBySearchOrStatus) {
      displayRecord = `${totalWins.toLocaleString()}-${totalLosses.toLocaleString()}-${totalDraws.toLocaleString()} (${totalNC.toLocaleString()} NC)`;

      // If overallWinPct is present from sheet, use it exactly; otherwise calculate with Wins / (Wins + Losses + Draws)
      if (overallWinPct) {
        displayWinPct = formatWinPct(overallWinPct);
        winPctSubtext = 'Official Google Sheet overall';
      } else {
        const totalFightsWithDraws = totalWins + totalLosses + totalDraws;
        displayWinPct = totalFightsWithDraws > 0 ? `${((totalWins / totalFightsWithDraws) * 100).toFixed(2)}%` : '0.00%';
        winPctSubtext = 'Wins / (Wins + Losses + Draws)';
      }
    }
    // Case 3: Dynamic recalculation when search or status filters are applied
    else {
      displayRecord = `${totalWins.toLocaleString()}-${totalLosses.toLocaleString()}-${totalDraws.toLocaleString()} (${totalNC.toLocaleString()} NC)`;
      const totalFightsWithDraws = totalWins + totalLosses + totalDraws;
      displayWinPct = totalFightsWithDraws > 0 ? `${((totalWins / totalFightsWithDraws) * 100).toFixed(2)}%` : '0.00%';
      winPctSubtext = 'Dynamic on filtered fighters';
    }

    // 1. Total Fighters
    elements.kpiTotalFighters.textContent = totalFighters.toLocaleString();
    elements.kpiFightersSub.textContent = totalFighters === totalInTab ? 'All fighters in category' : `Filtered from ${totalInTab} total`;

    // 2. Overall UFC Record
    elements.kpiRecord.textContent = displayRecord;

    // 3. Win Percentage
    elements.kpiWinPct.textContent = displayWinPct;
    if (elements.kpiWinPctSub) {
      elements.kpiWinPctSub.textContent = winPctSubtext;
    }

    // 4. Total Champions & Ex-Champions (champion_active + champion_inactive)
    elements.kpiChampions.textContent = totalChamps.toLocaleString();
    elements.kpiChampsSub.textContent = `${activeChamps} active, ${inactiveChamps} inactive`;
  }

  function renderPillCounters() {
    const catData = state.data[state.currentTab] || { fighters: [] };
    const list = catData.fighters || [];
    const term = state.searchTerm.toLowerCase();
    const group = state.selectedGroup;

    // Filter by search & group (independent of status pill) to get counts for each pill
    const matchingContext = list.filter(f => {
      if (term && !f.name.toLowerCase().includes(term)) return false;
      if (group !== 'all' && f.group !== group) return false;
      return true;
    });

    let countAll = matchingContext.length;
    let countActive = 0;
    let countChampActive = 0;
    let countChampInactive = 0;
    let countReleased = 0;

    for (let i = 0; i < matchingContext.length; i++) {
      const st = matchingContext[i].status;
      if (st === 'active') {
        countActive++;
      } else if (st === 'champion_active' || st === 'champion') {
        countChampActive++;
      } else if (st === 'champion_inactive' || st === 'former_champion_released') {
        countChampInactive++;
      } else if (st === 'released') {
        countReleased++;
      }
    }

    if (elements.pillCountAll) elements.pillCountAll.textContent = countAll;
    if (elements.pillCountActive) elements.pillCountActive.textContent = countActive;
    if (elements.pillCountChampActive) elements.pillCountChampActive.textContent = countChampActive;
    if (elements.pillCountChampInactive) elements.pillCountChampInactive.textContent = countChampInactive;
    if (elements.pillCountReleased) elements.pillCountReleased.textContent = countReleased;
  }

  function renderSortHeaders() {
    elements.thHeaders.forEach(th => {
      const col = th.getAttribute('data-col');
      if (col === state.sortColumn) {
        th.setAttribute('data-sort', state.sortDirection);
      } else {
        th.removeAttribute('data-sort');
      }
    });
  }

  function renderFilterSummary(filteredCount, totalCount) {
    const hasActiveFilters = state.searchTerm !== '' || state.selectedGroup !== 'all' || state.selectedStatus !== 'all';

    if (hasActiveFilters) {
      elements.resultsCount.textContent = `Showing ${filteredCount} of ${totalCount} fighters`;
      elements.resetFiltersBtn.classList.remove('hidden');
    } else {
      elements.resultsCount.textContent = `Showing all ${totalCount} fighters`;
      elements.resetFiltersBtn.classList.add('hidden');
    }

    // Toggle search clear button
    if (state.searchTerm) {
      elements.searchClear.classList.remove('hidden');
    } else {
      elements.searchClear.classList.add('hidden');
    }
  }

  function renderTableRows(fighters, isDwcs) {
    const fragment = document.createDocumentFragment();

    fighters.forEach(fighter => {
      const tr = document.createElement('tr');

      // Win Rate display & formatting (Wins / (Wins + Losses + Draws))
      // Thermal gradient: 5-stop HSL interpolation, theme-aware (see getWinPctColor)
      let winRateHtml;
      if (fighter.winRate === null) {
        winRateHtml = '<span class="winrate-none">—</span>';
      } else {
        const color = getWinPctColor(fighter.winRate);
        const colorAttr = color ? ` style="color:${color}"` : '';
        winRateHtml = `<span class="winrate-thermal" data-winrate="${fighter.winRate.toFixed(2)}"${colorAttr}>${fighter.winRate.toFixed(1)}%</span>`;
      }

      // Status Badge
      const statusBadge = getStatusBadgeHtml(fighter.status);

      // Method Cell (only if DWCS)
      const methodCell = isDwcs
        ? `<td class="col-method">${escapeHtml(fighter.method || '—')}</td>`
        : '';

      // Clickable Promotion / Season Cell
      const groupCell = fighter.group
        ? `<td class="col-group"><button type="button" class="group-link" data-group="${escapeHtml(fighter.group)}" title="Filter by ${escapeHtml(fighter.group)}">${escapeHtml(fighter.group)}</button></td>`
        : '<td class="col-group">—</td>';

      tr.innerHTML = `
        <td class="col-name">
          <div class="fighter-name-cell">
            <span class="fighter-name">${escapeHtml(fighter.name)}</span>
          </div>
        </td>
        ${groupCell}
        <td class="col-stat">${fighter.wins}</td>
        <td class="col-stat">${fighter.losses}</td>
        <td class="col-stat">${fighter.draws}</td>
        <td class="col-stat">${fighter.nc}</td>
        <td class="col-stat col-winrate">${winRateHtml}</td>
        ${methodCell}
        <td class="col-status">${statusBadge}</td>
      `;

      fragment.appendChild(tr);
    });

    elements.tableBody.innerHTML = '';
    elements.tableBody.appendChild(fragment);
  }

  function getStatusBadgeHtml(status) {
    switch (status) {
      case 'champion_active':
      case 'champion':
        return '<span class="status-badge status-champion-active">🏆 UFC Champion / Ex-Champion (Active)</span>';
      case 'champion_inactive':
      case 'former_champion_released':
        return '<span class="status-badge status-champion-inactive">🎖️ Former UFC Champion (Inactive)</span>';
      case 'released':
        return '<span class="status-badge status-released">No Longer in UFC</span>';
      case 'active':
      default:
        return '<span class="status-badge status-active">Active in UFC</span>';
    }
  }

  // ==========================================================================
  // Win % Thermal Gradient (5-stop HSL interpolation, theme-aware)
  // ==========================================================================

  /**
   * Returns a CSS color string for a given win percentage value,
   * interpolating linearly through 5 HSL anchor stops for the active theme.
   *
   * Anchors (pct → [h, s, l]):
   *   ≤35%   → Red
   *   45%    → Orange
   *   53.5%  → Amber/Gold
   *   60%    → Light Green
   *   ≥66.7% → Emerald Green
   *
   * @param {number|null} pct  Win percentage (0–100), or null for "—"
   * @returns {string|null}    CSS hsl() color, or null when pct is null
   */
  function getWinPctColor(pct) {
    if (pct === null || pct === undefined) return null;

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    // [hue, saturation%, lightness%] for each anchor stop
    const stops = isDark
      ? [
          [35,   [0,   85, 62]],
          [45,   [24,  92, 58]],
          [53.5, [45,  95, 56]],
          [60,   [110, 68, 54]],
          [66.7, [145, 75, 50]]
        ]
      : [
          [35,   [0,   78, 44]],
          [45,   [24,  88, 42]],
          [53.5, [38,  92, 38]],
          [60,   [115, 62, 33]],
          [66.7, [145, 76, 30]]
        ];

    // Clamp to edges
    if (pct <= stops[0][0]) {
      const [h, s, l] = stops[0][1];
      return `hsl(${h},${s}%,${l}%)`;
    }
    if (pct >= stops[stops.length - 1][0]) {
      const [h, s, l] = stops[stops.length - 1][1];
      return `hsl(${h},${s}%,${l}%)`;
    }

    // Find the two surrounding stops and interpolate
    for (let i = 0; i < stops.length - 1; i++) {
      const [pctLo, hslLo] = stops[i];
      const [pctHi, hslHi] = stops[i + 1];
      if (pct >= pctLo && pct <= pctHi) {
        const t = (pct - pctLo) / (pctHi - pctLo); // 0..1
        const h = Math.round(hslLo[0] + t * (hslHi[0] - hslLo[0]));
        const s = +(hslLo[1] + t * (hslHi[1] - hslLo[1])).toFixed(1);
        const lv = +(hslLo[2] + t * (hslHi[2] - hslLo[2])).toFixed(1);
        return `hsl(${h},${s}%,${lv}%)`;
      }
    }

    // Fallback (should never be reached)
    return null;
  }

  /**
   * Re-applies thermal gradient colors to all rendered WIN % cells.
   * Called after a theme toggle so the colors stay consistent with the new theme.
   */
  function refreshWinPctColors() {
    const cells = elements.tableBody
      ? elements.tableBody.querySelectorAll('td.col-winrate [data-winrate]')
      : [];
    cells.forEach(span => {
      const pct = parseFloat(span.getAttribute('data-winrate'));
      const color = getWinPctColor(isNaN(pct) ? null : pct);
      if (color) span.style.color = color;
    });
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // ==========================================================================
  // Shareable URL State (Query Parameters)
  // ==========================================================================

  function syncTabUI() {
    if (state.currentTab === 'regional') {
      elements.tabRegional.classList.add('active');
      elements.tabDwcs.classList.remove('active');
    } else {
      elements.tabDwcs.classList.add('active');
      elements.tabRegional.classList.remove('active');
    }
  }

  function syncStatusPillUI() {
    elements.statusPills.forEach(p => {
      p.classList.toggle('active', p.getAttribute('data-status') === state.selectedStatus);
    });
  }

  function normalizeStatusParam(rawStatus) {
    if (!rawStatus) return null;
    const val = rawStatus.trim().toLowerCase();
    if (val === 'all') return 'all';
    if (val === 'active') return 'active';
    if (val === 'champion' || val === 'champion_active') return 'champion_active';
    if (val === 'former_champion' || val === 'former_champion_released' || val === 'champion_inactive') return 'champion_inactive';
    if (val === 'released') return 'released';
    return null;
  }

  function normalizeSortParam(rawSort, tab) {
    if (!rawSort) return null;
    const lowered = rawSort.trim().toLowerCase();
    const match = VALID_SORT_COLUMNS.find(col => col.toLowerCase() === lowered);
    if (!match) return null;
    if (match === 'method' && tab !== 'dwcs') return 'wins';
    return match;
  }

  function applyUrlParams() {
    const params = new URLSearchParams(window.location.search);
    if (!params.toString()) return;

    const tabParam = (params.get('tab') || '').trim().toLowerCase();
    if (tabParam === 'dwcs') {
      state.currentTab = 'dwcs';
    } else if (tabParam === 'regional' || tabParam === 'regionals') {
      state.currentTab = 'regional';
    }
    syncTabUI();

    const promoParam = params.get('promo') ?? params.get('group') ?? params.get('season');
    if (promoParam !== null && promoParam.trim() !== '') {
      state.selectedGroup = promoParam.trim();
    }

    const statusParam = normalizeStatusParam(params.get('status'));
    if (statusParam) {
      state.selectedStatus = statusParam;
      syncStatusPillUI();
    }

    const searchParam = params.get('search') ?? params.get('q');
    if (searchParam !== null) {
      state.searchTerm = searchParam.trim();
      if (elements.searchInput) {
        elements.searchInput.value = state.searchTerm;
      }
    }

    const sortParam = normalizeSortParam(params.get('sort'), state.currentTab);
    if (sortParam) {
      state.sortColumn = sortParam;
    }

    const dirParam = (params.get('dir') || '').trim().toLowerCase();
    if (dirParam === 'asc' || dirParam === 'desc') {
      state.sortDirection = dirParam;
    }
  }

  function syncUrlState() {
    if (!window.history || typeof window.history.replaceState !== 'function') return;

    const params = new URLSearchParams();
    params.set('tab', state.currentTab === 'dwcs' ? 'dwcs' : 'regionals');

    if (state.selectedGroup && state.selectedGroup !== 'all') {
      params.set('promo', state.selectedGroup);
    }
    if (state.selectedStatus && state.selectedStatus !== 'all') {
      params.set('status', state.selectedStatus);
    }
    if (state.searchTerm) {
      params.set('search', state.searchTerm);
    }
    params.set('sort', state.sortColumn);
    params.set('dir', state.sortDirection);

    const query = params.toString();
    const newUrl = `${window.location.pathname}${query ? '?' + query : ''}${window.location.hash || ''}`;
    window.history.replaceState(null, '', newUrl);
  }

  // ==========================================================================
  // Contextual Chart Generator Modal & HTML5 Canvas Renderer
  // ==========================================================================

  const CHART_PRESET_LABELS = {
    min30wins: 'Min. 30 UFC Wins',
    min20fighters: 'Min. 20 Fighters',
    min10fighters: 'Min. 10 Fighters'
  };

  const chartState = {
    isOpen: false,
    mode: 'compare', // 'compare' | 'single'
    theme: 'editorial', // 'editorial' | 'amoled'
    sortBy: 'winPct', // 'winPct' | 'wins'
    filterActiveUfc: false,
    filterChampionsOnly: false,
    activePreset: null, // 'min30wins' | 'min20fighters' | 'min10fighters' | null
    selectedGroup: '',
    checkedGroups: new Set(),
    checkedFighters: new Set(),
    titleManuallyEdited: false
  };

  function hasActiveChartDataFilter() {
    return chartState.filterActiveUfc || chartState.filterChampionsOnly;
  }

  function getActiveChartFilterLabels() {
    const labels = [];
    if (chartState.filterActiveUfc) labels.push('Active UFC Only');
    if (chartState.filterChampionsOnly) labels.push('UFC Champions Only');
    if (chartState.mode === 'compare' && chartState.activePreset && CHART_PRESET_LABELS[chartState.activePreset]) {
      labels.push(CHART_PRESET_LABELS[chartState.activePreset]);
    }
    return labels;
  }

  function doesFighterMatchChartFilters(fighter) {
    const st = fighter.status;
    if (chartState.filterActiveUfc) {
      const isActive = st === 'active' || st === 'champion_active' || st === 'champion';
      if (!isActive) return false;
    }
    if (chartState.filterChampionsOnly) {
      const isChampion = st === 'champion_active' || st === 'champion' || st === 'champion_inactive' || st === 'former_champion_released';
      if (!isChampion) return false;
    }
    return true;
  }

  function renderChartTriggerButtons() {
    if (!elements.chartPrimaryBtn || !elements.chartSecondaryBtn) return;

    const isDwcs = state.currentTab === 'dwcs';
    if (state.selectedGroup === 'all') {
      const label = isDwcs ? '📊 Compare Seasons' : '📊 Compare Promotions';
      elements.chartPrimaryBtn.textContent = label;
      elements.chartPrimaryBtn.title = label;
      elements.chartPrimaryBtn.dataset.openMode = 'compare';
      elements.chartSecondaryBtn.classList.add('hidden');
    } else {
      const label = `📊 Chart ${state.selectedGroup}`;
      elements.chartPrimaryBtn.textContent = label;
      elements.chartPrimaryBtn.title = label;
      elements.chartPrimaryBtn.dataset.openMode = 'single';
      elements.chartSecondaryBtn.classList.remove('hidden');
    }
  }

  function parseWinPctNumber(val, wins, losses, draws) {
    if (val !== null && val !== undefined && val !== '') {
      const parsed = parseFloat(String(val).replace('%', '').replace(',', '.').trim());
      if (!isNaN(parsed)) return parsed;
    }
    const total = wins + losses + draws;
    return total > 0 ? (wins / total) * 100 : null;
  }

  function getSortedGroupNames(tab) {
    const isDwcs = tab === 'dwcs';
    const catData = state.data[tab] || { fighters: [], groupStats: {} };
    const groupsSet = new Set(Object.keys(catData.groupStats || {}));
    (catData.fighters || []).forEach(f => {
      if (f.group) groupsSet.add(f.group);
    });
    const groups = Array.from(groupsSet);

    if (isDwcs) {
      groups.sort((a, b) => {
        const numA = parseInt(a.replace(/\D/g, ''), 10) || 999;
        const numB = parseInt(b.replace(/\D/g, ''), 10) || 999;
        if (numA !== numB) return numA - numB;
        return a.localeCompare(b);
      });
    } else {
      groups.sort((a, b) => a.localeCompare(b));
    }
    return groups;
  }

  function getCompareGroupItems() {
    const catData = state.data[state.currentTab] || { fighters: [], groupStats: {} };
    const hasFilter = hasActiveChartDataFilter();
    const fighters = (catData.fighters || []).filter(doesFighterMatchChartFilters);
    const groupStats = catData.groupStats || {};
    const groupNames = getSortedGroupNames(state.currentTab);

    const fightersByGroup = {};
    fighters.forEach(f => {
      if (!f.group) return;
      if (!fightersByGroup[f.group]) fightersByGroup[f.group] = [];
      fightersByGroup[f.group].push(f);
    });

    let items = groupNames.map(name => {
      const groupFighters = fightersByGroup[name] || [];
      const gs = !hasFilter ? groupStats[name] : null;
      let wins = 0;
      let losses = 0;
      let draws = 0;
      let nc = 0;
      let winPct = null;

      if (gs) {
        wins = Number(gs.wins) || 0;
        losses = Number(gs.losses) || 0;
        draws = Number(gs.draws) || 0;
        nc = Number(gs.nc) || 0;
        winPct = parseWinPctNumber(gs.winPct, wins, losses, draws);
      } else {
        groupFighters.forEach(f => {
          wins += f.wins;
          losses += f.losses;
          draws += f.draws;
          nc += f.nc;
        });
        winPct = parseWinPctNumber(null, wins, losses, draws);
      }

      return {
        name,
        wins,
        losses,
        draws,
        nc,
        fighterCount: groupFighters.length,
        winPct
      };
    });

    if (hasFilter) {
      items = items.filter(item => item.fighterCount > 0);
    }

    items.sort((a, b) => {
      if (chartState.sortBy === 'wins') {
        if (b.wins !== a.wins) return b.wins - a.wins;
        const pctA = a.winPct ?? -1;
        const pctB = b.winPct ?? -1;
        if (pctB !== pctA) return pctB - pctA;
      } else {
        const pctA = a.winPct ?? -1;
        const pctB = b.winPct ?? -1;
        if (pctB !== pctA) return pctB - pctA;
        if (b.wins !== a.wins) return b.wins - a.wins;
      }
      return a.name.localeCompare(b.name);
    });

    return items;
  }

  function getSingleGroupFighters(groupName) {
    const catData = state.data[state.currentTab] || { fighters: [] };
    const list = [];
    (catData.fighters || []).forEach((f, idx) => {
      if (f.group === groupName && doesFighterMatchChartFilters(f)) {
        list.push({
          ...f,
          key: `${idx}::${f.name}`,
          isChampion: f.status === 'champion_active' || f.status === 'champion' || f.status === 'champion_inactive' || f.status === 'former_champion_released'
        });
      }
    });

    list.sort((a, b) => {
      if (chartState.sortBy === 'wins') {
        if (b.wins !== a.wins) return b.wins - a.wins;
        const pctA = a.winRate ?? -1;
        const pctB = b.winRate ?? -1;
        if (pctB !== pctA) return pctB - pctA;
      } else {
        const pctA = a.winRate ?? -1;
        const pctB = b.winRate ?? -1;
        if (pctB !== pctA) return pctB - pctA;
        if (b.wins !== a.wins) return b.wins - a.wins;
      }
      return a.name.localeCompare(b.name);
    });

    return list;
  }

  function getDefaultChartTitle() {
    const isDwcs = state.currentTab === 'dwcs';
    let baseTitle = '';
    if (chartState.mode === 'compare') {
      baseTitle = isDwcs
        ? 'DWCS Contract Winners — UFC Performance by Season'
        : 'Regional Champions — UFC Performance by Promotion';
    } else {
      const groupName = chartState.selectedGroup || (isDwcs ? 'DWCS Season' : 'Promotion');
      baseTitle = isDwcs
        ? `DWCS ${groupName} — Fighter UFC Records`
        : `${groupName} Champions — Fighter UFC Records`;
    }
    const filterLabels = getActiveChartFilterLabels();
    return filterLabels.length > 0 ? `${baseTitle} — ${filterLabels.join(' · ')}` : baseTitle;
  }

  function populateChartGroupSelect() {
    if (!elements.chartGroupSelect) return;
    const groups = getSortedGroupNames(state.currentTab);
    elements.chartGroupSelect.innerHTML = '';

    groups.forEach(g => {
      const opt = document.createElement('option');
      opt.value = g;
      opt.textContent = g;
      elements.chartGroupSelect.appendChild(opt);
    });

    if (!chartState.selectedGroup || !groups.includes(chartState.selectedGroup)) {
      chartState.selectedGroup = (state.selectedGroup !== 'all' && groups.includes(state.selectedGroup))
        ? state.selectedGroup
        : (groups[0] || '');
    }
    elements.chartGroupSelect.value = chartState.selectedGroup;
  }

  function resetChartChecksForCurrentMode() {
    if (chartState.mode === 'compare') {
      const items = getCompareGroupItems();
      chartState.checkedGroups = new Set(items.map(i => i.name));
    } else {
      const fighters = getSingleGroupFighters(chartState.selectedGroup);
      chartState.checkedFighters = new Set(fighters.map(f => f.key));
    }
  }

  function updateChartModalChrome() {
    const isDwcs = state.currentTab === 'dwcs';
    const isCompare = chartState.mode === 'compare';

    if (elements.chartModeCompare) {
      elements.chartModeCompare.textContent = isDwcs ? 'Compare Seasons' : 'Compare Promotions';
      elements.chartModeCompare.classList.toggle('active', isCompare);
      elements.chartModeCompare.setAttribute('aria-selected', isCompare ? 'true' : 'false');
    }

    if (elements.chartModeSingle) {
      elements.chartModeSingle.textContent = isDwcs ? 'Single Season Fighters' : 'Single Promotion Fighters';
      elements.chartModeSingle.classList.toggle('active', !isCompare);
      elements.chartModeSingle.setAttribute('aria-selected', !isCompare ? 'true' : 'false');
    }

    if (elements.chartGroupField) {
      elements.chartGroupField.classList.toggle('hidden', isCompare);
    }
    if (elements.chartGroupSelectLabel) {
      elements.chartGroupSelectLabel.textContent = isDwcs ? 'Season' : 'Promotion';
    }
    if (elements.chartPresets) {
      elements.chartPresets.classList.toggle('hidden', !isCompare);
    }

    elements.chartThemeBtns.forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-chart-theme') === chartState.theme);
    });
    elements.chartSortBtns.forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-chart-sort') === chartState.sortBy);
    });
    if (elements.chartFilterBtns) {
      elements.chartFilterBtns.forEach(btn => {
        const filterKey = btn.getAttribute('data-chart-filter');
        const isActive = filterKey === 'activeUfc'
          ? chartState.filterActiveUfc
          : (filterKey === 'championsOnly' ? chartState.filterChampionsOnly : false);
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
    }
    if (elements.chartPresetBtns) {
      elements.chartPresetBtns.forEach(btn => {
        const isActive = chartState.mode === 'compare' && btn.getAttribute('data-preset') === chartState.activePreset;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
    }

    if (!chartState.titleManuallyEdited && elements.chartTitleInput) {
      elements.chartTitleInput.value = getDefaultChartTitle();
    }
  }

  function renderChartChecklist() {
    if (!elements.chartChecklist) return;
    const isCompare = chartState.mode === 'compare';
    const isDwcs = state.currentTab === 'dwcs';

    elements.chartChecklist.innerHTML = '';
    const fragment = document.createDocumentFragment();

    let totalItems = 0;
    let selectedItems = 0;

    if (isCompare) {
      const items = getCompareGroupItems();
      totalItems = items.length;
      items.forEach(item => {
        const checked = chartState.checkedGroups.has(item.name);
        if (checked) selectedItems++;

        const label = document.createElement('label');
        label.className = 'chart-check-item';

        const left = document.createElement('span');
        left.className = 'chart-check-left';

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = checked;
        cb.dataset.itemKey = item.name;

        const nameSpan = document.createElement('span');
        nameSpan.className = 'chart-check-name';
        nameSpan.textContent = item.name;

        left.appendChild(cb);
        left.appendChild(nameSpan);

        const meta = document.createElement('span');
        meta.className = 'chart-check-meta';
        const pctStr = item.winPct !== null ? `${item.winPct.toFixed(1)}%` : '—';
        meta.textContent = `${item.wins}W · ${item.fighterCount}F · ${pctStr}`;

        label.appendChild(left);
        label.appendChild(meta);
        fragment.appendChild(label);
      });
    } else {
      const fighters = getSingleGroupFighters(chartState.selectedGroup);
      totalItems = fighters.length;
      fighters.forEach(f => {
        const checked = chartState.checkedFighters.has(f.key);
        if (checked) selectedItems++;

        const label = document.createElement('label');
        label.className = 'chart-check-item';

        const left = document.createElement('span');
        left.className = 'chart-check-left';

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = checked;
        cb.dataset.itemKey = f.key;

        const nameSpan = document.createElement('span');
        nameSpan.className = 'chart-check-name';
        nameSpan.textContent = f.isChampion ? `🏆 ${f.name}` : f.name;

        left.appendChild(cb);
        left.appendChild(nameSpan);

        const meta = document.createElement('span');
        meta.className = 'chart-check-meta';
        const pctStr = f.winRate !== null ? `${f.winRate.toFixed(1)}%` : '—';
        meta.textContent = `${f.wins}-${f.losses}-${f.draws} · ${pctStr}`;

        label.appendChild(left);
        label.appendChild(meta);
        fragment.appendChild(label);
      });
    }

    elements.chartChecklist.appendChild(fragment);

    if (elements.chartChecklistLabel) {
      const titleText = isCompare
        ? (isDwcs ? 'Select Seasons' : 'Select Promotions')
        : 'Select Fighters';
      elements.chartChecklistLabel.innerHTML = `${titleText} <span class="chart-selected-badge" id="chart-selected-count">${selectedItems}/${totalItems}</span>`;
    }
  }

  function openChartModal(mode) {
    if (!elements.chartModal) return;

    chartState.isOpen = true;
    chartState.mode = mode || (state.selectedGroup !== 'all' ? 'single' : 'compare');
    chartState.activePreset = null;
    chartState.titleManuallyEdited = false;

    const groups = getSortedGroupNames(state.currentTab);
    if (state.selectedGroup !== 'all' && groups.includes(state.selectedGroup)) {
      chartState.selectedGroup = state.selectedGroup;
    } else {
      chartState.selectedGroup = groups[0] || '';
    }

    populateChartGroupSelect();
    resetChartChecksForCurrentMode();
    updateChartModalChrome();
    renderChartChecklist();
    renderChartCanvas();

    elements.chartModal.classList.remove('hidden');
    document.body.classList.add('modal-open');
  }

  function closeChartModal() {
    if (!elements.chartModal) return;
    chartState.isOpen = false;
    elements.chartModal.classList.add('hidden');
    document.body.classList.remove('modal-open');
  }

  function setChartMode(mode) {
    if (chartState.mode === mode) return;
    chartState.mode = mode;
    chartState.activePreset = null;
    chartState.titleManuallyEdited = false;
    populateChartGroupSelect();
    resetChartChecksForCurrentMode();
    updateChartModalChrome();
    renderChartChecklist();
    renderChartCanvas();
  }

  function applyChartPreset(preset) {
    if (chartState.mode !== 'compare') return;
    const items = getCompareGroupItems();
    const nextSet = new Set();

    items.forEach(item => {
      if (preset === 'min30wins' && item.wins >= 30) {
        nextSet.add(item.name);
      } else if (preset === 'min20fighters' && item.fighterCount >= 20) {
        nextSet.add(item.name);
      } else if (preset === 'min10fighters' && item.fighterCount >= 10) {
        nextSet.add(item.name);
      }
    });

    chartState.activePreset = preset;
    chartState.checkedGroups = nextSet;
    updateChartModalChrome();
    renderChartChecklist();
    renderChartCanvas();
  }

  function formatChartFooterDate(isoString) {
    try {
      const date = isoString ? new Date(isoString) : new Date();
      if (isNaN(date.getTime())) return new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch (e) {
      return new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
  }

  function drawRoundedRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function wrapCanvasText(ctx, text, maxWidth) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    if (words.length === 0) return [''];
    const lines = [];
    let current = words[0];

    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
    return lines;
  }

  function truncateCanvasText(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let trimmed = text;
    while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
      trimmed = trimmed.slice(0, -1);
    }
    return `${trimmed}…`;
  }

  function drawTrackedText(ctx, text, x, y, letterSpacing) {
    let cursorX = x;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      ctx.fillText(ch, cursorX, y);
      cursorX += ctx.measureText(ch).width + letterSpacing;
    }
  }

  function renderChartCanvas() {
    const canvas = elements.chartCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isCompare = chartState.mode === 'compare';
    const isDwcs = state.currentTab === 'dwcs';
    const isEditorial = chartState.theme === 'editorial';

    let rows = [];
    if (isCompare) {
      rows = getCompareGroupItems().filter(item => chartState.checkedGroups.has(item.name));
    } else {
      rows = getSingleGroupFighters(chartState.selectedGroup)
        .filter(f => chartState.checkedFighters.has(f.key))
        .map(f => ({
          name: f.isChampion ? `🏆 ${f.name}` : f.name,
          wins: f.wins,
          losses: f.losses,
          draws: f.draws,
          nc: f.nc,
          winPct: f.winRate
        }));
    }

    if (rows.length === 0) {
      canvas.classList.add('hidden');
      if (elements.chartPreviewEmpty) elements.chartPreviewEmpty.classList.remove('hidden');
      if (elements.chartDownloadBtn) elements.chartDownloadBtn.disabled = true;
      if (elements.chartDimensionsHint) elements.chartDimensionsHint.textContent = '';
      return;
    }

    canvas.classList.remove('hidden');
    if (elements.chartPreviewEmpty) elements.chartPreviewEmpty.classList.add('hidden');
    if (elements.chartDownloadBtn) elements.chartDownloadBtn.disabled = false;

    const palette = isEditorial
      ? {
          bg: '#ffffff',
          accentBar: '#18181b',
          eyebrow: '#71717a',
          title: '#09090b',
          subtitle: '#71717a',
          headerText: '#71717a',
          headerBorder: '#e4e4e7',
          rankText: '#a1a1aa',
          nameText: '#18181b',
          rowSubText: '#71717a',
          rowAltBg: '#fafafa',
          pillBg: '#f4f4f5',
          pillBorder: '#e4e4e7',
          pillText: '#18181b',
          trackBg: '#f4f4f5',
          barFill: '#27272a',
          pctTextInside: '#ffffff',
          pctTextOutside: '#18181b',
          footerDivider: '#e4e4e7',
          footerText: '#71717a'
        }
      : {
          bg: '#000000',
          accentBar: '#e4e4e7',
          eyebrow: '#71717a',
          title: '#fafafa',
          subtitle: '#71717a',
          headerText: '#71717a',
          headerBorder: '#27272a',
          rankText: '#52525b',
          nameText: '#f4f4f5',
          rowSubText: '#71717a',
          rowAltBg: '#0a0a0a',
          pillBg: '#141414',
          pillBorder: '#27272a',
          pillText: '#f4f4f5',
          trackBg: '#18181b',
          barFill: '#e4e4e7',
          pctTextInside: '#09090b',
          pctTextOutside: '#e4e4e7',
          footerDivider: '#27272a',
          footerText: '#71717a'
        };

    const fontStack = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
    const scale = 2;
    const width = 860;
    const padX = 36;
    const accentBarHeight = 4;
    const eyebrowTop = 22;
    const eyebrowHeight = 20;
    const titleTop = eyebrowTop + eyebrowHeight;
    const rowHeight = 38;
    const colHeaderHeight = 30;
    const bottomFooterHeight = 48;

    const rawTitle = (elements.chartTitleInput && elements.chartTitleInput.value.trim()) || getDefaultChartTitle();
    ctx.font = `800 22px ${fontStack}`;
    const titleLines = wrapCanvasText(ctx, rawTitle, width - padX * 2);
    const titleLineHeight = 28;
    const titleBlockHeight = titleLines.length * titleLineHeight;

    const sortLabel = chartState.sortBy === 'wins' ? 'UFC Wins' : 'UFC Win %';
    const filterLabels = getActiveChartFilterLabels();
    const subtitleParts = isCompare
      ? [
          isDwcs ? 'Contender Series' : 'Regional Champions',
          ...filterLabels,
          `${rows.length} ${isDwcs ? 'Seasons' : 'Organizations'}`,
          `Sorted by ${sortLabel}`
        ]
      : [
          `${rows.length} ${rows.length === 1 ? 'Fighter' : 'Fighters'}`,
          ...filterLabels,
          `Sorted by ${sortLabel}`
        ];
    const subtitleText = subtitleParts.join(' · ');
    const subtitleBlockHeight = 26;

    const topHeaderHeight = titleTop + titleBlockHeight + subtitleBlockHeight + colHeaderHeight;
    const totalHeight = topHeaderHeight + (rows.length * rowHeight) + bottomFooterHeight;

    canvas.width = width * scale;
    canvas.height = totalHeight * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    if (elements.chartDimensionsHint) {
      elements.chartDimensionsHint.textContent = `${canvas.width} × ${canvas.height} px`;
    }

    // Background
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, totalHeight);

    // Top 4px Accent Bar
    ctx.fillStyle = palette.accentBar;
    ctx.fillRect(0, 0, width, accentBarHeight);

    // Eyebrow Header
    ctx.fillStyle = palette.eyebrow;
    ctx.font = `700 11px ${fontStack}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawTrackedText(ctx, 'UFC PERFORMANCE TRACKER', padX, eyebrowTop, 1.8);

    // Title
    ctx.fillStyle = palette.title;
    ctx.font = `800 22px ${fontStack}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, padX, titleTop + idx * titleLineHeight);
    });

    // Subtitle
    ctx.fillStyle = palette.subtitle;
    ctx.font = `500 13px ${fontStack}`;
    ctx.fillText(subtitleText, padX, titleTop + titleBlockHeight + 4);

    // Column geometry (left to right: Rank | Name | Metric Pill | Win % Bar)
    const rankX = padX;
    const rankWidth = 28;
    const nameX = rankX + rankWidth + 8;

    const nameHeader = isCompare ? (isDwcs ? 'DWCS Season' : 'Organization') : 'Fighter';
    ctx.font = `${isCompare ? '700' : '600'} 13.5px ${fontStack}`;
    let maxLabelWidth = ctx.measureText(nameHeader).width;
    rows.forEach(r => {
      const w = ctx.measureText(r.name).width;
      if (w > maxLabelWidth) maxLabelWidth = w;
    });
    const nameW = Math.min(255, Math.max(170, Math.ceil(maxLabelWidth + 10)));
    const colGap = 16;
    const pillColX = nameX + nameW + colGap;
    const pillColW = isCompare ? 84 : 128;
    const barX = pillColX + pillColW + colGap;
    const barMaxW = Math.max(180, (width - padX) - barX);

    // Column Headers
    const headerY = titleTop + titleBlockHeight + subtitleBlockHeight;
    const headerCenterY = headerY + colHeaderHeight / 2;

    ctx.fillStyle = palette.headerText;
    ctx.font = `700 11px ${fontStack}`;
    ctx.textBaseline = 'middle';

    ctx.textAlign = 'left';
    ctx.fillText('#', rankX, headerCenterY);
    ctx.fillText(nameHeader.toUpperCase(), nameX, headerCenterY);

    ctx.textAlign = 'center';
    ctx.fillText(isCompare ? 'UFC WINS' : 'UFC RECORD', pillColX + pillColW / 2, headerCenterY);

    ctx.textAlign = 'left';
    ctx.fillText('UFC WIN %', barX, headerCenterY);

    ctx.strokeStyle = palette.headerBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, topHeaderHeight);
    ctx.lineTo(width - padX, topHeaderHeight);
    ctx.stroke();

    // Render Rows
    rows.forEach((row, idx) => {
      const rowY = topHeaderHeight + idx * rowHeight;
      const rowCenterY = rowY + rowHeight / 2;

      // Subtle zebra row shading
      if (idx % 2 === 1) {
        ctx.fillStyle = palette.rowAltBg;
        ctx.fillRect(padX - 6, rowY, (width - padX * 2) + 12, rowHeight);
      }

      // Column 1: Two-digit zero-padded Rank
      const rankStr = String(idx + 1).padStart(2, '0');
      ctx.fillStyle = palette.rankText;
      ctx.font = `600 12px ${fontStack}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(rankStr, rankX, rowCenterY);

      // Column 2: Left-aligned Name with ellipsis
      ctx.fillStyle = palette.nameText;
      ctx.font = `${isCompare ? '700' : '600'} 13.5px ${fontStack}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const displayName = truncateCanvasText(ctx, row.name, nameW);
      ctx.fillText(displayName, nameX, rowCenterY);

      // Column 3: Metric Pill
      const pillX = pillColX + 2;
      const pillY = rowY + 6;
      const pillW = pillColW - 4;
      const pillH = rowHeight - 12;

      ctx.fillStyle = palette.pillBg;
      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 6);
      ctx.fill();

      ctx.strokeStyle = palette.pillBorder;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = palette.pillText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (isCompare) {
        ctx.font = `700 13px ${fontStack}`;
        ctx.fillText(String(row.wins), pillColX + pillColW / 2, rowCenterY);
      } else {
        const hasNc = row.nc > 0;
        const recordStr = hasNc
          ? `${row.wins}-${row.losses}-${row.draws} (${row.nc} NC)`
          : `${row.wins}-${row.losses}-${row.draws}`;
        ctx.font = `700 ${hasNc ? '11px' : '12.5px'} ${fontStack}`;
        ctx.fillText(recordStr, pillColX + pillColW / 2, rowCenterY);
      }

      // Column 4: Rounded UFC Win % Bar with Inside/Outside Label
      const barH = 22;
      const barY = rowCenterY - barH / 2;

      ctx.fillStyle = palette.trackBg;
      drawRoundedRect(ctx, barX, barY, barMaxW, barH, 6);
      ctx.fill();

      if (row.winPct !== null && !isNaN(row.winPct)) {
        const clampedPct = Math.max(0, Math.min(100, row.winPct));
        const fillW = (clampedPct / 100) * barMaxW;
        const drawnFillW = fillW > 0 ? Math.max(6, fillW) : 0;

        if (drawnFillW > 0) {
          ctx.fillStyle = palette.barFill;
          drawRoundedRect(ctx, barX, barY, drawnFillW, barH, 6);
          ctx.fill();
        }

        const pctLabel = `${row.winPct.toFixed(1)}%`;
        ctx.font = `700 12px ${fontStack}`;
        ctx.textBaseline = 'middle';

        if (clampedPct >= 22) {
          ctx.fillStyle = palette.pctTextInside;
          ctx.textAlign = 'right';
          ctx.fillText(pctLabel, barX + drawnFillW - 8, rowCenterY);
        } else {
          ctx.fillStyle = palette.pctTextOutside;
          ctx.textAlign = 'left';
          ctx.fillText(pctLabel, barX + drawnFillW + 8, rowCenterY);
        }
      } else {
        ctx.fillStyle = palette.rowSubText;
        ctx.font = `600 12px ${fontStack}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('—', barX + 8, rowCenterY);
      }
    });

    // Footer Divider + Attribution Line
    const footerStartY = topHeaderHeight + rows.length * rowHeight;
    ctx.strokeStyle = palette.footerDivider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, footerStartY + 14);
    ctx.lineTo(width - padX, footerStartY + 14);
    ctx.stroke();

    const formattedDate = formatChartFooterDate(state.updatedAt);
    const footerText = `Data collected by: @phre  ||  phre2.github.io/dwcs-regional-tracker  ||  Data as of ${formattedDate}`;
    ctx.fillStyle = palette.footerText;
    ctx.font = `italic 11.5px ${fontStack}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(footerText, padX, footerStartY + 32);
  }

  function downloadChartPng() {
    const canvas = elements.chartCanvas;
    if (!canvas || canvas.classList.contains('hidden')) return;

    const slugSource = chartState.mode === 'compare'
      ? (state.currentTab === 'dwcs' ? 'dwcs-seasons' : 'regional-promotions')
      : (chartState.selectedGroup || 'fighters');
    const slug = slugSource.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const filename = `ufc-tracker-${slug || 'chart'}.png`;

    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }, 'image/png');
    } else {
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }

  // ==========================================================================
  // Contributors & Community Footer
  // ==========================================================================

  function isSafeHttpUrl(url) {
    return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
  }

  function renderFooter() {
    if (elements.footerCredits) {
      let html = 'Data collected &amp; maintained by <a href="https://x.com/phre" target="_blank" rel="noopener noreferrer" class="footer-link">@phre</a>';

      if (Array.isArray(CONTRIBUTORS) && CONTRIBUTORS.length > 0) {
        const validContributors = CONTRIBUTORS
          .filter(c => c && typeof c.handle === 'string' && c.handle.trim() !== '')
          .map(c => {
            const handle = escapeHtml(c.handle.trim());
            if (isSafeHttpUrl(c.url)) {
              return `<a href="${escapeHtml(c.url.trim())}" target="_blank" rel="noopener noreferrer" class="footer-link">${handle}</a>`;
            }
            return `<span>${handle}</span>`;
          });

        if (validContributors.length > 0) {
          html += ` &middot; Contributors: ${validContributors.join(', ')}`;
        }
      }

      elements.footerCredits.innerHTML = html;
    }

    if (elements.communitySheetLink && isSafeHttpUrl(COMMUNITY_SHEET_URL)) {
      elements.communitySheetLink.href = COMMUNITY_SHEET_URL.trim();
    }
  }

  // ==========================================================================
  // Event Listeners & User Interactions
  // ==========================================================================

  function initEventListeners() {
    // Tab switching
    elements.tabRegional.addEventListener('click', () => switchTab('regional'));
    elements.tabDwcs.addEventListener('click', () => switchTab('dwcs'));

    // Search Input
    elements.searchInput.addEventListener('input', (e) => {
      state.searchTerm = e.target.value.trim();
      render();
      syncUrlState();
    });

    // Clear Search Button
    elements.searchClear.addEventListener('click', () => {
      state.searchTerm = '';
      elements.searchInput.value = '';
      elements.searchInput.focus();
      render();
      syncUrlState();
    });

    // Clickable Promotion / Season names inside table rows
    elements.tableBody.addEventListener('click', (e) => {
      const groupBtn = e.target.closest('.group-link');
      if (!groupBtn) return;
      const groupName = groupBtn.getAttribute('data-group');
      if (!groupName) return;
      selectGroup(groupName);
      scrollToTableTopIfNeeded();
    });

    // Custom Group Dropdown Interactions
    elements.groupSelectTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleDropdown();
    });

    elements.groupSelectMenu.addEventListener('click', (e) => {
      const option = e.target.closest('.custom-select-option');
      if (!option) return;
      const value = option.getAttribute('data-value');
      selectGroup(value);
      closeDropdown();
      elements.groupSelectTrigger.focus();
    });

    // Keyboard navigation for custom dropdown
    elements.groupSelectTrigger.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!isDropdownOpen()) {
          openDropdown();
        }
        const targetOption = elements.groupSelectMenu.querySelector('.custom-select-option.selected') ||
          elements.groupSelectMenu.querySelector('.custom-select-option');
        if (targetOption) targetOption.focus();
      }
    });

    elements.groupSelectMenu.addEventListener('keydown', (e) => {
      const options = Array.from(elements.groupSelectMenu.querySelectorAll('.custom-select-option'));
      const activeIndex = options.indexOf(document.activeElement);

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = options[(activeIndex + 1) % options.length];
        if (next) next.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prev = options[(activeIndex - 1 + options.length) % options.length];
        if (prev) prev.focus();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (document.activeElement && document.activeElement.classList.contains('custom-select-option')) {
          const value = document.activeElement.getAttribute('data-value');
          selectGroup(value);
          closeDropdown();
          elements.groupSelectTrigger.focus();
        }
      }
    });

    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
      if (elements.groupDropdown && !elements.groupDropdown.contains(e.target)) {
        closeDropdown();
      }
    });

    // Close dropdown or chart modal on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (chartState.isOpen) {
          closeChartModal();
        } else if (isDropdownOpen()) {
          closeDropdown();
          elements.groupSelectTrigger.focus();
        }
      }
    });

    // Status Pills
    elements.statusPills.forEach(pill => {
      pill.addEventListener('click', () => {
        elements.statusPills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        state.selectedStatus = pill.getAttribute('data-status');
        render();
        syncUrlState();
      });
    });

    // Reset Filters Buttons
    elements.resetFiltersBtn.addEventListener('click', resetFilters);
    elements.emptyResetBtn.addEventListener('click', resetFilters);

    // Table Header Sorting
    elements.thHeaders.forEach(th => {
      th.addEventListener('click', () => {
        const col = th.getAttribute('data-col');
        if (state.sortColumn === col) {
          // Toggle direction
          state.sortDirection = state.sortDirection === 'asc' ? 'desc' : 'asc';
        } else {
          state.sortColumn = col;
          // Set smart default direction: descending for stats/wins, ascending for names/strings/status
          state.sortDirection = (col === 'wins' || col === 'losses' || col === 'winRate' || col === 'draws' || col === 'nc') ? 'desc' : 'asc';
        }
        render();
        syncUrlState();
      });
    });

    // Chart Modal Triggers & Controls
    if (elements.chartPrimaryBtn) {
      elements.chartPrimaryBtn.addEventListener('click', () => {
        const mode = elements.chartPrimaryBtn.dataset.openMode || 'compare';
        openChartModal(mode);
      });
    }

    if (elements.chartSecondaryBtn) {
      elements.chartSecondaryBtn.addEventListener('click', () => {
        openChartModal('compare');
      });
    }

    if (elements.chartModalClose) {
      elements.chartModalClose.addEventListener('click', closeChartModal);
    }

    if (elements.chartModal) {
      elements.chartModal.addEventListener('click', (e) => {
        if (e.target === elements.chartModal) {
          closeChartModal();
        }
      });
    }

    if (elements.chartModeCompare) {
      elements.chartModeCompare.addEventListener('click', () => setChartMode('compare'));
    }

    if (elements.chartModeSingle) {
      elements.chartModeSingle.addEventListener('click', () => setChartMode('single'));
    }

    if (elements.chartTitleInput) {
      elements.chartTitleInput.addEventListener('input', () => {
        chartState.titleManuallyEdited = true;
        renderChartCanvas();
      });
    }

    if (elements.chartGroupSelect) {
      elements.chartGroupSelect.addEventListener('change', (e) => {
        chartState.selectedGroup = e.target.value;
        chartState.titleManuallyEdited = false;
        resetChartChecksForCurrentMode();
        updateChartModalChrome();
        renderChartChecklist();
        renderChartCanvas();
      });
    }

    elements.chartThemeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        chartState.theme = btn.getAttribute('data-chart-theme') || 'editorial';
        updateChartModalChrome();
        renderChartCanvas();
      });
    });

    elements.chartSortBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        chartState.sortBy = btn.getAttribute('data-chart-sort') || 'winPct';
        updateChartModalChrome();
        renderChartChecklist();
        renderChartCanvas();
      });
    });

    if (elements.chartFilterBtns) {
      elements.chartFilterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          const filterKey = btn.getAttribute('data-chart-filter');
          if (filterKey === 'activeUfc') {
            chartState.filterActiveUfc = !chartState.filterActiveUfc;
          } else if (filterKey === 'championsOnly') {
            chartState.filterChampionsOnly = !chartState.filterChampionsOnly;
          } else {
            return;
          }

          if (chartState.mode === 'compare') {
            if (chartState.activePreset) {
              applyChartPreset(chartState.activePreset);
              return;
            }
            const validNames = new Set(getCompareGroupItems().map(i => i.name));
            chartState.checkedGroups = new Set(
              Array.from(chartState.checkedGroups).filter(name => validNames.has(name))
            );
          } else {
            const validKeys = new Set(getSingleGroupFighters(chartState.selectedGroup).map(f => f.key));
            chartState.checkedFighters = new Set(
              Array.from(chartState.checkedFighters).filter(key => validKeys.has(key))
            );
          }

          updateChartModalChrome();
          renderChartChecklist();
          renderChartCanvas();
        });
      });
    }

    if (elements.chartSelectAll) {
      elements.chartSelectAll.addEventListener('click', () => {
        chartState.activePreset = null;
        resetChartChecksForCurrentMode();
        updateChartModalChrome();
        renderChartChecklist();
        renderChartCanvas();
      });
    }

    if (elements.chartDeselectAll) {
      elements.chartDeselectAll.addEventListener('click', () => {
        chartState.activePreset = null;
        if (chartState.mode === 'compare') {
          chartState.checkedGroups.clear();
        } else {
          chartState.checkedFighters.clear();
        }
        updateChartModalChrome();
        renderChartChecklist();
        renderChartCanvas();
      });
    }

    elements.chartPresetBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        applyChartPreset(btn.getAttribute('data-preset'));
      });
    });

    if (elements.chartChecklist) {
      elements.chartChecklist.addEventListener('change', (e) => {
        const cb = e.target;
        if (!cb || cb.type !== 'checkbox') return;
        const key = cb.dataset.itemKey;
        if (!key) return;
        chartState.activePreset = null;
        const targetSet = chartState.mode === 'compare' ? chartState.checkedGroups : chartState.checkedFighters;
        if (cb.checked) {
          targetSet.add(key);
        } else {
          targetSet.delete(key);
        }
        updateChartModalChrome();
        renderChartChecklist();
        renderChartCanvas();
      });
    }

    if (elements.chartDownloadBtn) {
      elements.chartDownloadBtn.addEventListener('click', downloadChartPng);
    }

    // Retry Button
    elements.retryBtn.addEventListener('click', fetchData);
  }

  function switchTab(tabName) {
    if (state.currentTab === tabName) return;

    closeDropdown();
    state.currentTab = tabName;
    chartState.activePreset = null;
    syncTabUI();

    // Reset group selection for the new tab
    state.selectedGroup = 'all';
    if (tabName !== 'dwcs' && state.sortColumn === 'method') {
      state.sortColumn = 'wins';
      state.sortDirection = 'desc';
    }
    populateGroupDropdown();

    // Re-render & sync URL
    render();
    syncUrlState();
  }

  function resetFilters() {
    closeDropdown();
    state.searchTerm = '';
    state.selectedGroup = 'all';
    state.selectedStatus = 'all';

    elements.searchInput.value = '';
    updateDropdownSelectionUI();
    syncStatusPillUI();

    render();
    syncUrlState();
  }

  // ==========================================================================
  // Application Bootstrapping
  // ==========================================================================

  function init() {
    initElements();
    initTheme();
    renderFooter();
    initEventListeners();
    fetchData();
  }

  // Run on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
