import jwt from "jsonwebtoken";

const BEARER_PREFIX = "bearer ";

const extractTokenFromHeader = (authorizationHeader) => {
  if (typeof authorizationHeader !== "string") {
    return null;
  }

  const value = authorizationHeader.trim();

  if (!value.toLowerCase().startsWith(BEARER_PREFIX)) {
    return null;
  }

  const token = value.slice(BEARER_PREFIX.length).trim();
  return token || null;
};

const unauthorized = (res) => res.status(401).json({ error: "Unauthorized" });

const requireAuth = (req, res, next) => {
  try {
    const token = extractTokenFromHeader(req.headers?.authorization);

    if (!token) {
      return unauthorized(res);
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      console.error("JWT secret is not configured");
      return unauthorized(res);
    }

    const decoded = jwt.verify(token, secret);

    if (!decoded || typeof decoded !== "object") {
      return unauthorized(res);
    }

    req.user = decoded;
    return next();
  } catch (err) {
    console.error("JWT verification failed", {
      message: err?.message,
      stack: err?.stack,
    });
    return unauthorized(res);
  }
};

export default requireAuth;
