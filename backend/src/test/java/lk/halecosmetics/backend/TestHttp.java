package lk.halecosmetics.backend;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpHeaders;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;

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

	private final HttpClient client = HttpClient.newHttpClient();
	private final String base;

	public TestHttp(int port) {
		this.base = "http://localhost:" + port;
	}

	// headers are name, value, name, value ...
	public Reply get(String path, String... headers) throws IOException, InterruptedException {
		return send(builder(path, headers).GET().build());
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
