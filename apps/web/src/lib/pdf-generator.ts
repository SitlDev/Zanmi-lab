import PDFDocument from 'pdfkit';

export interface CompanionPdfOptions {
    title: string;
    content: string;
    partnerName?: string;
    userName?: string;
    date?: string;
    documentType?: string; // e.g. "Personal Letter", "Travel Itinerary", "Creative Story", "Personal Guide"
}

/**
 * Generates an elegant, beautifully styled PDF document as a binary Buffer.
 */
export async function generateCompanionPdf({
    title,
    content,
    partnerName = 'Your Companion',
    userName = 'You',
    date = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    documentType
}: CompanionPdfOptions): Promise<Buffer> {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({
            size: 'LETTER', // 612 x 792 pt
            margins: {
                top: 54,
                bottom: 54,
                left: 54,
                right: 54
            },
            bufferPages: true,
            info: {
                Title: title,
                Author: partnerName,
                Subject: documentType || 'Companion Document',
                Creator: 'Zanmi Virtual Companion',
                Producer: 'Zanmi Chronicle'
            }
        });

        const chunks: Buffer[] = [];
        doc.on('data', (chunk) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', (err) => reject(err));

        const pageWidth = 612;
        const pageHeight = 792;
        const margin = 54;
        const contentWidth = pageWidth - margin * 2; // 504 pt

        // ── TOP HEADER / BRAND BADGE ──────────────────────────────────────────
        doc.fontSize(8)
            .fillColor('#c4626a')
            .font('Helvetica-Bold')
            .text('✦ ZANMI CHRONICLE', margin, margin, { continued: true })
            .font('Helvetica')
            .fillColor('#8a7b80')
            .text(`  •  ${(documentType || 'PRIVATE COMPANION DOCUMENT').toUpperCase()}`, { align: 'left' });

        doc.fontSize(8)
            .fillColor('#8a7b80')
            .font('Helvetica')
            .text(date, margin, margin, { align: 'right', width: contentWidth });

        // Header Divider Line
        const headerLineY = margin + 18;
        doc.strokeColor('#e8dad8')
            .lineWidth(0.75)
            .moveTo(margin, headerLineY)
            .lineTo(margin + contentWidth, headerLineY)
            .stroke();

        // ── METADATA BAR (From & For) ─────────────────────────────────────────
        const metaY = headerLineY + 12;
        doc.fontSize(9)
            .font('Helvetica-Bold')
            .fillColor('#1a1415')
            .text('From: ', margin, metaY, { continued: true })
            .font('Helvetica')
            .fillColor('#5c4e52')
            .text(`${partnerName}    `, { continued: true })
            .font('Helvetica-Bold')
            .fillColor('#1a1415')
            .text('For: ', { continued: true })
            .font('Helvetica')
            .fillColor('#5c4e52')
            .text(userName);

        // ── DOCUMENT TITLE ────────────────────────────────────────────────────
        doc.moveDown(1.4);
        doc.fontSize(22)
            .font('Helvetica-Bold')
            .fillColor('#1a1415')
            .text(title, {
                width: contentWidth,
                lineGap: 4
            });

        // Accent underline below title
        doc.moveDown(0.4);
        const titleUnderlineY = doc.y;
        doc.strokeColor('#c4626a')
            .lineWidth(2)
            .moveTo(margin, titleUnderlineY)
            .lineTo(margin + Math.min(contentWidth, Math.max(80, title.length * 9)), titleUnderlineY)
            .stroke();

        doc.moveDown(1.2);

        // ── DOCUMENT BODY CONTENT ─────────────────────────────────────────────
        const cleanContent = (content || '').trim();
        const paragraphs = cleanContent.split(/\n+/);

        for (const rawPara of paragraphs) {
            const trimmed = rawPara.trim();
            if (!trimmed) {
                doc.moveDown(0.5);
                continue;
            }

            // Section Heading (e.g. "## Heading" or "# Heading" or "DAY 1: ...")
            if (/^#{1,3}\s+/.test(trimmed) || /^(day\s+\d+|part\s+\d+|chapter\s+\d+|step\s+\d+):/i.test(trimmed)) {
                const headingText = trimmed.replace(/^#{1,3}\s+/, '');
                doc.moveDown(0.8);
                doc.fontSize(13)
                    .font('Helvetica-Bold')
                    .fillColor('#1a1415')
                    .text(headingText, { lineGap: 3 });
                doc.moveDown(0.3);
                continue;
            }

            // Bullet Point (e.g. "- Item" or "* Item")
            if (/^[-*•]\s+/.test(trimmed)) {
                const bulletText = trimmed.replace(/^[-*•]\s+/, '');
                doc.fontSize(10.5)
                    .font('Helvetica')
                    .fillColor('#2b2627')
                    .text('•', margin + 8, doc.y, { continued: true, width: 14 })
                    .text(` ${bulletText}`, margin + 22, doc.y, {
                        width: contentWidth - 22,
                        lineGap: 3
                    });
                doc.moveDown(0.3);
                continue;
            }

            // Numbered List (e.g. "1. Item")
            const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
            if (numMatch) {
                const num = numMatch[1];
                const listText = numMatch[2];
                doc.fontSize(10.5)
                    .font('Helvetica-Bold')
                    .fillColor('#c4626a')
                    .text(`${num}.`, margin + 6, doc.y, { continued: true, width: 18 })
                    .font('Helvetica')
                    .fillColor('#2b2627')
                    .text(` ${listText}`, margin + 24, doc.y, {
                        width: contentWidth - 24,
                        lineGap: 3
                    });
                doc.moveDown(0.3);
                continue;
            }

            // Blockquote / Poetic Verse (e.g. "> Text" or italic line)
            if (trimmed.startsWith('>')) {
                const quoteText = trimmed.replace(/^>\s*/, '');
                const quoteY = doc.y;
                doc.strokeColor('#c4626a')
                    .lineWidth(2)
                    .moveTo(margin + 4, quoteY)
                    .lineTo(margin + 4, quoteY + 28)
                    .stroke();

                doc.fontSize(10.5)
                    .font('Helvetica-Oblique')
                    .fillColor('#4d3f43')
                    .text(quoteText, margin + 16, quoteY + 2, {
                        width: contentWidth - 20,
                        lineGap: 4
                    });
                doc.moveDown(0.6);
                continue;
            }

            // Regular Paragraph
            doc.fontSize(11)
                .font('Helvetica')
                .fillColor('#2b2627')
                .text(trimmed, {
                    width: contentWidth,
                    lineGap: 4.5,
                    paragraphGap: 6
                });
        }

        // ── SIGNATURE AT THE END ──────────────────────────────────────────────
        doc.moveDown(1.5);
        if (doc.y > pageHeight - 120) {
            doc.addPage();
        }

        doc.fontSize(10.5)
            .font('Helvetica-Oblique')
            .fillColor('#786c70')
            .text('Forever yours,', { lineGap: 2 });
        doc.fontSize(12)
            .font('Helvetica-Bold')
            .fillColor('#c4626a')
            .text(partnerName);

        // ── PAGE NUMBERING & FOOTERS (Buffered pass across all pages) ─────────
        const pageRange = doc.bufferedPageRange();
        for (let i = pageRange.start; i < pageRange.start + pageRange.count; i++) {
            doc.switchToPage(i);

            const footerY = pageHeight - margin + 14;

            // Footer divider rule
            doc.strokeColor('#e8dad8')
                .lineWidth(0.5)
                .moveTo(margin, footerY - 8)
                .lineTo(margin + contentWidth, footerY - 8)
                .stroke();

            // Left: companion attribution
            doc.fontSize(8)
                .font('Helvetica')
                .fillColor('#8a7b80')
                .text(`Authored by ${partnerName} for ${userName} on Zanmi`, margin, footerY, {
                    align: 'left',
                    width: contentWidth * 0.7
                });

            // Right: Page number
            doc.fontSize(8)
                .font('Helvetica')
                .fillColor('#8a7b80')
                .text(`Page ${i + 1} of ${pageRange.count}`, margin, footerY, {
                    align: 'right',
                    width: contentWidth
                });
        }

        doc.end();
    });
}
