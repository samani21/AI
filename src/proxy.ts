import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_HEADER, authConfig, verifyToken } from '@/lib/auth';

/** Semua /api/* butuh token login, kecuali /api/auth yang memeriksa sendiri. */
export async function proxy(req: NextRequest) {
    if (req.nextUrl.pathname === '/api/auth') return NextResponse.next();

    const config = authConfig();
    if (!config) {
        return NextResponse.json(
            { success: false, message: 'Login belum diatur di server (.env.local).' },
            { status: 503 },
        );
    }

    const valid = await verifyToken(config.secret, req.headers.get(AUTH_HEADER));
    if (!valid) {
        return NextResponse.json({ success: false, message: 'Belum login atau sesi berakhir.' }, { status: 401 });
    }
    return NextResponse.next();
}

export const config = {
    matcher: ['/api/:path*'],
};
