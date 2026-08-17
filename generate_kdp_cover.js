const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

// Common Chrome paths on Windows
const CHROME_PATHS = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  process.env.LOCALAPPDATA + '\\Google\\Chrome\\Application\\chrome.exe',
];

function findBrowser() {
  for (const p of CHROME_PATHS) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

(async () => {
  const executablePath = findBrowser();
  if (!executablePath) {
    console.error('ERROR: Could not find Chrome.');
    process.exit(1);
  }

  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath,
    args: ['--no-sandbox']
  });

  const page = await browser.newPage();
  
  // 300 DPI calculations:
  // Width: 12.556 in * 300 = 3767 px
  // Height: 9.250 in * 300 = 2775 px
  const widthPx = 3767;
  const heightPx = 2775;
  
  await page.setViewport({ width: widthPx, height: heightPx, deviceScaleFactor: 1 });

  // Read the HTML to extract text
  const htmlString = fs.readFileSync(path.resolve(__dirname, 'book.html'), 'utf8');
  const cheerio = require('cheerio');
  const $ = cheerio.load(htmlString);
  
  const title = $('.book-title').text() || 'Beyond the Big Bang';
  const author = $('.author-name').text() || 'Ram Awasthi';
  const synopsisHtml = $('.back-synopsis').html() || '';
  const tagline = $('.back-tagline').text() || '';

  // Get absolute path of front cover for local loading
  const frontCoverPath = `file:///${path.resolve(__dirname, 'front_cover.png').replace(/\\/g, '/')}`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { 
          margin: 0; padding: 0; 
          width: ${widthPx}px; height: ${heightPx}px; 
          display: flex; 
          font-family: 'Segoe UI', sans-serif; 
          background: linear-gradient(135deg, #050a15 0%, #0a1128 50%, #050a15 100%); 
          color: white; 
        }
        
        /* 
           Math for 12.556" wrap with a 0.306" spine:
           Spine = ~92px
           (3767 - 92) / 2 = 1837.5px per cover
        */
        .back-cover { 
          width: 1837px; 
          height: ${heightPx}px; 
          box-sizing: border-box; 
          padding: 300px 250px; 
          display: flex; 
          flex-direction: column; 
          justify-content: center;
        }
        
        .spine-container {
          width: 93px; 
          height: ${heightPx}px; 
          position: relative;
          background: #030610; /* Slightly darker to distinguish spine */
        }
        
        /* Rotate a container to easily layout text top-to-bottom */
        .spine-content {
          position: absolute;
          width: ${heightPx}px;
          height: 93px;
          transform-origin: top left;
          transform: rotate(90deg) translateY(-93px);
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 300px;
          box-sizing: border-box;
        }
        
        .spine-title {
          font-size: 45px;
          font-weight: bold;
          letter-spacing: 4px;
          color: #e8d5a3;
        }
        
        .spine-author {
          font-size: 35px;
          letter-spacing: 2px;
          color: white;
        }

        .front-cover { 
          width: 1837px; 
          height: ${heightPx}px; 
        }
        
        .front-cover img { 
          width: 100%; 
          height: 100%; 
          object-fit: cover; /* Must be cover for KDP full bleed */
        }

        /* Back cover text styles */
        .back-tagline { 
          font-size: 70px; 
          font-weight: bold; 
          font-style: italic; 
          color: #e8d5a3; 
          text-align: center; 
          margin-bottom: 120px; 
        }
        .back-synopsis { 
          font-size: 45px; 
          line-height: 1.6; 
          color: #ccc; 
          text-align: justify; 
        }
        .back-synopsis p {
            margin-bottom: 50px;
        }
        .back-author { 
          font-size: 50px; 
          font-weight: bold; 
          letter-spacing: 10px; 
          color: #e8d5a3; 
          text-align: center; 
          margin-top: 200px; 
        }
      </style>
    </head>
    <body>
      <div class="back-cover">
        <div class="back-tagline">${tagline}</div>
        <div class="back-synopsis">${synopsisHtml}</div>
        <div class="back-author">${author}</div>
      </div>
      
      <div class="spine-container">
        <div class="spine-content">
          <div class="spine-title">${title}</div>
          <div class="spine-author">${author}</div>
        </div>
      </div>
      
      <div class="front-cover">
        <img src="${frontCoverPath}" />
      </div>
    </body>
    </html>
  `;

  await page.setContent(html, { waitUntil: 'load', timeout: 60000 });
  
  // Wait a moment for font rendering and image loading
  await new Promise(r => setTimeout(r, 2000));

  const outputPath = path.resolve(__dirname, 'Beyond_the_Big_Bang_Full_Cover.jpg');
  console.log('Saving JPEG screenshot...');
  
  await page.screenshot({ 
    path: outputPath, 
    type: 'jpeg', 
    quality: 100,
    clip: { x: 0, y: 0, width: widthPx, height: heightPx }
  });

  // Let's also generate a PDF version since KDP highly recommends PDF for paperback covers
  const pdfPath = path.resolve(__dirname, 'Beyond_the_Big_Bang_Full_Cover.pdf');
  await page.pdf({
    path: pdfPath,
    width: widthPx + 'px',
    height: heightPx + 'px',
    printBackground: true,
    pageRanges: '1'
  });

  await browser.close();

  const stats = fs.statSync(outputPath);
  const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
  
  console.log(`\nCover Wrap generated successfully!`);
  console.log(`JPEG Output: ${outputPath} (${sizeMB} MB)`);
  console.log(`PDF Output: ${pdfPath}`);
  console.log(`Dimensions: ${widthPx}px x ${heightPx}px (300 DPI for 12.556" x 9.250")`);
})();
