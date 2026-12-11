import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';

function renderApp(initialEntries: string[] = ['/']) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={initialEntries}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('Auth pages wired to NestJS API', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('redirects unauthenticated visitors from / to /login', () => {
    renderApp(['/']);
    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
  });

  it('validates login fields before calling the API', async () => {
    const user = userEvent.setup();
    renderApp(['/login']);

    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(screen.getByText('Informe seu e-mail.')).toBeInTheDocument();
    expect(screen.getByText('Informe sua senha.')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('logs in via POST /auth/login, persists session, and logs out via POST /auth/logout', async () => {
    const user = userEvent.setup();
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            accessToken: 'jwt-access-123',
            refreshToken: 'jwt-refresh-456',
            expiresIn: 900,
            user: {
              id: 1,
              username: 'Ricardo',
              email: 'ricardo@nocorp.io',
              createdAt: '2026-12-10T14:00:00.000Z',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    renderApp(['/login']);

    await user.type(screen.getByLabelText('E-mail'), 'ricardo@nocorp.io');
    await user.type(screen.getByLabelText('Senha'), 'segredo123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('heading', { name: 'Olá, Ricardo' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/auth/login',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ email: 'ricardo@nocorp.io', password: 'segredo123' }),
      }),
    );

    await user.click(screen.getByRole('button', { name: 'Sair da conta' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/auth/logout',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-access-123' }),
        body: JSON.stringify({ refreshToken: 'jwt-refresh-456' }),
      }),
    );
  });

  it('shows pt-BR error when credentials are invalid (401)', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ statusCode: 401, message: 'Invalid email or password' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    renderApp(['/login']);

    await user.type(screen.getByLabelText('E-mail'), 'ricardo@nocorp.io');
    await user.type(screen.getByLabelText('Senha'), 'errada');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(
      await screen.findByText('E-mail ou senha inválidos. Verifique seus dados e tente novamente.'),
    ).toBeInTheDocument();
  });

  it('validates password length and confirmation on Cadastro', async () => {
    const user = userEvent.setup();
    renderApp(['/cadastro']);

    await user.type(screen.getByLabelText('Nome de usuário'), 'Ricardo');
    await user.type(screen.getByLabelText('E-mail'), 'ricardo@nocorp.io');
    await user.type(screen.getByLabelText('Senha'), '123');
    await user.type(screen.getByLabelText('Confirmar senha'), '456');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));

    expect(screen.getByText('A senha deve ter pelo menos 6 caracteres.')).toBeInTheDocument();
    expect(screen.getByText('As senhas não coincidem.')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('registers via POST /auth/register then signs in via POST /auth/login', async () => {
    const user = userEvent.setup();
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 2,
            username: 'Ana',
            email: 'ana@nocorp.io',
            createdAt: '2026-12-10T15:00:00.000Z',
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            accessToken: 'jwt-ana',
            refreshToken: 'ref-ana',
            expiresIn: 900,
            user: {
              id: 2,
              username: 'Ana',
              email: 'ana@nocorp.io',
              createdAt: '2026-12-10T15:00:00.000Z',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    renderApp(['/cadastro']);

    await user.type(screen.getByLabelText('Nome de usuário'), 'Ana');
    await user.type(screen.getByLabelText('E-mail'), 'ana@nocorp.io');
    await user.type(screen.getByLabelText('Senha'), 'senha123');
    await user.type(screen.getByLabelText('Confirmar senha'), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));

    expect(await screen.findByRole('heading', { name: 'Olá, Ana' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/auth/register',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ username: 'Ana', email: 'ana@nocorp.io', password: 'senha123' }),
      }),
    );
  });

  it('shows conflict error when registering an existing email (409)', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ statusCode: 409, message: 'A user with this email already exists' }),
        { status: 409, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    renderApp(['/cadastro']);

    await user.type(screen.getByLabelText('Nome de usuário'), 'Ana');
    await user.type(screen.getByLabelText('E-mail'), 'ana@nocorp.io');
    await user.type(screen.getByLabelText('Senha'), 'senha123');
    await user.type(screen.getByLabelText('Confirmar senha'), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));

    expect(
      await screen.findByText(
        'Já existe uma conta cadastrada com este e-mail. Tente entrar na sua conta.',
      ),
    ).toBeInTheDocument();
  });
});
