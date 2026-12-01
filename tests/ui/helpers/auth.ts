import type { Browser, Page } from "@playwright/test";
import { expect, type ApiClient, json } from "../../fixtures/api";
import type { AuthResponse } from "../../fixtures/types";
import type { TestAccount } from "../test-data/users";

export async function loginWithAPI(
  api: ApiClient,
  account: TestAccount,
): Promise<AuthResponse> {
  const response = await api.post("/auth/login", {
    data: {
      email: account.email,
      password: account.password,
    },
  });

  expect(response.status()).toBe(200);
  const authData = await json<AuthResponse>(response);
  expect(authData.user.role).toBe(account.role);
  return authData;
}

export async function createLoggedInPage(
  browser: Browser,
  api: ApiClient,
  account: TestAccount,
): Promise<Page> {
  const authData = await loginWithAPI(api, account);
  const page = await browser.newPage();
  await page.addInitScript(
    (session) => {
      localStorage.setItem("dhm_session", JSON.stringify(session));
    },
    {
      user: authData.user,
      token: authData.token,
    },
  );

  await page.goto(process.env.BASE_URL || "http://localhost:3000");

  return page;
}
