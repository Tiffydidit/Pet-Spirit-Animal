const BASE_URL = 'https://9ydwznzgqwbg39asw99cu9y2c7bqyehv.app.specular.dev';

export async function apiCall(path: string, options?: RequestInit) {
  const url = `${BASE_URL}${path}`;
  console.log(`[API] ${options?.method ?? 'GET'} ${url}`, options?.body ? JSON.parse(options.body as string) : '');
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!response.ok) {
    const text = await response.text();
    console.error(`[API] Error ${response.status} for ${url}:`, text);
    throw new Error(`API error ${response.status}: ${text}`);
  }
  const data = await response.json();
  console.log(`[API] Response from ${url}:`, data);
  return data;
}
