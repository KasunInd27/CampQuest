// utils/authTokens.js
import jwt from 'jsonwebtoken';

export const SESSION_DAYS = 7;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

// `tv` (token version) lets the server revoke every token issued before a
// logout, password change or role change by bumping user.tokenVersion.
export const generateToken = (user) =>
  jwt.sign(
    { id: user._id.toString(), tv: user.tokenVersion || 0 },
    process.env.JWT_SECRET,
    { expiresIn: `${SESSION_DAYS}d` }
  );

export const cookieOptions = () => {
  const production = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: production,
    // Frontend (Vercel) and API (Render) are on different sites, so production needs 'none'.
    sameSite: production ? 'none' : 'lax',
    path: '/'
  };
};

export const setAuthCookie = (res, token) => {
  res.cookie('jwt', token, { ...cookieOptions(), maxAge: SESSION_MS });
};

export const clearAuthCookie = (res) => {
  res.cookie('jwt', '', { ...cookieOptions(), expires: new Date(0) });
};

export const extractToken = (req) => {
  const header = req.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    if (token && token !== 'null' && token !== 'undefined') return token;
  }
  if (typeof req.cookies?.jwt === 'string' && req.cookies.jwt) {
    return req.cookies.jwt;
  }
  return null;
};
