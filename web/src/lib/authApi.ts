export interface PublicUser {
  id: number;
  username: string;
  email: string;
  createdAt: string;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface LoginResponse extends TokenResponse {
  user: PublicUser;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/$/, '');

interface NestErrorBody {
  statusCode?: number;
  message?: string | string[];
  error?: string;
}

function mapErrorMessage(status: number, rawMessage?: string | string[]): string {
  const first = Array.isArray(rawMessage) ? rawMessage[0] : rawMessage;
  const normalized = (first ?? '').toLowerCase();

  if (status === 401 || normalized.includes('invalid email or password')) {
    return 'E-mail ou senha inválidos. Verifique seus dados e tente novamente.';
  }

  if (status === 409 || normalized.includes('already exists')) {
    return 'Já existe uma conta cadastrada com este e-mail. Tente entrar na sua conta.';
  }

  if (status === 400) {
    if (normalized.includes('email')) {
      return 'Informe um endereço de e-mail válido.';
    }
    if (normalized.includes('password') && normalized.includes('6')) {
      return 'A senha deve ter pelo menos 6 caracteres.';
    }
    if (normalized.includes('username')) {
      return 'Informe seu nome de usuário.';
    }
    return 'Revise os campos preenchidos e tente novamente.';
  }

  if (status >= 500) {
    return 'Não foi possível conectar ao servidor agora. Tente novamente em alguns instantes.';
  }

  return 'Não foi possível concluir a solicitação. Tente novamente.';
}

async function requestJson<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(
      'Não foi possível alcançar a API. Verifique se o backend NestJS está em execução.',
      0,
    );
  }

  if (!response.ok) {
    let body: NestErrorBody | undefined;
    try {
      body = (await response.json()) as NestErrorBody;
    } catch {
      body = undefined;
    }
    throw new ApiError(mapErrorMessage(response.status, body?.message), response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const authApi = {
  login(payload: LoginPayload): Promise<LoginResponse> {
    return requestJson<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  register(payload: RegisterPayload): Promise<PublicUser> {
    return requestJson<PublicUser>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  refresh(refreshToken: string): Promise<TokenResponse> {
    return requestJson<TokenResponse>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  },

  logout(accessToken: string, refreshToken: string): Promise<void> {
    return requestJson<void>('/auth/logout', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ refreshToken }),
    });
  },
};
