const LIVE_NAV_URL = "https://portal.amfiindia.com/spages/NAVAll.txt";
const SAMPLE_NAV_URL = "./data/nav-sample.txt";
const STORAGE_KEY = "amfi-portfolio-tracker-holdings-v1";

const state = {
  schemes: [],
  schemeIndex: new Map(),
  holdings: [],
  selectedScheme: null,
  activeResults: [],
  latestDate: null,
  sourceLabel: "No NAV data loaded",
};

const elements = {
  loadLiveBtn: document.querySelector("#load-live-btn"),
  loadSampleBtn: document.querySelector("#load-sample-btn"),
  navFileInput: document.querySelector("#nav-file-input"),
  dataStatus: document.querySelector("#data-status"),
  dataMessage: document.querySelector("#data-message"),
  portfolioValue: document.querySelector("#portfolio-value"),
  holdingCount: document.querySelector("#holding-count"),
  latestNavDate: document.querySelector("#latest-nav-date"),
  holdingForm: document.querySelector("#holding-form"),
  schemeSearch: document.querySelector("#scheme-search"),
  unitsInput: document.querySelector("#units-input"),
  costInput: document.querySelector("#cost-input"),
  schemeResults: document.querySelector("#scheme-results"),
  holdingsBody: document.querySelector("#holdings-body"),
  clearPortfolioBtn: document.querySelector("#clear-portfolio-btn"),
};

boot();

function boot() {
  restoreHoldings();
  bindEvents();
  renderHoldings();
  updateSummary();
}

function bindEvents() {
  elements.loadLiveBtn.addEventListener("click", () => loadFromUrl(LIVE_NAV_URL, "live AMFI URL"));
  elements.loadSampleBtn.addEventListener("click", () => loadFromUrl(SAMPLE_NAV_URL, "included sample"));
  elements.navFileInput.addEventListener("change", handleFileUpload);
  elements.holdingForm.addEventListener("submit", handleAddHolding);
  elements.schemeSearch.addEventListener("input", handleSchemeSearch);
  elements.schemeSearch.addEventListener("focus", handleSchemeSearch);
  elements.schemeSearch.addEventListener("keydown", handleSearchKeyboard);
  document.addEventListener("click", handleOutsideClick);
  elements.clearPortfolioBtn.addEventListener("click", clearPortfolio);
  elements.holdingsBody.addEventListener("input", handleHoldingEdit);
  elements.holdingsBody.addEventListener("click", handleHoldingRemove);
}

async function loadFromUrl(url, sourceLabel) {
  setStatus(`Loading ${sourceLabel}...`, "Fetching NAV data...");

  try {
    const response = await fetch(url, { cache: "no-store" });

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    const text = await response.text();
    applyNavText(text, sourceLabel);
  } catch (error) {
    setStatus("Could not load NAV data", `Unable to load ${sourceLabel}: ${error.message}`);
  }
}

function handleFileUpload(event) {
  const [file] = event.target.files || [];

  if (!file) {
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    applyNavText(String(reader.result || ""), `uploaded file (${file.name})`);
  };

  reader.onerror = () => {
    setStatus("Could not read file", "The selected file could not be read. Please try again.");
  };

  reader.readAsText(file);
  event.target.value = "";
}

function applyNavText(text, sourceLabel) {
  const parsed = parseNavText(text);

  if (!parsed.schemes.length) {
    setStatus("No schemes found", "The file loaded, but no usable AMFI NAV records were detected.");
    return;
  }

  state.schemes = parsed.schemes;
  state.schemeIndex = new Map(parsed.schemes.map((scheme) => [scheme.code, scheme]));
  state.latestDate = parsed.latestDate;
  state.sourceLabel = sourceLabel;

  syncHoldingNames();
  renderHoldings();
  updateSummary();
  setStatus(
    `Loaded ${parsed.schemes.length.toLocaleString("en-IN")} schemes`,
    `NAV data source: ${sourceLabel}. Latest date found: ${parsed.latestDate || "Unknown"}.`
  );
}

function parseNavText(text) {
  const schemes = [];
  const lines = text.replace(/\r/g, "").split("\n");
  let latestDate = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line || line.startsWith("Open Ended") || line.startsWith("Close Ended")) {
      continue;
    }

    if (line.startsWith("Scheme Code;")) {
      continue;
    }

    const parts = line.split(";").map((part) => part.trim());

    if (parts.length < 6 || !/^\d+$/.test(parts[0])) {
      continue;
    }

    let schemeName = "";
    let navValue = "";
    let navDate = "";

    if (parts.length >= 8) {
      schemeName = parts[3];
      navValue = parts[4];
      navDate = parts[7];
    } else {
      schemeName = parts[3];
      navValue = parts[4];
      navDate = parts[5];
    }

    const nav = Number.parseFloat(navValue);

    if (!schemeName || !Number.isFinite(nav)) {
      continue;
    }

    const scheme = {
      code: parts[0],
      name: schemeName,
      nav,
      date: navDate || "Unknown",
      searchText: `${schemeName} ${parts[0]}`.toLowerCase(),
    };

    schemes.push(scheme);

    if (!latestDate && scheme.date) {
      latestDate = scheme.date;
    }
  }

  schemes.sort((left, right) => left.name.localeCompare(right.name));

  return { schemes, latestDate };
}

function handleSchemeSearch() {
  const query = elements.schemeSearch.value.trim().toLowerCase();
  state.selectedScheme = null;

  if (!query || !state.schemes.length) {
    renderSearchResults([]);
    return;
  }

  const results = [];

  for (const scheme of state.schemes) {
    if (scheme.searchText.includes(query)) {
      results.push(scheme);
    }

    if (results.length >= 8) {
      break;
    }
  }

  renderSearchResults(results);
}

function renderSearchResults(results) {
  state.activeResults = results;

  if (!results.length) {
    elements.schemeResults.hidden = true;
    elements.schemeResults.innerHTML = "";
    return;
  }

  elements.schemeResults.hidden = false;
  elements.schemeResults.innerHTML = results.map((scheme, index) => `
    <div class="search-option${index === 0 ? " is-active" : ""}" data-code="${scheme.code}" tabindex="0">
      <span class="option-name">${escapeHtml(scheme.name)}</span>
      <span class="option-meta">Code ${scheme.code} · NAV Rs ${formatNumber(scheme.nav)} · ${escapeHtml(scheme.date)}</span>
    </div>
  `).join("");

  elements.schemeResults.querySelectorAll(".search-option").forEach((node) => {
    node.addEventListener("click", () => selectScheme(node.dataset.code));
  });
}

function handleSearchKeyboard(event) {
  if (event.key !== "Enter" || !state.activeResults.length) {
    return;
  }

  event.preventDefault();
  selectScheme(state.activeResults[0].code);
}

function handleOutsideClick(event) {
  if (!event.target.closest(".search-block")) {
    renderSearchResults([]);
  }
}

function selectScheme(code) {
  const scheme = state.schemeIndex.get(code);

  if (!scheme) {
    return;
  }

  state.selectedScheme = scheme;
  elements.schemeSearch.value = scheme.name;
  renderSearchResults([]);
  elements.unitsInput.focus();
}

function handleAddHolding(event) {
  event.preventDefault();

  if (!state.schemes.length) {
    setStatus("Load NAV data first", "Please load live AMFI data, the sample file, or upload NAVAll.txt before adding holdings.");
    return;
  }

  const scheme = state.selectedScheme || findExactScheme(elements.schemeSearch.value.trim());
  const units = Number.parseFloat(elements.unitsInput.value);
  const averageCost = Number.parseFloat(elements.costInput.value);

  if (!scheme) {
    setStatus("Choose a valid scheme", "Pick one of the matching funds from search results before adding the holding.");
    return;
  }

  if (!Number.isFinite(units) || units <= 0) {
    setStatus("Invalid units", "Enter a valid units value greater than zero.");
    return;
  }

  state.holdings.push({
    id: crypto.randomUUID(),
    schemeCode: scheme.code,
    schemeName: scheme.name,
    units,
    averageCost: Number.isFinite(averageCost) ? averageCost : null,
  });

  persistHoldings();
  renderHoldings();
  updateSummary();

  elements.holdingForm.reset();
  state.selectedScheme = null;
  setStatus("Holding added", `${scheme.name} was added to your portfolio.`);
}

function findExactScheme(name) {
  const normalized = name.trim().toLowerCase();
  return state.schemes.find((scheme) => scheme.name.toLowerCase() === normalized) || null;
}

function restoreHoldings() {
  const raw = localStorage.getItem(STORAGE_KEY);

  if (!raw) {
    return;
  }

  try {
    const parsed = JSON.parse(raw);

    if (Array.isArray(parsed)) {
      state.holdings = parsed;
    }
  } catch (error) {
    console.warn("Unable to restore saved holdings", error);
  }
}

function persistHoldings() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.holdings));
}

function clearPortfolio() {
  state.holdings = [];
  persistHoldings();
  renderHoldings();
  updateSummary();
  setStatus("Portfolio cleared", "All saved holdings were removed from browser storage.");
}

function syncHoldingNames() {
  state.holdings = state.holdings.map((holding) => {
    const latest = state.schemeIndex.get(holding.schemeCode);

    if (!latest) {
      return holding;
    }

    return { ...holding, schemeName: latest.name };
  });

  persistHoldings();
}

function handleHoldingEdit(event) {
  const row = event.target.closest("tr[data-id]");

  if (!row) {
    return;
  }

  const holding = state.holdings.find((item) => item.id === row.dataset.id);

  if (!holding) {
    return;
  }

  if (event.target.matches("[data-field='units']")) {
    const nextUnits = Number.parseFloat(event.target.value);
    holding.units = Number.isFinite(nextUnits) && nextUnits > 0 ? nextUnits : 0;
  }

  if (event.target.matches("[data-field='averageCost']")) {
    const nextCost = Number.parseFloat(event.target.value);
    holding.averageCost = Number.isFinite(nextCost) && nextCost >= 0 ? nextCost : null;
  }

  persistHoldings();
  renderHoldings();
  updateSummary();
}

function handleHoldingRemove(event) {
  const removeButton = event.target.closest(".remove-btn");

  if (!removeButton) {
    return;
  }

  const row = removeButton.closest("tr[data-id]");

  if (!row) {
    return;
  }

  state.holdings = state.holdings.filter((holding) => holding.id !== row.dataset.id);
  persistHoldings();
  renderHoldings();
  updateSummary();
}

function renderHoldings() {
  if (!state.holdings.length) {
    elements.holdingsBody.innerHTML = `
      <tr class="empty-row">
        <td colspan="7">Load NAV data and add a holding to start tracking your portfolio.</td>
      </tr>
    `;
    return;
  }

  elements.holdingsBody.innerHTML = state.holdings.map((holding) => {
    const scheme = state.schemeIndex.get(holding.schemeCode);
    const nav = scheme ? scheme.nav : null;
    const value = nav !== null ? nav * holding.units : null;
    const costValue = holding.averageCost !== null ? holding.averageCost * holding.units : null;
    const gainLoss = value !== null && costValue !== null ? value - costValue : null;

    return `
      <tr data-id="${holding.id}">
        <td>
          <span class="holding-name">${escapeHtml(holding.schemeName)}</span>
          <span class="holding-subtext">Code ${holding.schemeCode}${scheme ? ` · ${escapeHtml(scheme.date)}` : " · NAV unavailable"}</span>
        </td>
        <td>
          <input class="inline-input" data-field="units" type="number" min="0" step="0.0001" value="${holding.units}">
        </td>
        <td>${nav !== null ? `Rs ${formatNumber(nav)}` : "-"}</td>
        <td>${value !== null ? `Rs ${formatNumber(value)}` : "-"}</td>
        <td>${costValue !== null ? `Rs ${formatNumber(costValue)}` : "-"}</td>
        <td class="${gainLoss === null ? "" : gainLoss >= 0 ? "positive" : "negative"}">
          ${gainLoss !== null ? `Rs ${formatNumber(gainLoss)}` : "-"}
        </td>
        <td><button class="remove-btn" type="button">Remove</button></td>
      </tr>
    `;
  }).join("");
}

function updateSummary() {
  const totalValue = state.holdings.reduce((sum, holding) => {
    const scheme = state.schemeIndex.get(holding.schemeCode);
    return sum + (scheme ? scheme.nav * holding.units : 0);
  }, 0);

  elements.portfolioValue.textContent = `Rs ${formatNumber(totalValue)}`;
  elements.holdingCount.textContent = state.holdings.length.toString();
  elements.latestNavDate.textContent = state.latestDate || "Not loaded";
  elements.dataStatus.textContent = state.sourceLabel;
}

function setStatus(label, message) {
  state.sourceLabel = label;
  elements.dataStatus.textContent = label;
  elements.dataMessage.textContent = message;
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
