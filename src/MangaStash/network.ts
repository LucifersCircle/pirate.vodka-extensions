/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import {
  BasicRateLimiter,
  CloudflareError,
  CookieStorageInterceptor,
  PaperbackInterceptor,
  type Request,
  type Response,
} from "@paperback/types";

import { DOMAIN, IMAGE_EXPIRY_COOKIE } from "./models";

export const mainRateLimiter = new BasicRateLimiter("main", {
  numberOfRequests: 3,
  bufferInterval: 1,
  ignoreImages: true,
});

export const cookieStorage = new CookieStorageInterceptor({ storage: "stateManager" });

class MainInterceptor extends PaperbackInterceptor {
  override async interceptRequest(request: Request): Promise<Request> {
    return {
      ...request,
      headers: {
        ...request.headers,
        referer: `${DOMAIN}/`,
        "user-agent": await Application.getDefaultUserAgent(),
      },
    };
  }

  override async interceptResponse(
    request: Request,
    response: Response,
    data: ArrayBuffer,
  ): Promise<ArrayBuffer> {
    // Without valid access the website answers with a blank GIF instead of the page
    const type = response.headers["content-type"] ?? response.mimeType;
    if (request.url.startsWith(`${DOMAIN}/content/`) && type?.startsWith("image/gif")) {
      for (const cookie of cookieStorage.cookies) {
        if (cookie.name === IMAGE_EXPIRY_COOKIE) cookieStorage.deleteCookie(cookie);
      }
      throw new Error("The website refused to load the page, reopen the chapter to verify again");
    }

    return data;
  }
}

export const mainInterceptor = new MainInterceptor("main");

export async function makeRequest(request: Request): Promise<string> {
  const [response, buffer] = await Application.scheduleRequest(request);

  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Request to ${request.url} failed with status ${response.status}`);
  }

  return Application.arrayBufferToUTF8String(buffer);
}

// The website only serves pages after a check in the browser, which gives access for a limited
// time. The user opens the chapter in the app's browser, as with a Cloudflare challenge.
export async function requireImageAccess(chapterUrl: string): Promise<void> {
  const expiry = cookieStorage
    .cookiesForUrl(chapterUrl)
    .find((cookie) => cookie.name === IMAGE_EXPIRY_COOKIE);
  if (Number(expiry?.value) * 1000 > Date.now()) return;

  throw new CloudflareError(
    {
      url: chapterUrl,
      method: "GET",
      headers: { "user-agent": await Application.getDefaultUserAgent() },
    },
    "Open the chapter on the website and wait until its pages load",
  );
}
