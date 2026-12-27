/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import {
  BasicRateLimiter,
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

class MainInterceptor extends PaperbackInterceptor {
  override async interceptRequest(request: Request): Promise<Request> {
    return { ...request, headers: { ...request.headers, referer: `${DOMAIN}/` } };
  }

  override async interceptResponse(
    _request: Request,
    _response: Response,
    data: ArrayBuffer,
  ): Promise<ArrayBuffer> {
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
