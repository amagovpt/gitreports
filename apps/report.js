// GitReports - relatório para APLICAÇÕES MÓVEIS (issue amagovpt/gitreports#8)
// Baseado em websites/v2. Diferenças: uma única checklist ("10 aspetos críticos de
// acessibilidade funcional para aplicações móveis"), sem avaliação automática e com
// o resultado expresso em nível do Selo (Bronze ≥50%, Prata ≥75%, Ouro 100% + testes).

const { GITHUB_TOKEN, GITHUB_OWNER } = window.APP_CONFIG;

document.getElementById('generateReportBtn').addEventListener('click', generateReport);
document.getElementById('generateDeclarationBtn').addEventListener('click', generateDeclarationReport);

// Auto-load repositories when page loads
document.addEventListener('DOMContentLoaded', function () {
  fetchRepositories();

  // Enable buttons when a repository is selected
  const repoSelect = document.getElementById('repoSelect');
  const generateBtn = document.getElementById('generateReportBtn');
  const generateDeclarationBtn = document.getElementById('generateDeclarationBtn');

  repoSelect.addEventListener('change', function () {
    const isRepoSelected = this.value && this.value !== 'Escolha o repositório para gerar o relatório';

    generateBtn.disabled = !isRepoSelected;
    generateDeclarationBtn.disabled = !isRepoSelected;

    if (isRepoSelected) {
      generateBtn.classList.remove('disabled');
      generateDeclarationBtn.classList.remove('disabled');
    } else {
      generateBtn.classList.add('disabled');
      generateDeclarationBtn.classList.add('disabled');
    }
  });
});

async function fetchAll(url) {
  let allItems = [];
  let nextUrl = url;
  let pageCount = 0;
  const maxPages = 50; // Safety limit

  while (nextUrl && pageCount < maxPages) {
    console.log(`Fetching page ${pageCount + 1}: ${nextUrl}`);
    const response = await fetch(nextUrl, {
      headers: { 'Authorization': `token ${GITHUB_TOKEN}` }
    });

    if (!response.ok) {
      throw new Error(`Erro na API GitHub (${response.status}): ${response.statusText}`);
    }

    const items = await response.json();
    if (Array.isArray(items)) {
      allItems = allItems.concat(items);
    } else {
      console.warn('Items returned from GitHub is not an array:', items);
      if (items.message) throw new Error(`Erro da API GitHub: ${items.message}`);
      break;
    }

    // Parse Link header
    const linkHeader = response.headers.get('Link');
    const currentUrl = nextUrl;
    nextUrl = null;

    if (linkHeader) {
      const links = linkHeader.split(',');
      const nextLink = links.find(link => link.includes('rel="next"'));
      if (nextLink) {
        const match = nextLink.match(/<(.*)>/);
        if (match && match[1] !== currentUrl) {
          nextUrl = match[1];
        }
      }
    }
    pageCount++;
  }

  if (pageCount >= maxPages) {
    console.warn('Atingido o limite máximo de páginas de resultados.');
  }

  return allItems;
}


async function fetchRepositories() {
  const repoSelect = document.getElementById('repoSelect');
  const generateBtn = document.getElementById('generateReportBtn');
  const generateDeclarationBtn = document.getElementById('generateDeclarationBtn');

  try {
    // Show loading state
    repoSelect.innerHTML = '<option value="">A carregar repositórios...</option>';
    repoSelect.disabled = true;
    generateBtn.disabled = true;
    generateBtn.classList.add('disabled');
    generateDeclarationBtn.disabled = true;
    generateDeclarationBtn.classList.add('disabled');

    const url = `https://api.github.com/users/${GITHUB_OWNER}/repos?per_page=100&sort=name`;
    const repos = await fetchAll(url);

    // Filter repositories that start with "Report_" or "reports_" (case insensitive)
    // and keep only aplicações móveis (com o topic "app")
    const reportRepos = repos.filter(repo => {
      const nome = repo.name.toLowerCase();
      const eReport = nome.startsWith('report_') || nome.startsWith('reports_');
      const eApp = (repo.topics || []).some(t => t.toLowerCase() === 'app');
      return eReport && eApp;
    });

    // Populate select with filtered repositories
    let options = '<option value="">Escolha o repositório para gerar o relatório</option>';
    reportRepos.forEach(repo => {
      options += `<option value="${repo.name}">${repo.name}</option>`;
    });

    repoSelect.innerHTML = options;
    repoSelect.disabled = false;
    // Keep buttons disabled until a repository is selected
    generateBtn.disabled = true;
    generateBtn.classList.add('disabled');
    generateDeclarationBtn.disabled = true;
    generateDeclarationBtn.classList.add('disabled');

  } catch (error) {
    console.error('Erro ao carregar repositórios:', error);
    repoSelect.innerHTML = '<option value="">Erro ao carregar repositórios</option>';
    repoSelect.disabled = false;
  }
}




function sanitizeValue(value) {
  if (!value) return null;
  // Limpar espaços e remover aspas no início/fim se existirem
  return value.trim().replace(/^["']|["']$/g, '');
}

/**
 * Replaces placeholders like {{ page.variable }} with actual values from the extracted info
 */
function applyTemplates(info) {
  if (!info) return info;
  const result = { ...info };
  const keys = Object.keys(result);

  // We do two passes to ensure dependencies are resolved (simple implementation)
  for (let i = 0; i < 2; i++) {
    keys.forEach(key => {
      if (typeof result[key] === 'string' && result[key].includes('{{')) {
        keys.forEach(searchKey => {
          const placeholder = `{{ page.${searchKey} }}`;
          if (result[key].includes(placeholder)) {
            const replacement = result[searchKey];
            // Only replace if the replacement itself doesn't contain a template (to avoid recursion)
            if (replacement && !replacement.includes('{{')) {
              result[key] = result[key].split(placeholder).join(replacement);
            }
          }
        });
      }
    });
  }
  return result;
}


async function fetchReadmeInfo(repoName) {
  try {
    const url = `https://api.github.com/repos/${GITHUB_OWNER}/${repoName}/readme`;
    const response = await fetch(url, {
      headers: { 'Authorization': `token ${GITHUB_TOKEN}` }
    });

    if (!response.ok) {
      return null; // No README found
    }

    const data = await response.json();
    const content = decodeURIComponent(escape(atob(data.content))); // Decode base64 with proper UTF-8 handling

    // Extract info from README with flexible patterns
    const dateMatch = content.match(/\*\*Data:\*\*\s*(\d{1,2} de \w+ de \d{4})|Data:\s*(\d{1,2} de \w+ de \d{4})|(\d{1,2} de \w+ de \d{4})/);
    // Extract organization from header (# title)
    const organizationMatchFull = content.match(/^#\s*(.+)$/m);

    // Extract URL
    const urlMatch = content.match(/[-*]\s*URL:\s*([^\n\r]+)/i);

    // Extract owner/proprietário (handle different spacing and formats)
    const ownerMatch = content.match(/[-*]\s*Propriedade:\s*([^\n\r]+)/i) ||
      content.match(/Propriedade:\s*([^\n\r]+)/i) ||
      content.match(/[-*]\s*Proprietário:\s*([^\n\r]+)/i) ||
      content.match(/Proprietário:\s*([^\n\r]+)/i);

    // Extract seal type (candidatura a)
    const sealMatch = content.match(/[-*]\s*Candidatura:\s*([^\n\r]+)/i) ||
      content.match(/Candidatura:\s*([^\n\r]+)/i) ||
      content.match(/[-*]\s*Candidatura a:\s*([^\n\r]+)/i) ||
      content.match(/Candidatura a:\s*([^\n\r]+)/i);

    // Extract creation date
    const creationDateMatch = content.match(/[-*]\s*Data de criação:\s*([^\n\r]+)/i) ||
      content.match(/Data de criação:\s*([^\n\r]+)/i);

    // Extract last update date
    const lastUpdateMatch = content.match(/[-*]\s*Última atualização:\s*([^\n\r]+)/i) ||
      content.match(/Última atualização:\s*([^\n\r]+)/i);

    // Support new metadata format (key: "value" # comment)
    const websiteMatch = content.match(/^website[:\s]+["']?([^"'\n\r#]+)["']?/m);
    const dateMatchNew = content.match(/^date[:\s]+["']?([^"'\n\r#]+)["']?/m);
    const uriMatch = content.match(/^uri[:\s]+["']?([^"'\n\r#]+)["']?/m);
    const ownerMatchNew = content.match(/^owner[:\s]+["']?([^"'\n\r#]+)["']?/m);
    const sealMatchNew = content.match(/^seal[:\s]+["']?([^"'\n\r#]+)["']?/m);
    const validityMatch = content.match(/^validity[:\s]+["']?([^"'\n\r#]+)["']?/m);
    const statusMatch = content.match(/^status[:\s]+["']?([^"'\n\r#]+)["']?/m);

    // Metadados específicos de aplicações móveis (opcionais)
    // Aceita "- App Store: ..." / "ios: ...", "- Google Play: ..." / "android: ..."
    // e "- Plataformas: iOS, Android" / "platforms: ..."
    const appStoreMatch = content.match(/^(?:[-*]\s*)?(?:App Store|ios)\s*:\s*["']?([^"'\n\r]+?)["']?\s*(?:#.*)?$/im);
    const googlePlayMatch = content.match(/^(?:[-*]\s*)?(?:Google Play|Play Store|android)\s*:\s*["']?([^"'\n\r]+?)["']?\s*(?:#.*)?$/im);
    const platformsMatch = content.match(/^(?:[-*]\s*)?(?:Plataformas?|platforms?)\s*:\s*["']?([^"'\n\r#]+)["']?/im);

    // Hierarchy of extraction: prioritize new YAML-like format
    let organization = sanitizeValue(websiteMatch ? websiteMatch[1] : (organizationMatchFull ? organizationMatchFull[1] : null));
    
    // If the captured organization looks like a placeholder, and we have a better one from frontmatter, use it
    if (organization && organization.includes('{{') && websiteMatch) {
      organization = sanitizeValue(websiteMatch[1]);
    }

    const extractedInfo = {
      date: sanitizeValue(dateMatchNew ? dateMatchNew[1] : (dateMatch ? (dateMatch[1] || dateMatch[2] || dateMatch[3]) : null)),
      organization: organization,
      url: sanitizeValue(uriMatch ? uriMatch[1] : (urlMatch ? urlMatch[1] : null)),
      owner: sanitizeValue(ownerMatchNew ? ownerMatchNew[1] : (ownerMatch ? ownerMatch[1] : null)),
      sealType: sanitizeValue(sealMatchNew ? sealMatchNew[1] : (sealMatch ? sealMatch[1] : null)),
      creationDate: sanitizeValue(creationDateMatch ? creationDateMatch[1] : null),
      lastUpdate: sanitizeValue(lastUpdateMatch ? lastUpdateMatch[1] : null),
      validity: sanitizeValue(validityMatch ? validityMatch[1] : null),
      status: sanitizeValue(statusMatch ? statusMatch[1] : null),
      appStore: sanitizeValue(appStoreMatch ? appStoreMatch[1] : null),
      googlePlay: sanitizeValue(googlePlayMatch ? googlePlayMatch[1] : null),
      platforms: sanitizeValue(platformsMatch ? platformsMatch[1] : null)
    };

    // Aliases para placeholders de templates
    extractedInfo.website = extractedInfo.organization;
    extractedInfo.uri = extractedInfo.url;
    extractedInfo.seal = extractedInfo.sealType;

    // Apply templates to handle cases like "{{ page.xxx }}"
    return applyTemplates(extractedInfo);
  } catch (e) {
    console.warn('Failed to fetch README:', e);
    return null;
  }
}

async function fetchIssues(repoName, includeClosedIssues = false) {
  const state = includeClosedIssues ? 'all' : 'open';
  const url = `https://api.github.com/repos/${GITHUB_OWNER}/${repoName}/issues?state=${state}&per_page=100`;
  return await fetchAll(url);
}

async function generateReport() {
  const repoSelect = document.getElementById('repoSelect');
  const repoName = repoSelect.value;
  const statusDiv = document.getElementById('status');
  const generateBtn = document.getElementById('generateReportBtn');

  if (!repoName || repoName === 'Escolha o repositório para gerar o relatório' || repoName === '') {
    statusDiv.className = 'status-message status-error';
    statusDiv.innerHTML = '<i class="bi bi-exclamation-triangle" aria-hidden="true"></i> Por favor selecione um repositório.';
    statusDiv.setAttribute('aria-live', 'assertive');
    return;
  }

  // Add loading state
  generateBtn.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span>A gerar relatório...';
  generateBtn.disabled = true;
  generateBtn.classList.add('disabled');

  statusDiv.className = 'status-message status-info';
  statusDiv.innerHTML = '<i class="bi bi-info-circle" aria-hidden="true"></i> A procurar dados do repositório...';
  statusDiv.setAttribute('aria-live', 'polite');

  try {
    // Fetch both issues (including closed) and README in parallel
    const [issues, readmeInfo] = await Promise.all([
      fetchIssues(repoName, true), // Include closed issues for calculation
      fetchReadmeInfo(repoName)
    ]);

    statusDiv.innerHTML = '<i class="bi bi-info-circle" aria-hidden="true"></i> A processar dados e gerar relatório...';

    // Criar uma cópia das issues para cálculo de percentagens (incluindo OK)
    const issuesForCalculation = [...issues];
    // Agrupar issues para cálculo (sem filtrar OK)
    const groupedForCalculation = groupIssues(issuesForCalculation, false);

    // Filtrar issues OK para exibição no relatório
    const groupedForDisplay = groupIssues(issues, true); // Filter out OK issues
    const html = generateReportHTML(groupedForDisplay, repoName, readmeInfo, groupedForCalculation);

    // Extract number from repo name (e.g., "Report_001" -> "001", "reports_123" -> "123")
    const repoNumberMatch = repoName.match(/(?:reports?_?)(\d+)/i);
    const repoNumber = repoNumberMatch ? repoNumberMatch[1].padStart(3, '0') : '001';
    const filename = `relatorio_app_report_${repoNumber}.html`;

    downloadFile(html, filename);

    statusDiv.className = 'status-message status-success';
    statusDiv.innerHTML = `<i class="bi bi-check-circle" aria-hidden="true"></i> Relatório gerado com sucesso! Consulte a sua pasta de transferências.`;
    statusDiv.setAttribute('aria-live', 'polite');
  } catch (e) {
    statusDiv.className = 'status-message status-error';
    statusDiv.innerHTML = `<i class="bi bi-exclamation-triangle" aria-hidden="true"></i> Erro: ${e.message}`;
    statusDiv.setAttribute('aria-live', 'assertive');
  } finally {
    generateBtn.innerHTML = '<i class="bi bi-download" aria-hidden="true"></i> Gerar e descarregar o relatório';
    generateBtn.disabled = false;
    generateBtn.classList.remove('disabled');
  }
}

async function generateDeclarationReport() {
  const repoSelect = document.getElementById('repoSelect');
  const repoName = repoSelect.value;
  const statusDiv = document.getElementById('status');
  const generateBtn = document.getElementById('generateDeclarationBtn');

  if (!repoName || repoName === 'Escolha o repositório para gerar o relatório' || repoName === '') {
    statusDiv.className = 'status-message status-error';
    statusDiv.innerHTML = '<i class="bi bi-exclamation-triangle" aria-hidden="true"></i> Por favor selecione um repositório.';
    statusDiv.setAttribute('aria-live', 'assertive');
    return;
  }

  // Add loading state
  generateBtn.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span>A gerar relatório...';
  generateBtn.disabled = true;
  generateBtn.classList.add('disabled');

  statusDiv.className = 'status-message status-info';
  statusDiv.innerHTML = '<i class="bi bi-info-circle" aria-hidden="true"></i> A procurar dados do repositório...';
  statusDiv.setAttribute('aria-live', 'polite');

  try {
    // Fetch both issues (including closed) and README in parallel
    const [issues, readmeInfo] = await Promise.all([
      fetchIssues(repoName, true), // Include closed issues for declaration report
      fetchReadmeInfo(repoName)
    ]);

    statusDiv.innerHTML = '<i class="bi bi-info-circle" aria-hidden="true"></i> A processar dados e gerar relatório...';

    // Criar uma cópia das issues para cálculo de percentagens (incluindo OK)
    const issuesForCalculation = [...issues];
    // Agrupar issues para cálculo (sem filtrar OK)
    const groupedForCalculation = groupIssues(issuesForCalculation, false);

    const grouped = groupIssues(issues, false); // Don't filter out OK issues
    const html = generateReportHTML(grouped, repoName, readmeInfo, groupedForCalculation);

    // Extract number from repo name (e.g., "Report_001" -> "001", "reports_123" -> "123")
    const repoNumberMatch = repoName.match(/(?:reports?_?)(\d+)/i);
    const repoNumber = repoNumberMatch ? repoNumberMatch[1].padStart(3, '0') : '001';
    const filename = `declaracao_acessibilidade_app_${repoNumber}.html`;

    downloadFile(html, filename);

    statusDiv.className = 'status-message status-success';
    statusDiv.innerHTML = `<i class="bi bi-check-circle" aria-hidden="true"></i> Relatório para Declaração de Acessibilidade gerado com sucesso! Consulte a sua pasta de transferências.`;
    statusDiv.setAttribute('aria-live', 'polite');
  } catch (e) {
    statusDiv.className = 'status-message status-error';
    statusDiv.innerHTML = `<i class="bi bi-exclamation-triangle" aria-hidden="true"></i> Erro: ${e.message}`;
    statusDiv.setAttribute('aria-live', 'assertive');
  } finally {
    generateBtn.innerHTML = '<i class="bi bi-download" aria-hidden="true"></i> Relatório para anexar à Declaração (contém OKs)';
    generateBtn.disabled = false;
    generateBtn.classList.remove('disabled');
  }
}

// Classificação das etiquetas das issues de aplicações móveis.
// Nas apps existe apenas uma checklist; aceitam-se várias grafias da etiqueta.
const ETIQUETAS = {
  checklist: n => /^chk\s*10\b/.test(n) || /^chk\s*(apps?|m[oó]ve(l|is)|mobile)$/.test(n),
  declaracao: n => ['declaracao', 'declaração', 'dec a11y'].includes(n),
  testes: n => ['testes usabilidade', 'testes de usabilidade', 'testes com utilizadores'].includes(n),
  outras: n => ['outras violações', 'outras violacoes'].includes(n)
};

function groupIssues(issues, filterOkIssues = true) {

  const grouped = {
    'chk10': {},
    'declaracao': {},
    'testesUsabilidade': {},
    'outras': {}
  };

  issues.forEach(issue => {
    // Verificar se issue e labels existem
    if (!issue || !issue.labels || !Array.isArray(issue.labels)) {
      console.warn('Issue malformada ignorada:', issue);
      return;
    }

    // Skip issues with no labels or with "Ok" label (if filterOkIssues is true)
    // Não filtrar issues com label 'ok' para a declaração
    const labels = issue.labels;
    const nomes = labels.map(l => (l && l.name ? l.name.toLowerCase().trim() : ''));
    const hasOkLabel = nomes.includes('ok') || nomes.includes('corrigido');
    const isDeclaration = nomes.some(ETIQUETAS.declaracao);

    if (labels.length === 0 || (filterOkIssues && hasOkLabel && !isDeclaration)) {
      return;
    }

    // Determine checklist type
    let checklistType = 'outras';
    if (nomes.some(ETIQUETAS.checklist)) checklistType = 'chk10';
    else if (isDeclaration) checklistType = 'declaracao';
    else if (nomes.some(ETIQUETAS.testes)) checklistType = 'testesUsabilidade';
    else if (nomes.some(ETIQUETAS.outras)) checklistType = 'outras';
    else if (labels.some(l => l.name && /R \d+\.\d+/.test(l.name))) {
      // Só há uma checklist nas apps: uma issue com etiqueta de requisito (R X.X)
      // e sem outra categoria pertence à checklist dos 10 aspetos.
      checklistType = 'chk10';
    }

    // Find requirement label (R X.X) - Normalizado para evitar falhas por espaços
    const requirementLabel = labels.find(l => l.name && l.name.trim().match(/^R \d+\.\d+$/));
    const requirementName = requirementLabel ? requirementLabel.name.trim() : null;

    // Determine status - verificar N/A primeiro para evitar classificação incorreta
    let status = 'NOK';

    // Verificar várias variações do label N/A com normalização
    const naLabels = labels.filter(l => {
      if (!l.name) return false;
      const normalizedName = l.name.toLowerCase().trim();
      return (
        normalizedName.match(/^n[\/\.]?a$/i) ||
        normalizedName === 'na' ||
        normalizedName === 'n/a' ||
        normalizedName === 'n.a'
      );
    });

    if (naLabels.length > 0) {
      status = 'NA';
    } else if (labels.some(l => {
      if (!l.name) return false;
      const normalizedName = l.name.toLowerCase().trim();
      return normalizedName === 'ok' || normalizedName === 'corrigido';
    })) {
      status = 'OK';
    } else if (labels.some(l => {
      if (!l.name) return false;
      const normalizedName = l.name.toLowerCase().trim();
      return normalizedName === 'melhoria';
    })) {
      status = 'melhoria';
    }

    // Determine group key
    let groupKey;
    if (checklistType === 'declaracao') {
      groupKey = 'declaracao';
    } else if (requirementName) {
      groupKey = requirementName;
    } else {
      // Casos onde não há label de requisito (R X.X)
      if (checklistType === 'outras') groupKey = 'Outras violações';
      else if (checklistType === 'testesUsabilidade') groupKey = 'Testes de usabilidade';
      else groupKey = 'Outras violações (sem requisito especificado)';
    }

    if (groupKey && !grouped[checklistType][groupKey]) {
      grouped[checklistType][groupKey] = [];
    }
    if (groupKey) {
      grouped[checklistType][groupKey].push({ ...issue, status });
    }
  });

  return grouped;
}

function generateReportHTML(grouped, repoName, readmeInfo = null, groupedForCalculation = null) {
  console.log('Starting generateReportHTML for', repoName);
  const startTime = performance.now();

  try {
    const dataForCalculation = groupedForCalculation || grouped;
    const safeData = {
      chk10: dataForCalculation.chk10 || {},
      declaracao: dataForCalculation.declaracao || {},
      testesUsabilidade: dataForCalculation.testesUsabilidade || {},
      outras: dataForCalculation.outras || {}
    };

    const currentDateRaw = new Date().toLocaleDateString('pt-PT', { year: 'numeric', month: 'long' });
    const currentDate = currentDateRaw.charAt(0).toUpperCase() + currentDateRaw.slice(1);
    const reportDate = readmeInfo?.date || currentDate;
    const organization = readmeInfo?.organization || repoName;
    const owner = readmeInfo?.owner ? `Propriedade: ${readmeInfo.owner}` : `Propriedade: Proprietário do ${repoName}`;
    const appUrl = readmeInfo?.url || '';
    const sealType = readmeInfo?.sealType ? `Candidatura: ${readmeInfo.sealType}` : 'Candidatura: não indicada no README';
    const linkExterno = (rotulo, url) => url ? `<li>${rotulo}: <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a></li>` : '';

    // Resultado do Selo para aplicações móveis
    const resultado = getResultadoSelo(safeData);
    const candidatura = getNivelCandidatura(readmeInfo?.sealType);

    const lastUpdateDate = new Date();
    const formattedDate = lastUpdateDate.toLocaleDateString('pt-PT', { day: 'numeric', month: 'numeric', year: 'numeric' });
    const lastUpdate = `Última atualização: ${formattedDate}`;

    let progressInfo = { percentage: 0 };
    try {
      progressInfo = calculateProgress(safeData);
      console.log('Progress calculated:', progressInfo);
    } catch (e) {
      console.warn('Error calculating progress:', e);
    }

    const htmlParts = [];

    // Head and CSS
    htmlParts.push(`<!DOCTYPE html>
<html lang="pt">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Relatório ${organization}</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
  <style>
    .skip-link { position: absolute; top: -40px; left: 0; background: #000; color: white; padding: 8px; z-index: 100; transition: top 0.3s ease; }
    .skip-link:focus { top: 0; }
    .visually-hidden-focusable:not(:focus):not(:focus-within) { position: absolute !important; width: 1px !important; height: 1px !important; padding: 0 !important; margin: -1px !important; overflow: hidden !important; clip: rect(0,0,0,0) !important; white-space: nowrap !important; border: 0 !important; }
    body { 
      background-color: #ffffff; 
      padding-top: 2rem; 
      padding-bottom: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      min-height: 100vh;
    }
    .container { 
      max-width: 900px;
      width: 100%;
      background-color: transparent; 
      padding-top: 1rem;
      padding-bottom: 2rem;
      padding-left: 1rem;
      padding-right: 1rem;
    }
    .report-footer {
      width: 100%;
      align-self: stretch;
      background-color: #ffffff;
      color: #4a5568;
      text-align: center;
      padding: 1.25rem 1rem;
      font-size: 0.8rem;
      border-top: 1px solid #e0e0e0;
      margin-top: auto;
    }
    .report-footer p { margin: 0.2rem 0; }
    h1 { font-size: 1.8rem; margin-bottom: 1.5rem; }
    em {font-size: 1.3rem;}
    .status-ok { color: #ffffff; background-color: #0E8A16; padding: 0.25rem 0.5rem; border-radius: 50px; font-weight: 500; display: inline-block; }
    .status-nok { color: #ffffff; background-color: #B60205; padding: 0.25rem 0.5rem; border-radius: 50px; font-weight: 500; display: inline-block; }
    .status-melhoria { color: #856404; background-color: #fff3cd; padding: 0.25rem 0.5rem; border-radius: 50px; font-weight: 500; display: inline-block; }
    .status-na { color: #000; background-color: #C2E0C6; padding: 0.25rem 0.5rem; border-radius: 50px; font-weight: 500; display: inline-block; }
    .requirement-title { margin-top: 2rem; }
    .requirement-title h4, .requirement-title h3 { color: #000; }
    .mb-4 ul li a { color: #1e3a8a; text-decoration: none; }
    .mb-4 ul li a:hover { color: #1e40af; text-decoration: underline; }
    summary.index-summary { display: list-item; font-weight: 700; font-size: 1.25rem !important; color: #000; cursor: pointer; }
    summary.index-summary:focus { outline: 3px solid #333399; outline-offset: 2px; }
    .evidence-list { list-style-type: disc; padding-left: 1.5rem; margin: 1rem 0; }
    .evidence-item { margin: 0.5rem 0; padding: 1.5rem; border-radius: 4px; background-color: #f6f6f6; color: #000; list-style: none; margin-left: -1.5rem; border-style: solid; border-width: 0.1rem 0.1rem 0.2rem 0.1rem; border-color: #949494; }
    .evidence-labels { font-size: 0.85em; display: inline-flex; flex-wrap: wrap; gap: 0.25rem; }
    .label-tag { padding: 0.125rem 0.375rem; border-radius: 1rem; font-size: 0.75rem; font-weight: 500; color: white; display: inline-block; margin-right: 0.25rem; }
    .label-checklist { background-color: #5319E7; }
    .label-auto { background-color: #5319E7; }
    .label-declaracao { background-color: #5319E7; }
    .label-outras { background-color: #5319E7; }
    .label-melhoria { background-color: #FBCA04; color: #000; }
    .label-na { background-color: #C2E0C6; color: #000; }
    .label-ok { background-color: #0E8A16; }
    .label-nok { background-color: #B60205; }
    .label-requisito { background-color: #0052CC; }
    .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
    .report-section { border-bottom: 3px solid #000000; padding-bottom: 2rem; margin-bottom: 2rem; }
    .report-section:last-of-type { border-bottom: none; }
    .checklist-section { border-bottom: 3px solid #000000; padding-bottom: 1.5rem; margin-bottom: 1.5rem; }
    .avaliacao-manual-section { padding-bottom: 1.5rem; margin-bottom: 1.5rem; }
    .checklist-section:last-of-type { border-bottom: none; }
    .issue-link { color: #1e3a8a; text-decoration: none; }
    .issue-link:hover { text-decoration: underline; color: #1e40af; }
    table.table caption { caption-side: top; text-align: left; padding-bottom: 0.5rem; font-weight: 600; color: #000; }
  </style>
</head>
<body>
  <a href="#conteudo-principal" class="skip-link visually-hidden-focusable">Saltar para o conteúdo principal</a>
  <div class="container mt-4" id="conteudo-principal">
    <header class="mb-4">
        <h1>Relatório Avaliação de Candidatura<br><em>${organization}</em></h1>
    </header>

    <section class="mb-4">
      <ul>
        <li>Avaliação feita por: ARTE. I.P. - Núcleo de Experiência e Usabilidade</li>
        <li>Tipo: aplicação móvel</li>
        ${readmeInfo?.creationDate ? `<li>Data de criação: ${readmeInfo.creationDate}</li>` : ''}
        <li>${lastUpdate}</li>
        ${linkExterno('URL', appUrl)}
        ${linkExterno('App Store', readmeInfo?.appStore)}
        ${linkExterno('Google Play', readmeInfo?.googlePlay)}
        ${readmeInfo?.platforms ? `<li>Plataformas: ${escapeHtml(readmeInfo.platforms)}</li>` : ''}
        <li>${owner}</li>
        <li>${sealType}</li>
        <li>Progresso (% de requisitos auditados): ${progressInfo.percentage}% (${progressInfo.audited}/${progressInfo.total})</li>
      </ul>
    </section>`);

    // INDEX
    console.log('Generating index...');
    try {
      let indexHtml = `
    <nav class="mb-4 report-section" aria-label="Índice">
      <details open>
        <summary class="index-summary">Índice</summary>
        <ul>
          <li><a href="#introducao">Introdução</a></li>
          ${hasIssues(grouped.declaracao) ? '<li><a href="#declaracao">Declaração de Acessibilidade</a></li>' : ''}
          ${hasIssues({ ...grouped.chk10, ...grouped.outras }) ? `
          <li><a href="#avaliacao-manual">Avaliação manual</a>
            <ul class="indent-list">
              ${hasIssues(grouped.chk10) ? `
              <li><a href="#checklist-10-aspetos">Checklist 10 aspetos (aplicações móveis)</a>
                <ul class="indent-list">
                  ${sortRequirements(grouped.chk10).filter(req => grouped.chk10[req].length > 0).map(req => `<li><a href="#req-chk10-${req.replace(/\s+/g, '-').toLowerCase()}">${plainTitle(getRequirementTitle(req, 'chk10'))}</a></li>`).join('')}
                </ul>
              </li>` : ''}
              ${hasIssues(grouped.outras) ? '<li><a href="#outras-violacoes">Outras violações</a></li>' : ''}
            </ul>
          </li>` : ''}
          ${hasIssues(grouped.testesUsabilidade) ? '<li><a href="#testes-usabilidade">Testes com utilizadores</a></li>' : ''}
          <li><a href="#etiquetas">Significado das etiquetas utilizadas</a></li>
        </ul>
      </details>
    </nav>`;
      htmlParts.push(indexHtml);
    } catch (e) {
      console.error('Error generating index:', e);
      htmlParts.push('<p class="alert alert-danger">Erro ao gerar índice do relatório.</p>');
    }

    // INTRODUCAO
    console.log('Generating introduction...');
    try {
      const temChecklist = hasIssues(safeData.chk10);
      const nivelHtml = resultado.nivel
        ? `<strong>alcança o nível <span class="status-ok"><span class="sr-only">etiqueta: </span>Selo ${resultado.nivel}</span></strong>`
        : `<strong><span class="status-nok"><span class="sr-only">etiqueta: </span>não passa</span></strong> nos requisitos mínimos (Selo Bronze)`;

      let introHtml = `
    <section id="introducao" class="mb-5 report-section">
      <h2>Introdução</h2>`;

      if (temChecklist) {
        introHtml += `
      <p>A aplicação móvel <strong>${organization}</strong> ${nivelHtml} do Selo de Usabilidade e Acessibilidade.</p>`;
        if (candidatura) {
          const passaCandidatura = resultado.nivel && NIVEIS_SELO.indexOf(resultado.nivel) >= NIVEIS_SELO.indexOf(candidatura);
          introHtml += `
      <p>Candidatura a Selo ${candidatura}: <strong><span class="status-${passaCandidatura ? 'ok' : 'nok'}"><span class="sr-only">etiqueta: </span>${passaCandidatura ? 'passa' : 'não passa'}</span></strong></p>`;
        }
      } else {
        introHtml += `
      <p>Ainda não existem evidências da checklist "10 aspetos críticos de acessibilidade funcional para aplicações móveis" neste repositório, pelo que não é possível determinar o nível do Selo.</p>`;
      }

      const manualStatus = temChecklist ? (resultado.nivel ? 'ok' : 'nok') : 'na';
      introHtml += `
      <table class="table table-bordered">
        <caption>Estado das avaliações efetuadas</caption>
        <thead><tr><th>Tipo de avaliação</th><th>Estado</th></tr></thead>
        <tbody>
          <tr><td>Avaliação Manual</td><td><span class="status-${manualStatus}"><span class="sr-only">etiqueta: </span>${formatStatusForChecklistDisplay(manualStatus)}</span>${manualStatus === 'ok' ? getImprovementText(safeData.chk10) : ''}</td></tr>
          <tr><td>Testes com utilizadores</td><td>${resultado.testes === 'sem-evidencias' ? 'Sem evidências' : `<span class="status-${resultado.testes}"><span class="sr-only">etiqueta: </span>${formatStatusForChecklistDisplay(resultado.testes)}</span>`}</td></tr>
        </tbody>
      </table>`;

      if (temChecklist) {
        introHtml += `
      <p>Da avaliação manual efetuada obteve-se o resultado que se sintetiza na tabela seguinte.</p>
      <table class="table table-bordered">
        <caption>Nível de conformidade da avaliação manual</caption>
        <thead><tr><th>Checklist</th><th>Conformidade alcançada</th><th>Nível alcançado</th></tr></thead>
        <tbody>
          <tr><td>10 aspetos (aplicações móveis)</td><td>${calculateConformance(safeData.chk10)}</td><td><span class="status-${resultado.nivel ? 'ok' : 'nok'}"><span class="sr-only">etiqueta: </span>${resultado.nivel ? `Selo ${resultado.nivel}` : 'Não passa'}</span></td></tr>
        </tbody>
      </table>
      <p><strong>Nota:</strong> no esquema de certificação das aplicações móveis existe apenas uma checklist e não se usam validadores automáticos. O nível do Selo é atribuído em função da percentagem de requisitos aplicáveis satisfeitos:</p>
      <ul>
        <li><strong>Bronze</strong>: 50% ou mais, mas abaixo de 75%;</li>
        <li><strong>Prata</strong>: 75% ou mais;</li>
        <li><strong>Ouro</strong>: 100% e testes com utilizadores efetuados.</li>
      </ul>`;
        if (resultado.percentagem === 100 && resultado.nivel !== 'Ouro') {
          introHtml += `
      <p>A checklist está 100% satisfeita. Para o Selo Ouro falta evidenciar os testes com utilizadores (consulte os <a href="https://selo.usabilidade.gov.pt/requisitos/#t3-2" target="_blank" rel="noopener noreferrer">requisitos para aplicações móveis</a>).</p>`;
        }
        if (progressInfo.total > 0 && progressInfo.audited < progressInfo.total) {
          introHtml += `
      <p><strong>Atenção:</strong> foram auditados ${progressInfo.audited} dos ${progressInfo.total} requisitos da checklist. A conformidade é calculada sobre os requisitos auditados.</p>`;
        }
      }

      if (getOverallStatus(safeData.declaracao) === 'nok') {
        introHtml += '<p>Verificámos também que a Declaração de Acessibilidade não se encontra corretamente afixada. Consulte o capítulo "Declaração de acessibilidade" para saber o que tem de corrigir.</p>';
      }

      introHtml += `</section>`;
      htmlParts.push(introHtml);
    } catch (e) {
      console.error('Error generating introduction:', e);
      htmlParts.push('<p class="alert alert-danger">Erro ao gerar introdução do relatório.</p>');
    }

    // DECLARACAO
    if (hasIssues(grouped.declaracao)) {
      console.log('Generating declaration section...');
      try {
        const declStatus = getOverallStatus(safeData.declaracao);
        let declHtml = `
    <section id="declaracao" class="mb-5 report-section">
      <h2>Declaração de Acessibilidade</h2>
      <p><span class="status-${declStatus}"><span class="sr-only">etiqueta: </span>${formatStatusForChecklistDisplay(declStatus)}</span></p>
      <p>De acordo com o <a href="https://www.acessibilidade.gov.pt/blogue/categoria-acessibilidade/dl-n-o-83-2018-acessibilidade-dos-sitios-web-e-das-aplicacoes-moveis/#n8" target="_blank" rel="noopener noreferrer">artigo 8º do DL n.º 83/2018</a>, todos os sítios web e todas as aplicações móveis têm de ostentar uma Declaração de Acessibilidade. A Declaração é o documento na qual a organização evidencia o trabalho levado a efeito para tornar os seus conteúdos e serviços digitais mais acessíveis, disponibilizando ainda contactos para ajuda adicional.</p>
      <p>No caso das aplicações móveis, a Declaração deve ser publicada numa página de acesso público no sítio Web do proprietário ou da aplicação. Na própria aplicação (na página "ajuda" ou "informações adicionais") e/ou na ficha da aplicação na loja onde está disponível deve existir uma hiperligação para a Declaração.</p>
      <p>Lista de evidências recolhidas:</p>
      <ul class="evidence-list">`;

        Object.values(grouped.declaracao).flat().forEach(issue => {
          const labelTags = issue.labels.map(label => {
            const labelName = label.name;
            let labelClass = 'label-tag';
            if (labelName.includes('dec') || labelName.includes('a11y')) labelClass += ' label-declaracao';
            else if (labelName.toLowerCase().includes('melhoria')) labelClass += ' label-melhoria';
            else if (labelName.toLowerCase().match(/^n[\/\.]?a$/i) || labelName.toLowerCase() === 'na') labelClass += ' label-na';
            else if (labelName.toLowerCase() === 'ok' || labelName.toLowerCase() === 'corrigido') labelClass += ' label-ok';
            else if (labelName.toLowerCase() === 'nok') labelClass += ' label-nok';
            else labelClass += ' label-checklist';
            return `<span class="${labelClass}"><span class="sr-only">etiqueta: </span>${escapeHtml(labelName)}</span>`;
          }).join('');

          declHtml += `
            <li class="evidence-item">
              <p><span class="visually-hidden">evidência: </span><a href="${issue.html_url}" class="issue-link" target="_blank" rel="noopener noreferrer">issue #${issue.number}</a> <strong>${getCleanIssueTitle(issue)}</strong></p>
              <div class="evidence-labels">${labelTags}</div>
              ${processIssueContent(issue)}
            </li>`;
        });

        declHtml += `</ul></section>`;
        htmlParts.push(declHtml);
      } catch (e) {
        console.error('Error generating declaration section:', e);
        htmlParts.push('<p class="alert alert-danger">Erro ao gerar secção de Declaração de Acessibilidade.</p>');
      }
    }

    // AVALIACAO MANUAL (única avaliação nas apps: não há avaliação automática)
    if (hasIssues({ ...safeData.chk10, ...safeData.outras })) {
      console.log('Generating manual evaluation section...');
      try {
        const temChecklist = hasIssues(safeData.chk10);
        const manualStatus = temChecklist ? (resultado.nivel ? 'ok' : 'nok') : 'na';
        let manualHtml = `
    <section id="avaliacao-manual" class="mb-5 mt-5 avaliacao-manual-section">
      <h2>Avaliação manual</h2>
      <p><span class="status-${manualStatus}"><span class="sr-only">etiqueta: </span>${formatStatusForChecklistDisplay(manualStatus)}</span>${manualStatus === 'ok' ? getImprovementText(safeData.chk10) : ''}</p>
      <p>A avaliação manual é feita por inspeção pericial dos requisitos constantes da checklist <a href="https://selo.usabilidade.gov.pt/requisitos/10aspetosaplicacoesmoveis/" target="_blank" rel="noopener noreferrer"><strong>10 aspetos críticos de acessibilidade funcional para aplicações móveis</strong></a>. No esquema de certificação das aplicações móveis existe apenas esta checklist e não se usam validadores automáticos de práticas de acessibilidade.</p>
      <p>Sempre que os auditores localizam uma falha grave de um requisito de acessibilidade que, embora não faça parte do esquema de requisitos do Selo, se enquadre no âmbito das violações das WCAG 2.1 'AA' do W3C, tal referência é anotada em "Outras violações" do presente capítulo. Apesar destas violações não se apresentarem com carácter vinculativo no esquema de requisitos do Selo, recomenda-se que as mesmas sejam corrigidas.</p>`;

        // CHK10 (aplicações móveis)
        if (temChecklist) {
          manualHtml += `
      <div class="checklist-section">
        <h3 id="checklist-10-aspetos">Checklist 10 aspetos (aplicações móveis)</h3>
        <p><span class="status-${resultado.nivel ? 'ok' : 'nok'}"><span class="sr-only">etiqueta: </span>${resultado.nivel ? `Selo ${resultado.nivel}` : 'Não passa'}</span>${resultado.nivel ? getImprovementText(safeData.chk10) : ''}</p>
        ${calculateDetailedStats(safeData.chk10, 'Checklist 10 aspetos (aplicações móveis)')}
        ${generateRequirementsSection(grouped.chk10, 'chk10')}
      </div>`;
        }

        // OUTRAS
        if (hasIssues(grouped.outras)) {
          manualHtml += `
      <div class="checklist-section">
        <h3 id="outras-violacoes">Outras violações</h3>
        ${generateRequirementsSection(grouped.outras, 'outras')}
      </div>`;
        }

        manualHtml += `</section>`;
        htmlParts.push(manualHtml);
      } catch (e) {
        console.error('Error generating manual evaluation section:', e);
        htmlParts.push('<p class="alert alert-danger">Erro ao gerar secção de Avaliação Manual.</p>');
      }
    }

    // TESTES COM UTILIZADORES
    if (hasIssues(safeData.testesUsabilidade)) {
      console.log('Generating usability tests section...');
      try {
        let usabilityHtml = `
    <section id="testes-usabilidade" class="mb-5 report-section">
      <h2>Testes com utilizadores</h2>
      <p><span class="status-${resultado.testes}"><span class="sr-only">etiqueta: </span>${formatStatusForChecklistDisplay(resultado.testes)}</span></p>
      <p>Os testes com utilizadores são exigidos para o Selo Ouro e são iguais aos exigidos para os sítios Web.</p>
      ${generateRequirementsSection(grouped.testesUsabilidade, 'testesUsabilidade')}
    </section>`;
        htmlParts.push(usabilityHtml);
      } catch (e) {
        console.error('Error generating usability tests section:', e);
      }
    }

    // ETIQUETAS
    htmlParts.push(`
    <section id="etiquetas" class="mb-5 report-section">
      <h2>Significado das etiquetas utilizadas</h2>
      <ul>
        <li><span class="label-tag label-ok"><span class="sr-only">etiqueta: </span>OK</span> - status OK</li>
        <li><span class="label-tag label-ok"><span class="sr-only">etiqueta: </span>corrigido</span> - status OK (corrigido)</li>
        <li><span class="label-tag label-melhoria"><span class="sr-only">etiqueta: </span>melhoria</span> - status OK, mas pode melhorar</li>
        <li><span class="label-tag label-nok"><span class="sr-only">etiqueta: </span>NOK</span> - status Not OK</li>
        <li><span class="label-tag label-na"><span class="sr-only">etiqueta: </span>N/A</span> - status Não Aplicável</li>
        <li><span class="label-tag label-checklist"><span class="sr-only">etiqueta: </span>chk10 apps</span> - checklist 10 Aspetos críticos de acessibilidade funcional para aplicações móveis</li>
        <li><span class="label-tag label-requisito"><span class="sr-only">etiqueta: </span>R 1.1</span> - requisito da checklist</li>
        <li><span class="label-tag label-outras"><span class="sr-only">etiqueta: </span>outras violações</span> - permite construir o subcapítulo "Outras violações", o qual integra o capítulo "Avaliação manual"</li>
        <li><span class="label-tag label-declaracao"><span class="sr-only">etiqueta: </span>dec a11y</span> - permite construir o capítulo "Declaração de acessibilidade e usabilidade"</li>
        <li><span class="label-tag label-checklist"><span class="sr-only">etiqueta: </span>testes usabilidade</span> - permite construir o capítulo "Testes com utilizadores"</li>
      </ul>
    </section>`);

    // FOOTER (fora do container, largura 100%)
    htmlParts.push(`
  </div>
  <footer class="report-footer">
    <p>© 2026 ARTE - Agência para a Reforma Tecnológica do Estado, I.P. Todos os Direitos Reservados.</p>
    <p><em lang="en">GitReports</em> (aplicações móveis) v1.0 - relatório gerado automaticamente a partir dos <em lang="en">issues</em> do GitHub</p>
  </footer>
  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
</body>
</html>`);

    const finalHtml = htmlParts.join('\n');
    const endTime = performance.now();
    console.log(`Finished generateReportHTML successfully in ${Math.round(endTime - startTime)}ms. Total size: ${finalHtml.length} chars.`);
    return finalHtml;
  } catch (e) {
    console.error('Fatal error in generateReportHTML:', e);
    throw e;
  }
}

function sortRequirements(requirements) {
  if (!requirements) return [];
  return Object.keys(requirements).sort((a, b) => {
    // Extract numbers from requirement codes like "R 1.1", "R 2.3", etc.
    const getNumbers = (req) => {
      const match = req.match(/R (\d+)\.(\d+)/);
      if (match) {
        return [parseInt(match[1]), parseInt(match[2])];
      }
      return [999, 999]; // Put non-matching requirements at the end
    };

    const [aMajor, aMinor] = getNumbers(a);
    const [bMajor, bMinor] = getNumbers(b);

    if (aMajor !== bMajor) {
      return aMajor - bMajor;
    }
    return aMinor - bMinor;
  });
}

function generateRequirementsSection(requirements, checklistType = 'outras') {
  if (!requirements) return '';
  let html = '';
  const sortedRequirements = sortRequirements(requirements);

  for (const requirement of sortedRequirements) {
    try {
      const issues = requirements[requirement];
      if (!issues || issues.length === 0) continue;

      const overallStatus = getRequirementStatus(issues);
      const displayTitle = getRequirementTitle(requirement, checklistType);
      // Use h4 for all requirement titles to maintain proper heading hierarchy

      // Only add the heading if there's a title to display
      if (displayTitle) {
        const reqId = `req-${checklistType}-${requirement.replace(/\s+/g, '-').toLowerCase()}`;
        html += `<h4 class="requirement-title" id="${reqId}">${plainTitle(displayTitle)}</h4>\n`;
      }

      html += `<div class="requirement-content">\n`;
      if (requirement !== 'declaracao') {
        const statusClass = `status-${overallStatus.toLowerCase()}`;
        const statusText = formatStatusForRequirementDisplay(overallStatus, issues);
        const improvementText = overallStatus === 'ok' ? getImprovementText(issues) : '';
        html += `<p><span class="${statusClass}"><span class="sr-only">etiqueta: </span>${statusText}</span>${improvementText}</p>\n`;
      }

      html += `<p>Lista de evidências recolhidas:</p>\n<ul class="evidence-list">\n`;
      // Verificar se issues é um array antes de iterar
      if (Array.isArray(issues)) {
        issues.forEach(issue => {
          // Verificar se issue existe e tem labels
          if (issue && Array.isArray(issue.labels)) {
            // Create individual label tags with colors
            const labelTags = issue.labels.map(label => {
              const labelName = label.name;
              let labelClass = 'label-tag';

              // Determine label color based on content
              if (labelName.includes('chk') || labelName.includes('web')) {
                labelClass += ' label-checklist';
              } else if (labelName.includes('auto')) {
                labelClass += ' label-auto';
              } else if (labelName.includes('dec') || labelName.includes('a11y')) {
                labelClass += ' label-declaracao';
              } else if (labelName.includes('outras') || labelName.includes('violacoes')) {
                labelClass += ' label-outras';
              } else if (labelName.includes('testes') && labelName.includes('usabilidade')) {
                labelClass += ' label-checklist';
              } else if (labelName.toLowerCase().includes('melhoria')) {
                labelClass += ' label-melhoria';
              } else if (labelName.toLowerCase().match(/^n[\/\.]?a$/i) || labelName.toLowerCase() === 'na') {
                labelClass += ' label-na';
              } else if (labelName.toLowerCase() === 'ok' || labelName.toLowerCase() === 'corrigido') {
                labelClass += ' label-ok';
              } else if (labelName.toLowerCase() === 'nok') {
                labelClass += ' label-nok';
              } else if (labelName.match(/R \d+\.\d+/)) {
                labelClass += ' label-requisito';
              } else {
                labelClass += ' label-checklist'; // default to purple
              }

              return `<span class="${labelClass}"><span class="sr-only">etiqueta: </span>${escapeHtml(labelName)}</span>`;
            }).join('');

            html += `
              <li class="evidence-item">
                <p><span class="visually-hidden">evidência: </span><a href="${issue.html_url}" class="issue-link" target="_blank" rel="noopener noreferrer">issue #${issue.number}</a> <strong>${getCleanIssueTitle(issue)}</strong></p>
                <div class="evidence-labels">${labelTags}</div>
                ${processIssueContent(issue)}
              </li>`;
          }
        });
      }
      html += '</ul>\n</div>\n';
    } catch (e) {
      console.error(`Error in generateRequirementsSection for ${requirement}:`, e);
      html += `<p class="alert alert-warning">Erro ao gerar detalhes do requisito: ${requirement}</p>`;
    }
  }
  return html;
}

function getRequirementStatus(issues) {
  // Verificar se issues é um array
  if (!Array.isArray(issues)) {
    return 'na'; // Se não for um array, retornar 'na'
  }

  // Se não houver issues, retornar 'na'
  if (issues.length === 0) {
    return 'na';
  }

  const statuses = issues.map(issue => issue && issue.status ? issue.status : 'NA');

  // Se todas as issues são NA, o requisito é NA
  if (statuses.every(s => s === 'NA')) {
    return 'na';
  }

  // Para requisitos agrupados (múltiplas issues):
  // SÓ é OK se TODAS as issues forem OK (excluindo N/A)
  const applicableStatuses = statuses.filter(s => s !== 'NA');

  if (applicableStatuses.length === 0) {
    // Se só há N/A, já foi tratado acima
    return 'na';
  }
  // Requisito é OK se TODAS as issues aplicáveis forem OK ou melhoria
  if (applicableStatuses.every(s => s === 'OK' || s === 'melhoria')) {
    return 'ok';
  }

  // Qualquer issue NOK torna o requisito NOK
  return 'nok';
}

function getOverallStatus(section) {


  const requirements = Object.keys(section);
  if (requirements.length === 0) return 'na';

  // Avaliar status por requisito agrupado, não por issue individual
  const requirementStatuses = requirements.map(req => getRequirementStatus(section[req]));

  // Se todos os requisitos são NA, retornar 'na'
  if (requirementStatuses.every(s => s === 'na')) return 'na';

  // Se todos os requisitos são OK ou NA (mas não só NA), e pelo menos um é OK
  if (requirementStatuses.every(s => s === 'ok' || s === 'na' || s === 'melhoria') && requirementStatuses.some(s => s === 'ok')) return 'ok';

  // Caso contrário é NOK
  return 'nok';
}

// Função para contar o número de melhorias em uma seção
function countMelhorias(section) {
  if (!section) return 0;

  let count = 0;

  // Se section é um array (lista de issues), contar diretamente
  if (Array.isArray(section)) {
    for (const issue of section) {
      if (issue && issue.status === 'melhoria') {
        count++;
      }
    }
    return count;
  }

  // Se section é um objeto (estrutura de seção), iterar pelos requisitos
  const requirements = Object.keys(section);

  for (const req of requirements) {
    const issues = section[req];
    // Verificar se issues é um array antes de iterar
    if (Array.isArray(issues)) {
      for (const issue of issues) {
        if (issue && issue.status === 'melhoria') {
          count++;
        }
      }
    }
  }

  return count;
}

// Helper function to format status for display at checklist level (no improvements text)
function formatStatusForChecklistDisplay(status) {
  if (status === 'na') return 'N/A';
  if (status === 'ok' || status === 'melhoria') {
    return 'OK';
  }
  return status.toUpperCase();
}

// Helper function to format status for display at requirement level (with improvements text)
function formatStatusForRequirementDisplay(status, section) {
  if (status === 'na') return 'N/A';
  if (status === 'ok' || status === 'melhoria') {
    return 'OK';
  }
  return status.toUpperCase();
}

// Helper function to get improvement text for requirements
function getImprovementText(section) {
  const melhorias = section && typeof section === 'object' ? countMelhorias(section) : 0;
  if (melhorias > 0) {
    const melhoriaText = melhorias === 1 ? 'melhoria' : 'melhorias';
    return ` (no entanto contém ${melhorias} ${melhoriaText} que se recomenda efetuar)`;
  }
  return '';
}

// Helper function to format status for display (legacy - keeping for compatibility)
function formatStatusForDisplay(status, section) {
  if (status === 'na') return 'N/A';
  if (status === 'ok' || status === 'melhoria') {
    return 'OK';
  }
  return status.toUpperCase();
}

// Níveis do Selo para aplicações móveis, por ordem crescente
// (https://selo.usabilidade.gov.pt/requisitos/#t3-2)
const NIVEIS_SELO = ['Bronze', 'Prata', 'Ouro'];

// Conformidade de uma checklist: requisitos OK sobre requisitos aplicáveis (exclui N/A)
function getConformidade(section) {
  const requirements = Object.keys(section || {});
  const aplicaveis = requirements.filter(req => getRequirementStatus(section[req]) !== 'na');
  const passados = aplicaveis.filter(req => getRequirementStatus(section[req]) === 'ok').length;
  const percentagem = aplicaveis.length > 0 ? (passados / aplicaveis.length) * 100 : 0;
  return { passados, aplicaveis: aplicaveis.length, percentagem };
}

// Nível alcançado pela aplicação:
//  - Bronze: ≥50% e <75% da checklist
//  - Prata:  ≥75% da checklist
//  - Ouro:   100% da checklist e testes com utilizadores efetuados (OK)
// Devolve { nivel: 'Bronze'|'Prata'|'Ouro'|null, percentagem, testes: 'ok'|'nok'|'na'|'sem-evidencias' }
function getResultadoSelo(data) {
  const { percentagem, aplicaveis } = getConformidade(data.chk10);
  const testes = hasIssues(data.testesUsabilidade) ? getOverallStatus(data.testesUsabilidade) : 'sem-evidencias';

  let nivel = null;
  if (aplicaveis > 0) {
    if (percentagem === 100 && testes === 'ok') nivel = 'Ouro';
    else if (percentagem >= 75) nivel = 'Prata';
    else if (percentagem >= 50) nivel = 'Bronze';
  }
  return { nivel, percentagem, testes };
}

// Nível pretendido na candidatura, a partir do campo "Candidatura"/"seal" do README
function getNivelCandidatura(sealType) {
  if (!sealType) return null;
  const s = sealType.toLowerCase();
  if (s.includes('ouro')) return 'Ouro';
  if (s.includes('prata')) return 'Prata';
  if (s.includes('bronze')) return 'Bronze';
  return null;
}

function calculateConformance(section) {
  const requirements = Object.keys(section);
  if (requirements.length === 0) return '0% (0/0)';

  // Filtrar apenas requisitos aplicáveis (não N/A)
  const applicableRequirements = requirements.filter(req => {
    const status = getRequirementStatus(section[req]);
    return status !== 'na';
  });

  if (applicableRequirements.length === 0) return '0% (0/0)';

  const passedRequirements = applicableRequirements.filter(req => {
    const status = getRequirementStatus(section[req]);
    return status === 'ok';
  }).length;

  const percentage = ((passedRequirements / applicableRequirements.length) * 100).toFixed(1);
  return `${percentage}% (${passedRequirements}/${applicableRequirements.length})`;
}

function calculateDetailedStats(section, checklistName) {
  const requirements = Object.keys(section);
  if (requirements.length === 0) return '';

  let okCount = 0;
  let nokCount = 0;
  let naCount = 0;

  requirements.forEach(req => {
    const status = getRequirementStatus(section[req]);
    if (status === 'ok') okCount++;
    else if (status === 'nok') nokCount++;
    else if (status === 'na') naCount++;
  });

  const passedRequirements = okCount;
  const applicableRequirements = requirements.length - naCount; // Excluir N/A do total

  // Se não há requisitos aplicáveis, mostrar 0%
  const percentage = applicableRequirements > 0 ? ((passedRequirements / applicableRequirements) * 100).toFixed(1) : '0.0';

  // Para avaliação automática, não mostrar nenhuma informação sobre requisitos
  if (checklistName === 'Avaliação automática') {
    return ``;

  } else {
    // Para outras checklists, mostrar o nível de conformidade
    return `
      <p><strong>Nível de conformidade:</strong></p>
        <ul>
          <li><strong>${checklistName}</strong>: ${percentage}% (${passedRequirements}/${applicableRequirements})
            <ul>
              <li>Requisitos avaliados: ${requirements.length} (${naCount > 0 ? `${naCount} N/A excluído${naCount > 1 ? 's' : ''}, ` : ''}${applicableRequirements} aplicáveis)</li>
              ${passedRequirements > 0 ? `<li>Requisitos OK: ${passedRequirements}</li>` : ''}
              <li>Requisitos NOK: ${nokCount}</li>
              ${naCount > 0 ? `<li>Requisitos N/A: ${naCount}</li>` : ''}
            </ul>
          </li>
        </ul>
    `;
  }
}

function hasIssues(section) {
  return Object.keys(section).length > 0 && Object.values(section).some(issues => issues.length > 0);
}

function getRequirementTitle(requirement, checklistType) {
  if (!requirement) return '';
  const normalizedReq = requirement.trim();
  // Checklist "10 aspetos críticos de acessibilidade funcional para aplicações móveis"
  // https://selo.usabilidade.gov.pt/requisitos/10aspetosaplicacoesmoveis/
  const chk10Requirements = {
    'R 1.1': 'Requisito 1.1 - Quantidade razoável de conteúdo exibida de cada vez',
    'R 1.2': 'Requisito 1.2 - Botões e controlos suficientemente grandes para serem percecionados pela visão e selecionáveis pelo toque',
    'R 1.3': 'Requisito 1.3 - Campos de formulário posicionados abaixo dos seus rótulos',
    'R 2.1': 'Requisito 2.1 - Controlos de toque são ativados após deixar de exercer pressão (up event) e não após o toque inicial (down event)',
    'R 2.2': 'Requisito 2.2 - Funcionalidades ativadas através do movimento, inclinação, ou do sacudir físico do dispositivo podem ser desativadas',
    'R 2.3': 'Requisito 2.3 - Funcionalidades ativadas através do movimento físico do dispositivo podem ser operadas através de componentes de interface',
    'R 2.4': 'Requisito 2.4 - Gestos Multiponto (uso simultâneo de vários dedos) ou gestos baseados no desenho de uma trajetória estão também disponíveis com gestos que fazem uso do toque de um só ponto ou que não obrigam a desenhar uma trajetória',
    'R 3.1': 'Requisito 3.1 - Sempre que se faz uso de gestos não padronizados, são fornecidas indicações no ecrã e texto acessível que dão conta da sua existência e de como se usam',
    'R 3.2': 'Requisito 3.2 - Sempre que se faz uso de elementos ativáveis pouco óbvios, são fornecidas indicações no ecrã e texto acessível que explicitam o caráter ativável dos respetivos elementos',
    'R 3.3': 'Requisito 3.3 - Elementos ativáveis estão agrupados intuitivamente',
    'R 3.4': 'Requisito 3.4 - Estão disponíveis instruções claras, em texto, para interações complexas',
    'R 4.1': 'Requisito 4.1 - Teclado virtual definido para o tipo de entrada de dados',
    'R 4.2': 'Requisito 4.2 - Métodos de entrada de dados simples e previsíveis',
    'R 4.3': 'Requisito 4.3 - Suporte a teclados e outros dispositivos de entrada, alternativos ao ecrã sensível ao toque',
    'R 5.1': 'Requisito 5.1 - Usando a funcionalidade de ampliação de texto do sistema operativo, no mínimo, é possível aumentar o tamanho do texto em 200% sem que se perca conteúdo ou funcionalidade',
    'R 5.2': 'Requisito 5.2 - Usando a funcionalidade de ampliação de texto do navegador web, no mínimo, é possível aumentar o texto em 200% sem que se perca conteúdo ou funcionalidade',
    'R 5.3': 'Requisito 5.3 - Usando mecanismos de ampliação existentes na interface da página Web/app, no mínimo, é possível aumentar o texto em 200% sem que se perca conteúdo ou funcionalidade',
    'R 5.4': 'Requisito 5.4 - Usando as 3 funcionalidades de ampliação anteriores, o texto dos controlos de formulário (e.g. campos de edição, botões) pode ser ampliado até aos 200%',
    'R 6.1': 'Requisito 6.1 - A orientação do ecrã pode ser alterada entre modo retrato e modo paisagem',
    'R 6.2': 'Requisito 6.2 - O layout da página é consistente e previsível',
    'R 7.1': 'Requisito 7.1 - As páginas têm títulos descritivos',
    'R 7.2': 'Requisito 7.2 - Os títulos encontram-se hierarquicamente aninhados, numa ordem de leitura apropriada e ao alcance das tecnologias de apoio',
    'R 7.3': 'Requisito 7.3 - Menus, controlos e hiperligações funcionam quer através do toque no ecrã quer através do teclado',
    'R 7.4': 'Requisito 7.4 - Menus, controlos e hiperligações apresentam-se sempre claramente etiquetados independentemente de se usarem ou não tecnologias de apoio',
    'R 8.1': 'Requisito 8.1 - Conteúdo gráfico tem um alternativo em texto acessível',
    'R 8.2': 'Requisito 8.2 - Vídeos contêm legendas sincronizadas e sem erros',
    'R 8.3': 'Requisito 8.3 - Vídeos contêm, se necessário, áudiodescrição',
    'R 8.4': 'Requisito 8.4 - Textos e não imagens de texto são usados sempre que possível',
    'R 9.1': 'Requisito 9.1 - O texto normal apresenta-se com um rácio de contraste de, no mínimo, 4.5 para 1',
    'R 9.2': 'Requisito 9.2 - O texto grande apresenta-se com um rácio de contraste de, no mínimo, 3 para 1',
    'R 9.3': 'Requisito 9.3 - As componentes de interface e as componentes gráficas apresentam-se com um rácio de contraste de, no mínimo, 3 para 1',
    'R 9.4': 'Requisito 9.4 - Informação ou significado (por exemplo um erro) não é veiculado apenas pela cor',
    'R 10.1': 'Requisito 10.1 - O idioma principal codificado na página da aplicação corresponde ao idioma escrito'
  };

  if (checklistType === 'chk10' && chk10Requirements[normalizedReq]) {
    return chk10Requirements[normalizedReq];
  }

  // Special cases to avoid duplication
  if (checklistType === 'declaracao') {
    return 'Declaração de Acessibilidade';
  }

  // Special case for "Outras violações" to avoid duplication with section title
  if (checklistType === 'outras' && requirement === 'Outras violações') {
    return '';
  }

  // Special case for "Testes de usabilidade" to avoid duplication with section title
  if (checklistType === 'testesUsabilidade' && requirement === 'Testes de usabilidade') {
    return '';
  }

  return escapeHtml(requirement);
}

// Escapa caracteres HTML especiais em texto proveniente do GitHub
// (títulos de issues, nomes de labels, etc.) para evitar injeção de HTML.
function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Helper para extrair o título limpo de uma issue (remove prefixo "R001 - ORG - ")
function getCleanIssueTitle(issue) {
  if (!issue || !issue.title) return '';
  const parts = issue.title.split(' - ');
  const raw = parts.length >= 3 ? parts.slice(2).join(' - ') : issue.title;
  return escapeHtml(raw);
}

// Remove tags HTML (tanto reais como codificadas) para uso em texto puro
// (índice, títulos de secção, etc.) onde não deve aparecer notação de tags
function plainTitle(title) {
  if (!title) return '';
  return title
    .replace(/<\/?[a-z][\s\S]*?>/gi, '')        // remove tags HTML reais (e.g. <h1>)
    .replace(/&lt;\/[a-z0-9]+&gt;/gi, '')       // remove closing encoded tags (e.g. &lt;/h1&gt; → '')
    .replace(/&lt;([a-z0-9]+)&gt;/gi, '$1');   // opening encoded tags (e.g. &lt;h1&gt; → h1)
}


// ou HTML raw das issues quebrem a estrutura do relatório gerado.
// Usa o DOMParser do browser para normalizar o HTML.
function sanitizeHtml(html) {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div id="root">${html}</div>`, 'text/html');
    const root = doc.getElementById('root');
    if (root) {
      return root.innerHTML;
    }
    return html;
  } catch (e) {
    console.warn('sanitizeHtml failed, returning original:', e);
    return html;
  }
}

function processIssueContent(issue) {
  if (!issue.body) return '';

  try {
    let content = issue.body;

    // Processar tags HTML de imagem ANTES de processar markdown
    // Usar regex seguro (sem [^]* que causa backtracking catastrófico em conteúdo grande)
    const htmlImageRegex = /<img\s+(?:[^>"']*|"[^"]*"|'[^']*')*\/?>/gi;
    const htmlImages = [];
    let imageCounter = 0;

    content = content.replace(htmlImageRegex, (match) => {
      const srcMatch = match.match(/src=["']([^"']+)["']/i);
      if (!srcMatch) return match; // Não é uma img com src, manter original
      const src = srcMatch[1];
      const altMatch = match.match(/alt=["']([^"']*)['""]/i);
      const alt = altMatch ? altMatch[1] : 'Imagem';

      const imageHtml = `<img src="${src}" alt="${alt}" class="evidence-image" style="max-width: 100%; height: auto; margin: 10px 0; border: 1px solid #ddd; border-radius: 4px;">`;
      htmlImages.push(imageHtml);
      return `\n\n<!--IMAGE_PLACEHOLDER_${imageCounter++}-->\n\n`;
    });

    // Configurar marked.js e converter markdown para HTML
    if (typeof marked !== 'undefined') {
      marked.setOptions({
        breaks: true,
        gfm: true,
        sanitize: false,
        headerIds: false,
        mangle: false
      });
      content = marked.parse(content);
    } else {
      console.warn('Marked library not found, returning raw content');
      // Escapar HTML e converter newlines se marked não estiver disponível
      content = content
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>');
    }

    // Restaurar as imagens ANTES de sanitizar (DOMParser remove comentários HTML)
    // Verificar primeiro a versão com <p> envolvente para não deixar tags <p> vazias
    htmlImages.forEach((imageHtml, index) => {
      const placeholder = `<!--IMAGE_PLACEHOLDER_${index}-->`;
      const wrappedPlaceholder = `<p>${placeholder}</p>`;
      if (content.includes(wrappedPlaceholder)) {
        content = content.replace(wrappedPlaceholder, imageHtml);
      } else {
        content = content.replace(placeholder, imageHtml);
      }
    });

    // Aplicar classe CSS personalizada às imagens markdown restantes
    content = content.replace(/<img([^>]*)>/g, (match, attributes) => {
      if (!attributes.includes('class="evidence-image"')) {
        return `<img${attributes} class="evidence-image" style="max-width: 100%; height: auto; margin: 10px 0; border: 1px solid #ddd; border-radius: 4px;">`;
      }
      return match;
    });

    // Sanitizar o HTML para garantir estrutura bem-formada APÓS restaurar as imagens.
    // Isto evita que conteúdo HTML das issues (p.ex. </ul>, </li>, </div> soltos)
    // quebre a estrutura do relatório gerado.
    content = sanitizeHtml(content);

    return `<div class="issue-content">${content}</div>`;
  } catch (e) {
    console.error('Error processing issue content:', e);
    // No fallback, mostrar conteúdo bruto de forma segura
    const safeBody = (issue.body || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return `<div class="issue-content"><pre style="white-space: pre-wrap; word-break: break-word;">${safeBody}</pre></div>`;
  }
}


function calculateProgress(dataForCalculation) {
  // Total fixo de requisitos da checklist "10 aspetos" para aplicações móveis
  const TOTAL_CHK10_APPS = 33;

  if (!hasIssues(dataForCalculation.chk10)) return { percentage: 0, audited: 0, total: TOTAL_CHK10_APPS };

  // Requisitos presentes nos dados = auditados (N/A é um resultado válido de auditoria).
  // Conta apenas códigos R X.X para não incluir grupos sem requisito.
  const audited = Object.keys(dataForCalculation.chk10).filter(req => /^R \d+\.\d+$/.test(req)).length;
  const percentage = Math.min(100, Math.round((audited / TOTAL_CHK10_APPS) * 100));

  return { percentage, audited, total: TOTAL_CHK10_APPS };
}

function downloadFile(content, filename) {
  const blob = new Blob([content], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Revogar o URL após o download para libertar memória
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
