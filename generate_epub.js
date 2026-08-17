const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio');

async function generateEpub() {
    // Dynamically import epub-gen-memory because it might be an ES module
    const epubGen = require('epub-gen-memory').default;

    console.log('Reading book.html...');
    const htmlString = fs.readFileSync(path.resolve(__dirname, 'book.html'), 'utf8');
    const $ = cheerio.load(htmlString);

    const title = $('.book-title').text() || 'Beyond the Big Bang';
    const author = $('.author-name').text() || 'Ram Awasthi';

    // Prepare chapters array
    const chapters = [];
    
    // 1. Title Page & Copyright
    const frontMatterHtml = $('.title-page').html() + '<br><br>' + $('.copyright-page').html();
    if (frontMatterHtml) {
        chapters.push({
            title: 'Title Page',
            content: frontMatterHtml,
            excludeFromToc: true
        });
    }

    // 2. Parts and Chapters
    // We'll iterate through all body children and collect them
    $('body > div').each((i, el) => {
        const className = $(el).attr('class');
        
        if (className === 'part-page') {
            const partTitle = $(el).find('.part-title').text();
            const partNumber = $(el).find('.part-number').text();
            chapters.push({
                title: `${partNumber}: ${partTitle}`,
                content: $(el).html()
            });
        } 
        else if (className === 'chapter') {
            const chapTitle = $(el).find('.chapter-title').text();
            const chapNumber = $(el).find('.chapter-number').text();
            // In EPUBs, we generally don't want fixed heights or weird positions.
            chapters.push({
                title: chapTitle ? `${chapNumber} - ${chapTitle}` : 'Chapter',
                content: $(el).html()
            });
        }
    });

    // 3. Read cover image
    const coverPath = path.resolve(__dirname, 'front_cover.png');
    let coverBuffer = null;
    if (fs.existsSync(coverPath)) {
        // epub-gen-memory expects a file:/// URI for images
        coverBuffer = 'file:///' + coverPath.replace(/\\/g, '/');
    }

    const options = {
        title: title,
        author: author,
        cover: coverBuffer,
        css: `
            body { font-family: sans-serif; }
            .chapter-header { text-align: center; margin-bottom: 2em; }
            .chapter-title { font-size: 1.5em; font-weight: bold; }
            .chapter-number { font-size: 1.2em; color: #555; }
            .epigraph { margin: 2em 4em; font-style: italic; }
            .attribution { text-align: right; }
            .part-page { text-align: center; margin-top: 30%; }
            .part-title { font-size: 2em; font-weight: bold; }
        `
    };

    console.log('Generating EPUB...');
    try {
        const buffer = await epubGen(options, chapters);
        const outputPath = path.resolve(__dirname, 'Beyond_the_Big_Bang.epub');
        fs.writeFileSync(outputPath, buffer);
        
        const sizeMB = (buffer.length / (1024 * 1024)).toFixed(2);
        console.log(`\nEPUB generated successfully!`);
        console.log(`Output: ${outputPath}`);
        console.log(`File size: ${sizeMB} MB`);
    } catch (err) {
        console.error('Error generating EPUB:', err);
    }
}

generateEpub();
