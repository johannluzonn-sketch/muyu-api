const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');

const esNumero = c => c.tipo === 'dinero' || c.tipo === 'entero';
const texto = (v, c) => (c.tipo === 'dinero' ? '$' + Number(v).toFixed(2) : String(v ?? ''));

// Suma las columnas marcadas con sumar: true
function calcularTotales(columnas, filas) {
    const t = {};
    for (const c of columnas) {
        if (c.sumar) t[c.campo] = Math.round(filas.reduce((s, f) => s + Number(f[c.campo] || 0), 0) * 100) / 100;
    }
    return t;
}

async function enviarExcel(res, nombre, titulo, columnas, filas) {
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet(titulo.slice(0, 31));
    hoja.columns = columnas.map(c => ({ header: c.titulo, key: c.campo, width: c.ancho ?? 18 }));
    hoja.getRow(1).font = { bold: true };

    for (const f of filas) {
        const fila = {};
        for (const c of columnas) fila[c.campo] = esNumero(c) ? Number(f[c.campo]) : f[c.campo];
        hoja.addRow(fila);
    }
    const totales = calcularTotales(columnas, filas);
    if (filas.length && Object.keys(totales).length) {
        hoja.addRow({ [columnas[0].campo]: 'TOTAL', ...totales }).font = { bold: true };
    }
    columnas.forEach((c, i) => {
        if (c.tipo === 'dinero') hoja.getColumn(i + 1).numFmt = '"$"#,##0.00';
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${nombre}.xlsx"`);
    await libro.xlsx.write(res);
    res.end();
}

function enviarPdf(res, nombre, titulo, subtitulo, columnas, filas) {
    const doc = new PDFDocument({
        margin: 40,
        size: 'A4',
        layout: columnas.length > 5 ? 'landscape' : 'portrait',
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${nombre}.pdf"`);
    doc.pipe(res);

    doc.font('Helvetica-Bold').fontSize(16).text(`MUYU · ${titulo}`);
    doc.font('Helvetica').fontSize(9).fillColor('#555555').text(subtitulo);
    doc.fillColor('#000000').moveDown();

    const ancho = (doc.page.width - 80) / columnas.length;
    let y = doc.y;
    const fila = (valores, negrita) => {
        if (y > doc.page.height - 60) { doc.addPage(); y = 40; }
        doc.font(negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(8);
        valores.forEach((v, i) => {
            doc.text(String(v ?? ''), 40 + i * ancho, y, { width: ancho - 4, lineBreak: false, ellipsis: true });
        });
        y += 16;
    };

    fila(columnas.map(c => c.titulo), true);
    for (const f of filas) fila(columnas.map(c => texto(f[c.campo], c)), false);

    const totales = calcularTotales(columnas, filas);
    if (filas.length && Object.keys(totales).length) {
        fila(columnas.map((c, i) => (i === 0 ? 'TOTAL' : c.sumar ? texto(totales[c.campo], c) : '')), true);
    }
    if (!filas.length) { doc.text('Sin resultados para el período.', 40, y); }
    doc.end();
}

module.exports = { enviarExcel, enviarPdf };


