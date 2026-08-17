const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

// Common Edge paths on Windows
const EDGE_PATHS = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  process.env.LOCALAPPDATA + '\\Microsoft\\Edge\\Application\\msedge.exe',
];

// Common Chrome paths on Windows
const CHROME_PATHS = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  process.env.LOCALAPPDATA + '\\Google\\Chrome\\Application\\chrome.exe',
];

function findBrowser() {
  for (const p of [...CHROME_PATHS, ...EDGE_PATHS]) {
    if (p && fs.existsSync(p)) {
      console.log(`Found browser: ${p}`);
      return p;
    }
  }
  return null;
}

(async () => {
  const executablePath = findBrowser();
  if (!executablePath) {
    console.error('ERROR: Could not find Chrome or Edge. Please install one of them.');
    process.exit(1);
  }

  console.log('Launching browser...');
  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
  });

  const page = await browser.newPage();

  const filePath = path.resolve(__dirname, 'book.html');
  const fileUrl = `file:///${filePath.replace(/\\/g, '/')}`;

  console.log(`Loading book from: ${fileUrl}`);
  await page.goto(fileUrl, { waitUntil: 'networkidle0', timeout: 120000 });

  // Wait for fonts to load
  try {
    await page.evaluateHandle('document.fonts.ready');
    console.log('Fonts loaded.');
  } catch (e) {
    console.log('Font loading check skipped.');
  }

  // Wait for rendering
  await new Promise(resolve => setTimeout(resolve, 5000));

  console.log('Generating interior pages with margins...');
  const interiorPath = path.resolve(__dirname, 'interior.pdf');
  await page.pdf({
    path: interiorPath,
    width: '6in',
    height: '9in',
    printBackground: true,
    margin: {
      top: '0.85in',
      bottom: '0.85in',
      left: '0.75in',
      right: '0.75in'
    },
    displayHeaderFooter: false,
    preferCSSPageSize: false
  });

  console.log('Generating full-bleed covers...');
  const coversPath = path.resolve(__dirname, 'covers.pdf');
  await page.addStyleTag({ content: 'body > *:not(.cover-page):not(.back-cover-page) { display: none !important; }' });
  await page.pdf({
    path: coversPath,
    width: '6in',
    height: '9in',
    printBackground: true,
    margin: { top: '0in', bottom: '0in', left: '0in', right: '0in' },
    displayHeaderFooter: false,
    preferCSSPageSize: false
  });

  await browser.close();

  console.log('Merging PDFs...');
  const { execSync } = require('child_process');
  const finalPath = path.resolve(__dirname, 'Beyond_the_Big_Bang_by_Ram_Awasthi.pdf');
  const pythonScript = `
import pymupdf
interior = pymupdf.open('interior.pdf')
covers = pymupdf.open('covers.pdf')
final = pymupdf.open()
final.insert_pdf(covers, from_page=0, to_page=0) # Front cover
final.insert_pdf(interior, from_page=1, to_page=len(interior)-2) # Interior
final.insert_pdf(covers, from_page=1, to_page=1) # Back cover
final.save('${finalPath.replace(/\\/g, '/')}')
`;
  fs.writeFileSync('merge.py', pythonScript);
  execSync('python merge.py');
  
  const stats = fs.statSync(finalPath);
  const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
  console.log(`\nPDF generated successfully!`);
  console.log(`Output: ${finalPath}`);
  console.log(`File size: ${sizeMB} MB`);
})();
