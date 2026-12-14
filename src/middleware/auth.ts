import type { NextFunction, Request, Response } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { authorizeAndUpsertAdmin } from '../db/repository.ts';
import type { AuthUser } from '../types/index.ts';

export interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
  decodedEmail?: string;
  decodedUid?: string;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.',
    });
    return;
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    res.status(401).json({
      error: 'Token autentikasi kosong. Silakan masuk ulang.',
    });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    if (!decoded.email || decoded.email_verified === false) {
      res.status(403).json({
        error: 'Akun Google tidak memiliki email terverifikasi.',
      });
      return;
    }

    req.decodedUid = decoded.uid;
    req.decodedEmail = decoded.email;

    const adminUser = await authorizeAndUpsertAdmin({
      uid: decoded.uid,
      email: decoded.email,
      displayName: decoded.name,
    });

    if (!adminUser) {
      res.status(403).json({
        error:
          'Akun Google ini belum terdaftar sebagai Admin KANAN COPYING & PRINTING. Hubungi Admin utama untuk menambahkan email Anda.',
      });
      return;
    }

    req.authUser = adminUser;
    next();
  } catch (error) {
    console.error('Auth verification failed:', error);
    res.status(401).json({
      error: 'Sesi login tidak valid atau telah berakhir. Silakan masuk kembali.',
    });
  }
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.authUser || req.authUser.role !== 'Admin') {
    res.status(403).json({ error: 'Akses khusus Admin diperlukan.' });
    return;
  }
  next();
}
