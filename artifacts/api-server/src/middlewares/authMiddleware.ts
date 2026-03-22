import { type Request, type Response, type NextFunction } from "express";
import { getUserBySessionToken, SESSION_COOKIE } from "../lib/auth";
import type { User } from "@workspace/db";

declare global {
  namespace Express {
    interface Request {
      isAuthenticated(): this is AuthedRequest;
      user?: User;
    }
    interface AuthedRequest extends Request {
      user: User;
    }
  }
}

export async function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  req.isAuthenticated = function (this: Request): this is Express.AuthedRequest {
    return this.user != null;
  };

  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) {
    next();
    return;
  }

  const user = await getUserBySessionToken(token);
  if (user) {
    req.user = user;
  }

  next();
}
