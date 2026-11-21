package lk.halecosmetics.backend.billing;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicReference;

import javax.imageio.ImageIO;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.contentstream.operator.Operator;
import org.apache.pdfbox.cos.COSArray;
import org.apache.pdfbox.cos.COSNumber;
import org.apache.pdfbox.cos.COSString;
import org.apache.pdfbox.pdfparser.PDFStreamParser;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.pdfbox.text.TextPosition;

import lk.halecosmetics.backend.TestHttp.BytesReply;

// Shared helpers for the invoice PDF tests: fetch the PDF, read its text and pages, and write samples to target/ to look at.
abstract class InvoicePdfTestBase extends AdminBillingTestBase {

	protected BytesReply pdf(long invoiceId) throws Exception {
		return http.getFile(INVOICES + "/" + invoiceId + "/pdf", owner.headers());
	}

	protected byte[] pdfBytes(long invoiceId) throws Exception {
		BytesReply reply = pdf(invoiceId);
		if (reply.status() != 200) {
			throw new IllegalStateException("No PDF: " + reply.status() + " " + new String(reply.body()));
		}
		return reply.body();
	}

	protected static PDDocument open(byte[] bytes) throws IOException {
		return Loader.loadPDF(bytes);
	}

	protected static String textOf(byte[] bytes) throws IOException {
		try (PDDocument document = open(bytes)) {
			return new PDFTextStripper().getText(document);
		}
	}

	// The text in the order a reader sees it, line by line down each page. The page numbers are drawn after the rest of the page, so
	// in the file's own order they come last; this puts "Page 1 of 4" back where it is on the page.
	protected static String readingOrderTextOf(byte[] bytes) throws IOException {
		try (PDDocument document = open(bytes)) {
			PDFTextStripper stripper = new PDFTextStripper();
			stripper.setSortByPosition(true);
			return stripper.getText(document);
		}
	}

	// How wide one word is on the page, in points (1/72 inch), from its first letter's left edge to its last letter's right edge.
	// Text that has been spaced out by a stray setting shows up here even though its text reads the same.
	protected static float widthOfWord(byte[] bytes, String word) throws IOException {
		AtomicReference<Float> found = new AtomicReference<>();
		List<String> seen = new java.util.ArrayList<>();
		try (PDDocument document = open(bytes)) {
			new PDFTextStripper() {
				@Override
				protected void writeString(String text, List<TextPosition> positions) throws IOException {
					seen.add(text + " [" + positions.size() + "]");
					int at = text.indexOf(word);
					if (at >= 0 && positions.size() == text.length() && found.get() == null) {
						TextPosition first = positions.get(at);
						TextPosition last = positions.get(at + word.length() - 1);
						found.set(last.getXDirAdj() + last.getWidthDirAdj() - first.getXDirAdj());
					}
					super.writeString(text, positions);
				}
			}.getText(document);
		}
		if (found.get() == null) {
			throw new IllegalStateException("The word is not on the page: " + word + " in " + seen);
		}
		return found.get();
	}

	// Every fill colour the pages set ("rg" in the drawing instructions; the library draws borders as fills too), as lower-case hex
	// like "a8563f", in the order they are set. Shows which colours a page is drawn in, which the text does not.
	protected static List<String> fillColours(byte[] bytes) throws IOException {
		List<String> found = new ArrayList<>();
		try (PDDocument document = open(bytes)) {
			for (PDPage page : document.getPages()) {
				List<Float> operands = new ArrayList<>();
				for (Object token : new PDFStreamParser(page).parse()) {
					if (token instanceof Operator operator) {
						if (operator.getName().equals("rg") && operands.size() == 3) {
							found.add(String.format("%02x%02x%02x", Math.round(operands.get(0) * 255), Math.round(operands.get(1) * 255),
									Math.round(operands.get(2) * 255)));
						}
						operands = new ArrayList<>();
					}
					else if (token instanceof COSNumber number) {
						operands.add(number.floatValue());
					}
				}
			}
		}
		return found;
	}

	// The first page as a picture, one pixel to the point (A4 is 595 by 842).
	protected static BufferedImage pictureOfFirstPage(byte[] bytes) throws IOException {
		try (PDDocument document = open(bytes)) {
			return new PDFRenderer(document).renderImageWithDPI(0, 72);
		}
	}

	// The file's identifier (the first half of the trailer's /ID).
	protected static byte[] identifierOf(byte[] bytes) throws IOException {
		try (PDDocument document = open(bytes)) {
			COSArray id = document.getDocument().getDocumentID();
			return ((COSString) id.get(0)).getBytes();
		}
	}

	protected static int pagesOf(byte[] bytes) throws IOException {
		try (PDDocument document = open(bytes)) {
			return document.getNumberOfPages();
		}
	}

	// Letter spacing and uppercase labels make text extraction put spaces anywhere, so text is compared with every space and
	// line break taken out and in lower case: "Subtotal Rs. 4,000" is the same as "subtotalrs.4,000".
	protected static String flat(String text) {
		return text.replaceAll("\\s+", "").toLowerCase(Locale.ROOT);
	}

	protected static boolean has(String text, String... pieces) {
		String flat = flat(text);
		for (String piece : pieces) {
			if (!flat.contains(flat(piece))) {
				return false;
			}
		}
		return true;
	}

	// Writes the PDF and a picture of each page under target/invoice-samples, so what the invoice looks like can be seen.
	protected static void keepSample(String name, byte[] bytes) throws IOException {
		Path folder = Path.of("target", "invoice-samples");
		Files.createDirectories(folder);
		Files.write(folder.resolve(name + ".pdf"), bytes);
		try (PDDocument document = open(bytes)) {
			PDFRenderer renderer = new PDFRenderer(document);
			for (int page = 0; page < document.getNumberOfPages(); page++) {
				BufferedImage image = renderer.renderImageWithDPI(page, 100);
				ImageIO.write(image, "png", folder.resolve(name + "-" + (page + 1) + ".png").toFile());
			}
		}
	}

	protected static List<String> fontNames(byte[] bytes) throws IOException {
		try (PDDocument document = open(bytes)) {
			List<String> names = new java.util.ArrayList<>();
			document.getPages().forEach(page -> page.getResources().getFontNames().forEach(name -> {
				try {
					names.add(page.getResources().getFont(name).getName());
				}
				catch (IOException exception) {
					throw new IllegalStateException(exception);
				}
			}));
			return names;
		}
	}
}
