type AuthErrorLike = {
  code?: unknown;
  message?: unknown;
};

function describe(error: unknown) {
  if (!error || typeof error !== "object") return "";
  const value = error as AuthErrorLike;
  return `${String(value.code ?? "")} ${String(value.message ?? "")}`.toLowerCase();
}

export const googleAccountConflictMessage =
  "This email already has a JomLuah account created with email and password. Sign in with that method instead; Google will not create a second account.";

export const passwordAccountConflictMessage =
  "This email already uses Google sign-in. Continue with Google instead of creating another password account.";

export function isGoogleAccountConflict(error: unknown) {
  const text = describe(error);
  return text.includes("account_not_linked") || text.includes("account not linked");
}

export function isExistingAccountError(error: unknown) {
  const text = describe(error);
  return text.includes("user_already_exists")
    || text.includes("already exists")
    || text.includes("already registered")
    || text.includes("user exists")
    || text.includes("email already");
}
