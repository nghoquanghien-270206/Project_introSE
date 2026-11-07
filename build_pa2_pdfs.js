const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const targetDir = path.join(__dirname, 'Submission', 'PA2-Group10');
const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

function buildHtml(title, mdContent) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/github-markdown-css/5.5.1/github-markdown.min.css">
  <script src="https://cdn.jsdelivr.net/npm/marked/marked.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js"></script>
  <style>
    @page {
      size: A4;
      margin: 14mm 14mm 14mm 14mm;
    }
    @media print {
      body {
        background-color: #ffffff !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      .markdown-body {
        max-width: 100% !important;
        border: none !important;
        box-shadow: none !important;
        padding: 0 !important;
        font-size: 13px !important;
        line-height: 1.55 !important;
      }
      table, blockquote, .mermaid-container {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      pre {
        page-break-inside: auto !important;
        break-inside: auto !important;
      }
      h1 + *, h2 + *, h3 + *, h4 + * {
        page-break-before: auto !important;
        break-before: auto !important;
      }
      p:has(img) {
        page-break-after: avoid !important;
        break-after: avoid !important;
        margin-bottom: 3px !important;
      }
      p:has(img) + p,
      .figure-caption,
      p:has(img) + .figure-caption {
        page-break-before: avoid !important;
        break-before: avoid !important;
        margin-top: 0 !important;
      }
    }

    body {
      background-color: #ffffff;
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    }
    .markdown-body {
      box-sizing: border-box;
      max-width: 860px;
      margin: 0 auto;
      padding: 20px 32px;
      background: #ffffff;
      font-size: 13px;
      line-height: 1.55;
      color: #1e293b;
    }
    hr {
      border: 0;
      border-top: 1px solid #e2e8f0;
      margin: 16px 0;
    }
    h1 {
      font-size: 22px !important;
      font-weight: 700 !important;
      border-bottom: 2px solid #cbd5e1 !important;
      padding-bottom: 6px !important;
      margin-top: 18px !important;
      margin-bottom: 12px !important;
      color: #0f172a !important;
    }
    h2 {
      font-size: 17.5px !important;
      font-weight: 600 !important;
      border-bottom: 1px solid #e2e8f0 !important;
      padding-bottom: 4px !important;
      margin-top: 16px !important;
      margin-bottom: 8px !important;
      color: #1e293b !important;
    }
    h3 {
      font-size: 15px !important;
      font-weight: 600 !important;
      margin-top: 14px !important;
      margin-bottom: 5px !important;
      color: #1e293b !important;
    }
    h4 {
      font-size: 13.5px !important;
      font-weight: 600 !important;
      margin-top: 12px !important;
      margin-bottom: 4px !important;
    }
    p, li {
      margin-top: 2px !important;
      margin-bottom: 4.5px !important;
    }
    blockquote {
      background-color: #f8fafc !important;
      border-left: 3px solid #94a3b8 !important;
      padding: 6px 14px !important;
      margin: 10px 0 !important;
      color: #475569 !important;
      font-size: 12px !important;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 10px 0 16px 0 !important;
      font-size: 12px !important;
    }
    th, td {
      padding: 6px 10px !important;
      border: 1px solid #cbd5e1 !important;
    }
    th {
      background-color: #f8fafc !important;
      font-weight: 600 !important;
      color: #0f172a !important;
    }
    pre {
      background-color: #f8fafc !important;
      border: 1px solid #e2e8f0 !important;
      border-radius: 4px !important;
      padding: 10px 12px !important;
      font-size: 10.5px !important;
      line-height: 1.38 !important;
      white-space: pre-wrap !important;
      word-break: break-word !important;
    }
    img {
      max-width: 92% !important;
      max-height: 340px !important;
      width: auto !important;
      height: auto !important;
      object-fit: contain !important;
      display: block !important;
      margin: 8px auto 4px auto !important;
      border: 1px solid #cbd5e1 !important;
      border-radius: 5px !important;
      box-shadow: 0 1px 4px rgba(0,0,0,0.08) !important;
    }
    .figure-caption,
    p.figure-caption,
    p[align="center"] {
      display: block !important;
      text-align: center !important;
      margin: 4px auto 12px auto !important;
      font-size: 11.5px !important;
      font-style: italic !important;
      color: #64748b !important;
    }
    .mermaid-container {
      width: 100% !important;
      margin: 14px 0 !important;
      text-align: center !important;
      background: #ffffff;
      overflow: visible !important;
    }
    .mermaid-container svg {
      max-height: 780px !important;
      width: auto !important;
      max-width: 98% !important;
      height: auto !important;
      margin: 0 auto !important;
      display: block !important;
    }
  </style>
</head>
<body>
  <article class="markdown-body" id="content"></article>
  <script>
    mermaid.initialize({
      startOnLoad: false,
      theme: 'default',
      themeVariables: {
        fontSize: '13px',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif'
      },
      flowchart: {
        useMaxWidth: true,
        htmlLabels: true
      },
      gantt: {
        useMaxWidth: true
      }
    });

    const rawMd = ${JSON.stringify(mdContent)};
    const renderer = new marked.Renderer();
    const origCode = renderer.code.bind(renderer);

    renderer.code = function({text, lang}) {
      if (lang === 'mermaid') {
        return '<div class="mermaid-container"><div class="mermaid">' + text + '</div></div>';
      }
      return origCode({text, lang});
    };

    marked.use({ renderer });
    const container = document.getElementById('content');
    container.innerHTML = marked.parse(rawMd);

    container.querySelectorAll('p').forEach(p => {
      const text = p.textContent.trim();
      const isFigure = (text.startsWith('Figure ') && text.includes(':')) || p.getAttribute('align') === 'center';
      if (isFigure) {
        p.className = 'figure-caption';
        p.style.setProperty('text-align', 'center', 'important');
      }
    });

    mermaid.run().then(() => {
      document.body.setAttribute('data-rendered', 'true');
    }).catch(err => {
      console.error('Mermaid error:', err);
      document.body.setAttribute('data-error', err.message);
    });
  </script>
</body>
</html>`;
}

function renderMarkdownToPdf(mdFilePath) {
  const dir = path.dirname(mdFilePath);
  const baseName = path.basename(mdFilePath, '.md');
  const htmlPath = path.join(dir, `${baseName}.tmp.html`);
  const pdfPath = path.join(dir, `${baseName}.pdf`);
  const mdContent = fs.readFileSync(mdFilePath, 'utf8');

  fs.writeFileSync(htmlPath, buildHtml(baseName, mdContent), 'utf8');

  const args = [
    '--headless',
    '--disable-gpu',
    '--run-all-compositor-stages-before-draw',
    '--virtual-time-budget=10000',
    '--no-pdf-header-footer',
    `--print-to-pdf=${pdfPath}`,
    `file:///${htmlPath.replace(/\\/g, '/')}`
  ];

  const res = spawnSync(edgePath, args, { stdio: 'inherit' });
  try {
    if (fs.existsSync(htmlPath)) {
      fs.unlinkSync(htmlPath);
    }
  } catch (e) {}
  if (fs.existsSync(pdfPath)) {
    console.log(`[OK] ${baseName}.pdf (${fs.statSync(pdfPath).size} bytes)`);
  } else {
    console.error(`[FAIL] ${baseName}.pdf (exit ${res.status})`);
  }
}

const filesToRender = [
  path.join(targetDir, 'ai_usage', 'ai_usage.md'),
  path.join(targetDir, 'speckit_trainning_envidence', 'speckit_trainning_envidence.md'),
  path.join(targetDir, 'weekly_reports', 'weekly_report_sprint2.md')
];

const optionalFiles = [
  path.join(targetDir, 'pa2_review_report.md'),
  path.join(targetDir, 'pa3_planning_report.md')
];

for (const f of [...filesToRender, ...optionalFiles]) {
  if (fs.existsSync(f)) {
    renderMarkdownToPdf(f);
  }
}
