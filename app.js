/**
 * AuraSpam UI Controller & Interaction Logic
 */

document.addEventListener('DOMContentLoaded', () => {
  // Initialize Classifier
  const classifier = new NaiveBayesClassifier();

  // App State
  const state = {
    activeTab: 'tab-analyze',
    datasetPage: 1,
    datasetLimit: 10,
    datasetFilter: '',
    bulkData: []
  };

  // DOM Elements - Navigation
  const navTabs = document.querySelectorAll('.nav-tab');
  const tabContents = document.querySelectorAll('.tab-content');

  // DOM Elements - Live Analyzer
  const analyzerInput = document.getElementById('analyzer-input');
  const wordCountDisplay = document.getElementById('word-count');
  const btnClear = document.getElementById('btn-clear');
  const btnSampleSpam = document.getElementById('btn-sample-spam');
  const btnSampleHam = document.getElementById('btn-sample-ham');
  const resultStatus = document.getElementById('result-status');
  const statusTitle = document.getElementById('status-title');
  const statusDesc = document.getElementById('status-desc');
  const statusIcon = document.getElementById('status-icon');
  const gaugeFill = document.getElementById('gauge-fill');
  const gaugeValue = document.getElementById('gauge-value');
  const highlightView = document.getElementById('highlight-view');
  const spamBar = document.getElementById('spam-bar');
  const hamBar = document.getElementById('ham-bar');
  const spamPct = document.getElementById('spam-pct');
  const hamPct = document.getElementById('ham-pct');

  // DOM Elements - Dataset Manager
  const countTotal = document.getElementById('count-total');
  const countHam = document.getElementById('count-ham');
  const countSpam = document.getElementById('count-spam');
  const datasetSearch = document.getElementById('dataset-search');
  const btnAddSample = document.getElementById('btn-add-sample');
  const btnResetDataset = document.getElementById('btn-reset-dataset');
  const datasetTableBody = document.getElementById('dataset-table-body');
  const paginationInfo = document.getElementById('pagination-info');
  const btnPrevPage = document.getElementById('btn-prev-page');
  const btnNextPage = document.getElementById('btn-next-page');

  // DOM Elements - Modal
  const modalOverlay = document.getElementById('modal-overlay');
  const addSampleForm = document.getElementById('add-sample-form');
  const btnModalCancel = document.getElementById('btn-modal-cancel');
  const sampleText = document.getElementById('sample-text');

  // DOM Elements - Bulk Processor
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');
  const btnDownloadTemplate = document.getElementById('btn-download-template');
  const bulkProgressBg = document.getElementById('bulk-progress-bg');
  const bulkProgressFill = document.getElementById('bulk-progress-fill');
  const bulkResultsSection = document.getElementById('bulk-results-section');
  const bulkTableBody = document.getElementById('bulk-table-body');
  const btnDownloadResults = document.getElementById('btn-download-results');

  // DOM Elements - Dev Console
  const priorSpamMath = document.getElementById('prior-spam-math');
  const priorHamMath = document.getElementById('prior-ham-math');
  const vocabSizeMath = document.getElementById('vocab-size-math');
  const consoleOutput = document.getElementById('console-output');

  // Configure Gauge DashArray dynamically
  let gaugeLength = 251.3; // fallback
  try {
    if (gaugeFill && typeof gaugeFill.getTotalLength === 'function') {
      gaugeLength = gaugeFill.getTotalLength();
      gaugeFill.style.strokeDasharray = gaugeLength;
      gaugeFill.style.strokeDashoffset = gaugeLength;
    }
  } catch (e) {
    console.warn("Unable to get gauge total path length, using fallback.", e);
  }

  // Sample Messages
  const samples = {
    spam: "URGENT! We tried to contact you about your outstanding reward. Claim your FREE $1000 Amazon Gift Card here immediately: http://gift-rewards.biz. Call 0800-CLAIM-NOW. Limited time only!",
    ham: "Hi John, thanks for the update. I have reviewed the design sketches and left some comments on the project dashboard. Let's discuss this during our weekly sync on Wednesday at 10 AM."
  };

  /* ==========================================================================
     1. Navigation and Tab Switching
     ========================================================================== */
  navTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetTab = tab.getAttribute('data-tab');
      
      navTabs.forEach(t => t.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));

      tab.classList.add('active');
      const targetContent = document.getElementById(targetTab);
      if (targetContent) {
        targetContent.classList.add('active');
      }

      state.activeTab = targetTab;

      // Sync data if opening a specific tab
      if (targetTab === 'tab-dataset') {
        renderDatasetTable();
      } else if (targetTab === 'tab-console') {
        updateMathTab();
      }
    });
  });

  /* ==========================================================================
     2. Live Analyzer Logic
     ========================================================================== */
  function updateAnalyzer() {
    const text = analyzerInput.value.trim();
    const words = text ? text.split(/\s+/).filter(w => w.length > 0).length : 0;
    wordCountDisplay.textContent = `${words} word${words !== 1 ? 's' : ''}`;

    if (!text) {
      resetReport();
      return;
    }

    // Run inference
    const result = classifier.classify(text);
    renderReport(result, text);
    logToConsole(result, text);
  }

  // Debounced input listener
  let debounceTimeout;
  analyzerInput.addEventListener('input', () => {
    clearTimeout(debounceTimeout);
    debounceTimeout = setTimeout(updateAnalyzer, 100);
  });

  // Load sample texts
  btnSampleSpam.addEventListener('click', () => {
    analyzerInput.value = samples.spam;
    updateAnalyzer();
  });

  btnSampleHam.addEventListener('click', () => {
    analyzerInput.value = samples.ham;
    updateAnalyzer();
  });

  btnClear.addEventListener('click', () => {
    analyzerInput.value = '';
    updateAnalyzer();
  });

  function resetReport() {
    resultStatus.className = 'result-status neutral';
    statusTitle.textContent = 'No Input';
    statusDesc.textContent = 'Type some words to run detector';
    statusIcon.className = 'fa-solid fa-circle-info fa-2x';
    statusIcon.style.color = 'var(--text-secondary)';
    
    gaugeValue.textContent = '0%';
    gaugeFill.style.strokeDashoffset = gaugeLength;

    highlightView.innerHTML = `
      <span style="color: var(--text-muted); font-style: italic;">
        Dynamic preview will highlight spam-associated words in red and ham in green. Hover over words to inspect individual probabilities.
      </span>
    `;

    spamBar.style.width = '0%';
    hamBar.style.width = '0%';
    spamPct.textContent = '0%';
    hamPct.textContent = '0%';
  }

  function renderReport(result, originalText) {
    const scorePct = Math.round(result.score * 100);

    // Update status bar
    if (result.score > 0.7) {
      resultStatus.className = 'result-status spam';
      statusTitle.textContent = 'Spam Detected';
      statusDesc.textContent = `High probability of unsolicited commercial or phishing content.`;
      statusIcon.className = 'fa-solid fa-triangle-exclamation fa-2x';
      statusIcon.style.color = 'var(--accent-spam)';
    } else if (result.score < 0.3) {
      resultStatus.className = 'result-status ham';
      statusTitle.textContent = 'Legitimate (Ham)';
      statusDesc.textContent = `Looks safe! Very high likelihood of normal communication.`;
      statusIcon.className = 'fa-solid fa-circle-check fa-2x';
      statusIcon.style.color = 'var(--accent-ham)';
    } else {
      resultStatus.className = 'result-status neutral';
      statusTitle.textContent = 'Uncertain / Neutral';
      statusDesc.textContent = `Inconclusive metrics. Add more context or train the model.`;
      statusIcon.className = 'fa-solid fa-circle-question fa-2x';
      statusIcon.style.color = 'var(--text-secondary)';
    }

    // Update Gauge
    gaugeValue.textContent = `${scorePct}%`;
    const offset = gaugeLength - (result.score * gaugeLength);
    gaugeFill.style.strokeDashoffset = offset;

    // Update side bar probabilities
    spamBar.style.width = `${scorePct}%`;
    hamBar.style.width = `${100 - scorePct}%`;
    spamPct.textContent = `${scorePct}%`;
    hamPct.textContent = `${100 - scorePct}%`;

    // Render Highlights
    renderWordHighlights(originalText, result.tokenAnalysis);
  }

  function renderWordHighlights(text, tokenAnalysis) {
    // Map of token string to its analysis object for O(1) lookup
    const tokenMap = new Map();
    tokenAnalysis.forEach(t => tokenMap.set(t.token, t));

    // Simple splitting by spaces to preserve spacing and punctuation
    const wordsAndPunct = text.split(/(\s+)/);
    
    const elements = wordsAndPunct.map(part => {
      // If it's spaces, keep as is
      if (/^\s+$/.test(part)) return part;

      // Extract alphanumeric token
      const cleanToken = part.toLowerCase().replace(/[^\w']/g, '');
      const analysis = tokenMap.get(cleanToken);

      if (analysis) {
        let category = 'neutral';
        if (analysis.spamProbability > 0.6) category = 'spam';
        else if (analysis.spamProbability < 0.4) category = 'ham';

        const spamPercent = Math.round(analysis.spamProbability * 100);
        
        return `<span class="hl-word ${category}">
          ${part}
          <span class="tooltip">
            Word: <b>"${cleanToken}"</b><br>
            Spam Prob: ${spamPercent}%<br>
            Spam Count: ${analysis.spamCount}<br>
            Ham Count: ${analysis.hamCount}
          </span>
        </span>`;
      }

      return part;
    });

    highlightView.innerHTML = elements.join('');
  }

  /* ==========================================================================
     3. Dataset Manager Logic
     ========================================================================== */
  function updateDatasetStats() {
    const total = classifier.rawDataset.length;
    const spam = classifier.documents.spam;
    const ham = classifier.documents.ham;

    countTotal.textContent = total;
    countSpam.textContent = spam;
    countHam.textContent = ham;
  }

  function renderDatasetTable() {
    updateDatasetStats();

    // Filter dataset
    let filtered = classifier.rawDataset;
    if (state.datasetFilter) {
      const q = state.datasetFilter.toLowerCase();
      filtered = filtered.filter(item => item.text.toLowerCase().includes(q));
    }

    const totalFiltered = filtered.length;
    const totalPages = Math.ceil(totalFiltered / state.datasetLimit) || 1;

    // Boundary check for page
    if (state.datasetPage > totalPages) state.datasetPage = totalPages;
    if (state.datasetPage < 1) state.datasetPage = 1;

    // Paginate slice
    const startIndex = (state.datasetPage - 1) * state.datasetLimit;
    const endIndex = Math.min(startIndex + state.datasetLimit, totalFiltered);
    const pageItems = filtered.slice(startIndex, endIndex);

    // Update pagination labels
    paginationInfo.textContent = totalFiltered > 0 
      ? `Showing ${startIndex + 1}-${endIndex} of ${totalFiltered} entries`
      : 'Showing 0-0 of 0 entries';

    btnPrevPage.disabled = state.datasetPage === 1;
    btnNextPage.disabled = state.datasetPage === totalPages;

    // Render rows
    if (pageItems.length === 0) {
      datasetTableBody.innerHTML = `
        <tr>
          <td colspan="3" style="text-align: center; color: var(--text-muted); padding: 2rem;">
            No samples found matching your search.
          </td>
        </tr>
      `;
      return;
    }

    datasetTableBody.innerHTML = pageItems.map(item => {
      const textPreview = item.text.length > 90 
        ? item.text.substr(0, 90) + '...' 
        : item.text;
      
      const badgeClass = item.label === 'spam' ? 'badge spam' : 'badge ham';
      
      return `
        <tr>
          <td><span class="${badgeClass}">${item.label}</span></td>
          <td title="${escapeHTML(item.text)}">${escapeHTML(textPreview)}</td>
          <td style="text-align: center;">
            <button class="action-btn delete-sample-btn" data-id="${item.id}" title="Delete sample">
              <i class="fa-regular fa-trash-can"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');

    // Attach row delete actions
    document.querySelectorAll('.delete-sample-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = btn.getAttribute('data-id');
        classifier.removeTrainingSample(id);
        renderDatasetTable();
        // If live analyzer has text, re-evaluate
        updateAnalyzer();
      });
    });
  }

  // Filter input event
  datasetSearch.addEventListener('input', () => {
    state.datasetFilter = datasetSearch.value.trim();
    state.datasetPage = 1; // reset page to 1
    renderDatasetTable();
  });

  // Pagination buttons
  btnPrevPage.addEventListener('click', () => {
    if (state.datasetPage > 1) {
      state.datasetPage--;
      renderDatasetTable();
    }
  });

  btnNextPage.addEventListener('click', () => {
    const totalFiltered = classifier.rawDataset.filter(item => 
      !state.datasetFilter || item.text.toLowerCase().includes(state.datasetFilter.toLowerCase())
    ).length;
    const totalPages = Math.ceil(totalFiltered / state.datasetLimit) || 1;

    if (state.datasetPage < totalPages) {
      state.datasetPage++;
      renderDatasetTable();
    }
  });

  // Add sample modal controls
  btnAddSample.addEventListener('click', () => {
    modalOverlay.classList.add('active');
    sampleText.focus();
  });

  btnModalCancel.addEventListener('click', () => {
    modalOverlay.classList.remove('active');
    addSampleForm.reset();
  });

  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) {
      modalOverlay.classList.remove('active');
      addSampleForm.reset();
    }
  });

  addSampleForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = sampleText.value.trim();
    const label = document.querySelector('input[name="sample-label"]:checked').value;

    if (text) {
      classifier.addTrainingSample(text, label);
      modalOverlay.classList.remove('active');
      addSampleForm.reset();
      
      // Refresh
      renderDatasetTable();
      updateAnalyzer();
    }
  });

  // Reset dataset
  btnResetDataset.addEventListener('click', () => {
    if (confirm("Are you sure you want to reset the model to the default pre-loaded training set? All custom added messages will be lost.")) {
      classifier.reset();
      classifier.loadDefaultDataset();
      state.datasetPage = 1;
      renderDatasetTable();
      updateAnalyzer();
    }
  });

  /* ==========================================================================
     4. Bulk Processing Logic
     ========================================================================== */
  // Drag and drop events
  ['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
    }, false);
  });

  dropZone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    handleBulkFile(files[0]);
  });

  dropZone.addEventListener('click', () => {
    fileInput.click();
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files.length > 0) {
      handleBulkFile(fileInput.files[0]);
    }
  });

  function handleBulkFile(file) {
    if (!file || !file.name.endsWith('.csv')) {
      alert("Please upload a valid CSV file.");
      return;
    }

    bulkProgressBg.style.display = 'block';
    bulkProgressFill.style.width = '20%';

    const reader = new FileReader();
    reader.onload = function(e) {
      bulkProgressFill.style.width = '60%';
      const contents = e.target.result;
      processCSVData(contents);
    };
    reader.readAsText(file);
  }

  function processCSVData(csvText) {
    try {
      const rows = parseCSV(csvText);
      if (rows.length < 2) {
        alert("The CSV file is empty or missing data rows.");
        resetBulkProgress();
        return;
      }

      const headers = rows[0].map(h => h.toLowerCase().trim());
      // Try to find index of message/text/body column
      let messageIdx = headers.findIndex(h => h.includes('message') || h.includes('text') || h.includes('body') || h.includes('email') || h.includes('sms'));
      if (messageIdx === -1) {
        // Fallback to first column
        messageIdx = 0;
      }

      const results = [];
      
      // Process rows
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length === 0) continue;
        
        const messageText = row[messageIdx];
        if (!messageText || messageText.trim() === '') continue;

        const classification = classifier.classify(messageText);
        results.push({
          text: messageText,
          spamProbability: classification.spamProbability,
          label: classification.label
        });
      }

      state.bulkData = results;
      bulkProgressFill.style.width = '100%';
      
      setTimeout(() => {
        bulkProgressBg.style.display = 'none';
        renderBulkResults();
      }, 400);

    } catch (err) {
      console.error(err);
      alert("Error parsing CSV file. Please make sure it is a valid format.");
      resetBulkProgress();
    }
  }

  function resetBulkProgress() {
    bulkProgressBg.style.display = 'none';
    bulkProgressFill.style.width = '0%';
  }

  function parseCSV(text) {
    const lines = [];
    let row = [""];
    let insideQuote = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const nextChar = text[i+1];

      if (char === '"') {
        if (insideQuote && nextChar === '"') {
          // Escaped double quote
          row[row.length - 1] += '"';
          i++; // skip next quote
        } else {
          // Toggle quote mode
          insideQuote = !insideQuote;
        }
      } else if (char === ',' && !insideQuote) {
        row.push("");
      } else if ((char === '\r' || char === '\n') && !insideQuote) {
        if (char === '\r' && nextChar === '\n') {
          i++; // skip \n
        }
        lines.push(row);
        row = [""];
      } else {
        row[row.length - 1] += char;
      }
    }
    
    if (row.length > 1 || row[0] !== "") {
      lines.push(row);
    }
    
    return lines;
  }

  function renderBulkResults() {
    if (state.bulkData.length === 0) return;

    bulkResultsSection.classList.add('active');
    
    bulkTableBody.innerHTML = state.bulkData.map(item => {
      const textPreview = item.text.length > 120 
        ? item.text.substr(0, 120) + '...' 
        : item.text;
      
      const badgeClass = item.label === 'spam' ? 'badge spam' : 'badge ham';
      const spamProb = Math.round(item.spamProbability * 100);

      return `
        <tr>
          <td title="${escapeHTML(item.text)}">${escapeHTML(textPreview)}</td>
          <td style="text-align: center; font-weight: 600; color: ${item.label === 'spam' ? 'var(--accent-spam)' : 'var(--accent-ham)'};">${spamProb}%</td>
          <td style="text-align: center;"><span class="${badgeClass}">${item.label}</span></td>
        </tr>
      `;
    }).join('');
  }

  // Download Sample Template CSV
  btnDownloadTemplate.addEventListener('click', (e) => {
    e.stopPropagation(); // prevent triggering dropzone click
    
    const csvContent = "message\n" +
      "\"URGENT! Your mobile number has won a £2000 bonus. Claim now, call 09061100010.\"\n" +
      "\"Hey, just checking in to see if you want to grab lunch today.\"\n" +
      "\"Double your savings with our tax-free high-yield corporate bonds. Limited offer!\"\n" +
      "\"Don't forget we have a team meeting tomorrow at 9:00 AM in Conference Room B.\"\n" +
      "\"Free entry in a weekly competition to win a cruise holiday! Text WIN to 88088.\"\n" +
      "\"Can you send me the slides for the budget presentation? Thanks.\"";

    triggerDownload(csvContent, "auraspam_sample_template.csv", "text/csv");
  });

  // Export Classification Results CSV
  btnDownloadResults.addEventListener('click', () => {
    if (state.bulkData.length === 0) return;

    let csvContent = "message,spam_probability,prediction\n";
    state.bulkData.forEach(item => {
      // Escape text quotes
      const escapedText = item.text.replace(/"/g, '""');
      const prob = item.spamProbability.toFixed(4);
      csvContent += `"${escapedText}",${prob},${item.label}\n`;
    });

    triggerDownload(csvContent, "auraspam_bulk_results.csv", "text/csv");
  });

  function triggerDownload(content, fileName, contentType) {
    const blob = new Blob([content], { type: contentType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    
    // Clean up
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /* ==========================================================================
     5. Developer Console and Mathematics
     ========================================================================== */
  function updateMathTab() {
    const totalDocs = classifier.documents.spam + classifier.documents.ham;
    const spamPrior = totalDocs > 0 ? (classifier.documents.spam / totalDocs).toFixed(4) : "0.5000";
    const hamPrior = totalDocs > 0 ? (classifier.documents.ham / totalDocs).toFixed(4) : "0.5000";

    priorSpamMath.textContent = spamPrior;
    priorHamMath.textContent = hamPrior;
    vocabSizeMath.textContent = classifier.vocabulary.size;
  }

  function logToConsole(result, text) {
    const tokens = classifier.tokenize(text);
    const docTotal = classifier.documents.spam + classifier.documents.ham;
    const priorSpam = classifier.documents.spam / docTotal;
    const priorHam = classifier.documents.ham / docTotal;
    const vocabSize = classifier.vocabulary.size;
    const alpha = classifier.options.alpha;

    let steps = [];
    steps.push(`// --- AURA SPAM INFERENCE RUN ---`);
    steps.push(`[Input Text] "${text.length > 60 ? text.substring(0, 60) + '...' : text}"`);
    steps.push(`[Tokens parsed] ${JSON.stringify(tokens)}`);
    steps.push(``);
    steps.push(`[Model Statistics]`);
    steps.push(`  - Total training size: ${docTotal} documents`);
    steps.push(`  - Spam documents: ${classifier.documents.spam} (Prior: ${(priorSpam * 100).toFixed(2)}%)`);
    steps.push(`  - Ham documents: ${classifier.documents.ham} (Prior: ${(priorHam * 100).toFixed(2)}%)`);
    steps.push(`  - Vocabulary unique words (V): ${vocabSize}`);
    steps.push(`  - Laplace smoothing constant (α): ${alpha}`);
    steps.push(``);
    steps.push(`[Token Probabilities & Occurrences]`);
    
    tokens.forEach(tok => {
      const spCount = classifier.wordCounts.spam[tok] || 0;
      const hmCount = classifier.wordCounts.ham[tok] || 0;
      
      const pSp = (spCount + alpha) / (classifier.totalWordCounts.spam + alpha * vocabSize);
      const pHm = (hmCount + alpha) / (classifier.totalWordCounts.ham + alpha * vocabSize);

      steps.push(`  "${tok}":`);
      steps.push(`    Spam count: ${spCount} | P( "${tok}" | Spam ) = (${spCount} + ${alpha}) / (${classifier.totalWordCounts.spam} + ${vocabSize}) = ${pSp.toFixed(5)}`);
      steps.push(`    Ham count:  ${hmCount} | P( "${tok}" | Ham )  = (${hmCount} + ${alpha}) / (${classifier.totalWordCounts.ham} + ${vocabSize}) = ${pHm.toFixed(5)}`);
      steps.push(`    Spam Probability Contribution: ${(result.tokenAnalysis.find(t=>t.token===tok)?.spamProbability * 100).toFixed(1)}%`);
    });

    steps.push(``);
    steps.push(`[Aggregate Calculation (Sum of Logarithms)]`);
    steps.push(`  ln P(Spam | Message) ∝ ln P(Spam) + ∑ ln P(Word | Spam)`);
    steps.push(`  ln P(Spam | Message) ∝ ln(${priorSpam.toFixed(4)}) + ${tokens.map(tok => {
      const spCount = classifier.wordCounts.spam[tok] || 0;
      const pSp = (spCount + alpha) / (classifier.totalWordCounts.spam + alpha * vocabSize);
      return `ln(${pSp.toFixed(4)})`;
    }).join(' + ') || '0'}`);
    steps.push(`  ln P(Spam | Message) = ${result.logSpam.toFixed(5)}`);
    steps.push(``);
    steps.push(`  ln P(Ham | Message) ∝ ln P(Ham) + ∑ ln P(Word | Ham)`);
    steps.push(`  ln P(Ham | Message) ∝ ln(${priorHam.toFixed(4)}) + ${tokens.map(tok => {
      const hmCount = classifier.wordCounts.ham[tok] || 0;
      const pHm = (hmCount + alpha) / (classifier.totalWordCounts.ham + alpha * vocabSize);
      return `ln(${pHm.toFixed(4)})`;
    }).join(' + ') || '0'}`);
    steps.push(`  ln P(Ham | Message) = ${result.logHam.toFixed(5)}`);
    steps.push(``);
    steps.push(`[Probability Normalization (Log-Sum-Exp Trick)]`);
    steps.push(`  Max Log Probability (M) = ${Math.max(result.logSpam, result.logHam).toFixed(5)}`);
    steps.push(`  e^(ln P(Spam) - M) = ${Math.exp(result.logSpam - Math.max(result.logSpam, result.logHam)).toFixed(5)}`);
    steps.push(`  e^(ln P(Ham) - M) = ${Math.exp(result.logHam - Math.max(result.logSpam, result.logHam)).toFixed(5)}`);
    steps.push(`  Normalised Spam Probability = ${(result.spamProbability * 100).toFixed(3)}%`);
    steps.push(`  Normalised Ham Probability = ${(result.hamProbability * 100).toFixed(3)}%`);
    steps.push(``);
    steps.push(`[Decision Boundary (Threshold = 50%)]`);
    steps.push(`  Prediction: ${result.label.toUpperCase()}`);

    consoleOutput.textContent = steps.join('\n');
  }

  /* ==========================================================================
     6. Helper Utilities
     ========================================================================== */
  function escapeHTML(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Initial stats calculation
  updateDatasetStats();
});
