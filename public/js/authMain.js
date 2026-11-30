import { showScreen, showToast, carregarTabelaSalas, setMinDateOnForm, atualizarListaMinhasSalas, carregarSalas, carregarMinhasSalas } from './functions.js';
import { setAuthState, clearAuthState, getAuthState, createAuthHeaders, login, register } from './auth.js';
import { getProfileImage, uploadProfileImage, validateProfileImage } from './profileImage.js';

const sidebar = document.getElementById('sidebar');
const topBarUser = document.querySelector('.user-info');
const usernameLabel = document.querySelector('.username');
const btnLogout = document.getElementById('btn-logout');
const profileImagePreview = document.getElementById('profile-image-preview');
const profileImageInput = document.getElementById('profile-image-input');
const saveProfileImageButton = document.getElementById('btn-save-profile-image');
const defaultProfileImage = './img/userclick.png';
let currentProfileImageUrl = null;
let profileImagePreviewUrl = null;

function clearFormValidity(form) {
  form.querySelectorAll('input').forEach((input) => input.setCustomValidity(''));
}

function showApiErrors(form, error) {
  const details = error.details || [];
  details.forEach(({ field, message }) => {
    const input = form.querySelector(`[name="${field}"]`);
    if (input) input.setCustomValidity(message);
  });

  const firstInvalid = form.querySelector(':invalid');
  if (firstInvalid) firstInvalid.reportValidity();
  showToast(details[0]?.message || error.message || 'Não foi possível concluir a operação.');
}

function updateAuthDisplay() {
  const { token, user } = getAuthState();
  const loggedIn = Boolean(token && user);

  sidebar.style.display = loggedIn ? 'block' : 'none';
  document.getElementById('admin-menu-group').style.display = user?.role === 'admin' ? 'block' : 'none';
  topBarUser.style.display = loggedIn ? 'flex' : 'none';
  usernameLabel.textContent = user?.nome ?? '';

  if (!loggedIn) {
    clearProfileImageSelection();
    currentProfileImageUrl = null;
    profileImagePreview.src = defaultProfileImage;
    showScreen('login');
    return;
  }

  showScreen('ver-salas');
}

async function loadApp() {
  const { token } = getAuthState();

  if (!token) {
    return;
  }

  try {
    currentProfileImageUrl = await getProfileImage();
    profileImagePreview.src = currentProfileImageUrl || defaultProfileImage;
  } catch (error) {
    showToast(error.message || 'Não foi possível carregar a foto de perfil.');
  }

  const salas = await carregarSalas();
  carregarTabelaSalas(salas);
  await carregarMinhasSalas();
}

function clearProfileImageSelection() {
  if (profileImagePreviewUrl) {
    URL.revokeObjectURL(profileImagePreviewUrl);
    profileImagePreviewUrl = null;
  }

  profileImageInput.value = '';
  saveProfileImageButton.hidden = true;
}

profileImageInput.addEventListener('change', () => {
  const file = profileImageInput.files?.[0];
  if (!file) return;

  const validationError = validateProfileImage(file);
  if (validationError) {
    clearProfileImageSelection();
    showToast(validationError);
    return;
  }

  if (profileImagePreviewUrl) {
    URL.revokeObjectURL(profileImagePreviewUrl);
  }
  profileImagePreviewUrl = URL.createObjectURL(file);
  profileImagePreview.src = profileImagePreviewUrl;
  saveProfileImageButton.hidden = false;
});

saveProfileImageButton.addEventListener('click', async () => {
  const file = profileImageInput.files?.[0];
  if (!file) return;

  const originalText = saveProfileImageButton.textContent;
  saveProfileImageButton.disabled = true;
  saveProfileImageButton.textContent = 'Enviando...';

  try {
    currentProfileImageUrl = await uploadProfileImage(file, Boolean(currentProfileImageUrl));
    profileImagePreview.src = currentProfileImageUrl;
    clearProfileImageSelection();
    showToast('Foto de perfil atualizada com sucesso.', 'success');
  } catch (error) {
    showToast(error.message || 'Não foi possível enviar a foto de perfil.');
  } finally {
    saveProfileImageButton.disabled = false;
    saveProfileImageButton.textContent = originalText;
  }
});

function bindScreenLinks() {
  document.querySelectorAll('.menu-item').forEach((item) => {
    item.addEventListener('click', () => {
      const screen = item.dataset.screen;
      showScreen(screen);
    });
  });

  document.querySelectorAll('.link-screen').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      showScreen(link.dataset.screen);
    });
  });
}

function showAuthScreenHandlers() {
  document.getElementById('btn-show-register').addEventListener('click', () => showScreen('register'));
  document.getElementById('btn-show-login').addEventListener('click', () => showScreen('login'));
}

function bindAuthForms() {
  const loginForm = document.getElementById('form-login');
  const registerForm = document.getElementById('form-register');

  if (loginForm) {
    loginForm.addEventListener('submit', handleLogin);
  }

  if (registerForm) {
    registerForm.addEventListener('submit', handleRegister);
  }
}

async function handleLogin(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submitButton = form.querySelector('button[type="submit"]');
  const originalButtonText = submitButton.textContent;
  submitButton.disabled = true;
  submitButton.textContent = 'Entrando...';
  form.setAttribute('aria-busy', 'true');
  clearFormValidity(form);
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value.trim();
  const tipo = document.getElementById('login-tipo').value;

  try {
    const result = await login(email, password, tipo);
    setAuthState(result.user, result.token);
    updateAuthDisplay();
    await loadApp();
  } catch (error) {
    showApiErrors(form, error);
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = originalButtonText;
    form.removeAttribute('aria-busy');
  }
}

async function handleRegister(event) {
  event.preventDefault();
  clearFormValidity(event.currentTarget);
  const nome = document.getElementById('register-nome').value.trim();
  const email = document.getElementById('register-email').value.trim();
  const password = document.getElementById('register-password').value.trim();

  try {
    await register(nome, email, password);
    showToast('Cadastro realizado com sucesso. Faça login para continuar.', 'success');
    showScreen('login');
  } catch (error) {
    showApiErrors(event.currentTarget, error);
  }
}

btnLogout.addEventListener('click', async () => {
  await fetch('/auth/logout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
    credentials: 'same-origin',
  }).catch(() => undefined);
  clearAuthState();
  updateAuthDisplay();
});

showAuthScreenHandlers();
bindScreenLinks();
bindAuthForms();
updateAuthDisplay();
loadApp();
