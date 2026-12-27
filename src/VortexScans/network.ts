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

import { DOMAIN } from "./models";

export const mainRateLimiter = new BasicRateLimiter("main", {
  numberOfRequests: 3,
  bufferInterval: 1,
  ignoreImages: true,
});

export const cookieStorageInterceptor = new CookieStorageInterceptor({ storage: "stateManager" });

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
    _request: Request,
    _response: Response,
    data: ArrayBuffer,
  ): Promise<ArrayBuffer> {
    return data;
  }

  // vShield sets its cookie on a redirect, which the cookie storage doesn't see
  async handleRedirect(proposedRequest: Request, response: Response): Promise<Request> {
    const setCookie = response.headers["set-cookie"] ?? response.headers["Set-Cookie"];
    const [, name, value] = setCookie?.match(/^([^=;]+)=([^;]*)/) ?? [];
    if (!name || value === undefined) return proposedRequest;

    cookieStorageInterceptor.setCookie({ name, value, domain: "vortexscans.org", path: "/" });

    const cookies = proposedRequest.headers?.["cookie"];
    const cookie = `${name}=${value}`;
    return {
      ...proposedRequest,
      headers: { ...proposedRequest.headers, cookie: cookies ? `${cookies}; ${cookie}` : cookie },
    };
  }
}

export const mainInterceptor = new MainInterceptor("vortex-interceptor");

export async function makeRequest(request: Request): Promise<string> {
  const [response, buffer] = await Application.scheduleRequest(request);
  const body = Application.arrayBufferToUTF8String(buffer);

  // vShield answers with status 200 and a challenge page
  if (response.headers["cf-mitigated"] === "challenge" || body.includes("vShield")) {
    throw new CloudflareError({
      url: request.url,
      method: "GET",
      headers: { "user-agent": await Application.getDefaultUserAgent() },
    });
  }
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Request to ${request.url} failed with status ${response.status}`);
  }

  return body;
}
