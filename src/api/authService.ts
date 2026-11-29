import { apiClient, getApiError } from './client';
import type { AccountStatus, SELF_REGISTRATION_ROLES, VerificationStatus } from '../contracts/generated';

/** Roles a client may sign up as (the contract's SELF_REGISTRATION_ROLES). */
export type UserRole = (typeof SELF_REGISTRATION_ROLES)[number];

export interface LoginRequest {
  email: string;
  password: string;
  pushToken?: string;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  selectedSchool?: string;
  companyName?: string;
  cacNumber?: string;
  occupation?: string;
  employer?: string;
  location?: string;
  pushToken?: string;
}

export interface AuthResponse {
  success: boolean;
  user: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    role: UserRole;
    status: AccountStatus;
    verificationStatus: VerificationStatus;
    companyId?: string;
    gender?: string;
    avatar?: string;
  };
  accessToken: string;
  refreshToken: string;
  onboardingRequired: boolean;
  nextStep?: string | null;
  message?: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface RefreshTokenResponse {
  accessToken: string;
  refreshToken: string;
}

export interface VerifyOTPResponse {
  success: boolean;
  verified: boolean;
  message?: string;
  accessToken?: string;
  refreshToken?: string;
  user?: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    role: UserRole;
    status: AccountStatus;
    verificationStatus: VerificationStatus;
    companyId?: string;
    gender?: string;
    avatar?: string;
  };
}

export interface ResendOTPResponse {
  success: boolean;
  message?: string;
  expiresIn?: number;
}

export interface ForgotPasswordResponse {
  success: boolean;
  message?: string;
}

export interface ResetPasswordResponse {
  success: boolean;
  message?: string;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  gender?: string;
  avatar?: string;
  verified: boolean;
  verificationStatus: VerificationStatus;
  createdAt: string;
}

export const authService = {
  async login(data: LoginRequest): Promise<AuthResponse> {
    // SECURITY-FIX: never log the login body (email/password) or the response
    // (accessToken/refreshToken). Plaintext credentials/tokens must not reach the
    // console or any telemetry that captures console output.
    const response = await apiClient.post<AuthResponse>('/auth/login', { ...data, intent: 'pwa' });
    return response.data;
  },

  // REMOVED: googleLogin(). It posted to POST /auth/google-login, which does not exist.
  // The backend implements Google sign-in as a REDIRECT flow, GET /auth/google/login,
  // returning via GET /auth/google/callback, so a POST of an id_token was never going
  // to work. Nothing called this; the only reference was a comment on the Login screen
  // describing an implementation that does not match the server. Removed so the next
  // person builds against the endpoint that is actually there.

  async register(data: RegisterRequest): Promise<AuthResponse> {
    // SECURITY-FIX: do not log registration PII or the token-bearing response.
    const response = await apiClient.post<AuthResponse>('/auth/register', data);
    return response.data;
  },

  async refreshToken(refreshToken: string): Promise<RefreshTokenResponse> {
    const response = await apiClient.post<RefreshTokenResponse>('/auth/refresh', { refreshToken });
    return response.data;
  },

  async logout(): Promise<void> {
    await apiClient.post('/auth/logout');
  },

  /**
   * Change the password of the signed-in user. The server checks the current password and,
   * on success, signs the account out everywhere (every session must sign in again).
   */
  async changePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean; message?: string }> {
    const response = await apiClient.put<{ success: boolean; message?: string }>('/users/password', { currentPassword, newPassword });
    return response.data;
  },

  /** One-time details after Google sign-up (role, school, phone, terms). */
  async completeProfile(body: { role: 'student' | 'individual'; university?: string; phone: string; acceptedTerms: boolean }): Promise<{ success: boolean; data: { needsProfileSetup: boolean; role: 'student' | 'individual'; university?: string; phone: string } }> {
    const response = await apiClient.post('/users/complete-profile', body);
    return response.data as any;
  },

  async forgotPassword(email: string): Promise<ForgotPasswordResponse> {
    const response = await apiClient.post<ForgotPasswordResponse>('/auth/forgot-password', { email, client: 'pwa' });
    return response.data;
  },

  async resetPassword(email: string, otp: string, newPassword: string): Promise<ResetPasswordResponse> {
    const response = await apiClient.post<ResetPasswordResponse>('/auth/reset-password', { email, otp, newPassword });
    return response.data;
  },

  /**
   * Verifies the password-reset code. Distinct from verifyOTP(), which the
   * backend scopes to email-verification codes only and which issues a session.
   */
  async verifyResetOTP(otp: string, email: string): Promise<{ success: boolean; verified?: boolean; message?: string }> {
    const response = await apiClient.post<{ success: boolean; verified?: boolean; message?: string }>('/auth/verify-reset-otp', { otp, email });
    return response.data;
  },

  async verifyOTP(otp: string, email: string): Promise<VerifyOTPResponse & { accessToken?: string; refreshToken?: string; user?: any }> {
    const response = await apiClient.post<VerifyOTPResponse & { accessToken?: string; refreshToken?: string; user?: any }>('/auth/verify-otp', { otp, email });
    return response.data;
  },

  async resendOTP(email: string): Promise<ResendOTPResponse> {
    const response = await apiClient.post<ResendOTPResponse>('/auth/resend-otp', { email });
    return response.data;
  },

  /**
   * Redeem the single-use code from a Google redirect for a session.
   * The redirect no longer carries tokens, see authController.exchangeGoogleCode.
   */
  async exchangeGoogleCode(code: string): Promise<{
    success: boolean;
    user?: any;
    accessToken?: string;
    refreshToken?: string;
    error?: { code?: string; message?: string };
  }> {
    try {
      const response = await apiClient.post<any>('/auth/google/exchange', { code });
      return response.data;
    } catch (error: any) {
      const { code, message } = getApiError(error, 'Sign-in failed');
      return { success: false, error: { code, message } };
    }
  },

  /**
   * Authenticates directly with Google via popup/One Tap, bypassing the redirect flow.
   * Sends the authorization code obtained from @react-oauth/google to the backend.
   */
  async directGoogleSignIn(code: string, intent: string = 'pwa'): Promise<{
    success: boolean;
    user?: any;
    accessToken?: string;
    refreshToken?: string;
    error?: { code?: string; message?: string };
  }> {
    try {
      const response = await apiClient.post<any>('/auth/google/direct-signin', { code, intent });
      return response.data;
    } catch (error: any) {
      const { code, message } = getApiError(error, 'Sign-in failed');
      return { success: false, error: { code, message } };
    }
  },

  async getProfile(): Promise<{ success: boolean; data: UserProfile }> {
    const response = await apiClient.get<{ success: boolean; data: UserProfile }>('/users/me');
    return response.data;
  },

  async updateProfile(data: Partial<UserProfile>): Promise<{ success: boolean; data: UserProfile }> {
    // QA-AGT-004 (PWA variant): the backend routes PUT for this resource; PATCH returned 404,
    // so profile edits were never saved.
    const response = await apiClient.put<{ success: boolean; data: UserProfile }>('/users/me', data);
    return response.data;
  },

  async requestAccountDeletion(): Promise<{ success: boolean; message: string }> {
    const response = await apiClient.post<{ success: boolean; message: string }>('/auth/delete-account/request');
    return response.data;
  },

  async confirmAccountDeletion(otp: string, confirmText: string): Promise<{ success: boolean }> {
    const response = await apiClient.post<{ success: boolean }>('/auth/delete-account/confirm', { otp, confirmText });
    return response.data;
  },

  async requestReactivation(email: string): Promise<{ success: boolean }> {
    const response = await apiClient.post<{ success: boolean }>('/auth/reactivate/request', { email });
    return response.data;
  },

  async confirmReactivation(email: string, otp: string): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/auth/reactivate/confirm', { email, otp });
    return response.data;
  },
};
