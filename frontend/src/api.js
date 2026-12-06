
const API_URL = "http://127.0.0.1:8000";

export async function authenticatedRequest(
  path,
  getAccessToken,
  options = {}
) {
  const token = await getAccessToken();

  if (!token) {
    throw new Error("Please sign in to continue.");
  }

  const headers = new Headers(options.headers);

  headers.set("Authorization", `Bearer ${token}`);

  if (options.body) {
    headers.set("Content-Type", "application/json");
  }

  return fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });
}
