package lk.halecosmetics.backend;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpHeaders;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;

// A tiny real-HTTP client for tests. It talks to the running test server the way a browser would, so
// 401, 403, cookie and CORS behaviour is the real thing (MockMvc differs from a real server on some of these).
public final class TestHttp {

	public record Reply(int status, HttpHeaders headers, String body) {

		public List<String> setCookies() {
			return headers.allValues("Set-Cookie");
		}

		// The whole Set-Cookie line for one cookie, or null if the server did not set it.
		public String setCookie(String name) {
			return setCookies().stream().filter(line -> line.startsWith(name + "=")).findFirst().orElse(null);
		}

		public String cookieValue(String name) {
			String line = setCookie(name);
			if (line == null) {
				return null;
			}
			String pair = line.split(";", 2)[0];
			return pair.substring(name.length() + 1);
		}

	}

	// The same, for an answer that is a file (a PDF), whose bytes must not be turned into text.
	public record BytesReply(int status, HttpHeaders headers, byte[] body) {
	}

	private final HttpClient client = HttpClient.newHttpClient();
	private final String base;

	public TestHttp(int port) {
		this.base = "http://localhost:" + port;
	}

	// headers are name, value, name, value ...
	public Reply get(String path, String... headers) throws IOException, InterruptedException {
		return send(builder(path, headers).GET().build());
	}

	public BytesReply getFile(String path, String... headers) throws IOException, InterruptedException {
		HttpResponse<byte[]> response = client.send(builder(path, headers).GET().build(), HttpResponse.BodyHandlers.ofByteArray());
		return new BytesReply(response.statusCode(), response.headers(), response.body());
	}

	public Reply post(String path, String json, String... headers) throws IOException, InterruptedException {
		return send(builder(path, headers).header("Content-Type", "application/json")
				.POST(HttpRequest.BodyPublishers.ofString(json)).build());
	}

	// A POST the way the website sends it: first any request to get the CSRF cookie, then the cookie and the
	// matching header, plus any extra cookies (for example the login cookie) given as a Cookie header value.
	public Reply postWithCsrf(String path, String json) throws IOException, InterruptedException {
		String token = get("/api/v1/auth/me").cookieValue("XSRF-TOKEN");
		return post(path, json, "Cookie", cookieHeader(token, null), "X-XSRF-TOKEN", token);
	}

	public Reply put(String path, String json, String... headers) throws IOException, InterruptedException {
		return send(builder(path, headers).header("Content-Type", "application/json")
				.PUT(HttpRequest.BodyPublishers.ofString(json)).build());
	}

	public Reply delete(String path, String... headers) throws IOException, InterruptedException {
		return send(builder(path, headers).DELETE().build());
	}

	public Reply patch(String path, String json, String... headers) throws IOException, InterruptedException {
		return send(builder(path, headers).header("Content-Type", "application/json")
				.method("PATCH", HttpRequest.BodyPublishers.ofString(json)).build());
	}

	// A multipart/form-data POST with plain text fields and one file part, the way a browser form sends an upload.
	public Reply postMultipart(String path, Map<String, String> fields, String fileField, String fileName,
			String fileContentType, byte[] file, String... headers) throws IOException, InterruptedException {
		String boundary = "----test" + UUID.randomUUID();
		ByteArrayOutputStream body = new ByteArrayOutputStream();
		for (Map.Entry<String, String> field : fields.entrySet()) {
			body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + field.getKey() + "\"\r\n\r\n"
					+ field.getValue() + "\r\n").getBytes(StandardCharsets.UTF_8));
		}
		if (file != null) {
			body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + fileField + "\"; filename=\""
					+ fileName + "\"\r\nContent-Type: " + fileContentType + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
			body.write(file);
			body.write("\r\n".getBytes(StandardCharsets.UTF_8));
		}
		body.write(("--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
		return send(builder(path, headers).header("Content-Type", "multipart/form-data; boundary=" + boundary)
				.POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray())).build());
	}

	// GET returning the raw bytes, for checking a served image.
	public HttpResponse<byte[]> getBytes(String path) throws IOException, InterruptedException {
		return client.send(builder(path).GET().build(), HttpResponse.BodyHandlers.ofByteArray());
	}

	public Reply options(String path, String... headers) throws IOException, InterruptedException {
		return send(builder(path, headers).method("OPTIONS", HttpRequest.BodyPublishers.noBody()).build());
	}

	// The Cookie header for a request: the CSRF cookie, and the session cookie when there is one.
	public static String cookieHeader(String csrfToken, String sessionToken) {
		return "XSRF-TOKEN=" + csrfToken + (sessionToken == null ? "" : "; hale_session=" + sessionToken);
	}

	private HttpRequest.Builder builder(String path, String... headers) {
		HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create(base + path));
		for (int i = 0; i < headers.length; i += 2) {
			builder.header(headers[i], headers[i + 1]);
		}
		return builder;
	}

	private Reply send(HttpRequest request) throws IOException, InterruptedException {
		HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
		return new Reply(response.statusCode(), response.headers(), response.body());
	}

}
