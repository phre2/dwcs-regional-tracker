/**
 * Regional Champions & DWCS Record Tracker
 * Modern Interactive Web Application
 */

(function () {
  'use strict';

  // API Endpoint
  const DATA_API_URL = 'https://script.google.com/macros/s/AKfycbx5G9K9ymNO27q7GolyO4nen8QoDkYV9RMUHjbPz4EJ0TToJyVpwQnQSdar-gqgLnMa/exec';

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
    elements.currentYear = document.getElementById('current-year');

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

    // 5. Update Filter Summary Bar & Reset Button
    renderFilterSummary(filteredFighters.length, allTabFighters.length);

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

      tr.innerHTML = `
        <td class="col-name">
          <div class="fighter-name-cell">
            <span class="fighter-name">${escapeHtml(fighter.name)}</span>
          </div>
        </td>
        <td class="col-group">${escapeHtml(fighter.group || '—')}</td>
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
    });

    // Clear Search Button
    elements.searchClear.addEventListener('click', () => {
      state.searchTerm = '';
      elements.searchInput.value = '';
      elements.searchInput.focus();
      render();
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

    // Close dropdown on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isDropdownOpen()) {
        closeDropdown();
        elements.groupSelectTrigger.focus();
      }
    });

    // Status Pills
    elements.statusPills.forEach(pill => {
      pill.addEventListener('click', () => {
        elements.statusPills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        state.selectedStatus = pill.getAttribute('data-status');
        render();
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
      });
    });

    // Retry Button
    elements.retryBtn.addEventListener('click', fetchData);
  }

  function switchTab(tabName) {
    if (state.currentTab === tabName) return;

    closeDropdown();
    state.currentTab = tabName;

    // Toggle active tab button
    if (tabName === 'regional') {
      elements.tabRegional.classList.add('active');
      elements.tabDwcs.classList.remove('active');
    } else {
      elements.tabDwcs.classList.add('active');
      elements.tabRegional.classList.remove('active');
    }

    // Reset group selection for the new tab
    state.selectedGroup = 'all';
    populateGroupDropdown();

    // Re-render
    render();
  }

  function resetFilters() {
    closeDropdown();
    state.searchTerm = '';
    state.selectedGroup = 'all';
    state.selectedStatus = 'all';

    elements.searchInput.value = '';
    updateDropdownSelectionUI();

    elements.statusPills.forEach(p => {
      if (p.getAttribute('data-status') === 'all') {
        p.classList.add('active');
      } else {
        p.classList.remove('active');
      }
    });

    render();
  }

  // ==========================================================================
  // Application Bootstrapping
  // ==========================================================================

  function init() {
    initElements();
    initTheme();

    if (elements.currentYear) {
      elements.currentYear.textContent = new Date().getFullYear();
    }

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
