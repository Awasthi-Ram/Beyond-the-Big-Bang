const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio');
const archiver = require('archiver');

console.log('Reading book.html...');
const htmlString = fs.readFileSync(path.resolve(__dirname, 'book.html'), 'utf8');
const $ = cheerio.load(htmlString);

// Remove the external stylesheet
$('link[rel="stylesheet"]').remove();

// Remove the front cover page
$('.cover-page').remove();

// Clean up the back cover since reflowable formats don't support absolute positioning or gradients well
$('.back-cover-overlay').removeClass('back-cover-overlay').addClass('back-cover-content');
$('.back-cover-page').css('background', 'none'); // Remove the inline style if any or just rely on new CSS

// Add KDP-safe inline CSS
const kdpStyle = `
<style>
  body {
    font-family: serif;
    line-height: 1.5;
    margin: 0;
    padding: 0;
  }
  .cover-page {
    text-align: center;
    page-break-after: always;
  }
  .cover-page img {
    max-width: 100%;
    height: auto;
  }
  .title-page {
    text-align: center;
    page-break-after: always;
    margin-top: 20%;
  }
  .book-title {
    font-size: 2em;
    font-weight: bold;
  }
  .book-subtitle {
    font-size: 1.5em;
    margin-bottom: 1em;
  }
  .copyright-page {
    page-break-after: always;
    font-size: 0.9em;
  }
  .toc {
    page-break-after: always;
  }
  .toc-part {
    font-weight: bold;
    margin-top: 1em;
  }
  .toc-entry {
    margin-left: 1em;
  }
  .part-page {
    text-align: center;
    page-break-before: always;
    page-break-after: always;
    margin-top: 30%;
  }
  .part-number {
    font-size: 1.5em;
  }
  .part-title {
    font-size: 2em;
    font-weight: bold;
  }
  .chapter {
    page-break-before: always;
  }
  .chapter-header {
    text-align: center;
    margin-bottom: 2em;
  }
  .chapter-number {
    font-size: 1.2em;
    color: #555;
  }
  .chapter-title {
    font-size: 1.5em;
    font-weight: bold;
    margin-top: 0.5em;
  }
  .epigraph {
    margin: 2em 10%;
    font-style: italic;
  }
  .attribution {
    text-align: right;
  }
  .back-cover-page {
    page-break-before: always;
    margin-top: 10%;
    text-align: center;
  }
  .back-tagline {
    font-size: 1.5em;
    font-style: italic;
    font-weight: bold;
    margin-bottom: 1em;
  }
  .back-synopsis {
    text-align: justify;
    margin-bottom: 1em;
  }
</style>
`;

$('head').append(kdpStyle);

// Write to a temporary index.html
const cleanHtml = $.html();
const indexPath = path.resolve(__dirname, 'index.html');
fs.writeFileSync(indexPath, cleanHtml);

console.log('Creating ZIP file for KDP...');
const zipPath = path.resolve(__dirname, 'Beyond_the_Big_Bang_KDP.zip');
if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);

const { execSync } = require('child_process');
let filesToZip = [indexPath];

const filesList = filesToZip.map(f => `'${f}'`).join(', ');
try {
    execSync(`powershell -Command "Compress-Archive -Force -Path ${filesList} -DestinationPath '${zipPath}'"`, { stdio: 'inherit' });
    const stats = fs.statSync(zipPath);
    const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
    console.log(`\nZIP file generated successfully!`);
    console.log(`Output: ${zipPath}`);
    console.log(`File size: ${sizeMB} MB`);
} catch (e) {
    console.error('Failed to create ZIP:', e);
} finally {
    if (fs.existsSync(indexPath)) {
        fs.unlinkSync(indexPath);
    }
}
