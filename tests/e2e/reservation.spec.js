import { test, expect } from '@playwright/test';

// Gera uma data futura util. A interface nao pode depender de uma data fixa:
// ela ficaria no passado e poderia cair em domingo com o decorrer do tempo.
function nextWeekdayISO() {
  const date = new Date();
  date.setDate(date.getDate() + 2);
  while (date.getDay() === 0) date.setDate(date.getDate() + 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

test('cadastra, solicita sala e permite ao administrador aprovar e rejeitar', async ({ page, browser }) => {
  // Dados aleatorios isolam a execucao da suite e evitam erros de cadastro duplicado.
  const unique = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const email = `e2e-${unique}@example.test`;
  const password = 'senha-e2e-123';

  // Parte 1: cadastro pela interface e confirmacao da mensagem de sucesso na tela.
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await page.getByLabel('Nome:').fill('Usuário E2E');
  await page.getByRole('textbox', { name: 'Email:' }).last().fill(email);
  await page.getByLabel('Senha:', { exact: true }).last().fill(password);
  await page.getByRole('button', { name: 'Cadastrar' }).click();
  await expect(page.getByRole('status')).toContainText('Cadastro realizado com sucesso');

  // Parte 2: login com senha incorreta deve ser rejeitado e o botao continuar utilizavel.
  await page.getByRole('textbox', { name: 'Email:' }).first().fill(email);
  await page.getByLabel('Senha:', { exact: true }).first().fill('senha-incorreta');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('status')).toContainText('Email ou senha inválidos');
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeEnabled();

  // Parte 3: login correto leva o usuario ao fluxo de solicitacao.
  await page.getByRole('textbox', { name: 'Email:' }).first().fill(email);
  await page.getByLabel('Senha:', { exact: true }).first().fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('link', { name: 'Solicitar' })).toBeVisible();
  await page.getByRole('link', { name: 'Solicitar' }).click();

  // Parte 4: cria uma solicitacao pendente e verifica o registro na tabela.
  await page.getByLabel('Escolher sala: *').selectOption({ label: 'SALA 2 - UA1' });
  await page.getByLabel('Data: *').fill(nextWeekdayISO());
  const timeSelect = page.getByLabel('Horário: *');
  await expect(timeSelect.locator('option').nth(1)).toHaveText('07:00 - 07:50');
  await timeSelect.selectOption('07:00 - 07:50');
  await page.getByLabel('Finalidade:').fill(`E2E ${unique}`);
  await page.getByRole('button', { name: 'Concluir Solicitação' }).click();

  await expect(page.getByRole('status')).toContainText('Solicitação realizada com sucesso');
  await expect(page.getByRole('row').filter({ hasText: 'SALA 2 - UA1' }).filter({ hasText: 'Pendente' })).toBeVisible();

  // Parte 5: cria uma segunda solicitacao que sera rejeitada pelo admin.
  await page.getByRole('link', { name: 'Solicitar' }).click();
  await page.getByLabel('Escolher sala: *').selectOption({ label: 'SALA 2 - UA1' });
  await page.getByLabel('Data: *').fill(nextWeekdayISO());
  const secondTime = page.getByLabel('Horário: *');
  await expect(secondTime.locator('option').nth(1)).toHaveText('07:00 - 07:50');
  await secondTime.selectOption('07:50 - 08:40');
  await page.getByLabel('Finalidade:').fill(`E2E rejeitar ${unique}`);
  await page.getByRole('button', { name: 'Concluir Solicitação' }).click();
  await expect(page.getByRole('status')).toContainText('Solicitação realizada com sucesso');

  // Parte 6: usa um contexto de navegador separado para o administrador.
  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await adminPage.goto('/');
  await adminPage.getByLabel('Email:', { exact: true }).first().fill('admin@clicksala.com');
  await adminPage.getByLabel('Senha:', { exact: true }).first().fill('admin123');
  await adminPage.getByLabel('Entrar como:').selectOption('admin');
  await adminPage.getByRole('button', { name: 'Entrar' }).click();
  await expect(adminPage.getByRole('link', { name: 'Avaliar solicitações' })).toBeVisible();
  await adminPage.getByRole('link', { name: 'Avaliar solicitações' }).click();

  // Parte 7: aprova uma solicitacao e verifica a mensagem e o status na linha.
  const approvalRow = adminPage.getByRole('row').filter({ hasText: `E2E ${unique}` });
  await approvalRow.getByRole('button', { name: 'Aprovar' }).click();
  await expect(adminPage.getByRole('status')).toContainText('Solicitação aprovado com sucesso');
  await expect(adminPage.getByRole('row').filter({ hasText: `E2E ${unique}` }).getByText('Aprovado')).toBeVisible();

  // Parte 8: rejeita a outra solicitacao e confirma o status atualizado.
  const rejectionRow = adminPage.getByRole('row').filter({ hasText: `E2E rejeitar ${unique}` });
  await rejectionRow.getByRole('button', { name: 'Rejeitar' }).click();
  await expect(adminPage.getByRole('status')).toContainText('Solicitação rejeitado com sucesso');
  await expect(adminPage.getByRole('row').filter({ hasText: `E2E rejeitar ${unique}` }).getByText('Rejeitado')).toBeVisible();
  await adminContext.close();
});
