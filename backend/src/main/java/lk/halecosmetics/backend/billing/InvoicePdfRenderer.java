package lk.halecosmetics.backend.billing;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Base64;
import java.util.GregorianCalendar;
import java.util.Locale;
import java.util.TimeZone;

import org.apache.pdfbox.cos.COSArray;
import org.apache.pdfbox.cos.COSName;
import org.apache.pdfbox.cos.COSString;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDDocumentInformation;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.apache.pdfbox.pdmodel.graphics.state.PDExtendedGraphicsState;
import org.apache.pdfbox.util.Matrix;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.thymeleaf.TemplateEngine;
import org.thymeleaf.context.Context;

import com.openhtmltopdf.outputdevice.helper.BaseRendererBuilder.FontStyle;
import com.openhtmltopdf.pdfboxout.PdfBoxRenderer;
import com.openhtmltopdf.pdfboxout.PdfRendererBuilder;
import com.openhtmltopdf.slf4j.Slf4jLogger;
import com.openhtmltopdf.util.XRLog;

// Fills the invoice template in and draws it as an A4 PDF, with the owner's logo and the brand fonts inside the file. The same
// document always gives the same bytes: the file records the invoice's issue date instead of the moment it was drawn, and its
// identifier is worked out from its own content, so downloading an invoice again gives exactly what was issued (the PDF library
// would otherwise stamp the time and a random identifier into every file).
@Component
class InvoicePdfRenderer {

	private static final ZoneId COLOMBO = ZoneId.of("Asia/Colombo");

	static {
		// The library's own log lines go to the application's log (and its level), not to the console on their own.
		XRLog.setLoggerImpl(new Slf4jLogger());
	}

	private final TemplateEngine templates;
	private final byte[] cormorantLight = bytesOf("invoice/fonts/CormorantGaramond-Light.ttf");
	private final byte[] cormorantRegular = bytesOf("invoice/fonts/CormorantGaramond-Regular.ttf");
	private final byte[] jostRegular = bytesOf("invoice/fonts/Jost-Regular.ttf");
	private final byte[] jostMedium = bytesOf("invoice/fonts/Jost-Medium.ttf");
	private final byte[] plexMono = bytesOf("invoice/fonts/IBMPlexMono-Regular.ttf");
	private final String logoDataUri = "data:image/png;base64," + Base64.getEncoder().encodeToString(bytesOf("invoice/logo.png"));

	InvoicePdfRenderer(TemplateEngine templates) {
		this.templates = templates;
	}

	String logoDataUri() {
		return logoDataUri;
	}

	byte[] render(InvoiceDocument document, LocalDate issued) {
		Context context = new Context(Locale.ENGLISH);
		context.setVariable("doc", document);
		// A control character in a name or a note is not allowed in XML and would stop the PDF library reading the page: drop them.
		String html = templates.process("invoice", context).replaceAll("[^\\x09\\x0A\\x0D\\x20-\\x{D7FF}\\x{E000}-\\x{FFFD}\\x{10000}-\\x{10FFFF}]", "");

		PdfRendererBuilder builder = new PdfRendererBuilder();
		builder.useFastMode();
		// The website's two families: Cormorant Garamond for the headings and Jost for the text.
		builder.useFont(() -> new ByteArrayInputStream(cormorantLight), "Hale Display", 300, FontStyle.NORMAL, true);
		builder.useFont(() -> new ByteArrayInputStream(cormorantRegular), "Hale Display", 400, FontStyle.NORMAL, true);
		builder.useFont(() -> new ByteArrayInputStream(jostRegular), "Hale Text", 400, FontStyle.NORMAL, true);
		builder.useFont(() -> new ByteArrayInputStream(jostMedium), "Hale Text", 500, FontStyle.NORMAL, true);
		// And a monospace face for the numbers and references, as the design has.
		builder.useFont(() -> new ByteArrayInputStream(plexMono), "Hale Mono", 400, FontStyle.NORMAL, true);
		builder.withHtmlContent(html, null);

		try (PdfBoxRenderer renderer = builder.buildPdfRenderer()) {
			renderer.layout();
			renderer.createPDFWithoutClosing();
			PDDocument pdf = renderer.getPdfDocument();
			if (document.isVoid()) {
				markVoid(pdf);
			}
			stamp(pdf, document, issued, html);
			ByteArrayOutputStream out = new ByteArrayOutputStream();
			pdf.save(out);
			return out.toByteArray();
		}
		catch (IOException exception) {
			throw new IllegalStateException("The invoice could not be drawn as a PDF.", exception);
		}
	}

	// The design's Void mark: the word VOID in clay at 12% strength, turned 22 degrees, in the middle of every page and behind its
	// content (written first, so the page is drawn over it).
	private void markVoid(PDDocument pdf) throws IOException {
		PDType0Font font = PDType0Font.load(pdf, new ByteArrayInputStream(cormorantRegular), true);
		String word = "VOID";
		float size = 112.5f;
		float spacing = size * 0.14f;
		float width = font.getStringWidth(word) / 1000f * size + spacing * (word.length() - 1);
		for (PDPage page : pdf.getPages()) {
			float centreX = page.getMediaBox().getWidth() / 2;
			float centreY = page.getMediaBox().getHeight() / 2;
			try (PDPageContentStream content = new PDPageContentStream(pdf, page, PDPageContentStream.AppendMode.PREPEND, true, true)) {
				// Written first, so what it sets (spacing, strength) must not carry on into the page's own content: q ... Q.
				content.saveGraphicsState();
				PDExtendedGraphicsState faint = new PDExtendedGraphicsState();
				faint.setNonStrokingAlphaConstant(0.12f);
				content.setGraphicsStateParameters(faint);
				content.setNonStrokingColor(0xA8 / 255f, 0x56 / 255f, 0x3F / 255f);
				content.beginText();
				content.setFont(font, size);
				content.setCharacterSpacing(spacing);
				Matrix turned = Matrix.getRotateInstance(Math.toRadians(22), centreX, centreY);
				turned.translate(-width / 2, -size * 0.3f);
				content.setTextMatrix(turned);
				content.showText(word);
				content.endText();
				content.restoreGraphicsState();
			}
		}
	}

	// What the file says about itself: the business as author, and the issue date as the date it was made (the title comes from the
	// template's <title>, and the page size from its @page). No clock and no random number, so the same invoice is always the same file.
	private void stamp(PDDocument pdf, InvoiceDocument document, LocalDate issued, String html) {
		PDDocumentInformation info = pdf.getDocumentInformation();
		info.setAuthor(document.businessName());
		info.setCreator(document.businessName());
		info.setProducer("HALE Cosmetics invoices");
		GregorianCalendar made = new GregorianCalendar(TimeZone.getTimeZone(COLOMBO));
		made.clear();
		made.set(issued.getYear(), issued.getMonthValue() - 1, issued.getDayOfMonth(), 0, 0, 0);
		info.setCreationDate(made);
		info.setModificationDate(made);

		byte[] identifier = identifierFor(html);
		COSArray ids = new COSArray();
		ids.add(new COSString(identifier));
		ids.add(new COSString(identifier));
		pdf.getDocument().getTrailer().setItem(COSName.ID, ids);
	}

	// The file's identifier, worked out from what it shows: equal documents get equal identifiers, different ones different.
	private static byte[] identifierFor(String html) {
		try {
			return MessageDigest.getInstance("MD5").digest(html.getBytes(StandardCharsets.UTF_8));
		}
		catch (NoSuchAlgorithmException exception) {
			throw new IllegalStateException(exception);
		}
	}

	private static byte[] bytesOf(String path) {
		try (InputStream in = new ClassPathResource(path).getInputStream()) {
			return in.readAllBytes();
		}
		catch (IOException exception) {
			throw new IllegalStateException("A file the invoice needs is missing: " + path, exception);
		}
	}

}
