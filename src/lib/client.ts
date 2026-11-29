export async function postJson<T>(url: string, body?: unknown): Promise<T> {
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    return (await res.json()) as T;
}

export async function getJson<T>(url: string): Promise<T> {
    const res = await fetch(url);
    return (await res.json()) as T;
}
