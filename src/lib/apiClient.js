import { supabase } from './supabase';

export class ApiError extends Error {
    constructor(message, { status, code, details } = {}) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.code = code;
        this.details = details;
    }
}

const authHeader = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
        throw new ApiError('Your session has expired. Please sign in again.', { status: 401 });
    }
    return { Authorization: `Bearer ${session.access_token}` };
};

const request = async (method, path, body, { auth = true } = {}) => {
    const headers = {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(auth ? await authHeader() : {}),
    };

    let response;
    try {
        response = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
    } catch {
        throw new ApiError('Network error. Check your connection and try again.', { status: 0 });
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const message = response.status === 429
            ? data.message || 'Too many requests. Please wait a moment and try again.'
            : data.message || 'Request failed';
        throw new ApiError(message, { status: response.status, code: data.code, details: data.details });
    }
    return data;
};

/**
 * POSTs JSON to the OMAB API and returns the parsed response.
 * @param {string} path e.g. '/api/checkout-session'
 * @param {object} [body]
 * @param {{ auth?: boolean }} [options] auth defaults to true
 */
export const apiPost = (path, body = {}, options) => request('POST', path, body, options);

/** GETs JSON from the OMAB API. */
export const apiGet = (path, options) => request('GET', path, undefined, options);
