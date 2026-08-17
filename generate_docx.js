const fs = require('fs');
const path = require('path');
const HTMLtoDOCX = require('html-to-docx');

(async () => {
  try {
    console.log('Reading book.html...');
    const htmlString = fs.readFileSync(path.resolve(__dirname, 'book.html'), 'utf8');

    // Simple preprocessing to ensure images load correctly if needed,
    // though html-to-docx often handles local src relative to cwd, 
    // it's safer to resolve it to absolute path if we can.
    const processedHtml = htmlString.replace(/src="([^"]+)"/g, (match, p1) => {
      // ignore absolute or data URIs
      if (p1.startsWith('http') || p1.startsWith('data:') || p1.startsWith('file://')) return match;
      return `src="file:///${path.resolve(__dirname, p1).replace(/\\/g, '/')}"`;
    });

    console.log('Generating Word document...');
    const fileBuffer = await HTMLtoDOCX(processedHtml, null, {
      margins: {
        top: 1224,    // 0.85 inch
        right: 1080,  // 0.75 inch
        bottom: 1224, // 0.85 inch
        left: 1080    // 0.75 inch
      },
      title: 'Beyond the Big Bang',
      orientation: 'portrait'
    });

    const outputPath = path.resolve(__dirname, 'Beyond_the_Big_Bang_by_Ram_Awasthi.docx');
    fs.writeFileSync(outputPath, fileBuffer);
    
    const stats = fs.statSync(outputPath);
    const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
    
    console.log(`\nWord document generated successfully!`);
    console.log(`Output: ${outputPath}`);
    console.log(`File size: ${sizeMB} MB`);
  } catch (err) {
    console.error('Error generating DOCX:', err);
  }
})();
