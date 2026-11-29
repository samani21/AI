import { NextResponse } from 'next/server';

export class HttpError extends Error {
    constructor(
        public readonly status: number,
        message: string,
    ) {
        super(message);
    }
}

export { errorMessage } from './errorMessage';

export function ok<T extends object>(body: T = {} as T) {
    return NextResponse.json({ success: true, ...body });
}

export function fail(message: string, status = 500, extra: Record<string, unknown> = {}) {
    return NextResponse.json({ success: false, message, ...extra }, { status });
}
